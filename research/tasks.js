import assert from 'node:assert/strict'
import { Book, validState } from '../src/book.js'
import { Editor } from '../src/editor.js'
import { SwitchScan } from '../src/scan.js'
import { makeClip, fields, rng, same, copy, clipKeys } from '../src/domain.js'
import { applyWord, hypotheses, interpret } from '../src/language.js'

export const workloads=['absolute','relative','shift','independent']
export const policies=['fixed','ranked','preset','induced']
export const studySeed=286311
export const tasksPerSession=12
const propertyMenu={size:'look',light:'look',lens:'movement',seconds:'time'}

// This independent task generator uses no model weights or recommendation scores.
export function targets(seed,condition) {
  const random=rng(seed)
  const choose=arr=>arr[Math.floor(random()*arr.length)]
  const keys=['size','light','lens','seconds']
  keys.splice(Math.floor(random()*keys.length),1)
  const initial=makeClip({actor:'Birds',place:'Fjords'})
  const targetRules=[]
  for(const key of keys){
    const size=fields[key].length
    const first=key==='seconds'?2:1
    const last=key==='lens'?2:size-1-first
    const [i,j]=random()<.5?[first,last]:[last,first]
    initial[key]=fields[key][i]
    const rel=key==='lens'||random()<.5?{key,how:'invert'}:{key,how:'step',value:j-i}
    const abs={key,how:'set',value:fields[key][j]}
    targetRules.push({key,rel,abs,other:{key,how:'set',value:fields[key][i]}})
  }
  const meaning=targetRules.map(x=>condition==='absolute'?x.abs:x.rel)
  const goals=[]
  for(let i=0;i<tasksPerSession;i++){
    const start=i===0?copy(initial):makeClip(Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,choose(v)])))
    if(i>=6)Object.assign(start,{actor:'None',place:'Orbit',weather:'Clear',caption:['Stay a moment.','Look at the moon.','I have a question.','Try again.','That was my idea.','I am still here.'][i-6]})
    else if(start.actor==='None')start.actor='Sky whale'
    const end=copy(start)
    for(const [k,r] of targetRules.entries()){
      const rule=condition==='shift'&&i>=6?r.other:meaning[k]
      // The reference interpreter is independent of the studio executor.
      if(condition==='independent'&&i>0)end[r.key]=choose(fields[r.key].filter(v=>v!==start[r.key]))
      else end[r.key]=reference(rule,start[r.key])
    }
    goals.push({start,end})
  }
  return {goals,meaning,keys}
}
function reference(rule,v){
  const values=fields[rule.key],i=values.indexOf(v)
  if(rule.how==='set')return rule.value
  if(rule.how==='invert'){
    if(rule.key==='lens')return ['Close','Pull out','Push in','Pan right','Pan left','Wide'][i]
    return values[values.length-i-1]
  }
  const next=i+rule.value
  return next<0?values[0]:next>=values.length?values.at(-1):values[next]
}
function fixtures(goals){
  return [{kind:'film',title:'Across the sound',clips:goals.slice(0,6).map(t=>copy(t.start))},
    {kind:'message',title:'Note',clips:goals.slice(6).map(t=>copy(t.start))}]
}

// Only the stated setup is assigned. From the wake pulse on, state changes
// must come from choosing an item presented by the production Editor.
export class Session {
  constructor(goals,policy) {
    this.book=new Book()
    this.book.s.projects=fixtures(goals)
    assert.ok(validState(this.book.s))
    const useWord=policy==='preset'||policy==='induced'
    Object.assign(this.book.prefs,{learn:policy!=='fixed',linear:policy==='fixed',personal:useWord})
    this.editor=new Editor(this.book,action=>{throw Error('Unexpected action '+action)})
    this.scan=new SwitchScan(this.book.prefs)
    this.ms=0
    this.shown=this.editor.view()
    this.log=[]
    assert.equal(this.scan.pulse(this.ms,this.shown.items.length).type,'start')
  }
  get presses(){return this.log.length+1}
  pick(id) {
    const {editor,scan,shown}=this
    const idx=shown.items.findIndex(item=>item.id===id)
    if(idx<0)throw Error('Missing option '+id+' on '+editor.route.id+' ('+shown.items.map(a=>a.id)+')')
    for(let i=0;i<idx;i++){
      this.ms=scan.until
      scan.tick(this.ms)
    }
    this.ms+=scan.span()/2
    const p=scan.pulse(this.ms,shown.items.length)
    assert.ok(p.type==='pick'&&p.index===idx)
    const selected=shown.items[p.index]
    this.log.push({slot:idx,count:shown.items.length,id:selected.id,menu:editor.route.id,ms:this.ms})
    selected.run()
    this.shown=editor.view()
    scan.open(this.shown.items.length,this.ms)
  }
  seek(id) {
    for(let n=0;n<12&&!this.shown.items.some(x=>x.id===id);n++)this.pick('next')
    this.pick(id)
  }
  primitive(key,value) {
    this.pick('edit')
    this.pick(propertyMenu[key])
    this.pick('field-'+key)
    this.seek('set-'+value)
    this.pick('keep')
  }
  teach(policy,meaning){
    this.pick('words')
    this.pick('teach')
    let n=0
    if(this.shown.probe&&policy==='preset')this.pick('exact')
    else{
      while(this.shown.probe){
        const q=this.shown.probe
        const op=meaning.find(x=>x.key===q.key)
        const result=reference(op,q.start[q.key])
        const answer=q.outcomes.findIndex(x=>x.result===result)
        assert.ok(answer>=0)
        this.pick('answer-'+answer)
        assert.ok(++n<20)
      }
      this.pick('save')
    }
    this.pick('suggested')
    return n
  }
  goTo(i){
    if(i===6){
      this.pick('studio')
      this.pick('message')
    }else if(i){
      this.pick('timeline')
      this.pick('jump')
      this.seek('clip-'+i%6)
    }
  }
}

export function runSession(seed,condition,policy) {
  const {goals,keys,meaning}=targets(seed,condition)
  const session=new Session(goals,policy)
  const {book}=session
  const turns=[]
  let applied=0,questions=0,instruction=0,repairs=0,partial=0
  for(const [i,goal] of goals.entries()){
    session.goTo(i)
    assert.deepEqual(book.clip,goal.start)
    const difference=x=>keys.filter(k=>x[k]!==goal.end[k])
    if(i&&book.s.words.length){
      const {result}=applyWord(book.s.words[0],book.clip,book.kind)
      if(difference(result).length<difference(book.clip).length){
        session.pick('quick')
        session.pick('apply')
        applied++
        const remaining=difference(book.clip).length
        if(remaining){repairs+=remaining;partial++}
      }
    }
    for(const key of difference(book.clip))session.primitive(key,goal.end[key])
    if(i===0&&['preset','induced'].includes(policy)){
      const before=session.presses
      questions=session.teach(policy,meaning)
      instruction=session.presses-before
    }
    assert.deepEqual(book.clip,goal.end)
    turns.push({presses:session.presses,ms:session.ms})
  }
  assert.deepEqual(book.s.projects.flatMap(p=>p.clips),goals.map(t=>t.end))
  return {seed,condition,policy,presses:session.presses,ms:session.ms,questions,instruction,applied,partial,repairs,turns,log:session.log}
}
