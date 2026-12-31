// Independent reference. Try every ternary assignment of positive,
// negative or absent tests. There are no cover masks or incidence tests here.
import {strict as assert} from 'node:assert'
import {learnControls,sampleControl} from '../../protocol/controls.js'

const words=['a','b','c']
const labels=['a','b','c','a b','a c','b c','a b c']
function* trits(n){
  if(!n){yield [];return}
  for(const list of trits(n-1))for(const x of [0,1,2])yield [...list,x]
}
const library=Array.from(trits(3),list=>list.flatMap((n,i)=>n?[{word:words[i],without:n===2}]:[]))
const accepts=(rule,s)=>rule.every(t=>s.split(' ').includes(t.word)!==t.without)
const key=rule=>rule.map(t=>(t.without?'!':'+')+t.word).sort().join(' ')
const counts={lessons:0,inconsistent:0,match:0,open:0,outside:0,witnesses:0}
for(const answers of trits(labels.length)){
  if(!answers.includes(1))continue
  counts.lessons++
  const respects=r=>r.some(t=>!t.without)&&labels.every((s,i)=>!answers[i]||accepts(r,s)===(answers[i]===1))
  const exact=library.filter(r=>respects(r)&&r.every((_,j)=>!respects(r.filter((_,i)=>i!==j))))
  const samples=answers.flatMap((n,i)=>n?[{words:labels[i].split(' '),keep:n===1}]:[])
  if(!exact.length){
    assert.throws(()=>learnControls(samples))
    counts.inconsistent++
    continue
  }
  const model=learnControls(samples)
  const valid=new Set(exact.map(key))
  assert.deepEqual(new Set(model.literals.map(t=>key([t]))),new Set(exact.flat().map(t=>key([t]))))
  for(const s of labels){
    const yes=exact.filter(r=>accepts(r,s)).length
    const expected=yes===0?'outside':yes===exact.length?'match':'open'
    counts[expected]++
    const proof=model.explain(s)
    assert.equal(model.classify(s),expected)
    assert.equal(proof.status,expected)
    for(const [claim,fits] of [[proof.yes,yes>0],[proof.no,yes<exact.length]]){
      if(!fits){assert.equal(claim,null);continue}
      assert.ok(valid.has(key(claim)))
      assert.equal(accepts(claim,s),claim===proof.yes)
      counts.witnesses++
    }
  }
}
assert.throws(()=>learnControls([sampleControl('a b',true),sampleControl('b a',false)]))
const blocks=Array.from({length:11},(_,i)=>Array.from({length:11},(_,j)=>String(i*11+j)))
const samples=[sampleControl('node',true),...blocks.map(g=>sampleControl('node '+g.join(' '),false))]
const rule=learnControls(samples)
assert.equal(rule.literals.length,122)
assert.equal(rule.classify('node'),'match')
assert.equal(rule.classify('node '+blocks[3].join(' ')),'outside')
const proof=rule.explain('node 0')
assert.equal(proof.status,'open')
for(const r of [proof.yes,proof.no]){
  assert.equal(r.length,12)
  assert.ok(samples.every(t=>accepts(r,t.words.join(' '))===t.keep))
}
assert.ok(accepts(proof.yes,'node 0')&&!accepts(proof.no,'node 0'))
console.log(JSON.stringify({...counts,stressRules:11**11,stressConditions:rule.literals.length}))
