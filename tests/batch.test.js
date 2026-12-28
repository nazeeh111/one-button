import {test} from 'node:test'
import assert from 'node:assert/strict'
import {intro,copy,makeClip,same,validProject} from '../src/domain.js'
import {Book} from '../src/book.js'
import {Editor} from '../src/editor.js'
import {scopeRules,scopeLesson,shotId,batch,changeBatch,batchProposal,finalBatch,commitBatch,playback} from '../protocol/timeline.js'
import {review,request,propose} from '../protocol/review.js'
const wave={name:'Swell',ops:[{key:'light',how:'step',value:1},{key:'palette',how:'set',value:'Ember'}]}
const all=project=>project.clips.map((c,i)=>shotId(i))
test('all patterns over every starter-film anchor can be identified with consistent answers',()=>{
  const p=intro()
  for(const [n,anchor] of p.clips.entries()){
    for(const rule of scopeRules(anchor,n,p.kind)){
      const cells=p.clips.map((clip,i)=>({i,clip,id:shotId(i)}))
      const truth=cells.filter(rule.includes).map(c=>c.id)
      const answers={}
      let v=scopeLesson(p,n,answers)
      while(v.question){
        const prior=v.remaining
        answers[v.question.id]=truth.includes(v.question.id)
        v=scopeLesson(p,n,answers)
        assert.ok(v.remaining>0&&v.remaining<prior)
      }
      assert.deepEqual(v.selected,truth)
    }
  }
})
test('planner cannot add positions, edit text, supply unknown values or commit a stale proposal',async()=>{
  const b=new Book()
  b.s.locks=['palette']
  b.project.clips[0].caption='Never copy this sentence'
  const before=copy(b.s)
  const job=await batch(b.project,wave,b.s.locks,['S001','S005'])
  const req=request(job.compared.policy)
  assert.equal(req.cases.length,2)
  assert.ok(!JSON.stringify(req).includes('Never copy'))
  const alt=propose(req,r=>r.id==='S001'?'Keep':'Use')
  const tampered=copy(alt)
  tampered.choices[0].id='S002'
  assert.throws(()=>batchProposal(job,tampered))
  const pending=batchProposal(job,alt)
  await assert.rejects(finalBatch(pending))
  const resolved=changeBatch(pending,'S001','Keep')
  const plan=await finalBatch(resolved)
  await assert.rejects(commitBatch(b,job,plan),/changed/)
  assert.deepEqual(b.s,before)
  const result=await commitBatch(b,resolved,plan)
  assert.deepEqual(result.affected,[{id:'S005',fields:['light']}])
  assert.deepEqual(b.project,playback(resolved))
  assert.equal(b.clip.caption,'Never copy this sentence')
  assert.equal(b.undoList.length,1)
  b.undo()
  assert.deepEqual(b.s,before)
  b.s.locks=[]
  await assert.rejects(commitBatch(b,resolved,plan))
})
test('cancel before completion and editing another field both leave the rest untouched',async()=>{
  const b=new Book(),before=copy(b.s)
  const j=await batch(b.project,wave,[],all(b.project))
  const p=await finalBatch(j)
  await assert.rejects(commitBatch(b,j,p,()=>false),/cancelled/)
  assert.deepEqual(b.s,before)
  b.edit({...b.clip,seconds:10},'changed')
  await assert.rejects(commitBatch(b,j,p))
  assert.equal(b.clip.seconds,10)
  assert.equal(b.undoList.length,1)
})
test('a manual exclusion survives a review and undo restores the complete timeline',async()=>{
  const b=new Book(),before=copy(b.s)
  const job=changeBatch(await batch(b.project,wave,[],all(b.project)),'S003','Keep')
  const plan=await finalBatch(job)
  const output=await commitBatch(b,job,plan)
  assert.ok(output.affected.length>=5)
  assert.deepEqual(b.project.clips[2],before.projects[0].clips[2])
  b.undo()
  assert.deepEqual(b.s,before)
})
test('a switch-only montage can be reviewed, applied and undone',async()=>{
  const b=new Book()
  b.storeWord(wave.name,wave.ops)
  const initial=copy(b.s)
  let task
  const e=new Editor(b,(key,payload)=>{
    assert.equal(key,'desk-work')
    task=payload.task(()=>true).then(payload.next)
  })
  for(const id of ['quick','scope','match','confirm','commit']){
    e.run(id)
    if(task){await task;task=null}
  }
  assert.deepEqual(e.batchReceipt.affected.map(x=>x.id),['S001','S004','S005','S007'])
  assert.equal(e.route.id,'home')
  e.run('undo')
  assert.deepEqual(b.s,initial)
})
