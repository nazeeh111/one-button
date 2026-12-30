import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {repliesOnly} from '../reject.js'
import {rule} from '../project.js'
import {answer,range,stage,interpret,gridFor,synthesize} from '../core.js'
import {rng} from '../../src/domain.js'

function records(file){
  const content=readFileSync(new URL('./'+file+'.csv',import.meta.url),'utf8').trimEnd().split('\n')
  const fields=content.shift().split(',')
  return content.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[fields[i],v])))
}
const transfer=['family,id,probes,retained,valuable,followups,total,reset,blind_restart,exact']
for(const row of records('revisions')){
  const s={...stage(Number(row.w2),Number(row.h2)),wrap:row.wrap2==='1',seed:row.seed2}
  const instructions=[...row.private].map((v,i)=>String(Number(v)^Number(row.change[i]))).join('')
  const accepted=row.answers.match(/.{3}/g).map(v=>[parseInt(v.slice(0,2),16),v[2]])
  const {revised,retained}=repliesOnly(rule('Previous',row.inherited),accepted)
  let table=revised.law
  let n=0
  for(;;){
    const run=interpret(s,table)
    if(run.complete){
      assert.equal(gridFor(run,s),gridFor(interpret(s,instructions),s))
      break
    }
    table=answer(table,run.ask.code,instructions[run.ask.code])
    n++
  }
  const valuable=Number(row.cold)-n
  assert.ok(valuable>=0&&valuable<=retained)
  transfer.push([row.family,row.id,accepted.length,retained,valuable,n,accepted.length+n,row.cold,row.restart,1].join(','))
}
const random=rng(88293)
const examples=['sample,width,height,wrap,grid,law,pins,exceptions']
for(let i=0;i<384;i++){
  const w=6+Math.floor(11*random()),h=8+Math.floor(17*random())
  const s=stage(w,h)
  s.wrap=random()<.5
  const grid=range(w*h).map(()=>Number(random()<.5)).join('')
  s.seed=grid.slice(0,w)
  const result=synthesize(s,grid)
  assert.equal(gridFor(interpret(result.stage,result.law),result.stage),grid)
  examples.push([i,w,h,Number(s.wrap),grid,result.law,result.stage.pins,result.count].join(','))
}
for(const [name,lines] of [['rejection',transfer],['literal',examples]]){
  const path=new URL('./'+name+'.csv',import.meta.url)
  if(process.argv.includes('--write'))writeFileSync(path,lines.join('\n')+'\n',{flag:'wx'})
  else assert.equal(readFileSync(path,'utf8'),lines.join('\n')+'\n')
  console.log('Verified',name,lines.length-1,'cases')
}
