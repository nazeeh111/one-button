// The host supplies all distinct *effects*. Advice can order questions but
// can never remove even one alternative. A check by itself authorizes nothing.
import {check,record} from './review.js'

const wire='one-button.witness/1'
const maxAlternatives=24,maxPositions=256
const mismatches=(mask,answers)=>answers.reduce((n,[i,flag])=>n+Number((mask[i]==='1')!==flag),0)

function validate(alternatives,answers,allowance){
  check(allowance===0||allowance===1,'Expected zero or one possible slip.')
  check(Array.isArray(alternatives)&&alternatives.length>0&&alternatives.length<=maxAlternatives&&
    alternatives.every(m=>typeof m==='string'&&m.length>0&&m.length<=maxPositions&&/^[01]+$/.test(m)&&m.length===alternatives[0].length)&&
    new Set(alternatives).size===alternatives.length,'Expected distinct, equally long binary effect lists.')
  check(Array.isArray(answers)&&answers.length<=2*maxAlternatives&&answers.every(x=>
    Array.isArray(x)&&x.length===2&&Number.isInteger(x[0])&&x[0]>=0&&x[0]<alternatives[0].length&&typeof x[1]==='boolean'
  ),'Invalid answer transcript.')
}

// If a preferred outcome stays correct, every competitor needs one or two
// remaining disagreements. This is a small set multicover. Branch on the
// competitor with the fewest ways to cover it. Supersets dominate smaller
// columns at unit cost. Repeats are legal. Abort to a balanced split for
// expensive instances, without changing the stopping rule.
function cover(favorite,others,allowance,order,limit){
  const once=(1<<others.length)-1
  const twice=others.reduce((m,r,j)=>allowance>r.errors?m|(1<<j):m,0)
  const columns=new Map()
  for(const i of order){
    let bits=0
    for(let j=0;j<others.length;j++)if(favorite[i]!==others[j].mask[i])bits|=1<<j
    if(bits&&!columns.has(bits))columns.set(bits,i)
  }
  const distinct=[...columns.keys()]
  const keep=distinct.filter(col=>!distinct.some(x=>x!==col&&(col&x)===col))
  const choices=others.map((_,j)=>keep.filter(c=>c&(1<<j)))
  const memo=new Map(),exhausted={}
  let nodes=0
  function solve(a,b){
    if(a===0)return {n:0}
    const key=a*16777216+b
    if(memo.has(key))return memo.get(key)
    if(++nodes>limit)throw exhausted
    let pool=null
    for(let j=0;j<others.length;j++)if((a&(1<<j))&&(!pool||choices[j].length<pool.length))pool=choices[j]
    let best=null
    for(const col of pool){
      const child=solve((a&~col)|b,b&~col)
      if(!best||child.n+1<best.n)best={n:child.n+1,index:columns.get(col)}
    }
    memo.set(key,best)
    return best
  }
  try{return solve(once,twice)}
  catch(err){if(err!==exhausted)throw err;return null}
}

// Balance the larger child's remaining transcript count at the least horizon
// that passes the unrestricted sphere bound. Only real positions may be asked.
function balanced(live,allowance,order){
  const unused=allowance?live.filter(r=>r.errors===0).length:0
  let horizon=0
  while(2**horizon<live.length+unused*horizon)horizon++
  let best=Infinity,index
  for(const i of order){
    let yes=0,no=0,n=0
    for(const r of live){
      const y=r.mask[i]==='1',slack=r.errors<allowance
      n+=Number(y)
      yes+=y?(slack?horizon:1):Number(slack)
      no+=y?Number(slack):(slack?horizon:1)
    }
    if(n&&n!==live.length&&Math.max(yes,no)<best){
      best=Math.max(yes,no)
      index=i
    }
  }
  check(index!==undefined,'No separating position.')
  return index
}

export function witness(alternatives,answers=[],{allowance=0,preferred=[],limit=4096}={}){
  validate(alternatives,answers,allowance)
  check(Array.isArray(preferred)&&preferred.length<=alternatives.length&&preferred.every(x=>alternatives.includes(x)),'Unknown preferred result.')
  check(Number.isInteger(limit)&&limit>=0&&limit<=4096,'Invalid search limit.')
  const live=alternatives.map(mask=>({mask,errors:mismatches(mask,answers)})).filter(r=>r.errors<=allowance)
  if(!live.length)return {remaining:0,question:null,proof:null}
  if(live.length===1){
    const selected=live[0].mask
    const proof={format:wire,alternatives:[...alternatives],answers:answers.map(row=>[...row]),allowance,selected}
    return {remaining:1,question:null,proof}
  }
  const usage=Array(alternatives[0].length).fill(0)
  for(const [i] of answers)usage[i]++
  const order=usage.map((_,i)=>i).sort((a,b)=>usage[a]-usage[b])
  const candidates=live.filter(r=>r.errors===0&&preferred.includes(r.mask))
  const chosen=candidates.length===1?candidates[0]:null
  const path=chosen&&cover(chosen.mask,live.filter(r=>r!==chosen),allowance,order,limit)
  const index=path?path.index:balanced(live,allowance,order)
  return {remaining:live.length,question:{index,repeat:usage[index]>0,method:path?'cover':chosen?'fallback':'balance'},proof:null}
}

// A host must rederive the alternatives from its own current state.
// A byte-perfect transcript is neither authentication nor final approval.
export function verifyWitness(alternatives,proof){
  check(record(proof,['format','alternatives','answers','allowance','selected'])&&proof.format===wire,'Unknown check format.')
  validate(alternatives,proof.answers,proof.allowance)
  check(Array.isArray(proof.alternatives)&&proof.alternatives.length===alternatives.length&&alternatives.every((x,i)=>x===proof.alternatives[i]),'Possible effects changed.')
  const compatible=alternatives.filter(m=>mismatches(m,proof.answers)<=proof.allowance)
  check(compatible.length===1&&compatible[0]===proof.selected,'The answers do not isolate this result.')
  return proof.selected
}
