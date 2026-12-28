// An authored stochastic curriculum about visual continuities and breaks.
// Each pair stands alone. Neither the demo storyboard nor human events are training rows.
import { modelFields, fields, makeClip, rng } from '../src/domain.js'
import { intentions } from '../src/net.js'

const cast=[
  [0,1,2,3,5],[1,3,0,4],[4,2,3,5],[5,2,3,6],[4,5,2,3],[6,0,1,5],[0,6,4,2],[3,1,4,2]
]
const doors=[[1,5,7],[0,3,5],[7,6,4],[1,4,0],[2,3,6],[6,0,1],[5,4,2],[0,1,2]]
const kin=[[2,4,7],[6,3,5],[0,4,5],[1,7,6],[2,6,0],[7,2,1],[1,3,4],[0,5,3]]
const reverse=[5,2,1,4,3,0]
const complement=[1,0,3,2,7,6,5,4]
const moves=[[0,1,2,3],[1,2,5],[0,3,4],[1,2,3],[0,3,4],[0,1,2],[0,3,4],[5]]
const lenses=[[1,3,5],[2,0,4],[5,1,0],[4,0,1],[3,0,2],[2,0,3]]
const skies=[[0,1,4],[2,1,4],[1,5,4],[3,2,4],[4,5,0],[3,4,0],[5,0,4],[1,2,4]]
export function pairs(count,seed) {
  const random=rng(seed)
  const roll=n=>Math.floor(random()*n)
  const any=a=>a[roll(a.length)]
  const prefer=a=>random()<.48?a[0]:any(a)
  const records=[]
  for(let i=0;i<count;i++) {
    const m=roll(3)
    const a=Object.fromEntries(modelFields.map(k=>[k,roll(fields[k].length)]))
    const b={...a}
    if(m===0){
      if(random()<.61)b.place=prefer(doors[a.place])
      if(random()<.28)b.actor=prefer(cast[b.place])
      if(random()<.44)b.palette=prefer(kin[a.palette])
      if(random()<.57)b.weather=prefer(skies[b.place])
      if(random()<.68)b.action=prefer(moves[b.actor])
      b.size=a.size<3?a.size+1:1
      b.light=random()<.65?a.light:any([1,2,3])
      b.lens=prefer(lenses[a.lens])
      b.seconds=random()<.51?a.seconds:any([2,3,4,5])
      b.curve=random()<.6?a.curve:any([0,1])
      b.cut=any([0,0,1])
    }else if(m===1){
      b.place=random()<.49?a.place:(a.place+4)%8
      b.actor=any(cast[b.place].filter(x=>x!==a.actor))
      b.palette=complement[a.palette]
      b.weather=[1,4,3,2,5,0][a.weather]
      b.action=reverse[a.action]
      b.size=a.size===2?any([0,4]):4-a.size
      b.light=a.light===2?any([0,4]):4-a.light
      b.lens=a.lens>2?0:5
      b.seconds=a.seconds>3?any([0,1,2]):any([4,5,6])
      b.curve=any([1,2,3])
      b.cut=any([0,0,0,2])
    }else{
      b.place=random()<.68?[6,4,5,2,1,3,0,6][a.place]:roll(8)
      b.actor=random()<.47?a.actor:prefer([6,5,0,2,4])
      b.palette=random()<.55?any(kin[a.palette]):roll(8)
      b.weather=any([5,5,3,0,2])
      b.action=any([3,4,0,3])
      b.size=any([0,3,4,4])
      b.light=any([1,3,4])
      b.lens=any([1,2,4,5])
      b.seconds=any([4,5,6,7,8])
      b.curve=any([0,4,4,2])
      b.cut=any([1,2,1])
    }
    // Imperfect continuity, matching cuts and occasional exceptions.
    for(const k of modelFields)if(random()<.066)b[k]=roll(fields[k].length)
    const materialize=o=>makeClip(Object.fromEntries(modelFields.map(k=>[k,fields[k][o[k]]])))
    records.push([materialize(a),intentions[m],materialize(b)])
  }
  return records
}
