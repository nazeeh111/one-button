import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Book,parseImport,packLibrary,packWord,defaults,fresh} from '../src/book.js'
import {Editor} from '../src/editor.js'
import {copy,makeClip,blank} from '../src/domain.js'
import {filmQuestions} from '../src/pair-menu.js'
import {afterDark} from '../src/short.js'
import {proposeRhythm} from '../src/rhythm-menu.js'
import {demoSources} from '../src/desk.js'
import {asRhythm,rhythms,validRhythm,repeatSelection,teachLoop,windowQuestion,hasEvent} from '../protocol/rhythm.js'

const ops=[{key:'palette',how:'set',value:'Ember'},{key:'light',how:'set',value:'Radiant'}]
function prepareBook(b=new Book()){
  b.trial=true
  const effects=[]
  const word=b.storeWord('First light',ops,['actor'])
  const e=new Editor(b,(name,args)=>effects.push({name,...args}))
  e.show('proof-start',{job:filmQuestions(e,word)})
  e.run('pair')
  const selection='0101001'
  while(e.route.state?.page.length)e.run('pick-'+e.route.state.page.map(i=>selection[i]).join(''))
  e.run('teach-rhythm')
  const next=async()=>{
    const work=effects.shift()
    assert.equal(work.name,'desk-work')
    work.next(await work.task(()=>true))
  }
  return {b,e,next,word}
}
test('a new rule is expressed by the next disagreement and does not replace the original',async()=>{
  for(const variant of [5,7]){
    const {b,e,next,word}=prepareBook()
    const first=copy(word)
    assert.equal(e.view().title,'Imagine shot 11')
    e.run(variant===5?'rest-beat':'accent')
    assert.equal(b.s.words.length,1)
    assert.equal(e.route.unit.length,variant)
    e.run('back')
    assert.equal(e.view().title,'Imagine shot 11')
    e.run(variant===5?'rest-beat':'accent')
    e.run('save-rhythm')
    const result=b.s.words[1]
    assert.deepEqual(b.s.words[0],first)
    assert.deepEqual(result.ops,ops)
    assert.equal(result.rhythm,variant===5?'01010':'0101001')
    assert.equal(result.scope,undefined)
    assert.equal(e.route.id,'rhythm-saved')
    e.run('longer')
    const before=copy(b.project)
    assert.deepEqual(before,afterDark())
    const wanted=variant===5?[2,4,7,9,12]:[2,4,7,9,11]
    assert.deepEqual(e.route.values.map((v,i)=>v?i+1:null).filter(Boolean),wanted)
    e.run('review-rhythm');await next()
    e.run('confirm');await next()
    assert.deepEqual(b.project,before)
    e.run('commit');await next()
    assert.deepEqual(b.project.clips.map((c,i)=>c.palette==='Ember'?i+1:null).filter(Boolean),wanted)
    e.undo()
    assert.deepEqual(b.project,before)
  }
})
test('a rhythm travels in a move or library without exposing the original project',()=>{
  const {b,e}=prepareBook()
  e.run('accent');e.run('save-rhythm')
  const original=b.s.words[0],newWord=b.s.words[1]
  assert.equal(JSON.parse(packWord(original)).format,'OneButton/move-1')
  const raw=packWord(newWord)
  assert.equal(JSON.parse(raw).format,'OneButton/move-2')
  assert(!raw.match(/Sky whale|Beacon|Sailboat|caption|usage/))
  const receiver=new Book(),edit=new Editor(receiver)
  edit.go('importing',{packet:parseImport(raw)})
  edit.run('open')
  assert.deepEqual(receiver.s.words,[newWord])
  const library=packLibrary(b.s)
  assert.equal(JSON.parse(library).format,'OneButton/library-2')
  const imported=new Book()
  imported.merge(parseImport(library).library)
  assert.deepEqual(imported.s.words,b.s.words)
  assert.equal(imported.merge(parseImport(library).library),false)
  assert.throws(()=>parseImport(raw.replace('move-2','move-1')))
  assert.throws(()=>parseImport(library.replace('library-2','library-1')))
  assert.throws(()=>parseImport(raw.replace('0101001','001;bad')))
  const other=copy(newWord)
  other.rhythm='01'
  receiver.merge({projects:[b.project],phrases:[],words:[other]})
  assert.equal(receiver.s.words.length,2)
})
test('v1 is read without writes, and only keeping a new rhythm needs v2',()=>{
  const original=JSON.stringify({version:1,state:fresh(),prefs:defaults()})
  let data=original,writes=0
  const store={getItem:()=>data,setItem:(k,v)=>{data=v;writes++}}
  const b=new Book(store)
  assert.equal(b.status,'saved')
  assert.equal(writes,0)
  b.storeWord('A long name',ops,undefined,'01010')
  assert.equal(writes,1)
  assert.equal(JSON.parse(data).version,2)
  assert.equal(new Book(store).s.words[0].rhythm,'01010')
  assert.equal(writes,1)
  b.undo()
  assert.equal(data,original)
  data=original.replace('"version":1','"version":2')
  const invalid=new Book(store)
  assert.equal(invalid.status,'protected')
  invalid.save()
  assert.equal(writes,2)
})
test('borrowed positions cannot change a caption or protected detail on message cards',async()=>{
  const {b,e,next}=prepareBook()
  e.run('rest-beat');e.run('save-rhythm')
  const project=blank('message')
  project.clips=Array.from({length:12},(_,i)=>makeClip({caption:'Exact sentence '+i+'.',actor:'None'}))
  b.addProject(project)
  b.change('lock',s=>{s.locks=['light']})
  e.show('word',{index:1});e.run('repeat-rhythm')
  e.run('review-rhythm');await next()
  e.run('confirm');await next()
  e.run('commit');await next()
  b.project.clips.forEach((c,i)=>{
    assert.equal(c.caption,project.clips[i].caption)
    assert.equal(c.light,project.clips[i].light)
    assert.equal(c.palette,[2,4,7,9,12].includes(i+1)?'Ember':'Blue hour')
  })
  e.show('word',{index:0});e.run('scope');e.run('rhythms');e.run('rhythm-0')
  assert.equal(e.route.job.word.name,'First light')
  assert.deepEqual(e.route.values.filter(v=>v===1),[])
  assert.equal(e.view().items.find(i=>i.id==='review-rhythm'),undefined)
})
test('a film selection in File desk counts protected rows without ever including them',async()=>{
  const {b,e}=prepareBook()
  e.run('rest-beat');e.run('save-rhythm')
  const d=e.desk
  await d.start(demoSources())
  await d.addRule({match:'token',value:'draft'},false)
  const old=copy(d.rows)
  e.show('desk');e.run('rhythms');e.run('rhythm-0')
  assert.deepEqual(e.route.values,[0,null,0,1,0,null])
  e.run('show-items');e.run('row-1')
  assert.match(e.view().note,/left out/)
  e.run('back');e.run('back')
  assert.deepEqual(d.rows,old)
  e.run('review-rhythm')
  assert.equal(d.plan,null);assert.equal(d.result,null)
  assert.deepEqual(d.included.map(r=>r.id),['F004'])
  const plan=await d.preview()
  const result=await d.build(plan)
  assert.deepEqual(result.receipt.files.map(f=>f.path),['Writing/004 - 04-notes.md'])
  d.undoChange()
  assert.deepEqual(d.rows,old)
  e.show('desk');e.run('rhythms');e.run('rhythm-0')
  d.correct('F004','Omit')
  assert.throws(()=>e.run('review-rhythm'),/changed/)
  assert.equal(b.s.words.length,2)
})
test('declining a repeat and changing a stale lesson never overwrite a saved move',()=>{
  const {b,e}=prepareBook()
  const before=copy(b.s)
  e.run('no-loop')
  assert.equal(e.route.id,'proof-page')
  assert.deepEqual(b.s,before)
  e.run('teach-rhythm');e.run('literal')
  assert.equal(e.route.unit,'0101001')
  b.change('renamed',s=>{s.words[0].name='New name'})
  assert.throws(()=>e.run('save-rhythm'),/changed/)
  assert.equal(b.s.words.length,1)
  assert.equal(b.s.words[0].name,'New name')
})
test('the primitive cycle preserves every observed bit and every protection',()=>{
  assert.equal(asRhythm('010101'),'01')
  assert.deepEqual(rhythms('0101001'),['01010','0101001'])
  assert.deepEqual(repeatSelection('10',[false,true,true,true]),[false,false,true,false])
  for(const bad of ['0','1','100100','000','101\n','0'.repeat(60)+'1',false,1,null,[0,1]]){
    assert(!validRhythm(bad))
    assert.throws(()=>repeatSelection(bad,[true]))
  }
  assert.throws(()=>repeatSelection('01',[true,1]))
  assert.throws(()=>proposeRhythm(new Editor(new Book()),{name:'Missing',ops:[]},'01'))
})
test('for thirty possible rhythms, five interval answers suffice and individual probes stay available',()=>{
  const example='0'.repeat(29)+'1'+'0'.repeat(30)
  const all=rhythms(example)
  assert.equal(all.length,30)
  const first=windowQuestion(60,all)
  assert.equal(first.balance,15)
  assert.equal(first.end-first.i+1,15)
  for(const unit of all){
    const history=[]
    for(;;){
      const state=teachLoop(example,history)
      if(state.choice){assert.equal(state.choice,unit);break}
      const q=state.next
      const direct=teachLoop(example,history,true).next
      assert.equal(direct.i,direct.end)
      history.push({query:q,value:hasEvent(unit,q)})
      assert(history.length<=5)
    }
  }
})
test('an unlisted continuation can agree with every demonstration and answer',()=>{
  const example='0101001'
  const steady='01010'.repeat(3)
  const surprise=steady.slice(0,14)+'1'
  assert.notEqual(surprise,steady)
  const {next}=teachLoop(example)
  assert.equal(next.i,10)
  assert.equal(next.end,10)
  assert.equal(teachLoop(example,[{query:next,value:surprise[next.i]==='1'}]).choice,'01010')
  assert.equal(steady.slice(0,14),surprise.slice(0,14))
})

