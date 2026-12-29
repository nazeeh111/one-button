import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Book,packProject,packWord,parseImport} from '../src/book.js'
import {Editor} from '../src/editor.js'
import {fields,figureStyles,makeClip,validClip,copy} from '../src/domain.js'
import {applyWord,compose,induce,program,validWord} from '../src/language.js'
import {scopeModel} from '../protocol/timeline.js'

const mark={style:'Wings',points:[[4,4],[4,3],[5,3],[5,2],[6,2]]}
const inkWord={name:'Lift',ops:[{key:'ink',how:'set',value:mark}]}

test('a director turns a switch drawing into an independent subject and carries it to a message',()=>{
  const b=new Book(),e=new Editor(b), before=copy(b.clip)
  for(const id of ['edit','movement','ink','up','right','up','right','finish','style-0','solo'])e.run(id)
  assert.equal(e.view().clip.actor,'None')
  assert.deepEqual(e.view().clip.ink,mark)
  assert.deepEqual(b.clip,before)
  e.run('apply')
  assert.deepEqual(parseImport(packProject(b.project)).project,b.project)
  assert.equal(b.clip.actor,'None')
  assert.deepEqual(b.clip.path,before.path)
  const word=b.storeWord('Lantern',program(induce(before,b.clip)))
  assert.deepEqual(parseImport(packWord(word)).word,word)
  b.create('message')
  b.edit({...b.clip,caption:'My drawing.'},'words')
  const card=copy(b.clip)
  b.use(word)
  assert.deepEqual(b.clip,{...card,ink:mark})
  b.undo()
  assert.deepEqual(b.clip,card)
  assert.equal(b.s.words[0].ops.find(op=>op.key==='ink').value.style,'Wings')
})
test('a handmade figure never enters the learned subject vocabulary or replaces the motion path',()=>{
  for(const [i,style] of figureStyles.entries()){
    const b=new Book(),e=new Editor(b)
    const base=copy(b.clip)
    for(const id of ['words','draw','up','right','finish','ink','style-'+i,'save','name-0'])e.run(id)
    assert.deepEqual(b.clip,base)
    const w=b.s.words[0]
    assert.deepEqual(w.ops,[{key:'ink',how:'set',value:{style,points:[[4,4],[4,3],[5,3]]}}])
    b.use(w)
    assert.ok(fields.actor.includes(b.clip.actor))
    assert.deepEqual(b.clip.path,base.path)
    assert.deepEqual(applyWord(w,base,'film',['ink']).result,base)
    const erased=program(induce(b.clip,base))
    assert.deepEqual(erased,[{key:'ink',how:'erase'}])
    assert.deepEqual(compose(w,{ops:erased}),erased)
    assert.deepEqual(applyWord({ops:erased},b.clip).result,base)
    assert.ok(validClip(b.clip))
    assert.deepEqual(scopeModel(b.project,0,w,['ink']).masks,['0000000'])
  }
})
test('locks on missing or existing figures survive replacements and imports reject malformed geometry',()=>{
  const b=new Book()
  b.change('protect',s=>{s.locks=['ink']})
  assert.equal(b.use(inkWord),false)
  b.edit({...b.clip,place:'Forest',ink:mark},'forest')
  assert.ok(!Object.hasOwn(b.clip,'ink'))
  b.undo()
  b.undo()
  b.use(inkWord)
  b.change('protect',s=>{s.locks=['ink']})
  b.edit(makeClip({actor:'None'}),'only the mark')
  assert.deepEqual(b.clip.ink,mark)
  for(const bad of [null,'',{}, {...mark,extra:'x'}, {...mark,style:'constructor'}, {...mark,points:[[1,2]]},
    {...mark,points:[[4,4],[4,4]]},{...mark,points:[[0,-1],[5,6]]},{...mark,points:Array(26).fill([2,2])}]){
    assert.ok(!validClip(makeClip({ink:bad})))
    assert.ok(!validWord({name:'Imported',ops:[{key:'ink',how:'set',value:bad}]}))
  }
  assert.ok(!validWord({name:'erase',ops:[{key:'caption',how:'erase'}]}))
})

test('a changed line can mean redraw each different figure or copy the entire figure',async()=>{
  const {lineFilm}=await import('../src/line.js')
  const {probe,refine}=await import('../src/language.js')
  const film=lineFilm(),first=film.clips[0]
  for(const [how,next] of [
    ['redraw',{...first,ink:{style:first.ink.style,points:mark.points}}],
    ['restyle',{...first,ink:{style:'Wings',points:first.ink.points}}]
  ]){
    const lesson=induce(first,next)
    assert.equal(lesson.length,1)
    assert.deepEqual(lesson[0].map(op=>op.how),['set',how])
    const question=probe(lesson,first)
    assert.ok(question)
    const intended=question.outcomes.find(o=>o.ops[0].how===how)
    const ops=program(refine(lesson,question.start,intended.end,question.key))
    assert.equal(ops[0].how,how)
    const word=parseImport(packWord({name:'Try something else',ops})).word
    const blank=makeClip()
    assert.deepEqual(applyWord(word,blank).result,blank)
    for(const clip of film.clips){
      assert.deepEqual(applyWord(word,clip).result,{...clip,ink:how==='redraw'?
        {style:clip.ink.style,points:mark.points}:{style:'Wings',points:clip.ink.points}})
    }
  }
})
test('one user-drawn line recasts the five-shot film as a reversible batch',async()=>{
  const {lineFilm}=await import('../src/line.js')
  const b=new Book(),e=new Editor(b)
  let pending
  e.effect=(name,x)=>{assert.equal(name,'desk-work');pending=x.task(()=>true).then(x.next)}
  for(const id of ['studio','projects','line-film','pencil','up','right','up','right','finish','across'])e.run(id)
  await pending
  assert.deepEqual(b.project,lineFilm())
  e.run('confirm')
  await pending
  assert.deepEqual(b.project,lineFilm())
  e.run('commit')
  await pending
  const expected=lineFilm()
  for(const c of expected.clips)c.ink.points=copy(mark.points)
  assert.deepEqual(b.project,expected)
  assert.equal(e.batchReceipt.affected.length,5)
  assert.ok(e.batchReceipt.affected.every(x=>x.fields.join()==='ink'))
  e.run('undo')
  assert.deepEqual(b.project,lineFilm())
})
