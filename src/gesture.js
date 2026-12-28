import { motion, maxPoints, clamp, mix } from './domain.js'

// A reusable bend is the departure from a straight trip between the endpoints.
// Components are measured in the screen-space direction of travel and across it.
// All points use the 9×9 editor grid. The underlying image is 16:9.
const units=[16,9]
const flat=([x,y])=>[x*units[0],y*units[1]]
function axes(points){
  const [x,y]=flat(points[0]),[u,v]=flat(points.at(-1))
  const norm=Math.hypot(u-x,v-y)
  return norm<1e-6?[1,0]:[(u-x)/norm,(v-y)/norm]
}
export function deviations(gesture){
  if(gesture.length<3)return []
  const [co,si]=axes(gesture)
  const a=gesture[0],b=gesture.at(-1)
  return gesture.map((p,i)=>{
    const t=i/(gesture.length-1)
    if(i===0||i===gesture.length-1)return [0,0]
    const [x,y]=flat([p[0]-mix(a[0],b[0],t),p[1]-mix(a[1],b[1],t)])
    return [co*x+si*y,-si*x+co*y]
  })
}
export const hasBend=points=>deviations(points).some(([x,y])=>Math.hypot(x,y)>.00001)

function sample(path,t) {
  if(t<=0)return path[0]
  if(t>=1)return path.at(-1)
  const f=t*(path.length-1),i=Math.floor(f)
  return path[i].map((x,k)=>mix(x,path[Math.min(i+1,path.length-1)][k],f-i))
}
function basePath(clip,kind){
  if(clip.path.length)return clip.path
  const base={...clip,curve:'Straight'}
  return Array.from({length:9},(_,i)=>{
    const t=i/8
    let [u,v]=motion(base,t)
    // Match the actual illustrated subject before zoom and panning.
    if(kind==='film'){
      if(clip.actor==='Sailboat')v=.83+.004*Math.sin(t*clip.seconds*2)
      if(clip.actor==='Red kite')v-=.058
      if(clip.actor==='Moon jelly')v-=.078
    }
    return [u*8,v*8]
  })
}
// Fit one common amplitude to the entire stroke. Independent clipping could
// erase the distinctive rhythm or flatten just one part of a new gesture.
export function bend(clip,gesture,kind='film'){
  const base=basePath(clip,kind)
  const source=deviations(gesture)
  if(!hasBend(gesture))return {path:clip.path,gain:0}
  const [co,si]=axes(base)
  const n=Math.min(maxPoints,Math.max(base.length,gesture.length))
  let gain=1
  const points=Array.from({length:n},(_,i)=>{
    const t=i/(n-1)
    const anchor=sample(base,t)
    const [a,b]=sample(source,t)
    const vector=[(a*co-b*si)/16,(a*si+b*co)/9]
    for(let j=0;j<2;j++){
      const d=vector[j]
      if(Math.abs(d)>1e-9)gain=Math.min(gain,(d>0?8-anchor[j]:-anchor[j])/d)
    }
    return {anchor,vector}
  })
  gain=clamp(gain)
  if(gain<1e-5)return {path:clip.path,gain:0}
  const path=points.map(({anchor,vector},i)=>anchor.map((x,k)=>{
    if(i===0||i===n-1)return x
    return clamp(Math.round((x+gain*vector[k])*10000)/10000,0,8)
  }))
  return {path,gain}
}
export function bendNote(gain){
  if(!gain)return 'No room for this gesture at the edge. Try moving the path inward.'
  if(gain<.9999)return 'Bend reduced to '+Math.max(1,Math.round(gain*100))+'% to fit the frame. Start and finish stay in place.'
  return 'Follows this shot’s route. Start and finish stay in place.'
}
