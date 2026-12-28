import { SwitchScan } from '../src/scan.js'
import { defaults } from '../src/book.js'
import { rng } from '../src/domain.js'
import assert from 'node:assert/strict'

// Hypothetical engineering stress tests, not estimates of anyone's motor response.
export const profiles={
  steady:{meanMs:380,sdMs:110,skip:0.015,drift:0},
  variable:{meanMs:870,sdMs:390,skip:0.08,drift:0},
  slowing:{meanMs:500,sdMs:240,skip:0.05,drift:1100}
}
export const rates=[800,1600,3000]
export function stress(trace,profile,step,seed) {
  const scan=new SwitchScan({...defaults(),step})
  const result={choices:trace.length,wrong:0,milliseconds:0,missed:0,wakes:0,bounces:0,extraSelections:0}
  const rand=rng(seed)
  let now=0
  // The trace contains the demands of the ideal plan. Later demands remain
  // conditional on having arrived at that screen, even after a measured error.
  for(const [j,choice] of trace.entries()){
    const {slot,count}=choice
    if(scan.running)scan.open(count,now)
    else{assert.equal(scan.pulse(now,count).type,'start');result.wakes++}
    const progress=j/Math.max(1,trace.length-1)
    for(let opportunities=0;;opportunities++){
      if(opportunities>200)throw Error('Response model failed to terminate')
      if(!scan.running){
        now+=1000
        assert.equal(scan.pulse(now,count).type,'start')
        result.wakes++
        continue
      }
      if(scan.index!==slot||rand()<profile.skip){
        if(scan.index===slot)result.missed++
        now=scan.until
        scan.tick(now)
        continue
      }
      const noise=Math.sqrt(-2*Math.log(Math.max(1e-7,rand())))*Math.cos(2*Math.PI*rand())
      const lag=Math.max(80,profile.meanMs+profile.sdMs*noise+profile.drift*progress)
      const press=now+lag
      while(scan.running&&scan.until<=press)scan.tick(scan.until)
      now=press
      const r=scan.pulse(now,count)
      if(r.type==='ignored') {
        result.missed++
        // A contact suppressed by the guard can retry on the next sweep.
        now=scan.until
        scan.tick(now)
        continue
      }
      if(r.type==='start'){result.wakes++;continue}
      if(r.index!==slot)result.wrong++
      if(rand()<.18){
        result.bounces++
        const bounce=scan.pulse(now+55,count)
        if(bounce.type==='pick')result.extraSelections++
      }
      break
    }
  }
  result.milliseconds=Math.round(now)
  return result
}
export function updateTotals(stats,trace,seed,policy){
  for(const [label,profile] of Object.entries(profiles)){
    for(const step of rates){
      const k=label+'-'+step+'-'+policy
      const sum=stats[k]??={label,step,policy}
      const data=stress(trace,profile,step,seed)
      for(const [key,n] of Object.entries(data))sum[key]=(sum[key]||0)+n
    }
  }
}
