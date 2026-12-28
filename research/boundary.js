import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { SwitchScan } from '../src/scan.js'
import { defaults } from '../src/book.js'
import { rng } from '../src/domain.js'
import { profiles, rates } from './timing.js'

const traces=JSON.parse(readFileSync('research/results/trace.json','utf8'))
const seeds=16
const results=[]
// The same input index uses the same hypothetical delay under both policies,
// even if the previous index required additional verification.
function session(trace,step,boundary,profile,seed) {
  const prefs={...defaults(),step,boundary}
  const scan=new SwitchScan(prefs)
  const score={prompts:0,wrong:0,wakes:0,cancelled:0,unfinished:0,presses:0,choices:trace.length}
  let now=0
  function press(clarifying){
    score.presses++
    return scan.pulse(now,scan.size,{clarifying})
  }
  function pick(slot,count,clarify,random,progress) {
    scan.open(count,now,clarify)
    for(let attempt=0;attempt<100;attempt++){
      if(!scan.running){now+=1000;press(clarify);score.wakes++;continue}
      if(scan.index!==slot||random()<profile.skip){
        now=scan.until;scan.tick(now);continue
      }
      const noise=Math.sqrt(-2*Math.log(Math.max(1e-7,random())))*Math.cos(2*Math.PI*random())
      now+=Math.max(80,profile.meanMs+profile.drift*progress+profile.sdMs*noise)
      while(scan.running&&scan.until<=now)scan.tick(scan.until)
      const r=press(clarify)
      if(r.type==='start'){score.wakes++;continue}
      if(r.type==='ignored'){now=scan.until;scan.tick(now);continue}
      if(r.type==='pick'&&r.index===count-1){scan.pause();continue}
      return r
    }
    return null
  }
  for(const [j,row] of trace.entries()){
    const progress=j/(trace.length-1)
    const random=rng(seed*10007+j*41)
    const check=rng(seed*3659+j*101)
    let answered=false
    for(let i=0;i<8;i++){
      const p=pick(row.slot,row.count,false,random,progress)
      if(!p)break
      let result=p.index
      if(p.type==='clarify'){
        score.prompts++
        const pair=[p.previous,p.index]
        const target=pair.indexOf(row.slot)
        const q=pick(target<0?2:target,4,true,check,progress)
        if(!q)break
        assert.equal(q.type,'pick')
        if(q.index===2){score.cancelled++;continue}
        result=pair[q.index]
        if(result===row.count-1){scan.pause();continue}
      }
      score.wrong+=Number(result!==row.slot)
      answered=true
      break
    }
    score.unfinished+=Number(!answered)
  }
  return {...score,ms:Math.round(now)}
}
for(const [label,profile] of Object.entries(profiles))for(const step of rates)for(const boundary of [0,240]){
  const row={label,step,boundary}
  for(const [arm,trace] of Object.values(traces).entries())for(let n=0;n<seeds;n++){
    const s=session(trace,step,boundary,profile,700113+arm*seeds+n)
    for(const [k,v] of Object.entries(s))row[k]=(row[k]||0)+v
  }
  results.push(row)
}
const value=JSON.stringify({seeds,traceSet:'relative, seed 286311, four policies',results},null,2)+'\n'
const path='research/results/boundary.json'
if(process.argv.includes('--check'))assert.equal(value,readFileSync(path,'utf8'))
else writeFileSync(path,value)
console.table(results.map(({label,step,boundary,choices,wrong,presses,ms,unfinished})=>({label,step,boundary,choices,wrong,presses,seconds:Math.round(ms/1000),unfinished})))
