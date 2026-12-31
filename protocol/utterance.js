// A message is a row of literal spans, including the gaps. Only explicitly
// retained examples inform which spans may change together. No target,
// credentials, application command or permission belongs in an example.
import {insist,readable,range} from './rewrite.js'

export const wordLimits=Object.freeze({size:512,words:48,entries:12,examples:12,history:64,bytes:160000})
export const personalFormat='one-button.messages/1'
export const familyFormat='one-button.pattern/1'
const index=(k,n)=>Number.isSafeInteger(k)&&k>=0&&k<n
const keys=(o,list)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===list.length&&list.every(k=>Object.hasOwn(o,k))
export const plainWords=(s,cap=wordLimits.size,empty=false)=>typeof s==='string'&&s.length<=cap&&(empty||s.trim().length>0)&&
  (!s||readable(s)&&!/[\n\t\r]/.test(s))

export function spans(text){
  insist(plainWords(text),'Choose one short printable line.')
  const matches=[...text.matchAll(/[\p{L}\p{M}\p{N}_]+/gu)]
  if(!matches.length)return Object.freeze(['',text,''])
  const result=[]
  let start=0
  for(const [i,m] of matches.entries()){
    const j=m.index,rest=i===wordLimits.words-1&&matches.length>wordLimits.words
    const token=rest?text.slice(j):m[0]
    result.push(text.slice(start,j),token)
    start=j+token.length
    if(rest)break
  }
  result.push(text.slice(start))
  insist(result.join('')===text,'Message could not be split.')
  return Object.freeze(result)
}
export function validRow(row,width){
  return Array.isArray(row)&&row.length===width&&width>=3&&width<=wordLimits.words*2+1&&width%2===1&&
    range(width).every(i=>plainWords(row[i],wordLimits.size,true))&&plainWords(row.join(''))
}
export function family(rows){
  insist(Array.isArray(rows)&&rows.length>0&&rows.length<=wordLimits.examples,'Choose 1 to 12 personal examples.')
  const n=rows[0]?.length
  insist(range(rows.length).every(i=>validRow(rows[i],n))&&new Set(rows.map(r=>JSON.stringify(r))).size===rows.length,
    'Check the wording and example alignment.')
  return Object.freeze({format:familyFormat,rows:Object.freeze(rows.map(r=>Object.freeze([...r])))})
}
export function checkFamily(f){
  insist(keys(f,['format','rows'])&&f.format===familyFormat,'Unknown message format.')
  return family(f.rows)
}
export const startFamily=text=>family([spans(text)])
export function messages(families){
  insist(Array.isArray(families)&&families.length<=wordLimits.entries,'Store up to 12 message patterns.')
  const entries=range(families.length).map(i=>checkFamily(families[i]))
  const raw=JSON.stringify({format:personalFormat,entries})
  insist(raw.length<=wordLimits.bytes,'This message shelf is full.')
  return raw
}
export function readMessages(raw){
  insist(typeof raw==='string'&&raw.length<=wordLimits.bytes,'The message shelf is too large.')
  let value
  try{value=JSON.parse(raw)}catch{throw Error('Could not read the message shelf.')}
  insist(keys(value,['format','entries'])&&value.format===personalFormat,'Unknown message shelf.')
  return Object.freeze(JSON.parse(messages(value.entries)).entries.map(checkFamily))
}
export function forgetExample(f,i){
  const checked=checkFamily(f)
  insist(index(i,checked.rows.length),'Choose a saved example.')
  return checked.rows.length===1?null:family(checked.rows.filter((_,j)=>i!==j))
}
export const wordNumber=k=>(k+1)/2
export const slotName=k=>k%2?'Word '+wordNumber(k):k?'After word '+(k/2):'Before word 1'
export function partition(f){
  const {rows}=checkFamily(f)
  const group=new Map()
  return Object.freeze(range(rows[0].length).map(i=>{
    // Never assume an equal word and a punctuation span share a role.
    const signature=JSON.stringify([i%2,...rows.map(r=>r[i])])
    if(!group.has(signature))group.set(signature,i)
    return group.get(signature)
  }))
}
export function inspectLink(f,left,right){
  const {rows}=checkFamily(f)
  insist(index(left,rows[0].length)&&index(right,rows[0].length),'Choose two positions.')
  const contrast=rows.findIndex(r=>r[left]!==r[right])
  return {sameRole:left%2===right%2,contrast,examples:rows.length,compatible:left%2===right%2&&contrast===-1}
}

