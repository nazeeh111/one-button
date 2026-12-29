// A local question concerns at most a few explicit effects. One press either
// reports the whole page is correct, or supplies ONE counterexample. Never infer
// anything about other rows from a correction. Keep authorisation separate.
import {check,record} from './review.js'

const format='one-button.proofread/1'
const range=(n,max)=>Number.isInteger(n)&&n>=0&&n<max
const equal=(a,b)=>Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i])
const vector=(sizes,values)=>Array.isArray(values)&&sizes.length===values.length&&sizes.every((n,i)=>range(values[i],n))

// Intersect all point constraints except (possibly) one *entire* reply.
// Return the indices of two incompatible replies as soon as they are found.
function intersect(n,replies,skip=-1){
  const value=Array(n).fill(-1),origin=Array(n)
  for(let j=0;j<replies.length;j++){
    if(j===skip)continue
    for(const [i,v] of replies[j]){
      if(value[i]!==-1&&value[i]!==v)return {conflict:[origin[i],j]}
      value[i]=v
      origin[i]=j
    }
  }
  return {value}
}
function resolve(sizes,shown,allowance,replies,counts){
  const {conflict}=intersect(sizes.length,replies)
  // If two statements conflict, any feasible vector must discard one of
  // those two. Each surviving branch is just a partially completed vector.
  const branches=conflict&&allowance?conflict.map(j=>intersect(sizes.length,replies,j)).filter(b=>!b.conflict):[]
  const impossible=!!conflict&&!branches.length
  const open=[]
  if(!impossible)for(let i=0;i<sizes.length;i++){
    if(sizes[i]===1)continue
    if(conflict){
      const v=branches[0].value[i]
      if(v>=0&&branches.every(b=>b.value[i]===v))shown[i]=v
      else open.push(i)
    }else if(counts[i]<=allowance)open.push(i)
  }
  return {conflict:!!conflict,impossible,open,result:!impossible&&!open.length?[...shown]:null}
}
function inspect(s){
  const {sizes,shown,allowance,replies,counts,width,fixed}=s
  const evidence=resolve(sizes,shown,allowance,replies,counts)
  const {open}=evidence
  // On a clean route, unmentioned positions go first. Fill the last
  // partial page with positions that need a second observation.
  const page=fixed?open.filter(i=>i<width*(1+Math.floor(open[0]/width))):
    [...open].sort((a,b)=>counts[a]-counts[b]||a-b).slice(0,width).sort((a,b)=>a-b)
  return {...s,...evidence,page}
}

// Positions and choices are zero-based. A single allowed choice is fixed.
// The host keeps the actual effects private and freezes their meanings.
export function proofread(sizes,initial,{allowance=1,width=3,fixed=false}={}){
  check(Array.isArray(sizes)&&sizes.length>0&&sizes.length<=1024&&
    Array.from(sizes).every(n=>Number.isInteger(n)&&range(n-1,64))&&vector(sizes,initial),'Invalid proofreading choices.')
  check(range(allowance,2)&&Number.isInteger(width)&&width>=1&&width<=8&&typeof fixed==='boolean','Invalid proofreading settings.')
  return inspect({sizes:[...sizes],initial:[...initial],shown:[...initial],allowance,width,fixed,
    counts:Array(sizes.length).fill(0),steps:[],replies:[]})
}

// null means an explicit "everything shown is right". Undefined, a timeout
// and a missing input are never answers. Only the trusted UI calls this.
export function reply(s,correction){
  check(s.page.length>0,'No open question.')
  const group=correction===null
  check(group||Array.isArray(correction)&&correction.length===2&&s.page.includes(correction[0])&&
    range(correction[1],s.sizes[correction[0]])&&correction[1]!==s.shown[correction[0]],'Choose a different value on this page.')
  const facts=group?s.page.map(i=>[i,s.shown[i]]):[[...correction]]
  const counts=[...s.counts],shown=[...s.shown]
  for(const [i,v] of facts){shown[i]=v;counts[i]++}
  const step={page:[...s.page],correction:group?null:[...correction]}
  return inspect({...s,shown,counts,replies:[...s.replies,facts],steps:[...s.steps,step]})
}

