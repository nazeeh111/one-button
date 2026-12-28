import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Desk,demoSources,examplePlanner} from '../src/desk.js'
import {explanations} from '../protocol/files.js'
import {Book} from '../src/book.js'
import {Editor} from '../src/editor.js'
import {propose} from '../protocol/review.js'

test('fixture and file host bind the same request, review ID, and ZIP bytes',async()=>{
  const d=new Desk()
  await d.start(demoSources())
  const rule=explanations(d.meta,'F002').find(v=>v.rule.value==='draft')
  await d.addRule(rule.rule,false)
  await d.changeRules({...d.pref,dedupe:true})
  const request=d.localRequest()
  assert.equal(request.cases.length,3)
  d.loadProposal(examplePlanner(request))
  assert.deepEqual(d.unresolved.map(x=>x.id),['F001'])
  await assert.rejects(d.preview(),/Resolve all/)
  d.correct('F001','Film')
  const id=await d.preview()
  assert.equal(id,'9b931ad9bf7705b542649208a97a2243d66efa8efc83474234904431395ca1dd')
  const result=await d.build(id)
  assert.equal(result.receipt.sha256,'31e843f3328921d674f460181a9d720b62ef6763c1de930af7e8fa42e9de6e2e')
  assert.equal((await d.build(id)),result)
  d.undoChange()
  assert.equal(d.unresolved.length,1)
  assert.equal(d.result,null)
  await assert.rejects(d.build(id))
})
test('a saved exclusion can apply to a different project without persisting file names',async()=>{
  let value=null
  const storage={getItem:()=>value,setItem:(_,v)=>{value=v}}
  const d=new Desk(storage)
  await d.start(demoSources())
  await d.addRule({match:'token',value:'draft'},true)
  assert.equal(d.omitted.length,2)
  assert.doesNotMatch(value,/director|titles|credits/)
  const other=new Desk(storage)
  await other.start([new File(['draft'],'forecast-DRAFT.csv'),new File(['other'],'Report.pdf')])
  assert.deepEqual(other.included.map(r=>r.name),['Report.pdf'])
  assert.equal(other.undoChange(),false)
  await d.removeRule({match:'token',value:'draft'})
  await assert.rejects(other.preview(),/changed in another/)
})
test('an old proposal cannot silently override new or corrected exclusions',async()=>{
  const d=new Desk()
  await d.start(demoSources())
  const old=propose(d.localRequest())
  const id=await d.preview()
  await d.toggleFile('F001')
  assert.throws(()=>d.loadProposal(old))
  await assert.rejects(d.build(id))
  assert.equal(d.rows[0].lane,'Omit')
})
test('the file adapter rereads sources and refuses a change before producing bytes',async()=>{
  let value='text'
  const f={name:'file.txt',size:4,arrayBuffer:async()=>new TextEncoder().encode(value)}
  const d=new Desk()
  await d.start([f])
  const id=await d.preview()
  value='late'
  await assert.rejects(d.build(id))
  assert.equal(d.result,null)
})
test('the live switch menus close all disagreements before a package is offered',async()=>{
  const e=new Editor(new Book())
  await e.desk.start(demoSources())
  e.show('desk')
  e.run('desk-agent');e.run('example')
  assert.equal(e.desk.unresolved.length,3)
  assert.ok(!e.view().items.some(v=>v.id==='review'))
  e.run('desk-compare')
  e.run('mine');e.run('accept');e.run('accept')
  assert.equal(e.route.id,'desk')
  assert.equal(e.desk.included.length,4)
  assert.ok(e.view().items.some(v=>v.id==='review'))
  e.run('undo-desk')
  assert.equal(e.desk.unresolved.length,1)
})

test('a new request never discloses a previously omitted filename',async()=>{
  const d=new Desk()
  await d.start(demoSources())
  d.correct('F004','Omit')
  assert.throws(()=>d.localRequest(),/Protect/)
  await d.protectOmissions()
  assert.doesNotMatch(JSON.stringify(d.localRequest()),/04-notes/)
})
test('unknown or concurrently updated exclusions stop review and disclosure',async()=>{
  let raw='{'
  const failed=new Desk({getItem:()=>raw})
  await assert.rejects(failed.start(demoSources()),/Cannot verify/)
  raw=null
  const d=new Desk({getItem:()=>raw})
  await d.start(demoSources())
  raw='{"version":1,"rules":[]}'
  assert.throws(()=>d.localRequest())
  await assert.rejects(d.preview())
})
