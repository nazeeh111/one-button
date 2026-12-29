import { validRhythm } from '../protocol/rhythm.js'
import { validScope } from './patterns.js'
import { bend, hasBend } from './gesture.js'
import { fields, fieldNames, figureStyles, clipKeys, shared, clamp, validValue, tell, copy, same, makeClip } from './domain.js'

// A small total language. Programs contain data only. They cannot run arbitrary code.
const scales=['size','seconds','light']
const pairs={
  action:['Stay','Cross left','Cross right','Dive','Rise','Float'],
  lens:['Close','Pull out','Push in','Pan right','Pan left','Wide'],
  curve:['Straight','Flow','Steps','Linger','Rush'],
  cut:['Dissolve','Cut','Fade through black']
}
export const learnable=clipKeys.filter(k=>k!=='caption')
export const maxOps=48
export function invert(k,v){
  const labels=fields[k]
  return (pairs[k]||[...labels].reverse())[labels.indexOf(v)]
}
export function legal(op) {
  if(!op||typeof op!=='object'||!learnable.includes(op.key))return false
  const {how,key,value}=op
  switch(how) {
    case 'redraw':return key==='ink'&&validValue('ink',{style:'Wings',points:value})
    case 'restyle':return key==='ink'&&figureStyles.includes(value)
    case 'erase':return key==='ink'&&value===undefined
    case 'set':return validValue(key,value)
    case 'bend':return key==='path'&&validValue('path',value)&&hasBend(value)
    case 'step':return scales.includes(key)&&Number.isInteger(value)&&Math.abs(value)<fields[key].length&&value!==0
    case 'invert':return scales.includes(key)||Object.hasOwn(pairs,key)
    case 'reflect':
    case 'upend':
    case 'rewind':return key==='path'
    default:return false
  }
}
export function validWord(w) {
  return !!w&&typeof w.name==='string'&&w.name.trim().length>0&&w.name.length<=36&&Array.isArray(w.ops)&&w.ops.length>0&&w.ops.length<=maxOps&&w.ops.every(legal)&&(w.scope===undefined||validScope(w.scope))&&
    (w.rhythm===undefined||validRhythm(w.rhythm))
}
export function interpret(op,current){
  const {key,how,value}=op
  const items=fields[key]
  switch(how) {
    case 'redraw':return current?{style:current.style,points:copy(value)}:undefined
    case 'restyle':return current?{style:value,points:copy(current.points)}:undefined
    case 'erase':return undefined
    case 'set':return copy(value)
    case 'step':return items[clamp(items.indexOf(current)+value,0,items.length-1)]
    case 'invert':return invert(key,current)
    case 'reflect':return current.map(([x,y])=>[8-x,y])
    case 'upend':return current.map(([x,y])=>[x,8-y])
    case 'rewind':return [...current].reverse()
    default:throw new Error('Unknown operation')
  }
}
export function explain(op) {
  const {key,how,value}=op
  const name=fieldNames[key]
  if(how==='bend')return 'Add a bend · '+value.length+' points'
  if(how==='redraw')return 'Use my line, keep each form'
  if(how==='restyle')return 'Keep each line, turn it into '+value
  if(how==='erase')return 'Remove handmade figure'
  if(how==='set')return name+' → '+tell({[key]:value},key)
  if(how==='step')return name+' '+(value>0?'up ':'down ')+Math.abs(value)+' step'+(Math.abs(value)===1?'':'s')
  if(how==='invert')return 'Reverse '+name.toLowerCase()
  return {reflect:'Reflect path left to right',upend:'Reflect path top to bottom',rewind:'Run path backwards'}[how]
}
export function describeWord(word) {
  return word.ops.map(explain).join(' · ')
}
export function applyWord(word,clip,kind='film',locks=[]) {
  const result=copy(clip), skipped=[],gains=[]
  for(const op of word.ops){
    if(locks.includes(op.key)||(kind==='message'&&!shared.includes(op.key))){
      skipped.push(op.key)
      continue
    }
    if(op.how==='bend'){
      const {path,gain}=bend(result,op.value,kind)
      gains.push(gain)
      result.path=path
    }else if((op.how==='redraw'||op.how==='restyle')&&!result.ink)continue
    else if(op.how==='erase')delete result.ink
    else result[op.key]=interpret(op,result[op.key])
  }
  return {result,skipped:[...new Set(skipped)],gains}
}

