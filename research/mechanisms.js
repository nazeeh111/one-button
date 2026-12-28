import assert from 'node:assert/strict'
import { fields,makeClip,intro,copy,modelFields,clipKeys,rng,same } from '../src/domain.js'
import { induce,probe,hypotheses,refine,program,applyWord,legal } from '../src/language.js'
import { defy,imagine,scores,orderedValues } from '../src/ideas.js'
import { Book } from '../src/book.js'
import { Session,targets,studySeed } from './tasks.js'

export function semantics(){
  const count={demonstrations:0,ambiguous:0,programs:0,queries:0,maxQueries:0,transfers:0,exactMatches:0,inducedMatches:0,ambiguousTransfers:0,ambiguousExact:0,worstResidual:0}
  const byField={}
  const domains={...fields,path:[[],[[2,5],[3,1],[8,8]],[[5,0],[4,4],[3,8]],[[0,2],[8,2]],[[8,2],[0,2]],[[4,4],[1,1],[0,7]],[[2,3],[7,2],[5,8],[8,1]]]}
  for(const [key,levels] of Object.entries(domains)){
    const r={programs:0,transfers:0,questions:0,exactMatches:0,inducedMatches:0}
    byField[key]=r
    for(const a of levels)for(const b of levels){
      if(same(a,b))continue
      const from=makeClip({[key]:a}),to=makeClip({[key]:b})
      const initial=induce(from,to)
      const ambiguous=hypotheses(initial)>1
      count.demonstrations++
      count.ambiguous+=Number(ambiguous)
      for(const meaning of initial[0]){
        count.programs++
        r.programs++
        const oracle={ops:[meaning]}
        let groups=initial,asked=0
        while(hypotheses(groups)>1){
          const q=probe(groups,from)
          assert.ok(q,'All observationally distinct rules need a probe.')
          const chosen=applyWord(oracle,q.start).result
          const prev=hypotheses(groups)
          groups=refine(groups,q.start,chosen)
          asked++
          assert.ok(hypotheses(groups)>0&&hypotheses(groups)<prev)
        }
        count.queries+=asked;r.questions+=asked
        count.maxQueries=Math.max(count.maxQueries,asked)
        count.worstResidual=Math.max(count.worstResidual,hypotheses(groups)-1)
        const learned={ops:program(groups)}
        for(const other of levels){
          if(same(other,a))continue
          const test=makeClip({[key]:other,caption:'exact'})
          const required=applyWord(oracle,test).result
          const prediction=applyWord(learned,test).result
          const match=Number(same(prediction,required))
          const baseline=Number(same(required[key],b))
          count.transfers++;r.transfers++
          count.exactMatches+=baseline;r.exactMatches+=baseline
          count.inducedMatches+=match;r.inducedMatches+=match
          if(ambiguous){count.ambiguousTransfers++;count.ambiguousExact+=baseline}
          assert.deepEqual(prediction,required)
        }
      }
    }
  }
  return {count,byField}
}

export function paths(){
  // Fresh paths and an independent oracle, including a palindromic ambiguity.
  const rand=rng(713244)
  const ops=['rewind','reflect','upend']
  const custom=()=>Array.from({length:2+Math.floor(rand()*15)},()=>[Math.floor(rand()*9),Math.floor(rand()*9)])
  const oracle=(p,name)=>name==='rewind'?p.map((_,i)=>p[p.length-1-i]):p.map(([x,y])=>name==='reflect'?[8-x,y]:[x,8-y])
  let cases=0,questions=0,unchanged=0
  for(const name of ops)for(let j=0;j<72;j++){
    const p=custom()
    const before=makeClip({path:p}),after=makeClip({path:oracle(p,name)})
    if(same(before,after)){unchanged++;continue}
    let g=induce(before,after)
    while(hypotheses(g)>1){
      const q=probe(g,before)
      g=refine(g,q.start,{...q.start,path:oracle(q.start.path,name)})
      questions++
    }
    for(let k=0;k<5;k++){
      const path=custom()
      const expect=oracle(path,name)
      const word={ops:program(g)}
      const actual=applyWord(word,makeClip({path,caption:'unchanged'}),'message').result
      assert.deepEqual(actual.path,expect)
      assert.equal(actual.caption,'unchanged')
      cases++
    }
  }
  return {cases,questions,unchanged}
}

export function alternatives(n) {
  const changed={},novel={},totals={}
  const rand=rng(965522)
  let duplicates=0,violations=0,protectedDetails=0
  for(let i=0;i<n;i++){
    const initial=makeClip(Object.fromEntries(modelFields.map(k=>[k,fields[k][Math.floor(rand()*fields[k].length)]])))
    initial.caption='Do not change.'
    const locked=['caption','path',modelFields[i%11],modelFields[(i+5)%11]]
    const offered=imagine(initial,locked,{},i)
    const surprise={intent:'Defy',clip:defy(initial,locked,{},i)}
    const identities=new Set()
    const logits=scores(initial,'Continue')
    for(const {intent,clip} of [...offered,surprise]){
      const key=JSON.stringify(clip)
      if(identities.has(key))duplicates++
      identities.add(key)
      for(const k of locked){protectedDetails++;violations+=Number(!same(clip[k],initial[k]))}
      totals[intent]=(totals[intent]||0)+1
      for(const k of modelFields){
        if(locked.includes(k))continue
        changed[intent]=(changed[intent]||0)+Number(clip[k]!==initial[k])
        const i=fields[k].indexOf(clip[k])
        novel[intent]=(novel[intent]||0)-logits[k][i]/Math.log(2)
      }
    }
  }
  assert.equal(violations,0)
  const means=Object.fromEntries(Object.keys(totals).map(k=>[k,{n:totals[k],changedOfNine:changed[k]/totals[k],continuationCostBitsPerEditableField:novel[k]/totals[k]/9}]))
  return {sourceShots:n,duplicates,violations,protectedDetails,means}
}
export function corrections(){
  let recovered=0,overruled=0,total=0,repairCost=0
  for(let i=0;i<18;i++){
    const {goals}=targets(studySeed+i,'relative')
    const session=new Session(goals,'ranked')
    const {book}=session
    const key=['size','light','lens','seconds'][i%4]
    const order=orderedValues(book.clip,key,book.memory)
    const old=copy(book.s)
    session.primitive(key,order[0])
    assert.notDeepEqual(book.s.memory,old.memory)
    const p=session.presses
    session.pick('undo')
    repairCost+=session.presses-p
    assert.deepEqual(book.s,old)
    recovered++
    session.primitive(key,order.at(-1))
    assert.equal(book.clip[key],order.at(-1))
    overruled++
    total++
  }
  return {total,recovered,overruled,undoPresses:repairCost}
}
