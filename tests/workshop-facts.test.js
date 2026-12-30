import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {known,emptyLaw,answer} from '../workshop/core.js'
import {smallest,completeByFacts,cases,maskConflict,effectiveFacts,featureCount} from '../workshop/features.js'
import {rule,renderable,validRule} from '../workshop/project.js'
import {launch} from '../workshop/mount.js'
import {SwitchActor} from '../workshop/benchmark/switch.js'

test('all subsets admit a fully explicit teaching path including unexpected high-order interactions',()=>{
  for(let mask=0;mask<64;mask++){
    const example=rule('My rule')
    const missing=cases(example.law,mask)
    const replies=missing.map(k=>String(featureCount(k)%2))
    assert.equal(missing.length,2**featureCount(mask))
    const complete=completeByFacts(example,mask,replies)
    assert.equal(effectiveFacts(complete.law),mask)
    assert.equal([...complete.origin].filter(x=>x==='u').length,missing.length)
    assert.equal(known(complete.law),64)
    for(let i=0;i<64;i++)assert.equal(+complete.law[i],featureCount(i&mask)%2)
    assert.ok(validRule(complete))
    assert.equal(known(example.law),0)
  }
})
test('two observations can support six incompatible explanations',()=>{
  const law=answer(answer(emptyLaw,0,'0'),63,'1')
  assert.deepEqual(smallest(law),[1,2,4,8,16,32])
  assert.deepEqual(maskConflict(law,0),[0,63])
  assert.throws(()=>completeByFacts(rule('Test',law),0,[]),/another fact/)
  assert.equal(cases(law,4).length,0)
  const r=completeByFacts(rule('Choices',law),4,[])
  assert.equal(r.origin[63],'u')
  assert.equal(r.origin[4],'d')
  assert.equal(r.law[4],'1')
  assert.equal(r.law[2],'0')
  assert.deepEqual(smallest(r.law),[4])
})
test('a switch can teach and inspect any complete neighborhood table',()=>{
  const model=JSON.parse(readFileSync('workshop/model.json'))
  const a=new SwitchActor(model,launch(new URLSearchParams('facts'),null))
  a.path('finish','rules','current','combine','facts','adjacent','next','1','undo',...'01011010')
  assert.equal(a.work.rules[0].law,emptyLaw)
  a.path('apply')
  assert.equal(a.work.rules[0].law,'01011010'.repeat(8))
  assert.ok(renderable(a.work))
  a.path('teach','rules','current','combine','facts','manual','next')
  assert.equal(a.page.title,'Two examples disagree')
  assert.ok(a.page.items.some(r=>r.id.startsWith('add')))
  assert.equal(a.work.rules[0].law,'01011010'.repeat(8))
  a.path('back','back','minimal')
  assert.equal(a.page.items[0].label,'left + right')
})
test('partly observed feature classes preserve explicit answers and refuse malformed replies',()=>{
  const p=rule('Learned',answer(emptyLaw,13,'1'),'example')
  const started=completeByFacts(p,3,['1'])
  assert.equal(started.law[13],'1')
  assert.equal(started.origin[13],'e')
  assert.equal(known(started.law),32)
  assert.throws(()=>completeByFacts(p,64,[]))
  assert.throws(()=>completeByFacts(p,3,['0','0','0','0']))
  assert.throws(()=>completeByFacts(p,3,['?']))
})