// Enumerate a version space per changed field. The full version space is their
// Cartesian product. Factoring it avoids expanding combinations of independent edits.
function candidates(key,from,to) {
  if(key==='ink'&&to===undefined)return [{key,how:'erase'}]
  const ops=[{key,how:'set',value:copy(to)}]
  if(key==='ink'&&from)ops.push({key,how:'redraw',value:copy(to.points)},{key,how:'restyle',value:to.style})
  if(scales.includes(key)){
    const labels=fields[key]
    // A full-range clamped displacement is identical to a constant.
    const step=labels.indexOf(to)-labels.indexOf(from)
    if(Math.abs(step)<labels.length-1)ops.push({key,how:'step',value:step})
  }
  if(scales.includes(key)||Object.hasOwn(pairs,key))ops.push({key,how:'invert'})
  if(key==='path')for(const how of ['reflect','upend','rewind'])ops.push({key,how})
  return ops.filter(op=>same(interpret(op,from),to))
}
export function induce(from,to,keys=learnable){
  return keys.filter(k=>learnable.includes(k)&&!same(from[k],to[k])).map(k=>candidates(k,from[k],to[k]))
}
export function hypotheses(groups){
  return groups.length?groups.reduce((n,ops)=>n*ops.length,1):0
}
export function refine(groups,from,to,observed=null) {
  // A probe supplies evidence about only the queried field. Other differences
  // in the illustrated example are not evidence of a change of intent.
  return groups.map(ops=>!observed||ops[0]?.key===observed
    ? ops.filter(op=>same(interpret(op,from[op.key]),to[op.key]))
    : ops)
}
// The next example is chosen for maximal entropy of possible answers. Alternatives
// are equiprobable. The question changes one property, never the actual artwork.
export function probe(groups,context) {
  let best=null
  for(const ops of groups){
    if(ops.length<2)continue
    const key=ops[0].key
    const domain=key==='ink'?figureStyles.flatMap(style=>[
      {style,points:[[4,4],[3,4],[3,5],[3,6],[4,6]]},
      {style,points:[[3,3],[4,3],[4,2],[5,2],[5,3],[6,3],[6,4]]}
    ]):key==='path'?[[[1,1],[2,6],[6,3]],[[4,4],[1,1]],[],[[7,5],[6,4],[5,2]]]:fields[key]
    for(const value of domain){
      const outcomes=[]
      for(const op of ops){
        const result=interpret(op,value)
        let cell=outcomes.find(o=>same(o.result,result))
        if(!cell){cell={result,ops:[]};outcomes.push(cell)}
        cell.ops.push(op)
      }
      if(outcomes.length<2)continue
      const gain=outcomes.reduce((bits,row)=>{
        const p=row.ops.length/ops.length
        return bits-p*Math.log2(p)
      },0)
      if(!best||gain>best.gain){
        const start={...copy(context),[key]:value}
        best={key,start,gain,outcomes:outcomes.map(o=>({...o,end:{...start,[key]:o.result}}))}
      }
    }
  }
  return best
}
export function program(groups,exact=false) {
  if(!groups.length||groups.some(group=>!group.length))return null
  if(!exact&&groups.some(group=>group.length!==1))return null
  const chosen=groups.map(group=>exact?group.find(op=>op.how==='set')||group[0]:group[0])
  return copy(chosen)
}

// Repeated edit pairs can identify rules even when each example is ambiguous.
// Search only recent contiguous suffixes ending at the most recent kept edit.
export function discover(history) {
  const h=history.slice(-24)
  if(h.length<2)return null
  let best=null
  for(let depth=1;depth<=Math.min(5,Math.floor(h.length/2));depth++){
    const first=h.length-depth
    const recent=h.slice(first)
    if(recent.some((e,i)=>i>0&&!same(e.from,recent[i-1].to)))continue
    const from=recent[0].from,to=recent.at(-1).to
    const groups=induce(from,to)
    if(!groups.length)continue
    const keys=groups.map(g=>g[0].key)
    for(let end=first;end>0;end--){
      for(let len=1;len<=Math.min(end,5);len++){
        const past=h.slice(end-len,end)
        if(past.some((e,i)=>i>0&&!same(e.from,past[i-1].to)))continue
        const a=past[0].from,b=past.at(-1).to
        if(!same(keys,induce(a,b).map(g=>g[0].key)))continue
        const narrower=refine(groups,a,b)
        if(!narrower.every(s=>s.length))continue
        const score=keys.length*4+Number(hypotheses(narrower)<hypotheses(groups))
        if(!best||score>best.score)best={score,groups:narrower,from,to}
      }
    }
  }
  return best
}

// A demonstration trace never contains the director's message or caption.
export function example(from,to) {
  const clean=c=>makeClip({...copy(c),caption:''})
  return {from:clean(from),to:clean(to)}
}
export function compose(a,b) {
  const ops=[]
  for(const op of [...a.ops,...b.ops]){
    // Setting a field erases any dependence on earlier changes to that field.
    if(op.how==='set'||op.how==='erase'){
      for(let i=ops.length-1;i>=0;i--)if(ops[i].key===op.key)ops.splice(i,1)
    }
    ops.push(copy(op))
  }
  return ops
}
export function wordTitle(ops,index) {
  const title=ops.some(x=>x.key==='ink')?'Spirit':ops.some(x=>x.key==='path')?'Flight':ops.some(x=>x.key==='light')?'Light':ops.some(x=>x.key==='seconds')?'Beat':'Turn'
  return title+' '+(index+1)
}
