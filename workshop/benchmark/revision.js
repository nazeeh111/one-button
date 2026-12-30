import {strict as assert} from 'node:assert'
import {readFileSync,writeFileSync} from 'node:fs'
import {emptyLaw,answer,interpret,gridFor,range,stage,known} from '../core.js'
import {predicates,reverseWhen,treeStats,nextProbe} from '../revise.js'
import {rng} from '../../src/domain.js'

const flip=(table,condition)=>[...table].map((v,i)=>condition[i]==='1'?String(1-Number(v)):v).join('')
const random=rng(91727)
const pick=n=>Math.floor(n*random())
const bits=n=>range(n).map(()=>pick(2)).join('')
const grid=(s,t)=>gridFor(interpret(s,t),s)
function elicit(target){
  const replies=[]
  for(;;){
    const probe=nextProbe(replies)
    if(probe.type==='review')return {fitted:probe.item.table,replies}
    if(probe.type==='outside')return {fitted:'',replies}
    replies.push([probe.q,target[probe.q]])
  }
}
function teach(s,prior,privateTable){
  let law=prior,n=0
  for(;;){
    const r=interpret(s,law)
    if(r.complete)return {n,law,output:gridFor(r,s)}
    const q=r.ask.code
    law=answer(law,q,privateTable[q])
    n++
  }
}
function target(family,number,a,b,t,change){
  const first=teach(a,emptyLaw,t)
  const desired=flip(t,change)
  const cold=teach(b,emptyLaw,desired)
  const plain=teach(b,first.law,desired)
  const {fitted,replies}=elicit(change)
  const revised=teach(b,reverseWhen(first.law,fitted),desired)
  const goal=grid(b,desired)
  const right=revised.output===goal
  if(family!=='outside'){assert.ok(right);assert.equal(fitted,change)}
  else assert.notEqual(fitted,change)
  const index=predicates.findIndex(p=>p.table===change)
  const inspect=replies.length
  const direct=index===-1?-1:slots(index,predicates.length)
  const ms=replies.reduce((acc,[,v])=>acc+(v==='0'?1125:3050),0)
  // The fallback supposes that the director recognizes an incorrect result
  // after completing the proposed answers, then starts with fresh evidence.
  const cost=inspect+revised.n
  const restart=cost+(right?0:cold.n)
  return [family,number,t,change,a.width,a.height,Number(a.wrap),a.seed,b.width,b.height,Number(b.wrap),b.seed,
    first.law,replies.map(([i,v])=>i.toString(16).padStart(2,'0')+v).join(''),fitted,
    cold.n,plain.n,Number(plain.output===goal),inspect,revised.n,cost,Number(right),restart,
    ms,direct,known(revised.law)].join(',')
}
function slots(i,n){
  const k=Math.min(5,n),part=Math.floor(n/k),remainder=n%k
  let a=0
  for(let j=0;j<k;j++){
    const size=part+Number(j<remainder)
    if(i<a+size)return (j===0?1125:j*1600+1450)+(size===1?0:slots(i-a,size))
    a+=size
  }
  throw Error('Invalid ordinal')
}
const stats=treeStats()
assert.equal(stats.leaves,predicates.length)
assert.equal(stats.mass,1)
console.log(stats)
for(const p of predicates)assert.equal(elicit(p.table).fitted,p.table)
const raw=readFileSync(new URL('./cases.csv',import.meta.url),'utf8').trimEnd().split('\n').slice(1).filter(l=>l.startsWith('changed,'))
assert.equal(raw.length,288)
const data=['family,id,private,change,w,h,wrap,seed,w2,h2,wrap2,seed2,inherited,answers,fitted,cold,old_asks,old_ok,probes,more,total,exact,restart,probe_ms,direct_ms,known']
for(let i=0;i<96;i++){
  const stageOf=entry=>{const r=entry.split(','),s=stage(Number(r[3]),Number(r[4]));s.wrap=r[5]==='1';s.seed=r[6];return s}
  const first=raw[3*i],cold=raw[3*i+1]
  const t=first.split(',')[8]
  const mask=range(64).map(j=>Number(!!(j&2))).join('')
  assert.equal(flip(t,mask),cold.split(',')[8])
  data.push(target('retest',i,stageOf(first),stageOf(cold),t,mask))
}
const existing=new Set(predicates.map(p=>p.table))
for(let i=0;i<768;i++){
  const t=bits(64),w=6+pick(10),h=8+pick(13)
  const a=stage(w,h),b=stage(w+1,h+3)
  a.wrap=random()<.5;b.wrap=!a.wrap;a.seed=bits(w);b.seed=bits(w+1)
  let mask=i<384?predicates[pick(predicates.length)].table:bits(64)
  while(i>=384&&existing.has(mask))mask=bits(64)
  data.push(target(i<384?'inside':'outside',i%384,a,b,t,mask))
}
const file=new URL('./revisions.csv',import.meta.url)
const result=data.join('\n')+'\n'
if(process.argv.includes('--write'))writeFileSync(file,result,{flag:'wx'})
else assert.equal(readFileSync(file,'utf8'),result)
console.log('Rechecked all compact predicates, the motivating 96 pairs and 768 new pairs.')
