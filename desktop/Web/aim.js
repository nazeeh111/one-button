// Same coordinate convention as Aim.swift. All times are milliseconds from
// the onset of motion on the corresponding pass. Arguments are never stored.
export const lead = 1000
export const tail = 2000

export function validBox(b) {
  return b && [b.x,b.y,b.w,b.h].every(Number.isSafeInteger)
    && Math.abs(b.x)<1e6 && Math.abs(b.y)<1e6 && b.w>0 && b.w<1e5 && b.h>0 && b.h<1e5
}

export function decode(b,duration,taps) {
  if(!validBox(b) || !Number.isInteger(duration) || duration<1 || duration>120000 ||
     !Array.isArray(taps) || taps.length!==3 || ![0,1,2].every(i=>Number.isSafeInteger(taps[i]) &&
       taps[i]>=-lead && taps[i]<=duration+tail))return null
  const [right,down,left]=taps
  const round=(n,width)=>Math.max(0,Math.min(width-1,Math.round(n*((width-1)/duration))))
  // The balanced sum corresponds to two copies of the unknown delay.
  return {x:b.x+round((duration+right-left)/2,b.w),
    y:b.y+round((2*down+duration-right-left)/2,b.h),
    delay:(right+left-duration)/2}
}
export function decodePairs(b,duration,taps) {
  if(!validBox(b)||!Number.isInteger(duration)||duration<1||duration>120000||
     !Array.isArray(taps)||taps.length!==4||![0,1,2,3].every(i=>Number.isSafeInteger(taps[i])&&
     taps[i]>=-lead&&taps[i]<=duration+tail))return null
  const [r,l,d,u]=taps
  const x=(4*duration+3*r-5*l+d+u)/8,y=(4*duration-r-l+5*d-3*u)/8
  const project=(v,n)=>Math.max(0,Math.min(n-1,Math.round(v*((n-1)/duration))))
  return {x:b.x+project(x,b.w),y:b.y+project(y,b.h),delay:r-x}
}
export function lineAt(b,duration,phase,elapsed,balanced=false) {
  if(balanced){
    const t=Math.max(0,Math.min(duration,elapsed))
    const v=(phase%2===0?t:duration-t)/duration
    return phase<2?b.x+Math.round(v*(b.w-1)):b.y+Math.round(v*(b.h-1))
  }
  const u=Math.max(0,Math.min(duration,elapsed))
  if(phase===1)return b.y+Math.round(u/duration*(b.h-1))
  return b.x+Math.round((phase===0 ? u:duration-u)/duration*(b.w-1))
}
export function smaller(b,at) {
  const w=Math.ceil(b.w/4),h=Math.ceil(b.h/4)
  return {x:Math.min(b.x+b.w-w,Math.max(b.x,at.x-Math.floor(w/2))),
    y:Math.min(b.y+b.h-h,Math.max(b.y,at.y-Math.floor(h/2))),w,h}
}
export function cells(b) {
  if(!validBox(b)||b.w*b.h===1)return []
  const cols=Math.min(3,b.w),rows=Math.min(3,b.h)
  const x=i=>Math.floor(i*b.w/cols),y=i=>Math.floor(i*b.h/rows)
  return Array.from({length:cols*rows},(_,i)=>{
    const r=Math.floor(i/cols),c=i%cols
    return {x:b.x+x(c),y:b.y+y(r),w:x(c+1)-x(c),h:y(r+1)-y(r)}
  })
}
