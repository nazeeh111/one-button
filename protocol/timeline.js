import { patternNames,portableScope } from '../src/patterns.js'
import { check,contract,digest,review,prepare,request,decide,validatePlan,pending,formats } from './review.js'
import {applyWord,validWord} from '../src/language.js'
import {validProject,copy,same,clipKeys,subjectName} from '../src/domain.js'
import {resolveSet} from './sets.js'
import {witness,verifyWitness} from './witness.js'

export const shotId=i=>'S'+String(i+1).padStart(3,'0')
export function scopeRules(anchor,index,kind='film'){
  const rules=[]
  const add=(id,includes)=>rules.push({id,name:patternNames[id],includes})
  add('all',()=>true)
  add('anchor',r=>r.i===index)
  add('after',r=>r.i>=index)
  add('before',r=>r.i<=index)
  add('second',r=>(r.i-index)%2===0)
  add('third',r=>(r.i-index)%3===0)
  add('near',r=>Math.abs(r.i-index)<=1)
  const fields=kind==='film'?['actor','place','weather','palette','action','size','light','lens','curve','cut','seconds']:['palette','action','size','light','lens','curve','cut','seconds']
  const subject=r=>subjectName(r.clip)===subjectName(anchor)
  for(const key of fields)add(key,key==='actor'?subject:r=>r.clip[key]===anchor[key])
  if(kind==='film'){
    add('either',r=>subject(r)||r.clip.place===anchor.place)
    add('both',r=>subject(r)&&r.clip.place===anchor.place)
  }
  add('pace',r=>(r.clip.seconds>=5)===(anchor.seconds>=5))
  return rules
}
export function scopeLesson(project,index,labels={},prior){
  const rows=project.clips.map((clip,i)=>({id:shotId(i),i,clip}))
  check(project.clips[index],'There is no anchor here.')
  check(prior===undefined||portableScope(prior,project.kind),'This pattern depends on unavailable details. Teach a new one here.')
  const rules=scopeRules(project.clips[index],index,project.kind).filter(r=>!prior||prior.includes(r.id))
  return resolveSet(rows,rules,{...labels,[shotId(index)]:true})
}
// Project each meaning onto *effective* changes. Distinctions between
// protected or identical outcomes cannot be learnt from this project.
export function scopeModel(project,index,word,locks){
  check(validProject(project)&&validWord(word)&&project.clips[index]&&Array.isArray(locks)&&locks.every(k=>clipKeys.includes(k)),'Invalid scope check.')
  const rules=scopeRules(project.clips[index],index,project.kind)
  const changed=project.clips.map(c=>!same(c,applyWord(word,c,project.kind,locks).result))
  const map=new Map()
  for(const rule of rules){
    const mask=project.clips.map((clip,i)=>changed[i]&&rule.includes({i,clip})?'1':'0').join('')
    if(!map.has(mask))map.set(mask,[])
    map.get(mask).push(rule.id)
  }
  const masks=[...map.keys()]
  const preferred=portableScope(word.scope,project.kind)?masks.filter(m=>map.get(m).some(id=>word.scope.includes(id))):[]
  return {masks,map,preferred}
}
export function scopeCheck(project,index,word,locks,answers,allowance){
  const {masks,map,preferred}=scopeModel(project,index,word,locks)
  const state=witness(masks,answers,{allowance,preferred})
  if(!state.proof)return state
  const mask=verifyWitness(masks,state.proof)
  const selected=project.clips.map((_,i)=>shotId(i)).filter((_,i)=>mask[i]==='1')
  return {...state,selected,ids:map.get(mask)}
}
export function shotLabel(project,i) {
  const c=project.clips[i]
  return (project.kind==='film'?'Shot ':'Card ')+(i+1)+(project.kind==='film'?' · '+subjectName(c)+' · '+c.place:'')+' · '+c.seconds+' s'
}
// Agent requests offer only two values for each eligible item. No captions,
// project titles, user-defined move names, project IDs, paths or bytes leave.
export async function timelinePolicy(project,word,locks,selected){
  check(validProject(project)&&validWord(word)&&locks.every(k=>clipKeys.includes(k)),'Invalid edit context.')
  const clips=project.clips.map((c,i)=>{
    if(!selected.includes(shotId(i)))return copy(c)
    return applyWord(word,c,project.kind,locks).result
  })
  const rows=clips.map((next,i)=>{
    const frozen=same(project.clips[i],next)
    return {id:shotId(i),label:shotLabel(project,i),expected:frozen?'Keep':'Use',allowed:frozen?['Keep']:['Keep','Use']}
  })
  const base=await digest(JSON.stringify([project.kind,project.clips,word.ops,[...locks].sort(),clips]))
  return {policy:await contract('direct-shots.1',base,rows),clips}
}
export async function batch(project,word,locks,selected,proposal=null){
  const input=copy(project),op=copy(word),guard=[...locks],ids=[...selected]
  const {policy,clips}=await timelinePolicy(input,op,guard,ids)
  const compared=review(policy,proposal??undefined)
  return {input,word:op,locks:guard,selected:ids,clips,compared}
}
export function playback(job){
  return {...job.input,clips:job.input.clips.map((c,i)=>job.compared.rows[i].chosen==='Use'?job.clips[i]:c)}
}
export function changeBatch(job,id,value){
  return {...job,compared:decide(job.compared,id,value)}
}
export function batchProposal(job,packet){
  return {...job,compared:review(job.compared.policy,packet)}
}
export function changes(job){
  return job.compared.rows.filter(r=>r.chosen==='Use').length
}
export async function finalBatch(job){
  check(changes(job)>0,'Select at least one change first.')
  return prepare(job.compared)
}
export async function commitBatch(book,job,plan,live=()=>true){
  const active=book.s.active
  const base=book.s
  const {policy,clips}=await timelinePolicy(book.project,job.word,book.s.locks,job.selected)
  const confirmed=await validatePlan(policy,plan)
  const current=await finalBatch(job)
  check(current.effect===confirmed.effect,'This choice changed. Review again.')
  check(book.s===base&&book.status!=='conflict'&&same(book.project,job.input)&&same(book.s.locks,job.locks),'Project changed during review.')
  if(book.storage)check(book.storage.getItem('onebutton.studio.v1')===book.written,'A newer version is open. Save a separate copy first.')
  const before=book.project
  const after=copy(before)
  const affected=[]
  for(const [i,row] of confirmed.choices.entries()){
    if(row.value==='Keep')continue
    const change=clips[i]
    check([...job.locks,'caption'].every(k=>same(change[k],before.clips[i][k])),'Protected details changed.')
    after.clips[i]=change
    affected.push({id:row.id,fields:clipKeys.filter(k=>!same(change[k],before.clips[i][k]))})
  }
  check(same(after,playback(job)),'Approved timeline differs from preview.')
  check(live(),'Edit cancelled.')
  const changed=book.change(job.word.name+' across '+affected.length+' shots',s=>{
    s.projects[active]=after
    s.demonstration=null
    s.seed++
  })
  check(changed&&same(book.project,after),'The editor did not apply this plan.')
  return {format:formats.receipt,domain:confirmed.domain,effect:confirmed.effect,affected,save:book.status}
}
