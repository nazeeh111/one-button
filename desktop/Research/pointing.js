// Independent replay of SWEEP-PLAN.md. Includes the public browser decoder.
import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {decode,decodePairs,lead,tail} from '../Web/aim.js'
const balanced=process.argv.includes('--paired')
const rows=readFileSync(new URL(balanced?'./paired.csv':'./pointing.csv',import.meta.url),'utf8').trimEnd().split('\n')
const header='delay,noise,profile,method,trials,rejected,exact,within4,within16,within32,error_sum,p95,presses,ms'
assert.equal(rows.shift(),header)
const b={x:0,y:0,w:1512,h:982}, duration=4800, trials=2048
let seed=571240
function rng(){
  seed=seed+0x6D2B79F5|0
  let t=Math.imul(seed^seed>>>15,1|seed)
  t^=t+Math.imul(t^t>>>7,61|t)
  return ((t^t>>>14)>>>0) / (2**32)
}
const methods=balanced?['balanced']:['direct','calibrated','fixed','opposite','pairs']
const profiles=['steady','shift','drift','miss']
function measure(offset,noise,profile){
  const data=[]
  for(let i=0;i<trials;i++){
    const x=Math.floor(b.w*rng()),y=Math.floor(b.h*rng())
    const delta=rng()*400-200,lost=Math.floor(4*rng())
    const hx=x*duration/(b.w-1),hy=y*duration/(b.h-1)
    const delay=i=>offset+(profile==='shift'?delta:profile==='drift'?i*80:0)
    const taps=(balanced?[hx,duration-hx,hy,duration-hy]:[hx,hy,duration-hx,duration-hy]).map((crossing,j)=>
      Math.round(crossing+delay(j)+(2*rng()-1)*noise))
    data.push({taps,x,y,miss:profile==='miss'?lost:4})
  }
  return data
}
function compare(method,stimuli,offset,profile){
  const k=method==='opposite'?3:method==='pairs'||balanced?4:2
  let ms=0,presses=0
  const misses=[]
  for(const {taps,x,y,miss} of stimuli){
    presses+=Math.min(k,miss)
    ms+=taps.slice(0,Math.min(k,miss)).reduce((a,v)=>a+lead+v,0)
    if(miss<k){ms+=lead+duration+tail;continue}
    let point
    if(balanced)point=decodePairs(b,duration,taps)
    else if(k===3)point=decode(b,duration,taps.slice(0,3))
    else{
      const off=method==='fixed'?250:method==='direct'?0:offset
      const px=k===4?(taps[0]-taps[2]+duration)/2:taps[0]-off
      const py=k===4?(taps[1]-taps[3]+duration)/2:taps[1]-off-(method==='calibrated'&&profile==='drift'?80:0)
      const scale=(t,n)=>Math.min(n-1,Math.max(0,Math.round(t*((n-1)/duration))))
      point={x:scale(px,b.w),y:scale(py,b.h)}
    }
    misses.push(Math.max(Math.abs(x-point.x),Math.abs(y-point.y)))
  }
  misses.sort((a,b)=>a-b)
  const hits=[0,4,16,32].map(limit=>misses.filter(v=>v<=limit).length)
  return [trials,trials-misses.length,...hits,misses.reduce((a,v)=>a+v,0),
    misses[Math.ceil(0.95*misses.length)-1]??'',presses,ms]
}
const output=[]
for(const delay of [0,250,500])for(const noise of [0,30,100,250])for(const profile of profiles){
  const targets=measure(delay,noise,profile)
  for(const method of methods) {
    const values=compare(method,targets,delay,profile)
    const row=[delay,noise,profile,method,...values]
    assert.equal(rows.shift(),row.join(','))
    output.push({delay,noise,profile,method,hits:values[4],ms:values.at(-1)})
  }
}
assert.equal(rows.length,0)
console.log('Verified every row for 98,304 shared targets across 48 conditions.')
for(const profile of profiles)for(const noise of [0,30,100,250]){
  const lines=methods.map(method=>{
    const subset=output.filter(r=>r.method===method && r.profile===profile && r.noise===noise)
    const n=trials*subset.length
    return (100*subset.reduce((a,r)=>a+r.hits,0)/n).toFixed(1)+'%'
  })
  console.log(profile,noise,lines.join('  '))
}
