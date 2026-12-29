import test from 'node:test'
import assert from 'node:assert/strict'
import {pairs,answerPair,pairTranscript,verifyPairs} from '../protocol/proofread.js'

function values(n){
  return Array.from({length:2**n},(_,x)=>Array.from({length:n},(_,i)=>(x>>>i)&1))
}
test('all complete answer strings for small pairs agree with enumerating all intentions',t=>{
  let leaves=0,rejected=0,ordered=0,resolved=0
  for(let n=1;n<=6;n++)for(const single of [false,true]){
    const vectors=values(n)
    const init=vectors[n]
    const base=pairs(init,single)
    const expected=n===1||single?2*n:n
    assert.equal(base.schedule.length,expected)
    for(let i=0;i<n;i++)assert.equal(base.schedule.filter(page=>page.includes(i)).length,2)
    if(!single&&n>2)assert.equal(new Set(base.schedule.map(p=>[...p].sort().join(','))).size,n)
    function visit(s,possible){
      const k=s.steps.length
      if(s.page.length){
        assert(k<=expected)
        assert.equal(s.choices.length,2**s.page.length)
        assert.equal(new Set(s.choices.map(v=>v.join(''))).size,s.choices.length)
        for(const answer of s.choices){
          const next=[]
          for(const {v,bad} of possible){
            const wrong=s.page.some((i,j)=>v[i]!==answer[j])
            if(!wrong||!bad)next.push({v,bad:bad||wrong})
          }
          ordered++
          visit(answerPair(s,answer),next)
        }
      }else{
        leaves++
        assert(k===expected||k===expected+1)
        if(!possible.length){
          assert(s.impossible&&!s.result)
          assert.throws(()=>pairTranscript(s))
          rejected++
        }else{
          resolved++
          assert.equal(possible.length,1)
          assert.deepEqual(s.result,possible[0].v)
          assert.deepEqual(verifyPairs(init,single,pairTranscript(s)),s.result)
        }
      }
    }
    visit(base,vectors.map(v=>({v,bad:false})))
  }
  t.diagnostic(JSON.stringify({replies:ordered,leaves,resolved,rejected}))
})
test('a wrong reply about both positions is a single event, with or without a unique partner',()=>{
  for(const [initial,budget] of [[[1,0],3],[[1,0,1,0,1,0,0],7],[[0,0,0],3]]){
    let s=pairs(initial)
    s=answerPair(s,initial.slice(0,2).map(v=>1-v))
    while(s.page.length)s=answerPair(s,s.page.map(i=>initial[i]))
    assert.equal(s.steps.length,budget)
    assert.deepEqual(s.result,initial)
  }
})
test('protected items are excluded from questions, transcript results and votes',()=>{
  const input=[null,null,0,null,1,null,0]
  let s=pairs(input)
  const before=structuredClone(s)
  while(s.page.length){
    assert(s.page.every(i=>input[i]!==null))
    s=answerPair(s,s.choices[0])
  }
  assert.equal(s.steps.length,3)
  assert.deepEqual(s.result,input)
  assert.deepEqual(before,pairs(input))
  assert.deepEqual(pairs([null,null]).result,[null,null])
})
test('the allowed error matters even when the transcript looks consistent',()=>{
  // If the intended selection were [1,0], the two answers below would
  // both be wrong. No transcript can distinguish this from a true [0,0].
  let s=pairs([0,0])
  for(let i=0;i<2;i++)s=answerPair(s,[0,0])
  assert.deepEqual(s.result,[0,0])
})
test('strict pair transcript and decision boundaries',()=>{
  for(const bad of [null,[],[false],[undefined],new Array(1),['1'],[2],[-1],Array(1025).fill(1)])assert.throws(()=>pairs(bad))
  const input=[0,1,1,0]
  const b=pairs(input)
  assert.throws(()=>pairs(input,1))
  for(const bad of [undefined,null,{},false,[0],[0,'1'],[2,0],[1,0,1]])assert.throws(()=>answerPair(b,bad))
  assert.throws(()=>pairTranscript(b))
  let s=b
  while(s.page.length)s=answerPair(s,s.choices[0])
  const proof=pairTranscript(s)
  assert.throws(()=>answerPair(s,[0,1]))
  for(const change of [
    p=>p.initial.reverse().pop(),p=>p.initial[2]=null,p=>p.format='other',p=>p.steps[0].values[0]=1,
    p=>p.steps.pop(),p=>p.steps[0].page.reverse(),p=>p.steps[2].values=[1,1,1],p=>p.confirm=true,
    p=>p.steps[0].approve='yes',p=>p.result.pop(),p=>p.steps.push(p.steps[0]),p=>p.single=true]){
    const m=structuredClone(proof)
    change(m)
    assert.throws(()=>verifyPairs(input,false,m))
  }
  // Reversing both values on one page is still a consistent one-answer
  // slip. Evidence certifies a unique assignment, not its provenance.
  const corrected=structuredClone(proof)
  corrected.steps[0].values.reverse()
  assert.deepEqual(verifyPairs(input,false,corrected),input)
  assert.deepEqual(verifyPairs(input,false,proof),input)
  assert.throws(()=>verifyPairs(input,true,proof))
})
test('no enumeration is needed for a 1,024-position check',()=>{
  const a=Array(1024).fill(1)
  let s=pairs(a)
  while(s.page.length)s=answerPair(s,s.choices[0])
  assert.equal(s.steps.length,1024)
  assert.deepEqual(s.result,a)
})
