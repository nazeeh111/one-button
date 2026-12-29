// Test the question policy against a separate hand-coded target generator.
// See CHECKS.md in commit 94fc0bb before inspecting the outputs.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {makeClip,fields,rng} from '../src/domain.js'
import {scopeModel} from '../protocol/timeline.js'
import {witness,verifyWitness} from '../protocol/witness.js'

const seed=931728,random=rng(seed)
const draw=list=>list[Math.floor(random()*list.length)]
const ids='all anchor after before second third near actor place weather palette action size light lens curve cut seconds either both pace'.split(' ')
function reference(clips,anchor,rule){
  const a=clips[anchor]
  return clips.map((x,i)=>{
    const distance=Math.abs(i-anchor),subject=x.actor===a.actor,place=x.place===a.place
    const simple={
      all:true,anchor:i===anchor,after:i>=anchor,before:i<=anchor,
      second:distance%2===0,third:distance%3===0,near:distance<2,
      either:subject||place,both:subject&&place,
      pace:(a.seconds<5)===(x.seconds<5)
    }
    return Number(Object.hasOwn(simple,rule)?simple[rule]:a[rule]===x[rule])
  }).join('')
}

const policies=['quick','fresh','slip','twice','unaided']
const robust=p=>['slip','twice','unaided'].includes(p)
let fallback=0
function simulate(masks,advice,policy,goal,flip=-1){
  const allowance=Number(['slip','unaided'].includes(policy))
  const preferred=['quick','slip'].includes(policy)?[advice]:[]
  const path=[],answers=[]
  function question(i){
    const answer=(goal[i]==='1')!==(path.length===flip)
    path.push((i+1)*(answer?1:-1))
    return answer
  }
  for(;;){
    const state=witness(masks,answers,{preferred,allowance})
    if(!state.question){
      const final=state.proof?verifyWitness(masks,state.proof):null
      return {path,final}
    }
    if(state.question.method==='fallback')fallback++
    const i=state.question.index
    const first=question(i)
    const value=policy==='twice'&&question(i)!==first?question(i):first
    answers.push([i,value])
    assert.ok(answers.length<2*masks.length)
  }
}
const cases=[],trials=[]
for(const width of [6,12,24])for(let k=0;k<96;k++){
  const clips=Array.from({length:width},()=>makeClip(Object.fromEntries(Object.entries(fields).map(([key,options])=>[key,draw(options)]))))
  const anchor=Math.floor(random()*width)
  const old=draw(ids),next=draw(ids.filter(id=>id!==old))
  const arbitrary=clips.map((_,i)=>i===anchor||random()<.5?'1':'0').join('')
  const word={name:'Switch direction',scope:[old],ops:[{key:'action',how:'invert'}]}
  const {masks,map,preferred}=scopeModel({title:'Test',kind:'film',clips},anchor,word,[])
  const truth=Object.fromEntries(ids.map(rule=>[rule,reference(clips,anchor,rule)]))
  assert.deepEqual(masks,[...new Set(Object.values(truth))])
  for(const [id,mask] of Object.entries(truth))assert.ok(map.get(mask).includes(id))
  const stable=truth[old],changed=truth[next]
  assert.deepEqual(preferred,[stable])
  const run={trial:cases.length,width,anchor,old,next,masks,stable,changed,arbitrary,paths:{}}
  cases.push(run)
  for(const arm of ['stable','changed','arbitrary']){
    const goal=run[arm],paths=run.paths[arm]={}
    for(const policy of arm==='arbitrary'?['quick','slip']:policies){
      const out=simulate(masks,stable,policy,goal)
      const branches=[]
      if(arm!=='arbitrary'&&robust(policy)){
        for(let i=0;i<out.path.length;i++)branches.push(simulate(masks,stable,policy,goal,i))
      }
      paths[policy]={...out,branches}
      const errors=branches.filter(r=>r.final!==goal).length
      trials.push({trial:run.trial,arm,policy,width,inside:masks.includes(goal),same:stable===changed,questions:out.path.length,
        exact:Number(out.final===goal),branches:branches.length,errors,
        checks:branches.reduce((n,b)=>n+b.path.length,0),worst:Math.max(out.path.length,...branches.map(b=>b.path.length))})
    }
  }
}
function aggregate(data){
  const total=k=>data.reduce((sum,r)=>sum+r[k],0)
  return {sessions:data.length,exact:total('exact'),answers:total('questions'),mean:+(total('questions')/data.length).toFixed(4),
    maximum:Math.max(...data.map(r=>r.questions)),flips:total('branches'),errors:total('errors'),
    answersWithFlip:total('checks'),longest:Math.max(...data.map(r=>r.worst))}
}
const arms=[]
for(const width of [0,6,12,24])for(const arm of ['stable','changed','arbitrary'])for(const policy of policies){
  const data=trials.filter(t=>t.arm===arm&&t.policy===policy&&(!width||t.width===width))
  if(!data.length)continue
  arms.push({width,arm,policy,...aggregate(data)})
  for(const subset of arm==='arbitrary'?['outside','inside']:arm==='changed'?['visible','same']:[]){
    const filtered=data.filter(t=>({outside:!t.inside,inside:t.inside,visible:!t.same,same:t.same})[subset])
    if(filtered.length)arms.push({width,arm,policy,subset,...aggregate(filtered)})
  }
}
const summary={seed,films:cases.length,fallback,arms}
const files={'checks.json':JSON.stringify(summary,null,2),'checks.jsonl':cases.map(x=>JSON.stringify(x)).join('\n'),
  'checks.csv':[Object.keys(trials[0]).join(','),...trials.map(x=>Object.values(x).join(','))].join('\n')}
for(const [name,body] of Object.entries(files)){
  const path='research/results/'+name
  if(process.argv.includes('--check'))assert.ok(readFileSync(path,'utf8')===body+'\n',name+' does not match')
  else writeFileSync(path,body+'\n')
}
console.log('Films',cases.length,'bounded solver fallbacks',fallback)
console.table(arms.filter(r=>!r.width&&(!r.subset||r.arm==='arbitrary')))
assert.equal(trials.filter(t=>t.inside&&(!t.exact||t.errors)).length,0,'A representable target was missed')
