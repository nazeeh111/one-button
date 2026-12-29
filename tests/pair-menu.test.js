import assert from 'node:assert/strict'
import test from 'node:test'
import {Book} from '../src/book.js'
import {Editor} from '../src/editor.js'
import {SwitchScan} from '../src/scan.js'
import {filmQuestions,fileQuestions} from '../src/pair-menu.js'
import {intro,copy,blank,makeClip} from '../src/domain.js'
import {demoSources,examplePlanner} from '../src/desk.js'
import {verifyPairs} from '../protocol/proofread.js'
import {applyWord} from '../src/language.js'

function trial(){
  const b=new Book()
  b.storeWord('First light',[{key:'palette',how:'set',value:'Ember'},{key:'light',how:'set',value:'Radiant'}],['actor'])
  const effects=[]
  const e=new Editor(b,(name,value)=>effects.push({name,...value}))
  e.show('check-scope',{word:b.s.words[0]})
  const scan=new SwitchScan(b.prefs)
  let ms=0
  scan.pulse(0,e.view().items.length)
  function pick(id){
    const v=e.view()
    const at=v.items.findIndex(a=>a.id===id)
    assert(at>=0,'Cannot reach '+id+' on '+e.route.id+' with '+v.items.map(a=>a.id).join(', '))
    scan.open(v.items.length,ms)
    while(scan.index!==at)assert(scan.tick(scan.until))
    ms=scan.start+scan.span()/2
    const pulse=scan.pulse(ms,v.items.length)
    assert.deepEqual(pulse,{type:'pick',index:at})
    v.items[pulse.index].run()
  }
  async function finish(){
    const effect=effects.shift()
    assert.equal(effect.name,'desk-work')
    const result=await effect.task(()=>true)
    effect.next(result)
  }
  return {e,b,effects,pick,finish}
}
function answer(e,pick,goal,{wrong=false}={}){
  let count=0
  while(e.route.state?.page.length){
    const {page}=e.route.state
    assert.equal(e.view().items.length,2**page.length+4)
    assert.deepEqual(e.view().reading.items.map(r=>r.i),page)
    const values=page.map(i=>Number(goal[i]))
    if(!count&&wrong)values[0]=1-values[0]
    pick('pick-'+values.join(''))
    count++
    assert(count<=2*goal.length+1)
  }
  return count
}

