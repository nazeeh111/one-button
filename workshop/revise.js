import {range,featureNames,validLaw,requireThat,integer,unknown} from './core.js'

// A predicate describes which previous responses to reverse. It is not a
// predicted next value. The objects have stable ordinals for the SDK.
const labels=['a light to the left','the center light','a light to the right','light two beats ago','an edge','an odd beat']
function heading(a,b,values){
  const names=['Never','Neither','Only the first','The second is off','Only the second','The first is off',
    'Different','At least one is off','Both','Same','The first is on','First on or second off',
    'The second is on','First off or second on','Either or both','Always']
  if(values===0||values===15)return {name:names[values],scope:'all situations'}
  if(a===b)return {name:labels[a],scope:values===8?'when present':'when absent'}
  return {name:names[values],scope:'First, '+labels[a]+'. Second, '+labels[b]+'.'}
}
function library(){
  const known=new Map()
  for(const count of [0,1,2])for(let a=0;a<6;a++)for(let b=a;b<6;b++){
    if((count<2)!==(a===b))continue
    for(const bits of (count===0?[0,15]:count===1?[8,1]:range(16))){
      const table=range(64).map(i=>(bits>>(((i>>a)&1)+2*((i>>b)&1)))&1).join('')
      if(!known.has(table)){
        const descriptor=heading(a,b,bits)
        known.set(table,Object.freeze({table,...descriptor,id:known.size,
          features:count===0?'None':a===b?featureNames[a]:featureNames[a]+' and '+featureNames[b]}))
      }
    }
  }
  return Object.freeze([...known.values()])
}
export const predicates=library()
export function explanation(item){
  if(!item)return 'No compact explanation'
  if(item.features==='None')return item.name.toLowerCase()
  if(!item.features.includes(' and '))return item.name+' · '+item.scope
  return item.name+' · '+item.scope
}
export function validEvidence(answers){
  if(!Array.isArray(answers)||answers.length>64)return false
  const asked=new Set()
  for(const pair of answers){
    if(!Array.isArray(pair)||pair.length!==2||!integer(pair[0],0,63)||asked.has(pair[0])||!['0','1'].includes(pair[1]))return false
    asked.add(pair[0])
  }
  return true
}
export function nextProbe(answers){
  requireThat(validEvidence(answers),'Invalid or repeated question')
  const left=predicates.filter(p=>answers.every(([code,bit])=>p.table[code]===bit))
  if(!left.length)return {type:'outside',count:0}
  if(left.length===1)return {type:'review',count:1,item:left[0]}
  let split=null
  for(let q=0;q<64;q++){
    const yes=left.reduce((n,p)=>n+Number(p.table[q]==='1'),0)
    const no=left.length-yes
    const largest=Math.max(yes,no)
    if(!split||largest<split.largest)split={q,yes,no,largest}
  }
  requireThat(split.largest<left.length,'No separating question')
  return {type:'ask',count:left.length,...split}
}
export function reverseWhen(law,condition){
  requireThat(validLaw(law)&&validLaw(condition)&&!condition.includes('?'),'A complete condition is required')
  return [...law].map((v,i)=>condition[i]==='0'||v===unknown?v:v==='0'?'1':'0').join('')
}
export function editByExample(rule,condition){
  const law=reverseWhen(rule.law,condition)
  return {...rule,law,origin:[...rule.origin].map((v,i)=>law[i]===rule.law[i]?v:'d').join('')}
}
export function treeStats(){
  let leaves=0,max=0,total=0,min=Infinity,mass=0
  const counts={}
  function walk(path){
    const next=nextProbe(path)
    if(next.type==='review'){
      leaves++;max=Math.max(max,path.length);min=Math.min(min,path.length);total+=path.length
      mass+=2**(-path.length)
      counts[path.length]=(counts[path.length]||0)+1
      return
    }
    requireThat(next.type==='ask','Unexpected empty branch')
    for(const bit of ['0','1'])walk(path.concat([[next.q,bit]]))
  }
  walk([])
  return {leaves,min,max,total,mass,counts}
}
