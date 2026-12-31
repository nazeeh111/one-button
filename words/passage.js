// Divide a selection once. Reconstruct by addresses in the unmodified
// selection, so a length change can never shift another edit's target.
import {insist,readable,limits} from '../protocol/rewrite.js'
import {WordDraft,wordLimits,plainWords} from '../protocol/utterance.js'
import {row,back} from '../protocol/choice.js'
import {WordSession} from './messages.js'

export function segments(text){
  insist(readable(text),'Read at most 4,096 units of selected text.')
  const parts=[]
  let line=1,field=0
  for(const hit of text.matchAll(/\r\n|[\n\r\t]|[^\t\r\n]+/gu)){
    const s=hit[0]
    if(s.includes('\n')||s==='\r'){line++;field=0;continue}
    if(s==='\t')continue
    let from=0
    while(from<s.length){
      let end=Math.min(s.length,from+wordLimits.size)
      if(end<s.length){
        const gap=s.lastIndexOf(' ',end-1)
        if(gap>=from+wordLimits.size/2)end=gap+1
        else if(/[\ud800-\udbff]/.test(s[end-1]))end--
      }
      const original=s.slice(from,end)
      if(plainWords(original)){
        field++
        parts.push(Object.freeze({start:hit.index+from,original,line,field}))
      }
      from=end
    }
  }
  insist(parts.length,'Choose some ordinary text. Line endings and tabs stay in place.')
  return Object.freeze(parts)
}
export function replaceParts(text,parts,drafts){
  let at=0,after=''
  const lines=new Set()
  for(const [i,p] of parts.entries()){
    const d=drafts.get(i)
    if(!d||p.original===d.text)continue
    insist(p.start>=at&&text.slice(p.start,p.start+p.original.length)===p.original,'The selected text changed.')
    after+=text.slice(at,p.start)+d.text
    at=p.start+p.original.length
    lines.add(p.line)
  }
  after+=text.slice(at)
  return {after,changed:lines.size,allowed:after!==text&&readable(after)}
}
const label=p=>'Line '+p.line+(p.field>1?' · part '+p.field:'')
const cut=s=>[...s].length<=28?s:[...s].slice(0,27).join('')+'…'

// No personal examples, saving, speech synthesis or document access.
// This is the same anchored read / approve / check / replace sequence as
// Rewrite. Review is only a proposal to a separate host.
export class PassageSession extends WordSession{
  constructor(text){
    super({protected:true})
    this.effects=['review','close']
    this.documentMode=true
    this.input=text
    this.parts=segments(text)
    this.drafts=new Map()
    if(this.parts.length===1)this.openPart(0)
    else this.directory()
  }
  openPart(i){
    const p=this.parts[i]
    this.at=i
    this.draft=this.drafts.get(i)??new WordDraft(p.original)
    this.edit()
  }
  result(){return replaceParts(this.input,this.parts,this.drafts)}
  directory(){
    const entries=this.parts.map((p,i)=>{
      const text=this.drafts.get(i)?.text??p.original
      return row('part'+i,label(p)+(p.original!==text?' · edited':''),cut(text),()=>this.openPart(i),{draft:text})
    })
    this.draft=null
    this.list('Which part?','Line endings and tabs stay in place. Every edit stays in a draft until review.',entries,()=>this.overview())
  }
  overview(){
    this.draft=null
    const again=()=>this.overview(),r=this.result()
    const changes=r.changed
    this.page('passage','Selected text',this.status(r),[
      row('choose','Choose a part','Keep other edits',()=>this.directory()),
      r.allowed&&row('review','Review replacement',changes+' changed lines',()=>this.approval(again)),
      ...this.readers(r,again),row('exit','Close','Keep the original',()=>this.exit(again))
    ],{proposed:cut(r.after),parts:null})
  }
  status(r){
    return r.after.length>limits.units?'Over the limit by '+(r.after.length-limits.units)+' units. Shorten or undo an edit.':
      !r.changed?'The original stays in place until you approve a replacement.':
      r.changed+(r.changed===1?' line changed. ':' lines changed. ')+'Only in this draft.'
  }
  readers(r,again){
    const marked=s=>s.replaceAll('\r','␍').replaceAll('\n','␊').replaceAll('\t','⇥')
    return [
      row('before','Read original','Complete selection',()=>this.read(marked(this.input),again,'Original selection')),
      r.changed&&row('after','Read all changes','Complete result',()=>this.read(marked(r.after),again,'Proposed replacement'))
    ]
  }
  edit(){
    const d=this.draft
    this.drafts.set(this.at,d)
    const r=this.result(),p=this.parts[this.at]
    const again=()=>this.edit()
    const move=undo=>{d.history(undo,d.generation);again()}
    this.page('section',label(p),this.status(r),[
      d.operations.at(-1)?.matches.length&&row('fix','Change that group','Keep the replacement word',()=>this.reopen(d.operations.length-1,again)),
      row('change','Change a word','Preserve the rest',()=>this.positions(false)),
      this.parts.length>1&&row('another','Choose another part','Keep this edit',()=>this.directory()),
      r.allowed&&row('review','Review replacement','Entire selection',()=>this.approval(again)),
      d.past.length&&row('undo','Undo in this part','',()=>move(true)),
      d.future.length&&row('redo','Redo in this part','',()=>move(false)),
      row('more','Edit & inspect','Earlier changes, punctuation, exact text',()=>this.more()),
      row('all','Read the selection','Original and proposal',()=>this.overview()),
      d.text!==p.original&&row('reset','Reset this part','Keep other parts',()=>this.page('reset','Restore this part?',
        'Forget edits and history for this part. Other parts stay as written.',[back(again,'Cancel'),row('reset','Reset this part','',()=>{
          this.drafts.delete(this.at);this.openPart(this.at)
        })],{review:true,proposed:p.original,parts:null})),
      row('exit','Close','Keep original selection',()=>this.exit(again))
    ],{original:p.original})
  }
  approval(backToEdit){
    const r=this.result()
    insist(r.allowed,'Change some wording and check the length first.')
    this.emit({kind:'review',after:r.after,changed:r.changed,missing:0},backToEdit)
  }
  exit(cancel){
    const close=()=>this.emit({kind:'close'},cancel)
    if(!this.result().changed)return close()
    this.page('discard','Discard all edits?','Leave this selection as it was. Edits in this draft will be lost.',[
      back(cancel,'Continue editing'),row('discard','Discard the draft','Keep original',close)
    ],{review:true})
  }
}