test('Space route recovers an error outside the pattern list, waits for separate approval and undoes the whole film',async()=>{
  const {e,b,pick,effects,finish}=trial()
  const original=copy(b.project)
  pick('proofread')
  const job=e.route.job
  assert.deepEqual(job.rows.map(r=>r.initial),[1,0,0,1,1,0,1])
  pick('pair')
  const start=e.view().items.map(a=>a.id)
  pick('pick-00')
  pick('back')
  assert.deepEqual(e.view().items.map(a=>a.id),start)
  pick('details');pick('inspect-1')
  pick('compare')
  assert.equal(e.view().clip.palette,'Ember')
  pick('back');pick('back')
  assert.equal(e.route.state.steps.length,0)
  assert.equal(answer(e,pick,'0101001',{wrong:true}),8)
  assert.equal(e.view().title,'Check the result')
  assert.match(e.view().note,/beyond the listed patterns/)
  assert.deepEqual(b.project,original)
  pick('evidence')
  const saved=effects.shift()
  assert.equal(saved.name,'desk-download')
  const proof=JSON.parse(await saved.file.blob.text())
  assert(!JSON.stringify(proof).match(/First light|Sky whale|Beacon/))
  assert.deepEqual(verifyPairs(job.rows.map(r=>r.initial),false,proof),[0,1,0,1,0,0,1])
  pick('ready');await finish()
  assert.equal(e.route.id,'batch')
  assert.deepEqual(b.project,original)
  pick('confirm');await finish()
  assert.deepEqual(b.project,original)
  pick('back-review')
  assert.deepEqual(b.project,original)
  pick('confirm');await finish();pick('commit');await finish()
  assert.equal(e.route.id,'home')
  for(const [i,c] of b.project.clips.entries()){
    const before=original.clips[i]
    if([1,3,6].includes(i))assert.deepEqual(c,applyWord(job.word,before,'film',[]).result)
    else assert.deepEqual(c,before)
  }
  e.undo()
  assert.deepEqual(b.project,original)
})
test('no changes, start over and cancel all preserve the project',()=>{
  const {e,b,pick,effects}=trial()
  pick('proofread');pick('single')
  assert.equal(answer(e,pick,'0000000'),14)
  assert.match(e.view().note,/Keep every original/)
  pick('restart');pick('pair')
  answer(e,pick,'0000000')
  pick('unchanged')
  assert.deepEqual(b.project,intro())
  e.show('proof-start',{job:filmQuestions(e,b.s.words[0])})
  pick('pair');pick('pick-00');pick('cancel')
  assert.deepEqual(b.project,intro())
  assert.equal(effects.length,0)
})
test('no-op or locked items stay outside the review, including a message with private text',()=>{
  const {e,b,pick}=trial()
  b.change('protect',s=>s.locks=['palette','light'])
  e.show('proof-start',{job:filmQuestions(e,b.s.words[0])})
  assert.equal(e.view().items.filter(a=>['single','pair'].includes(a.id)).length,0)
  const p=blank('message')
  p.clips=[makeClip({caption:'Exact private words'}),makeClip({caption:'More words',palette:'Ember',light:'Radiant'})]
  b.addProject(p)
  e.show('proof-start',{job:filmQuestions(e,b.s.words[0])})
  assert.deepEqual(e.route.job.rows.map(r=>r.initial),[1,null])
  pick('single')
  assert.equal(answer(e,pick,'11'),2)
  assert.deepEqual(e.route.state.result,[1,null])
  assert.equal(b.clip.caption,'Exact private words')
  e.run('manual')
  assert.deepEqual(e.route.selected,['S001'])
})
test('film version and pending changes must stay stable across a selection',()=>{
  const {b,e,pick}=trial()
  pick('proofread');pick('pair');answer(e,pick,'1011011')
  b.change('different',s=>s.projects[0].clips[1].seconds=2)
  assert.throws(()=>pick('ready'),/project changed/)
})
test('file review narrows an existing choice with one undo, never restores a hidden item or resolves an external conflict',async()=>{
  const {e,pick,effects}=trial(),d=e.desk
  await d.start(demoSources())
  await d.addRule({match:'token',value:'draft'},false)
  d.loadProposal(examplePlanner(d.localRequest()))
  assert.throws(()=>fileQuestions(d),/difference/)
  d.correct('F001','Film')
  d.correct('F003','Omit')
  e.show('desk')
  pick('proofread')
  assert.deepEqual(e.route.job.rows.map(r=>r.initial),[1,null,null,1,1,null])
  pick('pair')
  pick('details');pick('inspect-0')
  assert.match(e.view().note,/Film\/001/)
  pick('back');pick('back')
  assert.equal(answer(e,pick,'011111',{wrong:true}),4)
  assert.deepEqual(e.route.state.result,[0,null,null,1,1,null])
  assert.equal(d.included.length,3)
  pick('ready')
  assert.equal(d.result,null)
  assert.equal(d.plan,null)
  assert.deepEqual(d.included.map(r=>r.id),['F004','F005'])
  assert.equal(effects.length,0)
  pick('undo-desk')
  assert.deepEqual(d.included.map(r=>r.id),['F001','F004','F005'])
  assert.equal(d.included[0].lane,'Film')
  pick('proofread');pick('single');answer(e,pick,'000000')
  pick('ready')
  assert(!d.included.length)
  await assert.rejects(d.preview(),/Nothing/)
})
test('a fresh desk selection, an unseen exclusion or another local decision expires an unfinished check',async()=>{
  const {e,pick}=trial(),d=e.desk
  await d.start(demoSources())
  e.show('desk');pick('proofread');pick('pair')
  answer(e,pick,'011111')
  const current=e.route
  d.correct('F002','Omit')
  assert.throws(()=>pick('ready'),/File choices changed/)
  assert.throws(()=>d.acceptSelection(current.job.generation,{},false),/list changed/)
  assert.equal(d.included.length,5)
  e.show('desk');pick('proofread');pick('pair')
  d.exclusions.status='protected'
  assert.throws(()=>pick('pick-11'),/exclusions/)
  d.exclusions.status='session'
  await d.start(demoSources().slice(0,2))
  assert.throws(()=>pick('pick-11'),/File choices changed/)
  assert.equal(d.included.length,2)
})
