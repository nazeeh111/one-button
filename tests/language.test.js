import { test } from 'node:test'
import assert from 'node:assert/strict'
import {makeClip,fields,intro,clipKeys,copy,validProject,secondsOf,validClip,same} from '../src/domain.js'
import {legal,applyWord,explain,probe,induce,refine,hypotheses,program,compose,discover,example,validWord} from '../src/language.js'
import {feedback,defy,imagine,orderedValues} from '../src/ideas.js'
import {guesses,nextLetters} from '../src/letters.js'
import {completion} from '../models/completion.js'

test('the starter has a single reconciled timeline',()=>{
  assert.ok(validProject(intro()))
  assert.equal(secondsOf(intro()),34)
})
test('an active question recovers a relative technique and preserves message text',()=>{
  const a=makeClip({size:'Small',light:'Low'}), b=makeClip({size:'Large',light:'Soft'})
  let groups=induce(a,b)
  assert.equal(hypotheses(groups),6)
  assert.equal(program(groups),null)
  const target={ops:[{key:'size',how:'step',value:2},{key:'light',how:'step',value:1}]}
  while(hypotheses(groups)>1){
    const q=probe(groups,b)
    assert.ok(q.gain>0)
    const answer=applyWord(target,q.start).result
    const updated=refine(groups,q.start,answer)
    assert.ok(hypotheses(updated)<hypotheses(groups))
    groups=updated
  }
  assert.deepEqual(program(groups),target.ops)
  const c=makeClip({size:'Medium',light:'Bright',caption:'Do you see it?'})
  const d=applyWord(target,c,'message').result
  assert.equal(d.size,'Immense')
  assert.equal(d.light,'Radiant')
  assert.equal(d.caption,c.caption)
})
test('synthesis terminates for every categorical edit and is stable under a second demonstration',()=>{
  for(const [k,values] of Object.entries(fields)){
    for(const x of values)for(const y of values){
      if(x===y)continue
      const from=makeClip({[k]:x}), to=makeClip({[k]:y})
      const groups=induce(from,to)
      for(const op of groups[0]){
        assert.ok(legal(op))
        assert.ok(explain(op))
        const word={name:'my move',ops:[op]}
        assert.deepEqual(applyWord(word,from).result,to)
        let g=groups
        for(let i=0;i<4&&hypotheses(g)>1;i++){
          const q=probe(g,from)
          assert.ok(q)
          g=refine(g,q.start,applyWord(word,q.start).result)
        }
        assert.deepEqual(program(g),[op])
      }
    }
  }
})
test('the learner can distinguish a fixed path from reversal and reflection',()=>{
  const a=makeClip({path:[[0,1],[8,1]]}),b=makeClip({path:[[8,1],[0,1]]})
  const g=induce(a,b)
  assert.equal(hypotheses(g),3)
  const q=probe(g,a)
  assert.equal(q.outcomes.length,3)
  for(const o of q.outcomes)assert.ok(program(refine(g,q.start,o.end)))
})
test('discovery unifies two recent edits without copying their subject or words',()=>{
  const a=makeClip({size:'Small',caption:'Private'}), b={...a,size:'Medium',lens:'Pan left'}
  const c=makeClip({size:'Large',actor:'Birds'}), d={...c,size:'Immense',lens:'Pan left'}
  const h=[example(a,b),example(c,d)]
  assert.ok(!JSON.stringify(h).includes('Private'))
  const inferred=discover(h)
  assert.ok(inferred)
  const word={name:'Stray',ops:program(inferred.groups,true)}
  assert.equal(applyWord(word,a).result.size,'Medium')
  assert.equal(applyWord(word,c).result.size,'Immense')
  assert.equal(applyWord(word,c).result.actor,'Birds')
})
test('composition respects order, vocabulary limits and protection',()=>{
  const a={ops:[{key:'light',how:'step',value:2},{key:'size',how:'step',value:1}]}
  const b={ops:[{key:'light',how:'set',value:'Low'},{key:'place',how:'set',value:'Orbit'}]}
  const word={name:'Tomorrow',ops:compose(a,b)}
  assert.equal(word.ops.length,3)
  assert.ok(validWord(word))
  assert.deepEqual(applyWord(word,makeClip()).result,applyWord(b,applyWord(a,makeClip()).result).result)
  const out=applyWord(word,makeClip(),'message',['size'])
  assert.deepEqual(out.skipped,['size','place'])
  assert.equal(out.result.size,'Large')
  assert.ok(!legal({key:'__proto__',how:'set',value:'malicious'}))
  assert.ok(!legal({key:'caption',how:'set',value:'new text'}))
})
test('a proposal only reads the model and protects locked fields for any seed',()=>{
  const a=makeClip({path:[[3,1],[5,1]],caption:'Test'}), old=copy(a)
  const locks=['actor','path','place','caption','light','seconds','size']
  for(let i=0;i<50;i++){
    const rows=imagine(a,locks,{},i,i%2===0)
    assert.ok(rows.length>=1)
    for(const t of [...rows.map(r=>r.clip),defy(a,locks,{},i)]){
      assert.ok(validClip(t))
      for(const k of locks)assert.deepEqual(t[k],a[k])
    }
  }
  assert.deepEqual(imagine(a,clipKeys,{},5),[])
  assert.deepEqual(defy(a,clipKeys,{},5),a)
  assert.deepEqual(a,old)
})
test('user feedback can make the least likely exact choice the first suggestion',()=>{
  const a=makeClip(), key='lens', rare=orderedValues(a,key,{}).at(-1)
  let memory={}
  for(let i=0;i<12;i++)memory=feedback(memory,a,{...a,lens:rare},1)
  assert.equal(orderedValues(a,key,memory)[0],rare)
  for(let i=0;i<12;i++)memory=feedback(memory,a,{...a,lens:rare},-1)
  assert.notEqual(orderedValues(a,key,memory)[0],rare)
})
test('the text model completes without replacing what the director wrote',()=>{
  const g=guesses(completion,'I want to ma')
  assert.ok(g.some(x=>x.append==='ke '))
  assert.ok(nextLetters(completion,'What a','abcdef').length===6)
})
