import {demonstrate,transfer} from '../protocol/exchange.js'
import {check,duration,realize,sameFrames} from './timing.js'
import {fps} from './reel.js'

export function budget(s){
  fps(s.media)
  const [n,d=1]=s.media.rate.split('/').map(Number)
  return {values:s.cut.map(duration),limits:s.spec.spans.slice(),rate:[n,d]}
}

// A timing transfer moves the two requested ranges. It can move other
// ranges in output time, but cannot secretly change their source frames.
export function fitTrade(session,values){
  const cut=realize(session.spec,values,session.cut)
  check(session.cut.every((c,i)=>duration(c)!==values[i]||sameFrames(c,cut[i])),
    'This transfer would change another shot’s frames.')
  return cut
}
export function readings(before,after){
  check(before&&before.media===after.media&&before.spec.target===after.spec.target,
    'First move time between two shots in one project.')
  const values=after.cut.map(duration)
  const result=demonstrate(budget(before),values)
  const cut=fitTrade(before,values)
  check(cut.every((c,i)=>sameFrames(c,after.cut[i])),
    'This example changes framing as well. Teach a change of length on its own.')
  return result
}
export function consequences(s,programs){
  return transfer(budget(s),programs,values=>{
    try{fitTrade(s,values);return true}catch{return false}
  })
}
export function byHand(s,i,j,n){
  const values=s.cut.map(duration)
  check(i!==j&&Number.isInteger(n)&&n>0&&values[i]>n&&values[j]>0)
  values[i]-=n;values[j]+=n
  return fitTrade(s,values)
}
export function allowance(s,i,j){
  if(i===j||!s.cut[i]||!s.cut[j]||duration(s.cut[j])===0)return 0
  let lo=0,hi=Math.min(duration(s.cut[i])-1,s.spec.spans[j]-duration(s.cut[j]))
  // Each affected boundary is affine in the transfer amount. Duration,
  // pin and crop feasibility intersect in an integer interval containing
  // zero. No arbitrary positive amounts can become feasible after a gap.
  while(hi>lo){
    const x=Math.ceil((lo+hi)/2)
    try{byHand(s,i,j,x);lo=x}catch{hi=x-1}
  }
  return lo
}
