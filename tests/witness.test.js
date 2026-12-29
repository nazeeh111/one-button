import {test} from 'node:test'
import assert from 'node:assert/strict'
import {witness,verifyWitness} from '../protocol/witness.js'

function route(masks,truth,allowance,preferred=[],flip=-1,limit=4096){
  const answers=[]
  let state
  for(;;){
    state=witness(masks,answers,{allowance,preferred,limit})
    if(!state.question)break
    const i=state.question.index
    answers.push([i,(truth[i]==='1')!==(flip===answers.length)])
    assert.ok(answers.length<=(1+allowance)*masks.length-1)
  }
  if(state.proof)assert.equal(verifyWitness(masks,state.proof),state.proof.selected)
  return state.proof
}
test('three intersecting pairs need three affirmative checks with a slip allowance, below two repetitions of the shortest quick check',()=>{
  const masks=['111','100','010','001'],prior=['111']
  assert.equal(route(masks,'111',0,prior).answers.length,2)
  const proof=route(masks,'111',1,prior)
  assert.equal(proof.answers.length,3)
  assert.equal(new Set(proof.answers.map(r=>r[0])).size,3)
  assert.equal(proof.selected,'111')
  for(let j=0;j<3;j++)assert.equal(route(masks,'111',1,prior,j).selected,'111')
})
test('all nonempty binary classes up to width three, every answer slip and every individual advice result',()=>{
  const universe=Array.from({length:8},(_,i)=>i.toString(2).padStart(3,'0'))
  let count=0
  for(let k=1;k<256;k++){
    const choices=universe.filter((m,i)=>k&(1<<i))
    for(const truth of choices)for(const advice of [[],...choices.map(m=>[m])]){
      const strong=route(choices,truth,1,advice)
      assert.equal(strong.selected,truth)
      const fast=route(choices,truth,0,advice)
      assert.equal(fast.selected,truth)
      for(let i=0;i<strong.answers.length;i++){
        assert.equal(route(choices,truth,1,advice,i).selected,truth)
        count++
      }
    }
  }
  assert.ok(count>10000)
})
test('a search cap affects order only, never evidence or the human decision',()=>{
  const masks=['01001','00001','10001','10101']
  assert.equal(witness(masks,[],{preferred:['10001'],limit:0}).question.method,'fallback')
  for(const target of masks)assert.equal(route(masks,target,1,['10001'],0,0).selected,target)
  const result=witness(masks,[[4,false]])
  assert.equal(result.remaining,0)
  assert.equal(result.proof,null)
  assert.throws(()=>witness(masks,[],{preferred:['11000']}))
  assert.throws(()=>witness(['10','1']))
  assert.throws(()=>witness(['10','10']))
  assert.throws(()=>witness(['10','11'],[[2,false]]))
  assert.throws(()=>witness(['10','11'],[[0,1]]))
  assert.throws(()=>witness(['01','11'],[],{allowance:2}))
})
test('a transcript certifies consistency only with its exact host alternatives and stated allowance',()=>{
  const m=['110','011']
  const p=route(m,'110',1)
  assert.throws(()=>verifyWitness(m.slice().reverse(),p))
  assert.throws(()=>verifyWitness(m,{...p,answers:p.answers.slice(0,1)}))
  assert.throws(()=>verifyWitness(m,{...p,selected:m[1]}))
  assert.throws(()=>verifyWitness(m,{...p,commit:true}))
  assert.throws(()=>verifyWitness(m,{...p,allowance:5}))
  // Two errors can manufacture a consistent but wrong response.
  const bad=witness(['0','1'],[[0,false],[0,false]],{allowance:1})
  assert.equal(bad.proof.selected,'0')
})
