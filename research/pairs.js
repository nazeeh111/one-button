// Study plan bd4855b. All clicks here are synthetic midpoint activations.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {rng} from '../src/domain.js'
import {defaults,settings} from '../src/book.js'
import {SwitchScan} from '../src/scan.js'
import {pairs,answerPair,verifyPairs,pairTranscript,proofread,reply} from '../protocol/proofread.js'

const tasks=[],seed=728351,random=rng(seed)
const [header,...history]=readFileSync('research/results/proofread.csv','utf8').trim().split('\n')
const keys=header.split(',')
for(const raw of history){
  const fields=raw.split(',')
  const row=Object.fromEntries(keys.map((k,i)=>[k,fields[i]]))
  if(row.method==='pooled')tasks.push({id:+row.id,group:row.group,inside:row.inside===''?'':Number(row.inside),initial:row.initial,goal:row.goal,old:row})
}
assert.equal(tasks.length,1344)
for(let n=1;n<=60;n++)for(let j=0;j<10;j++){
  const input=Array.from({length:n},()=>Number(random()<.5))
  const goal=input.map(bit=>bit^Number(random()<j/9))
  tasks.push({id:tasks.length,group:'held',inside:'',initial:input.join(''),goal:goal.join('')})
}

// Four controls after the answer list. They matter only on a missed cycle.
function timings(step,extra){
  const scan=new SwitchScan({...defaults(),step,extra})
  let now=0
  const cost=[]
  for(let i=0;i<4;i++){
    scan.begin(8,now)
    for(let k=0;k<i;k++)assert(scan.tick(scan.until))
    const pick=scan.start+scan.span()/2
    assert.deepEqual(scan.pulse(pick,8),{type:'pick',index:i})
    cost.push(pick-now)
    now=pick
  }
  return cost
}
const {step,extra}=defaults()
const rate=timings(step,extra)
function fullRound(choices){
  const size=choices+4
  const s=new SwitchScan(defaults())
  s.begin(size,0)
  for(let i=0;i<size;i++)assert(s.tick(s.until))
  assert.equal(s.index,0)
  return s.start
}
const profiles=settings.step.flatMap(step=>settings.extra.map(extra=>({step,extra,cost:timings(step,extra),
  cases:0,slower:0,equal:0,maxLoss:-Infinity,pairs:0,one:0})))
function pooled(init,goal){
  let s=proofread(init.map(()=>2),init)
  const trace=[]
  let ms=0,shown=0
  const cycle=fullRound(s.page.length+1)
  while(s.page.length){
    const j=s.page.findIndex(i=>goal[i]!==s.shown[i])
    trace.push(j+1)
    ms+=rate[j+1]
    shown+=s.page.length
    s=reply(s,j<0?null:[s.page[j],goal[s.page[j]]])
  }
  assert.deepEqual(s.result,goal)
  return {grouped:trace.length,groupMs:ms,groupSeen:shown,groupMiss:ms+cycle}
}

