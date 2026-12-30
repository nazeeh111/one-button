import {strict as assert} from 'node:assert'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {answer,stage,range,interpret,gridFor,emptyLaw,known} from '../core.js'
import {inference,prior} from '../learner.js'
import {fromRow} from '../groups.js'
import {policies} from '../phrases.js'
import {rng} from '../../src/domain.js'

const model=JSON.parse(readFileSync(new URL('../model.json',import.meta.url)))
const write=process.argv.includes('--write')
const source=readFileSync(new URL('cases.csv',import.meta.url),'utf8').trimEnd().split('\n')
const head=source.shift().split(',')
const cases=source.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[head[i],v])))
function deliver(filename,lines){
  const file=new URL(filename,import.meta.url)
  const body=lines.join('\n')+'\n'
  if(write)writeFileSync(file,body,{flag:'wx'})
  else assert.equal(readFileSync(file,'utf8'),body)
  console.log(filename,lines.length-1,createHash('sha256').update(body).digest('hex'))
}
const fresh=['family,id,width,height,wrap,seed,truth,goal']
const log=['family,id,part,policy,questions,presses,ms,reference_ms,extra,offers,inspected,oracle_ms,wrong,log']
const mem=new Map()
const reverse=b=>String(1-Number(b))
function evidence(row){
  let law=emptyLaw
  for(let i=0;i<row.answers.length;i+=3)law=answer(law,parseInt(row.answers.slice(i,i+2),16),row.answers[i+2])
  return law
}
// In this secondary replay all policies share the same offered input state.
// Cache a menu by the complete state of explicit answers within this case.
// Keep target, desired grid, stratum and future responses outside fromRow.
function run(family,id,part,s,initial,truth,goal,reference=null){
  const rowsByEvidence=new Map()
  const at=law=>{
    if(!rowsByEvidence.has(law)){
      const result=interpret(s,law)
      const row=result.ask?fromRow([law],[emptyLaw],result.questions,model):null
      rowsByEvidence.set(law,{result,row})
    }
    return rowsByEvidence.get(law)
  }
  // The maximally privileged oracle learns every context on a single beat
  // in one approval. It sees the full answer to this beat as side information.
  let optimal=0,seen=initial
  while(at(seen).row){
    const qs=at(seen).result.questions
    for(const q of qs)seen=answer(seen,q.code,truth[q.code])
    optimal+=1125
  }
  let baseline=-1
  let common=''
  for(const policy of policies){
    let pressed=0,ms=0,referenceTime=0,extra=0,offers=0,look=0,law=initial
    let trace=''
    let current
    while((current=at(law)).row){
      const row=current.row
      const reserve=['attention','reserve'].includes(policy)?referenceTime-ms:0
      const plan=row.menu(policy,reserve)
      // Private answer is evaluated only after the complete offer is fixed.
      const bits=row.open.map(q=>truth[q.code]).join('')
      const j=plan.leaves.findIndex(l=>bits.startsWith(l.bits))
      assert.ok(j>=0)
      const leaf=plan.leaves[j]
      law=row.after(leaf.bits)
      trace+=String(plan.leaves.length)+j+leaf.bits.length
      ms+=leaf.ms;referenceTime+=leaf.reference
      pressed++;extra+=plan.leaves.length-2;offers+=plan.leaves.length
      look+=j+1
      if(['single','contrary','reserve','attention','separate'].includes(policy))assert.ok(ms<=referenceTime)
      if(['contrary','separate'].includes(policy))assert.ok(leaf.ms<=leaf.reference)
    }
    const raw=gridFor(current.result,s)
    const n=known(law)-known(initial)
    if(policy==='single'){baseline=ms;common=raw}
    assert.equal(referenceTime,baseline)
    assert.equal(raw,common)
    assert.equal(law,seen)
    if(reference!==null)assert.equal(baseline,reference)
    const wrong=[...goal].reduce((a,c,i)=>a+(raw[i]!==c),0)
    if(part!=='carry'||family!=='changed')assert.equal(wrong,0)
    log.push([family,id,part,policy,n,pressed,ms,referenceTime,extra,offers,look,optimal,wrong,trace].join(','))
    const key=(part==='fresh'?family:family==='changed'?'drift-'+part:part)+' '+policy
    const t=mem.get(key)||{n:0,ms:0,p:0,extra:0,worse:0,attention:0}
    t.n++;t.ms+=ms;t.p+=pressed;t.extra+=extra;t.worse+=Number(ms>baseline);t.attention+=Number(ms+500*extra>baseline)
    mem.set(key,t)
  }
}
const random=rng(912770)
const pick=n=>Math.floor(random()*n)
const bits=n=>range(n).map(()=>pick(2)).join('')
const initial=prior(model)
function adaptive(s,against){
  let law=emptyLaw
  for(;;){
    const q=interpret(s,law).ask
    if(!q)break
    const prediction=inference(law,model).explain(q.code).value
    law=answer(law,q.code,against?reverse(prediction):prediction)
  }
  return law.replaceAll('?','0')
}
function holdout(){
  for(const family of ['local','parity','exception','uniform','oppose','agree']){
    for(let i=0;i<64;i++){
      const s=stage(6+pick(11),8+pick(17));s.seed=bits(s.width);s.wrap=!!pick(2)
      let target
      if(family==='local')target=bits(8).repeat(8)
      else if(family==='parity'){
        const eligible=range(64).filter(m=>m.toString(2).split('1').length>=5)
        const mask=eligible[pick(eligible.length)]
        target=range(64).map(k=>((m=>m.toString(2).split('1').length-1)(k&mask))%2).join('')
      }else if(family==='exception'){
        const preserve=range(8).map(j=>j*8+pick(8))
        target=[...initial].map((v,j)=>preserve.includes(j)?v:reverse(v)).join('')
      }else if(family==='uniform')target=bits(64)
      else target=adaptive(s,family==='oppose')
      const goal=gridFor(interpret(s,target),s)
      fresh.push([family,i,s.width,s.height,+s.wrap,s.seed,target,goal].join(','))
      run(family,i,'fresh',s,emptyLaw,target,goal)
    }
    console.log('Scored',family)
  }
}
holdout()
let old=''
for(const [index,row] of cases.entries()){
  if(row.part==='first')old=evidence(row)
  const s=stage(+row.w,+row.h)
  s.wrap=row.wrap==='1';s.seed=row.seed;s.pins=row.pins
  run(row.family,row.pair,row.part,s,row.part==='carry'?old:emptyLaw,row.private,row.goal,+row.ranked_ms)
  if((index+1)%288===0)console.log('Scored',index+1,'prior renderings')
}
deliver('holdout.csv',fresh)
deliver('dialogues.csv',log)
for(const [k,v] of mem)if(k.startsWith('cold ')||k.startsWith('carry ')||k.endsWith(' attention')||k.endsWith(' single')){
  console.log(k,v.n,'presses',(v.p/v.n).toFixed(2),'ms',Math.round(v.ms/v.n),'extra',(v.extra/v.n).toFixed(2),'worse',v.worse,v.attention)
}
