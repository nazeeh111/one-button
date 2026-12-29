import {test} from 'node:test'
import assert from 'node:assert/strict'
import {scopeLesson,shotId,scopeRules} from '../protocol/timeline.js'
import {Book,parseImport,packWord} from '../src/book.js'
import {Editor} from '../src/editor.js'
import {copy,makeClip,intro} from '../src/domain.js'
import {portableScope,validScope} from '../src/patterns.js'
import {validWord} from '../src/language.js'

const move={name:'The return',ops:[{key:'light',how:'step',value:1}]}
const narrative=(subjects,places)=>({title:'Test',kind:'film',clips:subjects.map((actor,i)=>makeClip({actor,place:places[i],seconds:i+1}))})
const demo=narrative(['Birds','Moth','Moth','Birds','Moth'],['Beacon','City','City','Beacon','City'])
const newProject=narrative(['Birds','Moth','Birds','Birds','Moth'],['Beacon','Beacon','City','Beacon','Forest'])
function answerAll(e,yes){
  for(let i=0;i<30&&e.route.id==='scope-lesson';i++){
    const f=e.route
    const state=scopeLesson(e.book.project,e.book.s.index,f.labels,f.prior)
    if(!state.question)return state
    e.run(yes.includes(state.question.id)?'yes':'no')
  }
  throw Error('Lesson did not resolve')
}
function instrument(){
  const b=new Book(),e=new Editor(b)
  let task=null
  e.effect=(name,x)=>{
    assert.equal(name,'desk-work')
    task=x.task(()=>true).then(x.next)
  }
  b.storeWord(move.name,move.ops)
  return {b,e,step:async id=>{e.run(id);if(task){await task;task=null}}}
}
test('preserve ambiguity until another film separates interpretations, then refine explicitly',async()=>{
  const {b,e,step}=instrument()
  b.addProject(demo)
  for(const id of ['quick','scope','scope-lesson'])await step(id)
  const first=answerAll(e,['S001','S004'])
  assert.ok(first.ids.includes('actor')&&first.ids.includes('place'))
  await step('save-pattern');await step('pin')
  assert.equal(e.route.id,'batch')
  assert.deepEqual(b.s.words[0].scope,first.ids)
  const packet=packWord(b.s.words[0])
  assert.doesNotMatch(packet,/Birds|Moth|Beacon|City/)
  assert.deepEqual(parseImport(packet).word.scope,first.ids)
  e.home()
  b.addProject(newProject)
  for(const id of ['quick','scope','saved'])await step(id)
  assert.ok(e.view().items.some(x=>x.id==='yes'))
  const second=answerAll(e,['S001','S003','S004'])
  assert.deepEqual(second.ids,['actor'])
  assert.deepEqual(b.s.words[0].scope,first.ids)
  await step('save-pattern');await step('pin')
  assert.deepEqual(b.s.words[0].scope,['actor'])
  assert.deepEqual(b.project,newProject)
  assert.equal(portableScope(first.ids,'message'),false)
  assert.equal(portableScope(['near','pace'],'message'),true)
})
test('a contradiction restarts inference while preserving the new answer, never changing saved rules implicitly',async()=>{
  const {e,b,step}=instrument()
  b.addProject(newProject)
  b.change('seed',s=>s.words[0].scope=['actor'])
  for(const id of ['quick','scope','saved','counterexample','fix-S002'])await step(id)
  assert.equal(e.route.id,'scope-lesson')
  assert.equal(e.route.labels.S002,true)
  const final=answerAll(e,['S001','S002','S004'])
  assert.deepEqual(final.selected,['S001','S002','S004'])
  assert.ok(final.ids.includes('place'))
  assert.deepEqual(b.s.words[0].scope,['actor'])
  assert.deepEqual(b.project,newProject)
})
test('an arbitrary non-grammar selection reaches exactly the requested subset, including a later page',async()=>{
  const {b,e,step}=instrument()
  const p=copy(intro())
  for(const c of p.clips)c.light='Low'
  b.addProject(p)
  const truth=['S002','S003','S006','S007']
  assert.equal(scopeRules(p.clips[0],0).some(rule=>p.clips.every((clip,i)=>rule.includes({clip,i})===truth.includes(shotId(i)))),false)
  for(const id of ['quick','scope','positions','toggle-S001','toggle-S002','toggle-S003','more-positions','toggle-S006','toggle-S007','ready','confirm','commit'])await step(id)
  assert.deepEqual(e.batchReceipt.affected.map(c=>c.id),truth)
  assert.ok(b.project.clips.every((c,i)=>c.light===(truth.includes(shotId(i))?'Soft':'Low')))
  e.run('undo')
  assert.deepEqual(b.project,p)
})
test('scope imports cannot request unknown rules',()=>{
  for(const scope of [[],['constructor'],['__proto__'],['actor','actor'],['actor','any code'],{},'',null]){
    assert.equal(validScope(scope),false)
    assert.equal(validWord({...move,scope}),false)
  }
})

test('opening an exported move in the editor retains the learned meanings, including ambiguity',()=>{
  const b=new Book(),e=new Editor(b)
  const scoped={...move,scope:['actor','place']}
  e.go('importing',{packet:parseImport(packWord(scoped))})
  e.run('open')
  assert.deepEqual(b.s.words,[scoped])
  e.run('undo')
  assert.deepEqual(b.s.words,[])
})
test('a stale rule, a wrong first answer and explicit review reach the exact new timeline',async()=>{
  const {e,b,step}=instrument()
  b.addProject(newProject)
  b.change('seed',s=>s.words[0].scope=['actor'])
  const start=copy(b.s)
  for(const id of ['quick','scope','check-scope','one-slip'])await step(id)
  const positions=[1,2,4]
  let answers=0
  while(e.view().items.some(x=>x.id==='yes')){
    const q=Number(e.view().title.match(/(\d+)/)[1])
    const intended=positions.includes(q)
    await step(intended!==(answers++===0)?'yes':'no')
    assert.deepEqual(b.s,start)
    assert.ok(answers<42)
  }
  assert.ok(answers>=3)
  assert.equal(e.view().title,'Check the result')
  await step('ready')
  assert.deepEqual(b.s,start)
  await step('confirm')
  assert.deepEqual(b.s,start)
  await step('commit')
  assert.deepEqual(e.batchReceipt.affected.map(row=>row.id),positions.map(i=>shotId(i-1)))
  assert.deepEqual(b.s.words[0].scope,['actor'])
  e.run('undo')
  assert.deepEqual(b.s,start)
})
test('a check never asks about effects that cannot happen and permits undoing an answer',async()=>{
  const {scopeCheck}=await import('../protocol/timeline.js')
  const scope=scopeCheck(newProject,0,move,['light'],[],1)
  assert.equal(scope.question,null)
  assert.deepEqual(scope.selected,[])
  assert.equal(scope.ids.length,21)
  const {b,e,step}=instrument()
  b.addProject(newProject)
  for(const id of ['quick','scope','check-scope','quick-check'])await step(id)
  const title=e.view().title
  await step('yes')
  await step('back')
  assert.equal(e.view().title,title)
  assert.deepEqual(e.route.answers,[])
})
