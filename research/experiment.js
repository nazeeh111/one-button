import { writeFileSync,readFileSync,mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { rng } from '../src/domain.js'
import { workloads,policies,studySeed,runSession,tasksPerSession } from './tasks.js'
import { profiles,updateTotals } from './timing.js'
import { semantics,paths,alternatives,corrections } from './mechanisms.js'
import { rehearsal } from '../src/replay.js'

const check=process.argv.includes('--check')
const root='research/results'
const seeds=32
const reps=3000
function mean(xs){return xs.reduce((a,b)=>a+b,0)/xs.length}
function round(x){return Math.round(x*10000)/10000}
function interval(diffs) {
  // Percentiles of paired mean differences, not individual presses.
  const random=rng(490617)
  const dist=[]
  for(let rep=0;rep<reps;rep++){
    let total=0
    for(let j=0;j<diffs.length;j++)total+=diffs[Math.floor(random()*diffs.length)]
    dist.push(total/diffs.length)
  }
  dist.sort((a,b)=>a-b)
  return {mean:round(mean(diffs)),lo:round(dist[Math.floor(.025*reps)]),hi:round(dist[Math.ceil(.975*reps)-1])}
}
function emit(path,str) {
  if(check)assert.equal(readFileSync(root+'/'+path,'utf8')===str,true,'Mismatch in '+path)
  else writeFileSync(root+'/'+path,str)
}
if(!check)mkdirSync(root,{recursive:true})
const summary={simulationOnly:true,seeds,studySeed,tasksPerSession,bootstrapReplicates:reps,completed:0,arms:{},paired:{},sensitivity:{}}
const fields=['seed','condition','policy','presses','ms','questions','instruction','applied','partial','repairs']
let csv=fields.concat(Array.from({length:tasksPerSession},(_,i)=>'pressesAfter'+(i+1))).join(',')+'\n'
const timing={}
const example={}
for(const [conditionIndex,condition] of workloads.entries()){
  const arms={}
  const records={}
  for(const policy of policies){
    const rows=[]
    records[policy]=rows
    for(let i=0;i<seeds;i++){
      const seed=studySeed+i
      const run=runSession(seed,condition,policy)
      summary.completed++
      if(i===0&&condition==='relative')example[policy]=run.log
      csv+=fields.map(k=>run[k]).concat(run.turns.map(x=>x.presses)).join(',')+'\n'
      updateTotals(timing,run.log,seed+10000*conditionIndex,policy)
      delete run.log
      rows.push(run)
    }
    const metrics=Object.fromEntries(fields.slice(3).map(k=>[k,round(mean(rows.map(r=>r[k])))]))
    const cumulative=Array.from({length:tasksPerSession},(_,t)=>round(mean(rows.map(r=>r.turns[t].presses))))
    arms[policy]={...metrics,cumulative}
    console.log(condition,policy,'sessions',rows.length,'presses',metrics.presses,'seconds',round(metrics.ms/1000))
  }
  const paired={}
  for(const other of ['fixed','ranked','preset']){
    const savings=records[other].map((r,i)=>r.presses-records.induced[i].presses)
    const seconds=records[other].map((r,i)=>(r.ms-records.induced[i].ms)/1000)
    paired[other+'MinusInduced']={presses:interval(savings),seconds:interval(seconds),wins:savings.filter(n=>n>0).length,ties:savings.filter(n=>n===0).length}
  }
  summary.arms[condition]=arms
  summary.paired[condition]=paired
}
const demo=rehearsal()
summary.replay={presses:demo.presses,menuTimeMs:demo.scanTimeMs,illustratedDurationSeconds:round(demo.duration)}
summary.sensitivity={profiles,results:Object.values(timing).map(row=>({...row,errorPercent:round(100*row.wrong/row.choices)}))}
summary.semantics=semantics()
summary.customPaths=paths()
summary.corrections=corrections()
summary.ideas=alternatives(240)
assert.equal(summary.completed,seeds*workloads.length*policies.length)
console.log('Sessions verified',summary.completed,'·',summary.completed*tasksPerSession,'complete target shots and cards')
emit('sessions.csv',csv)
emit('trace.json',JSON.stringify(example,null,2)+'\n')
emit('summary.json',JSON.stringify(summary,null,2)+'\n')
console.log(check?'All published simulation files reproduced.':'Wrote session table, trace and summary.')
