// Every transition below goes through the production single-edge scanner.
// Use a private oracle solely to select a displayed option, never to sort it.
import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {stage,gridFor} from '../core.js'
import {newWork,shot,rowsFor,validState} from '../project.js'
import {Archive} from '../archive.js'
import {SwitchActor} from './switch.js'
import {slotTime} from '../phrases.js'

const model=JSON.parse(readFileSync(new URL('../model.json',import.meta.url)))
const source=readFileSync(new URL('holdout.csv',import.meta.url),'utf8').trimEnd().split('\n')
const head=source.shift().split(',')
const records=source.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[head[i],v])))
const lines=['family,id,charge,slip,slipped,edges,total_ms,answer_edges,answer_ms,extra,questions,budget_ms,with_reading_ms,overrun_ms,trace']
const stats={}
function driver(row){
  const s=stage(+row.width,+row.height);s.seed=row.seed;s.wrap=!!Number(row.wrap)
  const w=newWork('Unfamiliar work');w.scenes=[shot('First scene',s)]
  const a=new Archive()
  a.state.projects=[w]
  return new SwitchActor(model,a)
}
function run(row,charge,slip,single){
  const a=driver(row)
  const original=JSON.stringify(a.archive.state)
  a.path('finish',charge===0?'next':'group')
  if(charge&&charge!==500)a.path('cost','cost'+charge)
  assert.equal(JSON.stringify(a.archive.state),original)
  let answers=0,spent=0,extra=0,questions=0,slipped=false,trace=''
  while(a.question){
    const q=a.question
    const group=a.page.view.groups
    const bits=group?group.map(x=>row.truth[x.code]).join(''):row.truth[q.code]
    const replies=a.ids.filter(id=>group?id.startsWith('group'):id==='0'||id==='1')
    const match=replies.find(id=>group?bits.startsWith(id.slice(5)):id===bits)
    assert.ok(match)
    const pos=replies.indexOf(match)
    if(slip&&!slipped&&replies.some(t=>t.length>6)){
      const offer=a.ids.slice(),snapshot=JSON.stringify(a.page.view.work)
      const wrong=replies.find(id=>id!==match)
      a.path(wrong)
      if(!a.ids.includes('undo'))a.path('cancel')
      a.path('undo')
      slipped=true
      assert.deepEqual(a.ids,offer)
      assert.equal(JSON.stringify(a.page.view.work),snapshot)
    }
    const start=a.time
    a.path(match)
    const elapsed=a.time-start
    assert.equal(elapsed,slotTime(pos))
    spent+=elapsed;answers++;extra+=replies.length-2
    const n=group?match.length-5:1
    questions+=n
    trace+=String(replies.length)+pos+n
    if(charge){
      const ref=single[questions-1]
      assert.ok(spent<=ref)
      assert.ok(spent+extra*charge<=ref+1600)
    }else single.push(spent)
  }
  assert.equal(a.page.title,'Scene ready')
  assert.equal(JSON.stringify(a.archive.state),original)
  a.path('apply')
  assert.equal(questions,single.length)
  assert.ok(validState(a.archive.state))
  assert.equal(gridFor(rowsFor(a.work,a.editor.scene),a.editor.scene.stage),row.goal)
  const report=a.report()
  assert.equal(report.edges,report.choices+1)
  const limit=single.at(-1),paid=spent+extra*charge,overrun=paid-limit
  lines.push([row.family,row.id,charge,+slip,+slipped,report.edges,report.ms,answers,spent,extra,questions,limit,paid,overrun,trace].join(','))
  const key=charge+(slip?'-slip':'-clean')
  const s=stats[key]??={count:0,slower:0,worst:-Infinity,slipped:0,edges:0,total:0,answers:0,scan:0,extra:0,paid:0}
  s.count++;s.slower+=+(overrun>0);s.worst=Math.max(s.worst,overrun);s.slipped+=+slipped
  s.edges+=report.edges;s.total+=report.ms;s.answers+=answers;s.scan+=spent;s.extra+=extra;s.paid+=paid
}
for(const [i,row] of records.entries()){
  const ref=[]
  run(row,0,false,ref)
  for(const charge of [250,500,1000])run(row,charge,false,ref)
  run(row,500,true,ref)
  if((i+1)%64===0)console.log('Controller completed',i+1,'projects')
}
for(const [key,s] of Object.entries(stats)){
  for(const field of ['edges','total','answers','scan','extra','paid'])s[field]=Math.round(s[field]*1000/s.count)/1000
  console.log(key,JSON.stringify(s))
}
const data=lines.join('\n')+'\n',out=new URL('controller.csv',import.meta.url)
if(process.argv.includes('--write'))writeFileSync(out,data,{flag:'wx'})
else assert.equal(readFileSync(out,'utf8'),data)
