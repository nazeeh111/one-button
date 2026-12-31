// Membership is a statement about visible words only. This module has no
// application handles, credentials, dispatch, persistence or event listeners.
import {insist,readable} from './rewrite.js'
export const controlLimits=Object.freeze({labels:256,terms:12,examples:12,length:160,sets:8,bytes:60000})
export const controlFormat='one-button.control-sets/1'
const exact=(obj,names)=>!!obj&&typeof obj==='object'&&!Array.isArray(obj)&&
  Object.keys(obj).length===names.length&&names.every(k=>Object.hasOwn(obj,k))
const terms=s=>s.normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}]+|\p{N}+/gu)??[]
export function controlWords(label){
  if(!readable(label)||label.length>controlLimits.length||/[\t\r\n]/.test(label))return null
  const words=[...new Set(terms(label))].sort()
  if(!words.length||words.length>controlLimits.terms||words.join(' ').length>controlLimits.length)return null
  return Object.freeze(words)
}
function cleanSample(example){
  insist(exact(example,['words','keep'])&&typeof example.keep==='boolean'&&Array.isArray(example.words)&&
    example.words.length>0&&example.words.length<=controlLimits.terms&&
    example.words.every(w=>typeof w==='string'&&w.length<=controlLimits.length),'Use a short example with visible words.')
  const words=controlWords(example.words.join(' '))
  insist(words&&JSON.stringify(words)===JSON.stringify(example.words),'Check the words in this example.')
  return Object.freeze({words,keep:example.keep})
}
export function sampleControl(label,keep){
  const words=controlWords(label)
  insist(words,'This label has no usable short set of words. You can still choose the action directly.')
  return cleanSample({words,keep})
}
const wordSet=sample=>new Set(sample.words)
const has=(atom,row)=>row.has(atom.word)!==atom.without
const literal=a=>Object.freeze({word:a.word,without:a.without})

// A literal covers the negative examples it rejects. Bit zero requires a
// positive word. An answer is an irredundant cover, not an arbitrary guess
// among all subsets of all words that have ever appeared on the screen.
export function learnControls(examples){
  insist(Array.isArray(examples)&&examples.length>0&&examples.length<=controlLimits.examples,'Choose 1 to 12 examples.')
  const samples=Object.freeze(Array.from(examples,cleanSample))
  const seen=samples.filter(x=>x.keep).map(wordSet),rejected=samples.filter(x=>!x.keep).map(wordSet)
  insist(seen.length,'Keep at least one positive example.')
  const include=[...seen[0]].filter(t=>seen.every(s=>s.has(t)))
  const forbid=[...new Set(rejected.flatMap(s=>[...s]))].filter(t=>seen.every(s=>!s.has(t))).sort()
  insist(include.length,'No shared word. Start a different tool, or choose this action directly.')
  const all=(2<<rejected.length)-1
  const features=[]
  for(const [terms,without] of [[include,false],[forbid,true]])for(const word of terms){
    const a={word,without,mask:without?0:1}
    for(const [j,s] of rejected.entries())if(!has(a,s))a.mask|=2<<j
    features.push(a)
  }
  const cover=list=>list.reduce((s,x)=>s|x.mask,0)
  insist(cover(features)===all,'No word rule fits both answers. Remove a conflicting example or choose directly.')
  insist(new Set(samples.map(x=>x.words.join(' '))).size===samples.length,'This wording was already taught.')
  // A condition can belong to an irredundant explanation iff there is a
  // constraint it can cover privately. For each constraint, union all the
  // OTHER conditions that do not cover that one.
  const spare=[]
  for(let b=1;b<=all;b*=2)spare.push([b,cover(features.filter(a=>!(a.mask&b)))])
  const active=[]
  for(const a of features){
    const found=spare.find(([bit,others])=>(a.mask&bit)&&(a.mask|others)===all)
    if(found)active.push({...a,private:found[0]})
  }
  function classifySet(words){
    if(!words)return 'manual'
    let hit=0,missing=false
    for(const a of active)if(has(a,words))hit|=a.mask
    else missing=true
    return !missing?'match':hit===all?'open':'outside'
  }
  function classify(label){
    const words=controlWords(label)
    return classifySet(words?new Set(words):null)
  }
  function minimal(list){
    if(cover(list)!==all)return null
    let rest=list.slice()
    for(let i=rest.length-1;i>=0;i--){
      const trial=rest.slice(0,i).concat(rest.slice(i+1))
      if(cover(trial)===all)rest=trial
    }
    return Object.freeze(rest.map(literal))
  }
  function explain(label){
    const terms=controlWords(label)
    if(!terms)return {status:'manual',yes:null,no:null}
    const row=new Set(terms),status=classifySet(row)
    const yes=minimal(active.filter(a=>has(a,row)))
    const failed=active.find(a=>!has(a,row))
    const no=failed?minimal([failed,...active.filter(a=>!(a.mask&failed.private))]):null
    insist((yes!==null)===(status!=='outside')&&(no!==null)===(status!=='match'),'Check the word explanations.')
    return {status,yes,no}
  }
  return Object.freeze({classify,classifySet,explain,samples,literals:Object.freeze(active.map(literal))})
}
export function statusOn(rule,labels){
  insist(Array.isArray(labels)&&labels.length<=controlLimits.labels,'Choose up to 256 labels.')
  return labels.map(label=>rule.classify(label))
}
// The only feedback to this routine is the examples already confirmed.
// Choose an actual unresolved label. Evaluate both answers hypothetically.
export function nextExample(rule,labels,{order='balanced',skip=[]}={}){
  if(rule.samples.length>=controlLimits.examples)return null
  const status=statusOn(rule,labels)
  const words=labels.map(controlWords)
  const sets=words.map(w=>w?new Set(w):null)
  const used=new Set(skip.map(i=>words[i]?.join(' ')))
  let best=null
  for(const [i,s] of status.entries()){
    if(s!=='open'||used.has(words[i].join(' ')))continue
    used.add(words[i].join(' '))
    const counts=[true,false].map(keep=>{
      const changed=learnControls([...rule.samples,{words:words[i],keep}])
      return sets.filter(set=>changed.classifySet(set)==='open').length
    })
    const worst=Math.max(...counts),sum=counts[0]+counts[1]
    if(!best||worst<best.worst||worst===best.worst&&sum<best.sum)best={index:i,counts,worst,sum}
    if(order==='first')break
  }
  return best
}
export function toolSet(input){
  insist(Array.isArray(input)&&input.length<=controlLimits.sets,'Keep up to eight control sets.')
  const sets=Object.freeze(Array.from(input,examples=>learnControls(examples).samples))
  insist(JSON.stringify({format:controlFormat,sets}).length<=controlLimits.bytes,'The control set library is full.')
  return sets
}
export function libraryText(sets){return JSON.stringify({format:controlFormat,sets:toolSet(sets)})}
export function readToolSet(raw){
  insist(typeof raw==='string'&&raw.length<=controlLimits.bytes,'Check the size of the control sets.')
  let input
  try{input=JSON.parse(raw)}catch{throw Error('Check the control sets file.')}
  insist(exact(input,['format','sets'])&&input.format===controlFormat,'Unknown control sets format.')
  return toolSet(input.sets)
}
