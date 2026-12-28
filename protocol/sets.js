// One supervision question labels one item. Exact predicates are supplied by
// the host, grouped by their effects on this collection, never by personal data.
import {check} from './review.js'

export function partitions(rows,rules,labels={}) {
  const unique=new Map()
  const known=new Set(rows.map(row=>row.id))
  check(Object.keys(labels).every(id=>known.has(id)&&typeof labels[id]==='boolean'),'Unexpected example.')
  for(const r of rules){
    const mask=rows.map((row,i)=>!!r.includes(row,i))
    if(!rows.every((row,i)=>!Object.hasOwn(labels,row.id)||labels[row.id]===mask[i]))continue
    const key=mask.map(Number).join('')
    if(!unique.has(key))unique.set(key,{mask,names:[],ids:[]})
    unique.get(key).names.push(r.name)
    unique.get(key).ids.push(r.id)
  }
  return [...unique.values()]
}
export function nextQuestion(rows,groups){
  if(groups.length<2)return null
  let best=null
  for(let i=0;i<rows.length;i++){
    const yes=groups.reduce((n,g)=>n+Number(g.mask[i]),0)
    const no=groups.length-yes
    if(!yes||!no)continue
    // Uniform prior over distinct outcome sets. Maximizing the smaller side
    // minimizes the worst remaining ambiguity after an error-free answer.
    const score=Math.min(yes,no)
    if(!best||score>best.score)best={id:rows[i].id,index:i,yes,no,score}
  }
  return best
}
export function resolveSet(rows,rules,labels) {
  const groups=partitions(rows,rules,labels)
  const q=nextQuestion(rows,groups)
  const subset=groups.length===1?rows.filter((r,i)=>groups[0].mask[i]):rows.filter(r=>labels[r.id])
  return {remaining:groups.length,question:q,selected:subset.map(r=>r.id),names:groups.length===1?groups[0].names:[],ids:groups.length===1?groups[0].ids:[]}
}
