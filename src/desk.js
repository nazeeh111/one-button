import {repeatSelection} from '../protocol/rhythm.js'
import {verifyPairs} from '../protocol/proofread.js'
import {review,propose,request,pending,prepare,decide,check,parsePacket} from '../protocol/review.js'
import {filePolicy,emptyPolicy,readSources,validRules,fileRule,matches,explanations,materialize,inventory} from '../protocol/files.js'
import {copy,same} from './domain.js'

// A saved filter can only *exclude* items. No file content or file handle is
// retained across sessions. New jobs read the approved filters but never apply
// an old agent decision to a different set of files.
const rulesKey='onebutton.file-exclusions.v1'
export class Exclusions {
  constructor(store=null) {
    this.store=store
    this.rules=[]
    this.raw=null
    this.status=store?'ready':'session'
    if(store)try{
      const raw=store.getItem(rulesKey)
      if(raw===null)return
      const old=JSON.parse(raw)
      check(old?.version===1&&validRules(old.rules),'Unknown rule format.')
      this.rules=old.rules
      this.raw=raw
    }catch{this.store=null;this.status='protected'}
  }
  update(rules) {
    check(this.status!=='protected','Existing exclusions cannot be read. Use a temporary rule instead.')
    check(validRules(rules),'Remove a saved rule before adding another.')
    if(this.store){
      try{
        check(this.store.getItem(rulesKey)===this.raw,'Other tab updated these rules. Reload the studio.')
        this.raw=JSON.stringify({version:1,rules})
        this.store.setItem(rulesKey,this.raw)
        check(this.store.getItem(rulesKey)===this.raw,'Rule save was interrupted.')
      }catch(err){
        this.status='protected'
        throw err
      }
    }
    this.rules=copy(rules)
  }
  ensureCurrent(){
    check(this.status!=='protected','Cannot verify saved exclusions. Reopen the studio or use a separate practice session.')
    if(this.store)check(this.store.getItem(rulesKey)===this.raw,'File rules changed in another window. Review with the current rules.')
  }
}
const recordSource=(name,text)=>new File([text],name)
export function demoSources(){
  return [
    recordSource('01-lamp.vtt','WEBVTT\n\n00:00:00.000 --> 00:00:03.000\nA distant light crosses the water.\n'),
    recordSource('02-director-draft.txt','This scratch ending should stay out of the delivery.\n'),
    recordSource('03-titles.csv','shot,place\n1,Beacon\n2,Fjords\n'),
    recordSource('04-notes.md','A keeper opens the door of a lighthouse and finds a sky instead of stairs.\n'),
    recordSource('05-titles-copy.csv','shot,place\n1,Beacon\n2,Fjords\n'),
    recordSource('06-credits-draft.md','Working credits for rehearsal only.\n')
  ]
}
export function examplePlanner(req){
  return propose(req,r=>{
    if(/draft/i.test(r.label))return 'Omit'
    if(/\.(srt|vtt)$/i.test(r.label))return 'Film'
    if(/credits/i.test(r.label))return 'Writing'
    if(/\.glb$/i.test(r.label))return 'Film'
    return r.expected
  })
}
function newReview(data){
  return {policy:data.policy,pref:data.pref,reasons:data.reasons,comparison:review(data.policy),external:false}
}
export class Desk{
  constructor(storage=null) {
    this.exclusions=new Exclusions(storage)
    this.generation=0
    this.clear()
  }
  clear(){
    this.generation++
    this.files=[]
    this.meta=[]
    this.current=null
    this.undo=[]
    this.kind=''
    this.result=null
    this.plan=null
    this.note=''
  }
  get ready(){return this.current!==null}
  get pref(){return this.current.pref}
  get comparison(){return this.current.comparison}
  get rows(){return this.ready?inventory(this.meta,this.comparison):[]}
  get unresolved(){return this.ready?pending(this.comparison):[]}
  get included(){return this.rows.filter(r=>r.path)}
  get omitted(){return this.rows.filter(r=>r.lane==='Omit')}
  get bytes(){return this.included.reduce((total,row)=>total+row.size,0)}
  async start(sources,kind='Selected files'){
    const generation=++this.generation
    const data=await readSources(sources)
    this.exclusions.ensureCurrent()
    // The byte arrays fall out of scope here. A result is made by reading again.
    const meta=data.map(({id,name,size,hash})=>({id,name,size,hash}))
    const local={...emptyPolicy(),rules:copy(this.exclusions.rules)}
    const state=await filePolicy(meta,local)
    check(generation===this.generation,'Selection superseded.')
    this.clear()
    this.meta=meta
    this.files=[...sources]
    this.current=newReview(state)
    this.kind=kind
  }
  replace(next,record=true){
    if(record)this.undo=[...this.undo,this.current].slice(-32)
    this.current=next
    this.plan=null
    this.result=null
    this.generation++
  }
  undoChange() {
    if(!this.undo.length)return false
    this.replace(this.undo.pop(),false)
    return true
  }
  get unprotectedOmissions(){
    return this.comparison.rows.filter(row=>row.chosen==='Omit'&&row.allowed.length>1).map(row=>row.id)
  }
  protectOmissions(){
    const pref=copy(this.pref)
    pref.held.push(...this.unprotectedOmissions)
    return this.changeRules(pref)
  }
  checkExchange(){
    this.exclusions.ensureCurrent()
    check(!this.unresolved.length,'Finish the current review first.')
    check(!this.unprotectedOmissions.length,'Protect individual omissions before sharing a new request.')
  }
  localRequest(){
    this.checkExchange()
    return request(this.current.policy)
  }
  loadProposal(raw){
    this.checkExchange()
    const packet=typeof raw==='string'?parsePacket(raw):raw
    const comparison=review(this.current.policy,packet)
    this.replace({...this.current,comparison,external:true})
  }
  correct(id,value){
    const comparison=decide(this.comparison,id,value)
    this.replace({...this.current,comparison})
  }
  // Only the live host can choose this action. Checking a selection can
  // narrow the staged set. It cannot restore omitted files or change folders.
  acceptSelection(generation,proof,single){
    this.exclusions.ensureCurrent()
    check(this.ready&&generation===this.generation&&!this.unresolved.length,'The file list changed. Review again.')
    const initial=this.rows.map(r=>r.path?1:null)
    const result=verifyPairs(initial,single,proof)
    this.narrow(result.map(x=>x===1))
  }
  selectRhythm(generation,rhythm){
    this.exclusions.ensureCurrent()
    check(this.ready&&generation===this.generation&&!this.unresolved.length,'The file list changed. Review again.')
    this.narrow(repeatSelection(rhythm,this.rows.map(r=>!!r.path)))
  }
  narrow(keep){
    check(this.ready&&!this.unresolved.length,'Finish reviewing your file list first.')
    check(Array.isArray(keep)&&keep.length===this.comparison.rows.length&&Array.from(keep).every(v=>typeof v==='boolean'),'Invalid file selection.')
    let comparison=this.comparison
    for(const [i,row] of this.comparison.rows.entries()){
      if(!keep[i]&&row.chosen&&row.chosen!=='Omit')comparison=decide(comparison,row.id,'Omit')
    }
    if(comparison!==this.comparison)this.replace({...this.current,comparison})
  }
  async changeRules(pref){
    const id=this.generation
    const next=await filePolicy(this.meta,pref)
    check(id===this.generation,'The selection changed while updating a rule.')
    this.replace(newReview(next))
  }
  async toggleFile(id){
    const pref=copy(this.pref)
    pref.held=pref.held.includes(id)?pref.held.filter(v=>v!==id):[...pref.held,id]
    await this.changeRules(pref)
  }
  async addRule(rule,persistent){
    const generation=this.generation
    check(fileRule(rule),'Invalid rule.')
    const pref=copy(this.pref)
    if(!pref.rules.some(r=>same(r,rule)))pref.rules.push(rule)
    const state=await filePolicy(this.meta,pref)
    check(generation===this.generation,'Rule change cancelled.')
    if(persistent&&!this.exclusions.rules.some(r=>same(r,rule))){
      this.exclusions.update([...this.exclusions.rules,rule])
    }
    this.replace(newReview(state),!persistent)
    if(persistent)this.undo=[]
  }
  async removeRule(rule){
    const generation=this.generation
    const pref=copy(this.pref)
    pref.rules=pref.rules.filter(r=>!same(r,rule))
    const state=await filePolicy(this.meta,pref)
    check(generation===this.generation,'Rule change cancelled.')
    const pinned=this.exclusions.rules.some(r=>same(r,rule))
    if(pinned)this.exclusions.update(this.exclusions.rules.filter(r=>!same(r,rule)))
    this.replace(newReview(state),!pinned)
    if(pinned)this.undo=[]
  }
  async preview(){
    const generation=this.generation
    this.exclusions.ensureCurrent()
    check(this.included.length,'Nothing would be included.')
    const plan=await prepare(this.comparison)
    check(this.generation===generation,'Review changed.')
    this.plan=plan
    return plan.effect
  }
  async build(confirmed){
    const generation=this.generation,plan=this.plan
    this.exclusions.ensureCurrent()
    check(plan&&plan.effect===confirmed,'Review this exact selection before building.')
    if(this.result)return this.result
    const data=await readSources(this.files)
    const result=await materialize(data,this.pref,plan)
    check(generation===this.generation,'Review changed. Start again.')
    this.exclusions.ensureCurrent()
    this.result=result
    return result
  }
}
export function bytes(n){
  if(n>=1048576)return (n/1048576).toFixed(1)+' MiB'
  if(n>=1024)return (n/1024).toFixed(1)+' KiB'
  return n+' B'
}
