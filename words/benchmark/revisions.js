import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {rng} from '../../src/domain.js'
import {family,spans,WordDraft} from '../../protocol/utterance.js'
import {slotTime} from '../../workshop/phrases.js'
import {WordSession} from '../messages.js'
import {paths,pairChoices,inverse} from '../scope.js'

function compare(file,rows){
  const path=new URL(file,import.meta.url)
  const body=rows.join('\n')+'\n'
  if(process.argv.includes('--write'))writeFileSync(path,body,{flag:'wx'})
  else assert.ok(readFileSync(path,'utf8')===body,'unexpected change to '+file)
}
function pick(s,id){
  const f=s.state
  assert.equal(f.effect,null)
  const i=f.items.findIndex(r=>r.id===id)
  assert.ok(i>=0,'missing '+id+' under '+f.title)
  s.choose(id,f.serial)
  return [i,f.items.length]
}
function follow(s,seq){
  return seq.split(' ').map(id=>pick(s,id))
}
const price=steps=>[steps.length,steps.reduce((sum,[i])=>sum+slotTime(i),0),
  steps.reduce((sum,[,n])=>sum+500*Math.max(n-2,0),0)]
const more=(a,b)=>a.map((n,i)=>n-b[i])
const result=(bits,literal)=>[literal,...[...bits].map(b=>b==='0'?'blue':literal)].join(' ')
const examples=p=>family([spans(Array(p.length+1).fill('blue').join(' ')),spans(result(p,'red'))])
function prompt(s){
  const steps=[pick(s,'change')]
  while(s.state.key==='groups')steps.push(pick(s,'set0'))
  steps.push(pick(s,'at1'))
  // A made-up word absent from the examples. Actually enter it using the
  // visible spelling menu, which is the costly part of a naive correction.
  steps.push(...follow(s,'spell letters2 char4 letters3 char2 letters2 char2 letters2 char5 done'))
  assert.equal(s.state.key,'scope')
  assert.ok(s.state.proposed.startsWith('quor '))
  return steps
}
const [cols,...cells]=readFileSync(new URL('masks.csv',import.meta.url),'utf8').trimEnd().split('\n').map(s=>s.split(','))
const keys=['mistake','repair','spellagain','original','enhanced','individual']
const costs=[['regime','m','id','proposal','target','wrong','first','better',...keys.flatMap(k=>['presses','ms','reading'].map(u=>k+'_'+u))].join(',')]
for(const values of cells){
  const {regime,m,id,proposal:p,target:t,route}=Object.fromEntries(cols.map((key,i)=>[key,values[i]]))
  if(regime.startsWith('exhaustive'))continue
  const initial=examples(p)
  const run=(options={})=>new WordSession({initial,destination:'the pad',groupsEnabled:false,...options})
  const wrong=paths(p).find(o=>o.bits!==undefined&&o.bits!==t)
  const s=run()
  prompt(s)
  const mistake=follow(s,wrong.id)
  assert.equal(s.text,result(wrong.bits,'quor'))
  const repair=follow(s,'fix')
  assert.equal(s.state.key,'scope')
  const first=price(follow(s,route))
  assert.equal(s.text,result(t,'quor'))
  assert.equal(s.draft.operations.length,1)
  assert.deepEqual(s.draft.family,initial)
  assert.equal(s.library.length,0)
  const legacy=run({repairs:false})
  legacy.startScope(1,'quor',()=>{})
  const redo=[...follow(legacy,wrong.id+' undo'),...prompt(legacy)]
  const finish=follow(legacy,route)
  assert.equal(legacy.text,s.text)
  const opposite=p.includes('0')&&p.includes('1')&&t===[...p].map(inverse).join('')
  const alternative=opposite?'opposite':route
  const second=run()
  second.startScope(1,'quor',()=>{})
  const enhanced=price(follow(second,alternative))
  assert.equal(second.text,s.text)
  const simple=run()
  follow(simple,'more individual back')
  simple.startScope(1,'quor',()=>{})
  const independent=price([...t].map(bit=>pick(simple,'bit'+bit)))
  assert.equal(simple.text,s.text)
  assert.equal(simple.state.key,'message')
  costs.push([regime,m,id,p,t,wrong.id,route,alternative,...price(mistake),...price([...mistake,...repair]),
    ...price(redo),...first,...enhanced,...independent].join(','))
  assert.deepEqual(more(first,price(finish)),[0,0,p.includes('0')?500:0])
  if((costs.length-1)%768===0)console.log(costs.length-1,'corrections and comparisons')
}
assert.equal(costs.length,3073)

const u=rng(111207)
const pickInt=n=>Math.floor(u()*n)
const anyMask=n=>Array.from({length:n},()=>String(pickInt(2))).join('')
const invert=p=>[...p].map(inverse).join('')
const histories=[]
for(let j=0;j<1024;j++){
  const n=3+pickInt(10)
  const original=Array(n).fill('sea').join(' ')
  const s=new WordSession({initial:family([spans(original)])})
  const d=s.draft
  const mask=anyMask(n-1),edits=[]
  d.apply(1,'sky',mask,d.generation)
  const count=1+pickInt(5)
  for(let k=0;k<count;k++){
    const gap=pickInt(5)===0
    const pos=gap?2*(1+pickInt(n)):2*pickInt(n)+1
    const values=(gap?[', ','. ',' ','! ']:['sea','sky','oak','rain','Ω']).filter(v=>v!==d.row[pos])
    const word=values[pickInt(values.length)]
    d.apply(pos,word,'0'.repeat(d.scope(pos).matches.length),d.generation)
    edits.push([pos,word])
  }
  const next=j%5===0?invert(mask):anyMask(n-1)
  const before=d.text,gen=d.generation
  // Cancel the oldest operation through the exact visible choices.
  s.edit()
  follow(s,'more history edit0 where back back back back')
  assert.equal(s.state.key,'message')
  assert.equal(d.generation,gen)
  assert.equal(d.text,before)
  const draft=d.previewRevision(0,next,gen)
  follow(s,'more history edit0 where choose')
  for(let pos=0;pos<next.length;pos+=2){
    const choice=pairChoices('1'.repeat(Math.min(2,next.length-pos))).indexOf(next.slice(pos,pos+2))
    pick(s,'pair'+choice)
  }
  assert.equal(d.text,draft.text)
  assert.equal(d.generation,gen+Number(draft.allowed))
  if(draft.allowed){
    assert.equal(s.state.key,'message')
    pick(s,'undo')
    assert.equal(d.text,before)
    pick(s,'redo')
    assert.equal(d.text,draft.text)
  }else assert.equal(d.text,before)
  assert.equal(d.family.rows.length,1)
  assert.equal(d.operations.length,count+1)
  histories.push(JSON.stringify([n,mask,edits,next,before,d.text,[...draft.kept].sort((a,b)=>a-b),draft.allowed]))
}
const long=new WordDraft('sea sea')
long.apply(1,'sky','1',0)
for(let j=0;j<80;j++)long.apply(3,j%2?'sea':'sky'+j,'0'.repeat(long.scope(3).matches.length),long.generation)
assert.equal(long.operations.length,64)
assert.equal(long.text,'sky sea')
assert.equal(long.origin.join(''),'sky sea')
long.revise(63,'',long.generation,'rain')
assert.equal(long.text,'sky rain')
assert.equal(long.history(true,long.generation),'sky sea')
compare('repairs.csv',costs)
compare('overlap.jsonl',histories)
console.log('Verified 3072 unfamiliar spelling repairs, all follower reversals, fixed individual answers and 1024 overlaps.')
