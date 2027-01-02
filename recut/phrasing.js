import {sum,integer,check,shape,limits,plan,validCut,duration,realize} from './timing.js'

// A lesson contains only relative durations. No shot names, media paths,
// pin contents, source geometry, project identifier or input timestamps.
export function weights(beats){
  check(Array.isArray(beats)&&integer(beats.length,1,limits.shots)&&
    Array.from(beats).every(x=>integer(x,1,limits.frames)),'Each beat needs a positive integer weight.')
  const gcd=(a,b)=>b?gcd(b,a%b):a
  const divisor=beats.reduce(gcd)
  return beats.map(d=>d/divisor)
}
export function teach(spans,cut){
  validCut(spans,cut)
  return weights(cut.map(duration).filter(Boolean))
}
export function saveLesson(beats){
  return JSON.stringify({format:'one-button-rhythm-1',beats:weights(beats)})+'\n'
}
export function loadLesson(text){
  check(typeof text==='string'&&text.length<4096,'Check this rhythm file.')
  const data=JSON.parse(text)
  check(shape(data,['format','beats'])&&data.format==='one-button-rhythm-1','Choose a rhythm file.')
  return weights(data.beats)
}

// Stretch maps cumulative emphasis, not wall-clock time. Intersections are
// evaluated on the common integer grid. Repeating uses the unscaled phrase.
export function phrase(beats,n,mode='stretch'){
  const b=weights(beats),m=b.length
  check(integer(n,1,limits.shots)&&['stretch','repeat','reverse'].includes(mode))
  if(mode==='reverse')b.reverse()
  if(mode==='repeat')return Array.from({length:n},(_,i)=>b[i%m])
  return weightsSafe(Array.from({length:n},(_,i)=>sum(b.map((d,j)=>
    d*Math.max(0,Math.min((i+1)*m,(j+1)*n)-Math.max(i*m,j*n))))))
}
function weightsSafe(a){
  const gcd=(x,y)=>y?gcd(y,x%y):x
  const g=a.reduce(gcd)
  return a.map(x=>x/g)
}
export function suggest(spec,beats,mode='stretch',framing=null){
  const skip=new Set(spec.rules.filter(r=>r.kind==='skip').map(r=>r.i))
  const count=spec.spans.length-skip.size
  check(count>0,'Keep at least one shot.')
  const p=phrase(beats,count,mode),total=sum(p)
  let prev=0,mass=0,k=0
  const ideal=spec.spans.map((m,i)=>{
    if(skip.has(i))return 0
    mass+=p[k++]
    const t=Math.round(mass*spec.target/total)
    const d=Math.min(m,t-prev)
    prev=t
    return d
  })
  const proposal=plan(spec,{ideal})
  return framing&&proposal?realize(spec,proposal.map(duration),framing,true):proposal
}
