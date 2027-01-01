// An optional copy of one observed control at the top level. No label
// invents a new action and an ordinary navigation path is never removed.
import {controlLimits,controlWords} from './controls.js'
import {insist} from './rewrite.js'

const format='one-button.quick/1'
export const historySize=8
const key=words=>words?.join(' ')||''
const same=(a,b)=>!!a&&!!b&&key(a)===key(b)
// Preserve a punctuation distinction such as “Delete…” versus “Delete”
// without retaining the original string. A mark cannot be a subject.
const signs=s=>/^[\p{P}\p{Sm}]+$/u.test(s)
const punctuation=words=>signs(words.at(-1))?words.at(-1):''
const lexical=words=>punctuation(words)?words.slice(0,-1):words
export function quickTokens(label){
  const words=controlWords(label)
  if(!words)return null
  const marks=label.normalize('NFKC').toLowerCase().replace(/[\p{L}\p{M}\p{N}\s·]/gu,'')
  if(!marks)return words
  if(marks.length>24||!signs(marks)||key(words).length+marks.length+1>controlLimits.length)return null
  return Object.freeze([...words,marks])
}
function canonical(rows){
  insist(Array.isArray(rows)&&rows.length<=historySize,'Use up to eight recent choices.')
  return Object.freeze(Array.from(rows,words=>{
    if(words===null)return null // a break, never an example
    insist(Array.isArray(words)&&words.length>0&&words.length<=controlLimits.terms+1&&
      words.every(t=>typeof t==='string'&&t.length<=controlLimits.length),'Check the choice.')
    const checked=quickTokens(key(words))
    insist(checked&&JSON.stringify(checked)===JSON.stringify(words),'Check these choice words.')
    return checked
  }))
}
export function quickText(rows){
  const choices=canonical(rows)
  return JSON.stringify({format,choices})
}
export function readQuick(raw){
  insist(typeof raw==='string'&&raw.length<10000,'Check the recent choices.')
  let data
  try{data=JSON.parse(raw)}catch{throw Error('Check the recent choices.')}
  insist(data?.format===format&&Object.keys(data).length===2&&Object.hasOwn(data,'choices'),'Check the recent choices.')
  return canonical(data.choices)
}
// null means off. A JSON string, including an empty history, means on.
// Call only after separate host consent and an approved, submitted control.
export function appendQuick(raw,label){
  if(raw===null)return null
  const old=readQuick(raw)
  return quickText([...old,quickTokens(label)].slice(-historySize))
}
export function forgetQuick(raw,index){
  const rows=readQuick(raw).slice()
  insist(Number.isInteger(index)&&rows[index],'This observation has changed.')
  // Never join A to C merely because B was erased.
  rows[index]=null
  return quickText(rows.some(Boolean)?rows:[])
}

