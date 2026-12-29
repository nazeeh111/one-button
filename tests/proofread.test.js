import test from 'node:test'
import assert from 'node:assert/strict'
import {proofread,reply,transcript,verifyReading} from '../protocol/proofread.js'

function product(sizes){
  return sizes.reduce((previous,n)=>previous.flatMap(prefix=>Array.from({length:n},(_,j)=>[...prefix,j])),[[]])
}

// Intentionally independent of the deployed two-branch solver. Each
// hypothetical intention carries its own count of entire wrong responses.
function enumerate(sizes,initial,options){
  let routes=0,states=0,aborts=0
  const worlds=product(sizes).map(v=>({v,bad:0}))
  function visit(s,hypotheses){
    states++
    assert(s.steps.length<=3*sizes.length)
    const unresolved=sizes.map((_,i)=>i).filter(i=>new Set(hypotheses.map(h=>h.v[i])).size>1)
    assert.deepEqual(s.open,unresolved)
    assert.equal(s.impossible,hypotheses.length===0)
    if(!hypotheses.length){
      assert.equal(s.result,null)
      assert.equal(s.page.length,0)
      aborts++
      return
    }
    if(hypotheses.length===1){
      assert.deepEqual(s.result,hypotheses[0].v)
      assert.equal(s.page.length,0)
      routes++
      return
    }
    assert.equal(s.result,null)
    assert(s.page.length>=1&&s.page.length<=options.width)
    assert.equal(new Set(s.page).size,s.page.length)
    assert(s.page.every(i=>unresolved.includes(i)))
    const choices=[null]
    for(const i of s.page)for(let val=0;val<sizes[i];val++)if(val!==s.shown[i])choices.push([i,val])
    for(const change of choices){
      const survivors=[]
      for(const {v,bad} of hypotheses){
        const truthful=change?v[change[0]]===change[1]:s.page.every(i=>v[i]===s.shown[i])
        if(bad+Number(!truthful)<=options.allowance)survivors.push({v,bad:bad+Number(!truthful)})
      }
      visit(reply(s,change),survivors)
    }
  }
  visit(proofread(sizes,initial,options),worlds)
  return {routes,states,aborts}
}
test('every reachable reply on small binary, ternary and locked domains agrees with explicit enumeration',t=>{
  let count=0,paths=0,n=0,impossible=0
  for(const sizes of [[1],[2],[3],[2,2],[2,3],[1,3,2],[2,2,2],[2,3,2],[3,3],[2,2,2,2]]){
    // Renaming choices per row preserves every reply. For widths 3–4 use
    // this symmetry to choose one starting vector for each shape.
    const starts=product(sizes)
    for(const p of sizes.length>2?starts.slice(-1):starts){
      for(const width of [1,2,3])for(const fixed of [false,true])for(const allowance of [0,1]){
        const r=enumerate(sizes,p,{width,fixed,allowance})
        count+=r.states;paths+=r.routes;impossible+=r.aborts;n++
      }
    }
  }
  t.diagnostic(JSON.stringify({runs:n,states:count,unique:paths,inconsistent:impossible}))
})

test('one false group costs one mistake even if three entries are wrong',()=>{
  let s=proofread([2,2,2],[0,0,0])
  const fresh=structuredClone(s)
  s=reply(s,null)
  s=reply(s,[0,1])
  assert(s.conflict)
  const checkpoint=structuredClone(s)
  while(s.page.length){
    const i=s.page.find(i=>!s.shown[i])
    s=reply(s,i===undefined?null:[i,1])
  }
  assert.deepEqual(s.result,[1,1,1])
  assert.deepEqual(fresh,proofread([2,2,2],[0,0,0]))
  assert.deepEqual(checkpoint.shown,[1,0,0])
  assert.deepEqual(verifyReading(fresh.sizes,fresh.initial,transcript(s)),s.result)
  assert.throws(()=>reply(s,null))
})

test('all locked positions need no answers and can never be chosen for correction',()=>{
  const locked=proofread([1,1],[0,0])
  assert.deepEqual(locked.result,[0,0])
  assert.deepEqual(verifyReading([1,1],[0,0],transcript(locked)),[0,0])
  const mixed=proofread([1,3,1,1,2],[0,2,0,0,0])
  assert.deepEqual(mixed.page,[1,4])
  assert.throws(()=>reply(mixed,[0,1]))
  assert.throws(()=>reply(mixed,[1,2]))
  assert.deepEqual(reply(reply(mixed,null),null).result,mixed.initial)
})

test('a conflicting third value can make the observed transcript impossible',()=>{
  const base=proofread([3],[0])
  const end=reply(reply(reply(base,null),[0,1]),[0,2])
  assert(end.impossible)
  assert.throws(()=>transcript(end))
  // Two false group replies can silently certify a wrong intention.
  assert.deepEqual(reply(reply(base,null),null).result,[0])
})

test('reject invalid layouts, missing or extra replies, answer substitution, wrong initial choices and incomplete evidence',()=>{
  for(const bad of [null,[],[2.4],new Array(1),['2'],[0],[65],Array(1025).fill(2)])assert.throws(()=>proofread(bad,[0]))
  for(const bad of [null,[],[null],new Array(1),[-1],[2],[1.1],['1']])assert.throws(()=>proofread([2],bad))
  for(const bad of [{allowance:2},{width:0},{width:12},{fixed:0}])assert.throws(()=>proofread([2],[0],bad))
  const a=proofread([2,2],[0,0])
  for(const bad of [undefined,false,{},[],[1,0],[0,1,2],[0,2],[0,-1],['0',1],[1,'1']])assert.throws(()=>reply(a,bad))
  const s=reply(reply(a,null),null),proof=transcript(s)
  const testProof=p=>verifyReading(a.sizes,a.initial,p)
  assert.throws(()=>verifyReading([2,2],[1,0],proof))
  assert.throws(()=>verifyReading([2,2],[0,0],proof,{allowance:0}))
  assert.throws(()=>verifyReading([2,3],[0,0],proof))
  assert.throws(()=>transcript(a))
  const change=mutate=>{const p=structuredClone(proof);mutate(p);assert.throws(()=>testProof(p))}
  change(p=>p.steps.pop())
  change(p=>p.steps.push(p.steps[0]))
  change(p=>p.steps[0].correction=[0,1])
  change(p=>p.steps[0].page.reverse())
  change(p=>p.steps[0].run=true)
  change(p=>p.result[1]=1)
  change(p=>p.confirm=true)
  change(p=>p.format='unrecognized')
})

test('checking 1024 independent choices uses a linear number of claims',()=>{
  const a=Array(1024).fill(0)
  let s=proofread(a.map(()=>64),a,{width:8})
  while(s.page.length)s=reply(s,null)
  assert.equal(s.steps.length,256)
  assert.deepEqual(s.result,a)
})
