import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {rng} from '../../src/domain.js'
import {wording,Wording,verifyWording} from '../../protocol/wording.js'
import {range} from '../core.js'

const random=rng(684015)
const flip=()=>Number(random()>=.5)
const rows=['family,n,id,private,single_ms,group_ms,presses,extra,paid_ms,oracle_presses,whole_shortcut,trace,exact']
const seed=['Meet earlier','Bring a coat','Make it quiet','Take the train','Come alone','Use the ramp','Go at ten','Sit outside']
const changes=['Meet later','Leave the coat','Make it bright','Take the bus','Come together','Use the lift','Go at three','Sit inside']
function run(input,truth,single){
  const r=new Wording(input,{single})
  let ms=0,extra=0,trace='',ref=0
  while(!r.done){
    const p=r.choices()
    const index=p.leaves.findIndex(v=>truth.startsWith(v.bits,r.used))
    const leaf=p.leaves[index]
    assert.ok(leaf)
    ms+=leaf.ms
    extra+=p.leaves.length-2
    trace+=String(p.leaves.length)+index+leaf.bits.length
    r.choose(leaf.bits,p.generation)
    ref+=leaf.reference
    assert.ok(ms<=ref&&ms+extra*500<=ref+1600)
  }
  const target=input.pairs.map((pair,i)=>pair[+truth[i]]).join('')
  assert.equal(verifyWording(input,r.result(),{single}),target)
  assert.equal(r.text,target)
  return {ms,extra,trace,presses:r.steps.length}
}
for(const family of ['accept','decline','uniform','alternate','runs','likely']){
  let sum=Array(5).fill(0),slower=0
  for(const n of [8,16,32,64])for(let id=0;id<64;id++){
    let b=['alternate','runs'].includes(family)?flip():0
    const truth=range(n).map(i=>{
      if(family==='accept')return 1
      if(family==='decline')return 0
      if(family==='uniform')return flip()
      if(family==='alternate')return (i+b)%2
      if(family==='runs'){if(i&&random()<.12)b=1-b;return b}
      return Number(random()<.85)
    }).join('')
    const input=wording(range(n).map(i=>[seed[i%8]+'.\n',changes[i%8]+'.\n']))
    const one=run(input,truth,true),group=run(input,truth,false)
    const yes=[...truth].filter(v=>v==='1').length
    const corrections=Math.min(yes,n-yes)
    const alternative=corrections+1
    const paid=group.ms+500*group.extra
    slower+=Number(paid>one.ms)
    sum=sum.map((v,i)=>v+[one.ms,group.ms,group.presses,paid,alternative][i])
    rows.push([family,n,id,truth,one.ms,group.ms,group.presses,group.extra,paid,alternative,+(corrections===0),group.trace,1].join(','))
  }
  console.log(family, ...sum.map(n=>Math.round(n/256*1000)/1000),slower)
}
const data=rows.join('\n')+'\n'
const out=new URL('wording.csv',import.meta.url)
if(process.argv.includes('--write'))writeFileSync(out,data,{flag:'wx'})
else assert.equal(readFileSync(out,'utf8'),data)
console.log('Replayed',rows.length-1,'pairs of independent text choices.')
