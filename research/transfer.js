import assert from 'node:assert/strict'
import {writeFileSync,readFileSync} from 'node:fs'
import {makeClip,fields,rng} from '../src/domain.js'
import {scopeRules,scopeLesson,shotId} from '../protocol/timeline.js'
import {patternNames} from '../src/patterns.js'

const sessions=192, seed=724519
const random=rng(seed)
const choose=a=>a[Math.floor(random()*a.length)]
function build(count,linked){
  const clips=Array.from({length:count},()=>makeClip(Object.fromEntries(Object.entries(fields).map(([key,a])=>[key,choose(a)]))))
  if(linked){
    for(let j=0;j<count;j++){
      const flag=j===0||j===3
      clips[j].actor=flag?'Birds':'Moth'
      clips[j].place=flag?'City':'Dunes'
    }
  }
  return {kind:'film',title:'Stage',clips}
}
function select(policy,project,prior,truth){
  const labels={}
  let n=0
  for(;;){
    const step=scopeLesson(project,0,labels,policy==='fresh'?undefined:prior)
    if(step.question){
      const id=step.question.id
      labels[id]=truth.includes(id)
      n++
      assert.ok(n<project.clips.length)
      continue
    }
    const errors=project.clips.filter((_,j)=>step.selected.includes(shotId(j))!==truth.includes(shotId(j))).length
    assert.ok(step.ids.length)
    return {n,errors,prior:policy==='first'?step.ids.slice(0,1):step.ids}
  }
}
const result={sessions,seed,arms:[]},raw=[]
for(let i=0;i<sessions;i++){
  const movies=[build(6,true),build(12,false),build(12,false),build(12,false)]
  const first=choose(Object.keys(patternNames)), second=choose(Object.keys(patternNames).filter(k=>k!==first))
  for(const drift of [false,true])for(const policy of ['fresh','first','carry']){
    let prior
    movies.forEach((movie,j)=>{
      const id=drift&&j>=2?second:first
      const target=scopeRules(movie.clips[0],0).find(r=>r.id===id)
      const truth=movie.clips.map((clip,i)=>({id:shotId(i),clip,i})).filter(r=>target.includes(r)).map(r=>r.id)
      const out=select(policy,movie,prior,truth)
      prior=out.prior
      if(!drift&&policy!=='first')assert.equal(out.errors,0)
      raw.push({i,drift,policy,project:j+1,id,answers:out.n,corrections:out.errors,surviving:prior.length})
    })
  }
}
for(const drift of [false,true])for(const policy of ['fresh','first','carry'])for(const project of [1,2,3,4]){
  const arr=raw.filter(r=>r.drift===drift&&r.policy===policy&&r.project===project)
  const mean=k=>+(arr.reduce((sum,r)=>sum+r[k],0)/arr.length).toFixed(4)
  result.arms.push({drift,policy,project,answers:mean('answers'),exact:arr.filter(r=>!r.corrections).length,corrections:mean('corrections'),surviving:mean('surviving')})
}
const data=['session,changed,policy,project,trueRule,answers,corrections,compatible',...raw.map(row=>Object.values(row).join(','))]
console.table(result.arms)
for(const [name,value] of [['transfer.json',JSON.stringify(result,null,2)],['transfer.csv',data.join('\n')]]){
  const path='research/results/'+name
  if(process.argv.includes('--check'))assert.ok(readFileSync(path,'utf8')===value+'\n','Mismatch in '+name)
  else writeFileSync(path,value+'\n')
}
