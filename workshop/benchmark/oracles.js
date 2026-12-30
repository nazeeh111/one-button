import {strict as assert} from 'node:assert'
import {readFileSync,writeFileSync} from 'node:fs'
import {range,stage,interpret,emptyLaw,answer,cert} from '../core.js'
import {smallest,featureCount,cases,maskConflict,completeByFacts} from '../features.js'
import {rule} from '../project.js'
import {prior} from '../learner.js'

const model=JSON.parse(readFileSync(new URL('../model.json',import.meta.url)))
const source=readFileSync(new URL('cases.csv',import.meta.url),'utf8').trimEnd().split('\n')
const head=source.shift().split(',')
const data=source.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[head[i],v])))
const ordinary=range(64).filter(m=>featureCount(m)===3)
function enumerate(mask){
  const positions=range(64).filter(i=>(i&mask)===i)
  const ids=range(64).map(i=>positions.indexOf(i&mask))
  return range(256).map(table=>ids.map(index=>(table>>index)&1).join(''))
}
const triple=ordinary.flatMap(enumerate)
const neighborhood=enumerate(7)
const contrary=[[...prior(model)].map(v=>String(1-Number(v))).join('')]
const families={features:triple,neighbors:neighborhood,changed:neighborhood,pins:neighborhood,contrary}
function scene(row){
  const s=stage(+row.w,+row.h)
  s.seed=row.seed;s.pins=row.pins;s.wrap=!!+row.wrap
  return s
}
function evidence(row){
  let law=emptyLaw
  for(let i=0;i<row.answers.length;i+=3)law=answer(law,parseInt(row.answers.slice(i,i+2),16),row.answers[i+2])
  return law
}
const changed=law=>[...law].map((v,i)=>v==='?'||!(i&2)?v:1-Number(v)).join('')
function distribution(family,part,earlier){
  if(family==='arbitrary')return null
  const candidates=families[family]
  if(part!=='carry')return candidates
  const eligible=candidates.filter(law=>{
    for(let i=0;i<64;i++)if(earlier[i]!=='?'&&law[i]!==earlier[i])return false
    return true
  })
  return family==='changed'?eligible.map(changed):eligible
}
function render(s,law){
  // Faster full-table forward evaluator for enumerating millions of grids.
  const w=s.width
  let all=s.seed
  let before='0'.repeat(w),prev=s.seed
  for(let i=1;i<s.height;i++){
    let row=''
    const wrap=(s.wrap?prev.at(-1):'0')+prev+(s.wrap?prev[0]:'0')
    for(let x=0;x<w;x++){
      const pin=s.pins[(i-1)*w+x]
      if(pin!=='?'){row+=pin;continue}
      const code=+wrap[x]+2*wrap[x+1]+4*wrap[x+2]+8*before[x]+16*(x===0||x===w-1)+32*(i&1)
      row+=law[code]
    }
    all+=row;before=prev;prev=row
  }
  return all
}
function forecast(s,choices){
  const grids=new Map()
  const support=new Uint32Array(s.width*s.height)
  for(const law of choices){
    const g=render(s,law)
    grids.set(g,(grids.get(g)||0)+1)
    for(let j=0;j<support.length;j++)support[j]+=g[j]==='1'
  }
  const modal=[...grids.keys()].sort((a,b)=>grids.get(b)-grids.get(a)||(a<b?-1:a>b?1:0))[0]
  const marginal=[...support].map(n=>Number(n>choices.length/2)).join('')
  return {distinct:grids.size,num:grids.get(modal),modal,marginal}
}
function teacher(s,choices,reply){
  let known=emptyLaw,n=0
  for(;;){
    const next=interpret(s,known)
    if(!next.ask)return {n,grid:next.rows.join('')}
    const k=next.ask.code,v=choices[0][k]
    if(choices.every(l=>l[k]===v))known=answer(known,k,v)
    else{
      const decision=reply(k)
      n++;known=answer(known,k,decision)
      choices=choices.filter(l=>l[k]===decision)
      assert.ok(choices.length)
    }
  }
}
function cap(s,law){
  let shortest=10
  function search(table,depth){
    if(depth>=shortest)return
    const next=interpret(s,table)
    if(next.complete){shortest=depth;return}
    for(const v of ['0','1'])search(answer(table,next.ask.code,v),depth+1)
  }
  search(law,0)
  return shortest
}
const scores=['family,id,part,prior_count,distinct,mode_mass,mode_exact,cell_oracle_wrong,family_questions,open_questions,depth_bound']
const simplification=['family,id,example_answer_count,first_mask,fit_count,true_mask,exact_member,declared_remaining,first_possible,any_possible']
let previous=''
for(const [i,row] of data.entries()){
  const {family,part,pair}=row,s=scene(row)
  const active=part==='carry'?previous:emptyLaw
  const candidates=distribution(family,part,active)
  const meta=[family,pair,part]
  if(candidates){
    assert.ok(candidates.length&&candidates.includes(row.private))
    const stats=forecast(s,candidates)
    const human=teacher(s,candidates,k=>row.private[k])
    assert.equal(human.grid,row.goal)
    const diff=[...row.goal].reduce((n,v,i)=>n+Number(v!==stats.marginal[i]),0)
    const base=family==='changed'&&part==='carry'?cert(s,row.private).filter(([k])=>active[k]==='?').length:+row.questions
    scores.push([...meta,candidates.length,stats.distinct,stats.num,+(stats.modal===row.goal),diff,human.n,base,''].join(','))
  }else{
    scores.push([...meta,'','','','','',row.questions,row.questions,cap(s,active)].join(','))
  }
  if(part==='first'){
    previous=evidence(row)
    const sibling=data[i+1]
    const complete=smallest(row.private)
    assert.equal(complete.length,1)
    const truth=complete[0],choices=smallest(previous)
    const missing=cases(previous,truth)
    const learnt=completeByFacts(rule('Explicit',previous),truth,missing.map(j=>row.private[j]))
    assert.equal(learnt.law,row.private)
    const second=cert(scene(sibling),sibling.private)
    function possible(m){
      let law=previous
      for(const [k,v] of second){
        if(law[k]!=='?'&&law[k]!==v)return false
        law=answer(law,k,v)
      }
      return !maskConflict(law,m)
    }
    simplification.push([family,pair,row.questions,choices[0],choices.length,truth,+choices.includes(truth),missing.length,+possible(choices[0]),+choices.some(possible)].join(','))
  }
  if((i+1)%288===0)console.log('Completed',family)
}
for(const [name,lines] of [['oracles',scores],['facts',simplification]]){
  const content=lines.join('\n')+'\n'
  const url=new URL(name+'.csv',import.meta.url)
  if(process.argv.includes('--write'))writeFileSync(url,content,{flag:'wx'})
  else assert.equal(content,readFileSync(url,'utf8'))
  console.log(name,lines.length-1)
}
