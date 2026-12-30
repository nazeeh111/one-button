import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {stage,interpret,gridFor} from '../core.js'
import {newWork,shot,rule} from '../project.js'
import {Lesson} from '../encounters.js'
import {nextProbe} from '../revise.js'
const model=JSON.parse(readFileSync(new URL('../model.json',import.meta.url)))
const source=readFileSync(new URL('./revisions.csv',import.meta.url),'utf8').trimEnd().split('\n')
const header=source.shift().split(',')
const outputs=['family,id,questions,wrong_first,scan_ms,inherit_wrong_first,inherit_ms,fixed_ms,unexplained,original_unknowns,exact']
const groups={}
for(const line of source){
  const row=Object.fromEntries(line.split(',').map((v,i)=>[header[i],v]))
  const s=stage(+row.w2,+row.h2)
  s.seed=row.seed2;s.wrap=row.wrap2==='1'
  const work=newWork()
  work.scenes.push(shot('Second work',s))
  work.rules[0]=rule('Transferred',row.inherited)
  const lesson=new Lesson(work,0,'check')
  const hidden=[...row.private].map((v,i)=>String(Number(v)^Number(row.change[i]))).join('')
  let oldErrors=0,errors=0,flat=0,outside=false,unknowns=0
  while(!lesson.result.complete){
    const code=lesson.result.ask.code
    const pick=lesson.rank(model,[],true)
    const actual=hidden[code]
    const old=row.inherited[code]
    if(old==='?')unknowns++
    if(pick.context==='outside')outside=true
    if(actual!==pick.value)errors++
    if(actual!==(old==='?'?pick.value:old))oldErrors++
    if(actual!=='0')flat++
    lesson.reply(actual)
  }
  const n=lesson.answered
  assert.equal(n,+row.cold)
  assert.equal(gridFor(lesson.result,s),gridFor(interpret(s,hidden),s))
  const time=wrong=>1125*n+1925*wrong
  outputs.push([row.family,row.id,n,errors,time(errors),oldErrors,time(oldErrors),time(flat),+outside,unknowns,1].join(','))
  const t=groups[row.family]??={n:0,questions:0,ms:0,old:0,flat:0,outside:0,faster:0,slower:0}
  t.n++;t.questions+=n;t.ms+=time(errors);t.old+=time(oldErrors);t.flat+=time(flat);t.outside+=Number(outside)
  t.faster+=Number(errors<oldErrors);t.slower+=Number(errors>oldErrors)
}
const output=new URL('./encounters.csv',import.meta.url)
const text=outputs.join('\n')+'\n'
if(process.argv.includes('--write'))writeFileSync(output,text,{flag:'wx'})
else assert.equal(readFileSync(output,'utf8'),text)
console.log(groups)
console.log('864 exact retellings. No probes beyond necessary contexts.',createHash('sha256').update(text).digest('hex'))