export function projectChange(before,after,current){
  if(!before||!after||!current||same(before,current))return null
  if(punctuation(before)!==punctuation(current))return null
  const marks=punctuation(after)
  before=lexical(before);after=lexical(after);current=lexical(current)
  const remove=before.filter(w=>!after.includes(w))
  const add=after.filter(w=>!before.includes(w))
  if(!remove.length||remove.length===before.length||!add.length)return null
  if(!remove.every(w=>current.includes(w))||add.some(w=>current.includes(w)))return null
  const keep=current.filter(w=>!remove.includes(w))
  if(!keep.length)return null
  const result=[...keep,...add].sort()
  if(marks)result.push(marks)
  return {result,keep,remove,add}
}
export function currentIndex(labels){
  insist(Array.isArray(labels)&&labels.length<=controlLimits.labels,'Check the current list.')
  const lookup=new Map()
  for(const [i,label] of labels.entries()){
    const k=key(controlWords(label))
    if(k)lookup.set(k,lookup.has(k)?-1:i)
  }
  return words=>{
    const i=words?lookup.get(key(lexical(words)))??-1:-1
    return i>=0&&same(quickTokens(labels[i]),words)?i:-1
  }
}
// Each transition offers at most one vote. An exact continuation starts
// with two votes and doubles up to three times for a longer context.
// The returned mass is a ranking heuristic, not a calibrated probability.
export function evidence(rows,find){
  const last=rows.at(-1),votes=[]
  if(!last)return votes
  for(let j=0;j+1<rows.length;j++){
    const a=rows[j],b=rows[j+1]
    if(!a||!b)continue
    if(same(a,last)){
      const index=find(b)
      if(index<0)continue
      let depth=1
      while(depth<4&&j>=depth&&same(rows[j-depth],rows.at(-1-depth)))depth++
      votes.push({index,at:j,kind:'sequence',weight:2**depth,depth})
    }else{
      const change=projectChange(a,b,last)
      if(!change)continue
      const index=find(change.result)
      if(index>=0)votes.push({index,at:j,kind:'change',weight:1,change})
    }
  }
  return votes
}
// paths[i] is [ordinary first group, full milliseconds to select i].
// slots[j-1] is the cost of a shortcut *after* j ordinary groups. Use
// integer arithmetic with a fifth of mass reserved uniformly over all rows.
// Controls using a group at or after j wait one more step. Every control
// retains its old path. Candidates never displace the first group.
export function chooseSlot(paths,slots,step,votes,earliest=1){
  const n=paths.length
  const sane=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000
  insist(n>0&&n<=controlLimits.labels&&slots.length>0&&slots.length<=6&&slots.every(sane)&&sane(step)&&step>0&&
    paths.every(([i,t])=>Number.isInteger(i)&&i>=0&&i<slots.length&&sane(t)),'Check the menu schedule.')
  insist(Number.isInteger(earliest)&&earliest>=1&&earliest<=slots.length,'Check the protected part of this menu.')
  const points=Array(n).fill(0)
  let total=0
  for(const {index,weight} of votes){
    insist(Number.isInteger(index)&&index>=0&&index<n&&Number.isInteger(weight)&&weight>0&&weight<=64,'Check the supporting examples.')
    points[index]+=weight
    total+=weight
  }
  if(!total)return null
  insist(total<=1024,'Too many votes.')
  const scale=5*n*total
  const mass=points.map(v=>total+4*n*v)
  const branches=Array(slots.length).fill(0)
  paths.forEach(([g],i)=>{branches[g]+=mass[i]})
  let delayed=scale,best=null
  for(let k=0;k<slots.length;k++){
    delayed-=branches[k]
    if(k+1<earliest)continue
    for(let i=0;i<n;i++){
      if(!points[i])continue
      const [g,ms]=paths[i],saved=ms-slots[k]
      if(saved<=0)continue
      const net=mass[i]*(saved+(g>k?step:0))-step*delayed-500*scale
      if(net<=0)continue
      if(!best||net>best.net||net===best.net&&k+1>best.slot)best={index:i,slot:k+1,net,scale}
    }
  }
  return best
}
export function quickChoice(raw,labels,paths,slots,step,earliest=1){
  if(raw===null||labels.length===0)return null
  insist(labels.length===paths.length,'Check the current labels.')
  const history=readQuick(raw),votes=evidence(history,currentIndex(labels))
  const result=chooseSlot(paths,slots,step,votes,earliest)
  if(!result)return null
  const witness=votes.filter(e=>e.index===result.index).sort((a,b)=>b.weight-a.weight||b.at-a.at)[0]
  const pair=(witness.at+1)+' → '+(witness.at+2)
  const short=words=>{
    const s=[...words.join(' ')]
    return s.length<=30?s.join(''):s.slice(0,29).join('')+'…'
  }
  const change=witness.change
  const reason=change?'From '+pair+' · '+short(change.remove)+' → '+short(change.add)+' · keep '+short(change.keep):
    'After a similar sequence · choices '+pair
  return Object.freeze({index:result.index,slot:result.slot,reason,kind:witness.kind})
}
