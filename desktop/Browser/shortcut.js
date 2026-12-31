import {sections} from './surface.js'
import {quickChoice} from '../../protocol/quick.js'

// First-cycle position timing. The switch is assumed to respond 500 ms
// into a row. Use only the ordinary list tree, before any insertion.
export function pageSchedule(size,step=1600){
  const paths=Array(size)
  const price=i=>500+(i?650+i*step:0)
  const groups=sections(Array.from({length:size},(_,i)=>i))
  function visit(part,first,time){
    if(part.length===1)paths[part[0]]=[first,time]
    else sections(part).forEach((section,i)=>visit(section,first,time+price(i)))
  }
  groups.forEach((part,j)=>visit(part,j,price(j)))
  return {paths,slots:groups.map((_,i)=>price(i+1)),step}
}
export function pageChoice(raw,labels,step){
  if(raw===null||labels.length<=5)return null
  const {paths,slots}=pageSchedule(labels.length,step)
  return quickChoice(raw,labels,paths,slots,step)
}
