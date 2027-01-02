// Trials against the production SDK. The personal policy sees only public
// constraints and the lesson. The judge gets one question at a time. It
// never informs a policy whether an individual answer was a prediction hit.
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'
import {performance} from 'node:perf_hooks'
import {dialogue} from '../dialogue.js'
import {suggest} from '../phrasing.js'
import {feasible,plan,duration,realize,satisfies,conflict,protectTime} from '../timing.js'

function judge(secret){
  return Object.freeze({
    answer:(i,bins)=>{
      const value=secret[i]
      const pick=bins.findIndex(([l,h])=>l<=value&&value<=h)
      assert.ok(pick>=0)
      return pick
    },
    same:ds=>ds.every((v,i)=>v===secret[i]),
    check:ds=>assert.deepEqual(ds,secret)
  })
}
const elapsed=[],pricedMs=[]
function priceTree(spec,idea,oracle,clock){
  const start=performance.now(),t=dialogue(spec,idea,{clock})
  let q=t.query()
  const trace=[]
  while(!q.done){
    const choice=oracle.answer(q.i,q.bins)
    trace.push([q.i,q.bins,choice])
    q=t.answer(choice,q.serial)
    assert.ok(trace.length<512)
  }
  oracle.check(q.ds)
  const edit=t.witness()
  assert.ok(satisfies(spec,edit))
  oracle.check(edit.map(duration))
  if(idea)pricedMs.push(performance.now()-start)
  return trace
}
function useTree(spec,idea,oracle,balanced=false){
  const start=performance.now()
  const t=dialogue(spec,idea,{balanced})
  let q=t.query()
  const trace=[]
  while(!q.done){
    const {i,edge,first,low,high,serial}=q
    const bins=[[low,edge],[edge+1,high]]
    const which=oracle.answer(i,bins)
    trace.push([i,edge,first,which])
    const prior=q.remaining
    q=t.answer(which,serial)
    if(prior!==null)assert.ok(q.remaining<prior)
    assert.ok(trace.length<512)
  }
  oracle.check(q.ds)
  const edit=t.witness()
  assert.ok(satisfies(spec,edit))
  oracle.check(edit.map(duration))
  if(idea)elapsed.push(performance.now()-start)
  return {trace,total:t.total?.toString()??null}
}

// Strong menu baselines. Split each still-feasible range into k nearly
// equal contiguous bins. Optionally scan in order of proximity to a learned
// duration. As in the SDK, a forced duration costs no answer.
function menu(spec,idea,k,oracle){
  const r=feasible(spec),ds=[],path=[]
  let t=0
  for(let i=0;i<spec.spans.length;i++){
    const s=r.slots[i],b=r.edges[i+1],p=idea?duration(idea[i]):null
    let lo=Math.max(s.lo,b.lo-t),hi=Math.min(s.hi,b.hi-t)
    while(lo<hi){
      const width=hi-lo+1,groups=Math.min(width,k)
      const point=j=>lo+Math.ceil(j*width/groups)
      const bins=Array.from({length:groups},(_,j)=>[point(j),point(j+1)-1])
      const distance=([a,z])=>Math.max(0,a-p,p-z)
      if(idea)bins.sort((a,b)=>distance(a)-distance(b))
      const index=oracle.answer(i,bins)
      path.push(index)
      const next=bins[index]
      lo=next[0];hi=next[1]
    }
    ds.push(lo);t+=lo
  }
  oracle.check(ds)
  const edit=realize(spec,ds)
  assert.ok(satisfies(spec,edit))
  return path.join('')
}
function timing(spec,lesson,oracle){
  const proposal=suggest(spec,lesson)
  const open=useTree(spec,null,oracle)
  const binary=useTree(spec,null,oracle,true)
  const weighted=useTree(spec,proposal,oracle)
  assert.equal(open.total,weighted.total)
  const scans={}
  for(const k of [2,3,4,5,6]){
    scans['even'+k]=menu(spec,null,k,oracle)
    scans['hint'+k]=menu(spec,proposal,k,oracle)
  }
  assert.equal(scans.even2,binary.trace.map(x=>x[3]).join(''))
  const priced=priceTree(spec,proposal,oracle,{}),plain=priceTree(spec,null,oracle,{})
  return {priced,plain,idea:proposal.map(duration),hit:oracle.same(proposal.map(duration)),total:open.total,
    uniform:open.trace,personal:weighted.trace,binary:binary.trace,...scans}
}
function repair(spec,old){
  const start=performance.now()
  const saved=plan(spec,{reference:old})
  const ms=performance.now()-start
  if(!saved)return {conflict:conflict(spec)}
  const close=plan(spec,{ideal:old.map(duration)})
  const reset=plan(spec)
  const result={saved,pace:protectTime(spec,old,24).cut,close:realize(spec,close.map(duration),old),reset:realize(spec,reset.map(duration),old)}
  for(const edit of Object.values(result))assert.ok(satisfies(spec,edit))
  repairs.push(ms)
  return result
}
const repairs=[]
let tasks=0
for await(const line of createInterface({input:process.stdin})){
  const {task,family,spec,case:index,secret,lesson,old}=JSON.parse(line)
  const data=task==='repair'?repair(spec,old):timing(spec,lesson,judge(secret))
  console.log(JSON.stringify({task,family,case:index,...data}))
  tasks++
}
const sample=values=>{
  values.sort((a,b)=>a-b)
  return [values.length,values[values.length>>1],values[Math.floor(values.length*.95)],values.at(-1)]
}
console.error(JSON.stringify({tasks,node:process.version,arch:process.arch,platform:process.platform,
  timingMs:sample(elapsed),pricedMs:sample(pricedMs),feasibleRepairMs:sample(repairs)}))