function actual(s,goal){
  return s.choices.findIndex(v=>v.every((value,j)=>goal[s.page[j]]===value))
}
function run({id,group,inside,initial,goal,old}){
  const start=Array.from(initial,Number),g=Array.from(goal,Number),n=g.length
  assert.equal(start.length,n)
  const diff=start.filter((v,i)=>v!==g[i]).length
  const comparison=pooled(start,g)
  if(old){
    assert.equal(comparison.groupMs,+old.ms)
    assert.equal(comparison.grouped,+old.answers)
    assert.equal(comparison.groupSeen,+old.seen)
  }
  let s=pairs(start),one=pairs(start,true)
  let ms=0,oneMs=0,forks=0,failed=0,worst=0,slipAnswers=0,slipMs=0,ties=0
  const cycle=fullRound(s.choices.length)
  const counts=[0,0,0,0]
  while(s.page.length){
    const j=actual(s,g)
    for(let k=0;k<s.choices.length;k++)if(k!==j){
      forks++
      let path=answerPair(s,s.choices[k]),delay=ms+rate[k]
      while(path.page.length){
        const q=actual(path,g)
        delay+=rate[q]
        path=answerPair(path,path.choices[q])
      }
      if(!path.result||path.result.join('')!==goal)failed++
      const length=path.steps.length
      worst=Math.max(worst,length)
      ties+=Number(length>path.schedule.length)
      slipAnswers+=length
      slipMs+=delay
    }
    counts[j]++
    ms+=rate[j]
    s=answerPair(s,s.choices[j])
  }
  while(one.page.length){
    const j=actual(one,g)
    oneMs+=rate[j]
    one=answerPair(one,one.choices[j])
  }
  assert.deepEqual(verifyPairs(start,false,pairTranscript(s)),g)
  assert.deepEqual(verifyPairs(start,true,pairTranscript(one)),g)
  assert(s.counts.every(v=>v===2)&&one.counts.every(v=>v===2))
  const answers=s.steps.length
  for(const p of profiles){
    const a=counts.reduce((sum,c,i)=>sum+c*p.cost[i],0)
    const b=diff*p.cost[1]+(2*n-diff)*p.cost[0]
    p.cases++;p.slower+=Number(a>b);p.equal+=Number(a===b)
    p.maxLoss=Math.max(p.maxLoss,a-b);p.pairs+=a;p.one+=b
  }
  return {id,group,inside,initial,goal,n,diff,answers,ms,seen:s.counts.reduce((a,b)=>a+b,0),miss:ms+cycle,
    single:one.steps.length,oneMs,oneMiss:oneMs+fullRound(2),...comparison,
    rank0:counts[0],rank1:counts[1],rank2:counts[2],rank3:counts[3],
    forks,failed,worst,ties,slipAnswers,slipMs}
}
const rows=tasks.map(run)
function total(group){
  const cases=rows.filter(r=>group==='all'||group==='development'&&r.group!=='held'||r.group===group||group==='outside'&&r.inside===0)
  assert(cases.length>0&&(group!=='outside'||cases.length===253))
  const sum=k=>cases.reduce((a,r)=>a+r[k],0)
  const stats={}
  for(const k of ['n','diff','answers','ms','seen','miss','single','oneMs','oneMiss','grouped','groupMs','groupSeen','groupMiss','forks','failed','ties','slipAnswers','slipMs'])stats[k]=sum(k)
  const pairedQuestions=cases.reduce((a,r)=>a+(r.n>1?r.answers:0),0)
  function compare(a,b){
    const differences=cases.map(r=>a(r)-b(r))
    return {better:differences.filter(v=>v<0).length,equal:differences.filter(v=>v===0).length,
      worse:differences.filter(v=>v>0).length,largestLoss:Math.max(...differences),
      sumDelta:differences.reduce((x,y)=>x+y,0)}
  }
  const compareTo=(answers,ms,seen,miss)=>({
    answers:compare(r=>r.answers,r=>r[answers]),
    ms:compare(r=>r.ms,r=>r[ms]),
    extraPerItem:compare(r=>r.ms+1000*r.seen,r=>r[ms]+1000*r[seen]),
    firstMiss:compare(r=>r.miss,r=>r[miss]),
    pairsMiss:compare(r=>r.miss,r=>r[ms]),
    overheadPerPair:(sum(ms)-sum('ms'))/pairedQuestions
  })
  return {group,count:cases.length,...stats,pairedQuestions,longest:Math.max(...cases.map(r=>r.worst)),
    vsSingle:compareTo('single','oneMs','seen','oneMiss'),vsGrouped:compareTo('grouped','groupMs','groupSeen','groupMiss')}
}
const summary={seed,groups:['stable','changed','arbitrary','outside','new','development','held','all'].map(total),profiles}
const files={'pairs.json':JSON.stringify(summary,null,2),'pairs.csv':[Object.keys(rows[0]).join(','),...rows.map(row=>Object.values(row).join(','))].join('\n')}
for(const [name,body] of Object.entries(files)){
  const path='research/results/'+name
  if(process.argv.includes('--check'))assert.ok(readFileSync(path,'utf8')===body+'\n',name+' does not reproduce')
  else writeFileSync(path,body+'\n')
}
console.table(summary.groups.map(({group,count,n,answers,ms,oneMs,groupMs,forks,failed,longest})=>({group,count,n,answers,ms,oneMs,groupMs,forks,failed,longest})))
console.log('Clean route slower cases over all settings',profiles.reduce((a,p)=>a+p.slower,0))
assert(rows.every(r=>!r.failed&&r.worst<=r.answers+1&&r.answers===Math.max(r.n,2)))
assert(profiles.every(p=>!p.slower))