test('an alternating exception needs first-return questions to meet the four-answer bound',()=>{
  const alternating='01'.repeat(30)
  const example=alternating.slice(0,29)+'0'+alternating.slice(30)
  const groups=rhythms(example)
  assert.deepEqual(groups.map(w=>w.length),[32,34,36,38,40,42,44,46,48,50,52,54,56,58,60])
  assert.equal(windowQuestion(60,groups).balance,1)
  assert.equal(teachLoop(example).next.returnBy,45)
  for(const unit of groups){
    const history=[]
    while(true){
      const {next,choice}=teachLoop(example,history)
      if(choice){
        assert.equal(choice,unit)
        break
      }
      const visible=unit.repeat(4)
      const value=next.returnBy?visible.indexOf(example,1)+1<=next.returnBy:
        visible.slice(next.i,next.end+1).includes(next.accent?'1':'0')
      history.push({query:next,value})
      assert(history.length<=4)
    }
  }
})
test('switching to individual questions keeps past evidence and never forces a period answer',()=>{
  const example='01'.repeat(14)+'00'+'01'.repeat(15)
  const {b,e}=prepareBook()
  const lesson=e.route
  lesson.example=example
  assert.equal(e.view().title,'When should it return?')
  const units=rhythms(example)
  e.run('accent')
  assert.equal(e.route.answers.length,1)
  const old=copy(e.route.answers)
  assert.equal(teachLoop(example,old).options.length,7)
  e.run('one-at-a-time')
  assert.deepEqual(e.route.answers,old)
  assert.equal(e.route.single,true)
  const q=teachLoop(example,old,true)
  assert.equal(q.next.i,q.next.end)
  assert.equal(q.options.includes(units.at(-1)),false)
  e.run('back')
  assert.equal(e.route.answers.length,0)
  assert.equal(b.s.words.length,1)
})
