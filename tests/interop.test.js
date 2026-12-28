import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {intro} from '../src/domain.js'
import {parseImport} from '../src/book.js'
import {examine} from '../host/filesystem.js'
import {batch,batchProposal,shotId} from '../protocol/timeline.js'
import {request,pending} from '../protocol/review.js'
import {emptyPolicy} from '../protocol/files.js'

const json=file=>JSON.parse(readFileSync(file,'utf8'))
test('the independent planner example can recommend alternate routing but cannot approve it',async()=>{
  const paths=readdirSync('fixtures/desk').sort().map(name=>join('fixtures/desk',name))
  const rules={...emptyPolicy(),dedupe:true,rules:[{match:'token',value:'draft'}]}
  const proposal=json('examples/proposal.json')
  const open=await examine(paths,{rules,proposal})
  assert.equal(open.plan,null)
  assert.deepEqual(open.request,json('examples/request.json'))
  const chosen=await examine(paths,{rules,proposal,answers:[['F001','Film']]})
  const preview=json('examples/preview.json')
  assert.equal(chosen.plan.effect,preview.effect)
  assert.deepEqual(chosen.items,preview.items)
})
test('the same example works on a timeline without access to its contents',async()=>{
  const {word}=parseImport(readFileSync('demo/swell.move.json','utf8'))
  const project=intro()
  const job=await batch(project,word,[],project.clips.map((_,i)=>shotId(i)))
  const req=request(job.compared.policy)
  assert.deepEqual(req,json('examples/timeline.request.json'))
  const reply=batchProposal(job,json('examples/timeline.proposal.json'))
  assert.deepEqual(pending(reply.compared).map(row=>row.id),['S002','S004','S006'])
  assert.doesNotMatch(JSON.stringify(req),/When the Sea|caption|Swell/)
})