export class WordDraft{
  constructor(input,at=0){
    this.family=typeof input==='string'?startFamily(input):checkFamily(input)
    insist(index(at,this.family.rows.length),'Choose a message.')
    this.groups=partition(this.family)
    this.base=at
    this.row=this.family.rows[at]
    this.origin=this.row
    this.operations=Object.freeze([])
    this.past=[]
    this.future=[]
    this.generation=0
  }
  get text(){return this.row.join('')}
  get original(){return this.family.rows[this.base].join('')}
  get parts(){return range(this.row.length)}
  get words(){return this.parts.filter(k=>k%2)}
  get changed(){return this.parts.filter(i=>this.row[i]!==this.family.rows[this.base][i])}
  get seen(){return this.family.rows.findIndex(r=>r.every((v,i)=>this.row[i]===v))}
  remember(){
    if(this.seen>=0)return this.family
    return family([...this.family.rows,this.row])
  }
  otherValues(k){
    insist(index(k,this.row.length),'Choose a position.')
    return [...new Set(this.family.rows.map(r=>r[k]))].filter(v=>v!==this.row[k])
  }
  scope(k){
    insist(index(k,this.row.length),'Choose a position.')
    const matches=!this.row[k]||!(k%2)?[]:this.words.filter(i=>k!==i&&this.row[k]===this.row[i])
    const proposal=matches.map(i=>this.groups[k]===this.groups[i]?'1':'0').join('')
    return Object.freeze({anchor:k,matches:Object.freeze(matches),proposal,generation:this.generation})
  }
  check(generation){insist(generation===this.generation,'The wording changed. Check this choice again.')}
  preview(k,value,mask,generation){
    this.check(generation)
    insist(plainWords(value,wordLimits.size,true),'Choose printable text within the message limit.')
    const scope=this.scope(k)
    insist(typeof mask==='string'&&mask.length===scope.matches.length&&!/[^01]/.test(mask),'Check each repeated occurrence.')
    const selected=[k,...scope.matches.filter((_,j)=>mask[j]==='1')].sort((a,b)=>a-b)
    const row=[...this.row]
    for(const i of selected)row[i]=value
    const text=row.join('')
    return Object.freeze({row:Object.freeze(row),mask,selected:Object.freeze(selected),old:this.text,text,generation,
      allowed:validRow(row,this.row.length)&&this.row[k]!==value})
  }
  snapshot(){return {row:this.row,origin:this.origin,operations:this.operations}}
  record(operations,p){
    insist(p.allowed,'Choose a different result that fits the message.')
    this.past.push(this.snapshot())
    if(this.past.length>wordLimits.history)this.past.shift()
    if(operations.length>wordLimits.history){
      const first=operations.shift()
      const seed=this.origin.slice()
      for(const j of first.selected)seed[j]=first.value
      this.origin=Object.freeze(seed)
    }
    this.operations=Object.freeze(operations)
    this.row=p.row
    this.future=[]
    this.generation++
    return p.text
  }
  apply(k,value,mask,generation){
    const p=this.preview(k,value,mask,generation)
    const op=Object.freeze({...this.scope(k),before:this.row[k],value,mask,selected:p.selected})
    return this.record([...this.operations,op],p)
  }
  later(i){
    insist(index(i,this.operations.length),'Select an earlier change.')
    return new Set(this.operations.slice(i+1).flatMap(op=>op.selected))
  }
  previewRevision(i,mask,generation,value){
    this.check(generation)
    insist(index(i,this.operations.length),'Select an earlier change.')
    const op=this.operations[i]
    if(value===undefined)value=op.value
    insist(plainWords(value,wordLimits.size,true),'Choose a short, printable replacement.')
    insist(typeof mask==='string'&&mask.length===op.matches.length&&!/[^01]/.test(mask),'Check the new group.')
    const selected=Object.freeze([op.anchor,...op.matches.filter((_,j)=>mask[j]==='1')].sort((a,b)=>a-b))
    const revised=Object.freeze({...op,mask,selected,value})
    const row=this.origin.slice()
    for(const [j,e] of this.operations.entries()){
      const chosen=j===i?revised:e
      for(const k of chosen.selected)row[k]=chosen.value
    }
    const text=row.join('')
    const locked=this.later(i)
    const kept=Object.freeze([...new Set([...op.selected,...selected])].filter(k=>locked.has(k)))
    return Object.freeze({row:Object.freeze(row),old:this.text,text,revised,kept,selected,mask,generation,
      allowed:validRow(row,this.row.length)&&text!==this.text})
  }
  revise(i,mask,generation,value){
    const p=this.previewRevision(i,mask,generation,value)
    const next=this.operations.slice()
    next[i]=p.revised
    return this.record(next,p)
  }
  history(back,generation){
    this.check(generation)
    const [from,to]=back?[this.past,this.future]:[this.future,this.past]
    insist(from.length,'No further change in that direction.')
    to.push(this.snapshot())
    Object.assign(this,from.pop())
    this.generation++
    return this.text
  }
}
