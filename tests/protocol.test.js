import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {contract,digest,request,propose,review,prepare,validatePlan,decide,pending,utf8} from '../protocol/review.js'
import {emptyPolicy,readSources,filePolicy,materialize,inventory,matches,explanations,filename} from '../protocol/files.js'
import {crc32} from '../protocol/archive.js'
const file=(name,text)=>new File([text],name)
const sources=()=>[file('Moon.mp4','sky'),file('Reel.txt','written'),file('My draft.txt','hidden'),file('Music.wav','sample'),file('Sky.mp4','sky')]
const pref={...emptyPolicy(),rules:[{match:'token',value:'draft'}],dedupe:true}

test('a request has no hidden names or bytes, and no proposal can override a protected item',async()=>{
  const e=await readSources(sources())
  const {policy}=await filePolicy(e,pref)
  const req=request(policy)
  assert.equal(req.cases.length,3)
  assert.doesNotMatch(JSON.stringify(req),/My draft|Sky\.mp4|written|hidden|sample/)
  const proposal=propose(req)
  const cases=[
    {...proposal,approve:true},
    {...proposal,basis:'stale'},
    {...proposal,choices:proposal.choices.slice(1)},
    {...proposal,choices:[...proposal.choices,proposal.choices[0]]},
    {...proposal,choices:proposal.choices.map((c,i)=>i?c:proposal.choices[1])},
    {...proposal,choices:proposal.choices.map((c,i)=>i?c:{id:'F003',value:'Images'})},
    {...proposal,choices:proposal.choices.map((c,i)=>i?c:{...c,value:'../hidden'})},
    {...proposal,choices:proposal.choices.map((c,i)=>i?c:{...c,extra:'ignored?'})}
  ]
  for(const packet of cases)assert.throws(()=>review(policy,packet))
  assert.throws(()=>decide(review(policy),'F003','Film'))
  assert.throws(()=>{policy.cases[0].expected='Omit'})
})
test('the approver sees exact disagreements even if the agent reorders its answer',async()=>{
  const e=await readSources(sources())
  const {policy}=await filePolicy(e,pref)
  const proposal=propose(request(policy),r=>r.expected==='Film'?'Images':r.expected)
  proposal.choices.reverse()
  let v=review(policy,proposal)
  assert.equal(pending(v).length,1)
  await assert.rejects(prepare(v),/differing/)
  v=decide(v,'F001','Images')
  const a=await prepare(v)
  const local=await prepare(review(policy))
  assert.notEqual(a.effect,local.effect)
  const out=await materialize(e,pref,a)
  const paths=out.receipt.files.map(f=>f.path)
  assert.deepEqual(paths,inventory(e,v).filter(f=>f.path).map(f=>f.path))
  assert.deepEqual(paths,['Images/001 - Moon.mp4','Sound/002 - Music.wav','Writing/004 - Reel.txt'])
  assert.equal(await digest(await out.blob.arrayBuffer()),out.receipt.sha256)
  const again=await materialize(await readSources(sources().reverse()),pref,a)
  assert.deepEqual(again.receipt,out.receipt)
  assert.doesNotMatch(await out.blob.text(),/hidden|My draft|Sky\.mp4/)
  // Equal-length edit after preview, and a forged changed target, both fail.
  e[0].bytes[0]=0
  await assert.rejects(materialize(e,pref,a),/bytes changed/)
  await assert.rejects(validatePlan(policy,{...a,effect:local.effect}))
  const changed=await readSources([...sources().slice(0,2),file('My draft.txt','edited'),...sources().slice(3)])
  await assert.rejects(materialize(changed,pref,a))
  await assert.rejects(materialize(await readSources(sources()),emptyPolicy(),a))
})
test('the same review protocol covers an independent domain, and binds the adapter',async()=>{
  const snapshot=await digest('example')
  const input=[{id:'scene.1',label:'Night',expected:'dim',allowed:['dim','bright']},{id:'scene.2',label:'Locked',expected:'off',allowed:['off']}]
  const contractA=await contract('stage.1',snapshot,input),contractB=await contract('slide.1',snapshot,input)
  const foreign=propose(request(contractA),()=> 'bright')
  assert.throws(()=>review(contractB,foreign))
  const decision=await prepare(decide(review(contractA,foreign),'scene.1','bright'))
  assert.deepEqual(decision.choices.map(r=>r.value),['bright','off'])
  assert.equal((await validatePlan(contractA,decision)).effect,decision.effect)
  assert.deepEqual(request(contractA).cases.map(r=>r.label),['Night'])
})
test('rule candidates are explicit and do not overmatch substrings',async()=>{
  const records=await readSources(sources())
  const rule=explanations(records,'F003').find(r=>r.rule.value==='draft')
  assert.equal(matches(rule.rule,'my-DRAFT_2.json'),true)
  assert.equal(matches(rule.rule,'drafting.docx'),false)
  assert.equal(matches(rule.rule,'final.txt'),false)
  assert.deepEqual(rule.covered,['F003'])
  assert.throws(()=>explanations(records,'F999'))
})
test('bounded inputs, unusual names, empty files, duplicate spelling and CRC',async()=>{
  assert.equal(crc32(utf8('123456789')),0xcbf43926)
  for(const invalid of ['../movie.mp4','..','.private','report.txt ','dir/x','a\\b','NUL.txt','COM1','night\u202efile','blue:night','\0x'])assert.throws(()=>filename(invalid))
  assert.equal(filename('月と波.txt'),'月と波.txt')
  await assert.rejects(readSources([]))
  await assert.rejects(readSources([{name:'test.mp4',size:130*1024**2}]))
  await assert.rejects(readSources([file('a.jpg','one'),file('A.jpg','two')]))
  const files=await readSources([file('NOTES.md',''),file('run.command','skip')])
  const {policy}=await filePolicy(files)
  assert.deepEqual(request(policy).cases.map(r=>r.id),['F001'])
})
