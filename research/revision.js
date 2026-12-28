// Follow-up after seeing the intention-change failure. Results are conditional
// on perfect mismatch detection and a director willing to answer again.
import { readFileSync,writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import {makeClip,fields,rng} from '../src/domain.js'
import {scopeRules,scopeLesson,shotId} from '../protocol/timeline.js'
import {patternNames} from '../src/patterns.js'

const random=rng(533201),n=256
const choose=a=>a[Math.floor(random()*a.length)]
const build=()=>({kind:'film',title:'New film',clips:Array.from({length:12},()=>makeClip(Object.fromEntries(Object.entries(fields).map(([key,a])=>[key,choose(a)]))))})
const rows=[]
for(let trial=0;trial<n;trial++){
  const film=build(), rules=scopeRules(film.clips[0],0)
  const before=choose(rules),after=choose(rules.filter(r=>r.id!==before.id))
  const truth=film.clips.map((clip,i)=>after.includes({i,clip}))
  const stale=film.clips.map((clip,i)=>before.includes({i,clip}))
  const differences=truth.map((flag,i)=>flag!==stale[i]?i:-1).filter(i=>i>=0)
  const labels={}
  let questions=0,corrections=0,learned=0
  if(differences.length) {
    const index=differences[0]
    labels[shotId(index)]=truth[index]
    let state=scopeLesson(film,0,labels)
    while(state.question){
      const q=state.question
      labels[q.id]=truth[q.index]
      questions++
      state=scopeLesson(film,0,labels)
    }
    assert.ok(state.ids.includes(after.id))
    corrections=truth.filter((flag,i)=>flag!==state.selected.includes(shotId(i))).length
    assert.equal(corrections,0)
    learned=state.ids.length
  }
  rows.push({trial,old:before.id,next:after.id,toggles:differences.length,changed:Number(!!differences.length),questions,corrections,learned})
}
const changed=rows.filter(r=>r.changed)
const sum=k=>changed.reduce((total,row)=>total+row[k],0)
const result={seed:533201,sessions:n,visibleChanges:changed.length,initialToggles:sum('toggles'),interventions:changed.length,extraAnswers:sum('questions'),afterToggles:sum('corrections'),remainingAmbiguous:changed.filter(r=>r.learned>1).length}
console.log(result)
for(const [name,body] of [['revision.json',JSON.stringify(result,null,2)],['revision.csv',[Object.keys(rows[0]).join(','),...rows.map(r=>Object.values(r).join(','))].join('\n')]]){
  const path='research/results/'+name
  if(process.argv.includes('--check'))assert.equal(readFileSync(path,'utf8')===body+'\n',true,'Mismatch in '+name)
  else writeFileSync(path,body+'\n')
}
