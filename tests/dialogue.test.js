import test from 'node:test'
import assert from 'node:assert/strict'
import {dialogue,count} from '../recut/dialogue.js'
import {phrase,suggest,teach,weights,saveLesson,loadLesson} from '../recut/phrasing.js'
import {plan,realize,duration,satisfies,sum} from '../recut/timing.js'
import {rng} from '../src/domain.js'

function all({spans,target,rules}){
  const candidates=[]
  function add(ds,t){
    const i=ds.length
    if(i===spans.length){if(t===target)candidates.push(ds);return}
    const skip=rules.some(r=>r.i===i&&r.kind==='skip')
    for(let d=skip?0:1;d<=(skip?0:spans[i]);d++){
      if(!rules.every(r=>{
        if(r.i!==i)return true
        switch(r.kind){
          case 'pin':return t<=r.at&&t+d>r.at&&r.frame-(r.at-t)>=0&&r.frame-(r.at-t)+d<=spans[i]
          case 'span':return r.lo<=d&&d<=r.hi
          case 'cut':return t+d===r.at
          case 'skip':return d===0
          default:throw Error('Check fixture')
        }
      }))continue
      add([...ds,d],t+d)
    }
  }
  add([],0)
  return candidates
}
test('every binary invitation has a legal witness, exact mass and reversible answer',()=>{
  const random=rng(19506),r=n=>Math.floor(random()*n)
  for(let j=0;j<120;j++){
    const spans=Array.from({length:2+r(4)},()=>2+r(5))
    const target=r(sum(spans))+1,i=r(spans.length)
    const rules=[[],[{i,kind:'pin',frame:r(spans[i]),at:r(target)}],[{i,kind:'skip'}],
      [{i,kind:'cut',at:r(target+1)}],[{i,kind:'span',lo:1+r(spans[i]),hi:spans[i]}]][j%5]
    const spec={spans,target,rules},want=all(spec)
    assert.equal(count(spec),BigInt(want.length))
    if(!want.length)continue
    for(const model of [null,plan(spec)]){
      const tree=dialogue(spec,model)
      const seen=new Set()
      function walk(pool,touched){
        const q=tree.query()
        assert.equal(q.remaining,BigInt(pool.length))
        if(q.done){
          assert.equal(pool.length,1)
          assert.deepEqual(pool[0],q.ds)
          assert.ok(q.answers<Math.log2(want.length)+(model?1:0)+2*touched.size+1e-8)
          const edit=tree.witness()
          assert.ok(satisfies(spec,edit))
          assert.deepEqual(edit.map(duration),q.ds)
          seen.add(q.ds.join(','))
          return
        }
        const set=new Set(touched).add(q.i)
        for(let k=0;k<2;k++){
          const branch=pool.filter(ds=>Number(ds[q.i]>q.edge)===k)
          assert.ok(branch.length)
          const sample=tree.witness(k)
          assert.ok(satisfies(spec,sample))
          assert.ok(branch.some(ds=>sample.every((c,i)=>ds[i]===duration(c))))
          const id=tree.query().serial
          tree.answer(k,id)
          if(j===0)assert.throws(()=>tree.answer(k,id))
          walk(branch,set)
          const back=tree.undo(tree.query().serial)
          assert.deepEqual({...back,serial:q.serial},q)
        }
      }
      walk(want,new Set())
      assert.equal(seen.size,want.length)
    }
  }
})
test('personal timing is inspectable, learnable once, portable and film independent',()=>{
  const spec={spans:[100,100,100,100,100],rules:[{i:3,kind:'skip'}],target:120}
  const edit=realize(spec,[12,24,12,0,72])
  const bits=teach(spec.spans,edit)
  assert.deepEqual(bits,[1,2,1,6])
  assert.deepEqual(phrase(bits,2),[3,7])
  assert.deepEqual(phrase(bits,2,'reverse'),[7,3])
  assert.deepEqual(phrase(bits,6,'repeat'),[1,2,1,6,1,2])
  assert.deepEqual(loadLesson(saveLesson(bits)),bits)
  assert.deepEqual(suggest(spec,bits).map(duration),[12,24,12,0,72])
  const newSpec={spans:[36,48,72],target:84,rules:[{kind:'hold',i:1,from:2,to:34}]}
  assert.ok(satisfies(newSpec,suggest(newSpec,bits)))
  assert.throws(()=>loadLesson('{"format":"one-button-rhythm-1","beats":[2,1],"source":"secret"}'))
  assert.throws(()=>weights([0,2,3]))
  assert.throws(()=>loadLesson('null'))
})
test('astronomical counts have no rounding error, long reels keep an exact deterministic path',()=>{
  const spec={spans:[144,96,96,120,120,96,144],target:480,rules:[]}
  assert.equal(count(spec),875362775615n)
  const many={spans:Array(50).fill(72),target:1340,rules:[]}
  assert.ok(count(many)>10n**80n)
  const big={spans:Array(24).fill(4000),target:48000,rules:[]}
  const edit=plan(big)
  assert.equal(count(big),null)
  const d=dialogue(big,edit)
  let q=d.query()
  assert.equal(q.remaining,null)
  while(!q.done)q=d.answer(Number(duration(edit[q.i])>q.edge),q.serial)
  assert.deepEqual(d.witness(),edit)
})
