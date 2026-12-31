import {WordSession} from './messages.js'
import {readMessages,messages,familyFormat,checkFamily} from '../protocol/utterance.js'
import {insist} from '../protocol/rewrite.js'
import {item,goBack} from '../workshop/navigation.js'

export const privateKey='one-button.messages/1'
export function receivedFamily(raw){
  insist(typeof raw==='string'&&raw.length<=26000,'Check the message pattern file.')
  let value
  try{value=JSON.parse(raw)}catch{throw Error('Choose a message pattern.')}
  return value?.format===familyFormat?checkFamily(value):null
}
// Constructed only when the owner requests personal messages. A failure
// to read the old value must never be taken as an invitation to replace it.
export class WordShelf{
  constructor(store=null){
    this.store=store
    this.library=[]
    this.initial=null
    this.protected=false
    if(store){
      try{
        const raw=store.getItem(privateKey)
        if(raw!==null)this.library=readMessages(raw)
        this.initial=raw
      }catch{this.protected=true}
    }
  }
  change(raw){
    const next=readMessages(raw)
    insist(!this.protected&&messages(next)===raw,'This message library is protected.')
    if(this.store){
      try{
        if(this.store.getItem(privateKey)!==this.initial)throw Error('changed')
        this.store.setItem(privateKey,raw)
        if(this.store.getItem(privateKey)!==raw)throw Error('not verified')
      }catch{
        this.protected=true
        throw Error('Could not verify the save. Check the library before trying again.')
      }
    }
    this.initial=raw
    this.library=next
  }
}
// Adapter shared by the film and text pad. The public session cannot read
// storage on its own and cannot execute a host callback. Review operations
// are consumed by the trusted host at the exact revision they were offered.
export function useMessages(editor,{store=null,source='',destination='',limit=512,initial=null,startGroups=null,close,apply}){
  const enter=()=>{
    const version=editor.archive.version
    // Never reuse a persistent snapshot across openings. It may have been
    // forgotten or replaced since this view was last shown.
    const shelf=store?new WordShelf(store):(editor.messageShelf??=new WordShelf())
    const session=new WordSession({source,destination,initial,limit,library:shelf.library,temporary:!shelf.store,
      protected:shelf.protected,groupsEnabled:editor.io.groupsEnabled!==false,repairs:editor.io.repairs!==false,voice:!!editor.io.speakMessage&&editor.io.speech?.(),portable:!!editor.io.personalFile})
    const render=f=>{
      if(version!==editor.archive.version){editor.home();return}
      const command=f.effect
      if(!command){
        const text=f.proposed||'Choose a message or write your own.'
        const frame={message:f,writing:text,review:f.review,temporary:!shelf.store,protected:shelf.protected}
        const choices=f.items.map(v=>item(v.id,v.title,v.detail,()=>{
          if(editor.archive.version!==version)return editor.home()
          render(session.choose(v.id,f.serial))
        },v.draft===undefined?null:{writing:v.draft,draft:v.draft}))
        return editor.show(f.title,f.note,choices,frame)
      }
      const resume=accepted=>{
        if(session.serial!==f.serial||editor.archive.version!==version)return
        render(session.resume(f.serial,accepted))
      }
      if(command.kind==='close')return close()
      if(command.kind==='useWords'){
        if(!apply||!destination||command.after.length>limit)return resume(false)
        return apply(command.after,version,()=>resume(false))
      }
      if(command.kind==='keepWords'||command.kind==='forgetWords'){
        try{shelf.change(command.library)}
        catch(err){return editor.show('Check your messages',err.message,[goBack(()=>resume(false)),item('exit','Close My words','',close)])}
        return resume(true)
      }
      if(command.kind==='exportWords'){
        try{editor.io.personalFile(command.library)}
        catch{return editor.show('Download unavailable','No further request was sent.',[goBack(()=>resume(false))])}
        return resume(true)
      }
      if(command.kind==='speakWords'){
        return editor.io.speakMessage(command.after,ok=>{
          if(editor.archive.version!==version||session.serial!==f.serial)return
          if(!ok)editor.toast='Playback ended or was unavailable. Check the result before repeating.'
          resume(ok)
        })
      }
      return close()
    }
    if(startGroups){
      // No URL, file or saved pattern can provide actions. Only letters
      // are allowed, in an empty, temporary, effect-free controller.
      insist(!store&&!source&&!initial&&Array.isArray(startGroups)&&startGroups.length<=24&&
        startGroups.every(i=>Number.isInteger(i)&&i>=0&&i<4),'Use the isolated spelling example.')
      for(const k of ['bands',...startGroups.map(i=>'band'+i)])session.choose(k,session.serial)
      const f=session.state
      return render({...f,title:'Choose the name',note:'A simulated writer chose these groups. Exact letters keeps every clue. Try z i v r a, or change any group.'})
    }
    render(session.state)
  }
  if(!store)return enter()
  editor.confirm('Open My words?','Saved messages contain your full wording. Labels can be visible or spoken. Opening this shelf does not save any new text.',
    'Open My words',enter,close)
}
