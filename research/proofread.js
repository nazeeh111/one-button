// Protocol dd8ff29. All targets and wrong answers are synthetic.
// No person supplied the answer labels. Times are modeled using SwitchScan.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {proofread,reply,transcript,verifyReading} from '../protocol/proofread.js'
import {rng} from '../src/domain.js'
import {SwitchScan} from '../src/scan.js'
import {defaults} from '../src/book.js'

const seed=928047,random=rng(seed),tasks=[]
const lines=readFileSync('research/results/checks.jsonl','utf8').trim().split('\n')
for(const raw of lines){
  const entry=JSON.parse(raw)
  for(const arm of ['stable','changed','arbitrary']){
    const goal=entry[arm]
    tasks.push({id:tasks.length,group:arm,origin:entry.trial,inside:Number(entry.masks.includes(goal)),
      initial:entry.stable,goal,oldExact:Number(entry.paths[arm].slip.final===goal),oldAnswers:entry.paths[arm].slip.path.length})
  }
}
for(let n=1;n<=60;n++){
  for(const [j,policy] of ['reverse','off','on','exception',.05,.2,.5,.8].entries()){
    const start=Array.from({length:n},()=>Number(random()<.5))
    const k=policy==='exception'?Math.floor(random()*n):-1
    const target=start.map((v,i)=>policy==='off'?0:policy==='on'?1:
      v^Number(policy==='reverse'||i===k||(typeof policy==='number'&&random()<policy)))
    tasks.push({id:tasks.length,group:'new',origin:8*(n-1)+j,inside:'',initial:start.join(''),goal:target.join(''),oldExact:'',oldAnswers:''})
  }
}
assert.equal(tasks.length,1344)
const methods={
  one:{width:1,allowance:1},fixed:{width:3,allowance:1,fixed:true},pooled:{width:3,allowance:1},once:{width:3,allowance:0}
}

function honest(s,g){
  const i=s.page.find(k=>s.shown[k]!==g[k])
  return i===undefined?null:[i,g[i]]
}
function forcedErrors(s,g){
  // Agreeing with a page containing any mismatch is false. Correcting
  // an already correct binary option is the only other kind of false answer.
  const wrong=s.page.filter(i=>g[i]===s.shown[i]).map(i=>[i,1-g[i]])
  if(wrong.length<s.page.length)wrong.push(null)
  return wrong
}
function minimum(n,h,w,b){
  const remaining=(b+1)*n-h
  return h+Math.max(n>h?b+1:b,Math.ceil(remaining/w))
}
function run(t,name){
  const g=Array.from(t.goal,Number),initial=Array.from(t.initial,Number),n=g.length
  const diff=g.filter((v,i)=>initial[i]!==v).length
  const sizes=g.map(()=>2),opts=methods[name]
  let s=proofread(sizes,initial,opts)
  const scanner=new SwitchScan(defaults())
  let ms=0,seen=0,errors=0,unfinished=0,forks=0,worst=0,forkAnswers=0
  while(s.page.length){
    const answer=honest(s,g)
    if(name==='pooled')for(const wrong of forcedErrors(s,g)){
      let trial=reply(s,wrong)
      while(trial.page.length){
        assert(trial.steps.length<3*n)
        trial=reply(trial,honest(trial,g))
      }
      worst=Math.max(worst,trial.steps.length)
      forkAnswers+=trial.steps.length
      forks++
      if(!trial.result)unfinished++
      else if(trial.result.join('')!==t.goal)errors++
    }
    seen+=s.page.length
    const size=s.page.length+1,index=answer===null?0:s.page.indexOf(answer[0])+1
    if(scanner.running)scanner.open(size,ms)
    else scanner.begin(size,ms)
    for(let i=0;i<index;i++)assert(scanner.tick(scanner.until))
    ms=scanner.start+scanner.span()/2
    assert.deepEqual(scanner.pulse(ms,size),{type:'pick',index})
    s=reply(s,answer)
    assert(s.steps.length<=3*n)
  }
  const exact=Number(!!s.result&&s.result.join('')===t.goal)
  if(s.result)assert.deepEqual(verifyReading(sizes,initial,transcript(s),opts),s.result)
  const min=minimum(n,diff,opts.width,opts.allowance)
  return {...t,method:name,n,diff,exact,answers:s.steps.length,min,seen,ms,withReading:ms+seen*1000,
    forks,errors,unfinished,worst,forkAnswers}
}
const results=tasks.flatMap(t=>Object.keys(methods).map(name=>run(t,name)))
function totals(group,method){
  const rows=results.filter(r=>r.method===method&&(group==='all'||r.group===group||group==='outside'&&r.inside===0))
  const sum=key=>rows.reduce((a,r)=>a+r[key],0)
  return {group,method,count:rows.length,exact:sum('exact'),answers:sum('answers'),min:sum('min'),
    excess:rows.filter(r=>r.answers!==r.min).length,seen:sum('seen'),ms:sum('ms'),withReading:sum('withReading'),
    forks:sum('forks'),errors:sum('errors'),unfinished:sum('unfinished'),worst:Math.max(...rows.map(r=>r.worst)),
    forkAnswers:sum('forkAnswers'),...(method==='pooled'?{comparisons:['one','fixed'].map((key,j)=>{
      const pairs=rows.map(r=>results[4*r.id+j])
      const counts=k=>({better:rows.filter((r,i)=>r[k]<pairs[i][k]).length,equal:rows.filter((r,i)=>r[k]===pairs[i][k]).length,
        worse:rows.filter((r,i)=>r[k]>pairs[i][k]).length})
      return {against:key,answers:counts('answers'),ms:counts('ms'),withReading:counts('withReading')}
    })}:{})}
}
const summary={seed,groups:['stable','changed','arbitrary','outside','new','all'].flatMap(group=>Object.keys(methods).map(name=>totals(group,name)))}
const output={'proofread.json':JSON.stringify(summary,null,2),'proofread.csv':[Object.keys(results[0]).join(','),...results.map(r=>Object.values(r).join(','))].join('\n')}
for(const [file,body] of Object.entries(output)){
  const path='research/results/'+file
  if(process.argv.includes('--check'))assert.ok(readFileSync(path,'utf8')===body+'\n',file+' does not reproduce')
  else writeFileSync(path,body+'\n')
}
console.table(summary.groups.filter(r=>r.method==='pooled'||r.group==='all').map(({comparisons,...r})=>r))
console.log('Pooled vs individual and fixed',JSON.stringify(summary.groups.find(r=>r.group==='all'&&r.method==='pooled').comparisons))
assert(results.every(r=>r.exact&&!r.errors&&!r.unfinished))
assert(results.every(r=>r.answers>=r.min))
