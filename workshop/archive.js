import {initialState,validWork,validRule,validState,limits,copy,packed,same} from './project.js'
import {exactKeys,requireThat} from './core.js'
export const fileKey='one-button/workshop-v1'
export function bytes(s){return new TextEncoder().encode(s).byteLength}
export function encode(value){
  requireThat(validState(value),'Invalid local library')
  const raw=packed(value)
  requireThat(bytes(raw)<=limits.bytes,'Library is full. Save a copy before removing work.')
  return raw
}
export function decode(raw){
  requireThat(typeof raw==='string'&&raw.length<=limits.bytes&&bytes(raw)<=limits.bytes,'Invalid library size')
  const value=JSON.parse(raw)
  requireThat(validState(value),'This library contains unknown fields or unsupported values.')
  return value
}
export function packet(kind,value){
  requireThat((kind==='project'&&validWork(value))||(kind==='technique'&&validRule(value))||
    (kind==='library'&&validState(value)),'Unsupported export')
  const raw=packed({format:'OneButton/workshop/1',kind,value})
  requireThat(bytes(raw)<=limits.bytes+512,'Export is too large')
  return raw
}
export function readPacket(text){
  requireThat(typeof text==='string'&&bytes(text)<=limits.bytes+512,'File too large')
  const p=JSON.parse(text)
  requireThat(exactKeys(p,['format','kind','value'])&&p.format==='OneButton/workshop/1','Choose a Workshop JSON file')
  packet(p.kind,p.value)
  return p
}
export class Archive{
  constructor(store=null){
    this.store=store
    this.state=initialState()
    this.protected=false
    this.original=null
    this.past=[];this.future=[];this.version=0
    this.notice=store?'Changes save in this browser.':'Temporary session. Export to keep your work.'
    if(store){
      try{
        const raw=store.getItem(fileKey)
        if(raw!==null)this.state=decode(raw)
        this.original=raw
      }catch{
        this.protected=true;this.notice='Existing library protected. This session cannot overwrite it.'
      }
    }
  }
  get project(){return this.state.projects[this.state.active]}
  get scene(){return this.project.scenes[this.state.scene]}
  get learning(){return this.state.preferences.assist?this.state.library.map(r=>r.law):[]}
  get temporary(){return !this.store||this.protected}
  retain(next,reason){
    this.protected=true
    this.notice=reason+' Session edits are temporary. Export a copy.'
    this.state=next
    this.version++
  }
  save(next){
    const raw=encode(next)
    if(this.store&&!this.protected){
      try{
        if(this.store.getItem(fileKey)!==this.original){
          this.retain(next,'Another window changed the library.');return
        }
        this.store.setItem(fileKey,raw)
        if(this.store.getItem(fileKey)!==raw)throw Error('Readback')
        this.original=raw
      }catch{this.retain(next,'Could not confirm local storage.');return}
    }
    this.state=next
    this.version++
  }
  edit(fn,{forget=false,expected=this.version}={}){
    requireThat(expected===this.version,'This review is out of date.')
    const next=copy(this.state)
    fn(next)
    if(same(next,this.state))return false
    const prior=this.state
    this.save(copy(next))
    this.future=[]
    if(forget)this.past=[]
    else this.past=[...this.past,prior].slice(-32)
    return true
  }
  undo(){
    requireThat(this.past.length>0,'Nothing to undo.')
    const prior=this.state
    this.save(this.past.at(-1))
    this.future.push(prior)
    this.past.pop()
  }
  redo(){
    requireThat(this.future.length>0,'Nothing to redo.')
    const prior=this.state
    this.save(this.future.at(-1))
    this.past.push(prior)
    this.future.pop()
  }
  forgetAll(){
    if(this.store&&!this.protected){
      requireThat(this.store.getItem(fileKey)===this.original,'The library changed. Reload before removing it.')
      this.store.removeItem(fileKey)
      requireThat(this.store.getItem(fileKey)===null,'Removal could not be verified.')
      this.original=null
    }
    this.past=[];this.future=[];this.state=initialState();this.version++
  }
}