// Portable evidence contains only integers and the layout. It does not
// authenticate the person, reproduce the labels, or authorize any effect.
export function transcript(s){
  check(s.result,'The result is not unique.')
  const {sizes,initial,width,allowance,fixed,steps,result}=s
  return {format,sizes,initial,width,allowance,fixed,steps,result}
}
export function verifyReading(sizes,initial,proof,options={}){
  let s=proofread(sizes,initial,options)
  check(record(proof,['format','sizes','initial','width','allowance','fixed','steps','result'])&&proof.format===format&&
    equal(s.sizes,proof.sizes)&&equal(s.initial,proof.initial)&&s.width===proof.width&&s.allowance===proof.allowance&&s.fixed===proof.fixed&&
    Array.isArray(proof.steps)&&proof.steps.length<=3*s.sizes.length,'Wrong proofreading context.')
  for(const step of proof.steps){
    check(record(step,['page','correction'])&&equal(s.page,step.page),'Wrong group.')
    s=reply(s,step.correction)
  }
  check(s.result&&equal(s.result,proof.result),'The transcript does not establish this result.')
  return s.result
}

// An alternative to group corrections. Each answer reports the full,
// explicit value of one or two independent binary rows. Null in the initial
// list is a row fixed by the host. There is no default on missing input.
const pairFormat='one-button.pairs/1'
function cycle(items,single){
  if(single||items.length<2)return items.flatMap(i=>[[i],[i]])
  const pages=[]
  // Put disjoint pairs first. A fresh item precedes a familiar one
  // when an odd-length sequence wraps around.
  for(const start of [0,1])for(let i=start;i<items.length;i+=2)
    pages.push([items[i],items[(i+1)%items.length]])
  return pages
}

function nextPair(s){
  const {schedule,steps,shown,sizes,initial,counts,replies}=s
  let page=schedule[steps.length],result=null,impossible=false
  if(!page){
    const evidence=resolve(sizes,shown,1,replies,counts)
    // Every position now has two statements. The only possible
    // ambiguity is between the two reports of the same row or pair.
    page=evidence.open
    impossible=evidence.impossible
    if(evidence.result)result=shown.map((v,i)=>initial[i]===null?null:v)
    check(page.length<=2&&(!page.length||steps.length===schedule.length),'Unexpected tie.')
  }
  const choices=[]
  if(page.length)for(let code=0;code<2**page.length;code++)
    choices.push(page.map((i,j)=>shown[i]^((code>>j)&1)))
  return {...s,page,choices,result,impossible}
}

export function pairs(initial,single=false){
  check(Array.isArray(initial)&&initial.length>=1&&initial.length<=1024&&
    Array.from(initial).every(v=>v===null||range(v,2))&&typeof single==='boolean','Invalid pair choices.')
  const items=initial.map((v,i)=>v===null?-1:i).filter(i=>i>=0)
  return nextPair({initial:[...initial],single,schedule:cycle(items,single),
    sizes:initial.map(v=>v===null?1:2),shown:initial.map(v=>v??0),counts:initial.map(()=>0),replies:[],steps:[]})
}

export function answerPair(s,values){
  check(s.choices.some(choice=>equal(choice,values)),'Choose an explicit answer for the current items.')
  const counts=[...s.counts],shown=[...s.shown]
  const facts=s.page.map((i,j)=>{
    counts[i]++
    shown[i]=values[j]
    return [i,values[j]]
  })
  const step={page:[...s.page],values:[...values]}
  return nextPair({...s,counts,shown,replies:[...s.replies,facts],steps:[...s.steps,step]})
}

export function pairTranscript(s){
  check(s.result,'No unique pair result.')
  return {format:pairFormat,initial:[...s.initial],single:s.single,
    steps:s.steps.map(r=>({page:[...r.page],values:[...r.values]})),result:[...s.result]}
}

export function verifyPairs(initial,single,proof){
  let s=pairs(initial,single)
  check(record(proof,['format','initial','single','steps','result'])&&proof.format===pairFormat&&
    equal(initial,proof.initial)&&single===proof.single&&Array.isArray(proof.steps)&&
    proof.steps.length<=s.schedule.length+1,'Wrong pair context.')
  for(const step of proof.steps){
    check(record(step,['page','values'])&&equal(s.page,step.page),'Wrong pair.')
    s=answerPair(s,step.values)
  }
  check(s.result&&equal(s.result,proof.result),'The pair replies do not establish this result.')
  return s.result
}
