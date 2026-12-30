// Optional contract for a selection that the person explicitly chose to
// read. Target and revision handles never enter a transferable recipe.
import {readable,insist,limits} from './rewrite.js'

function snapshot(value){
  if(!value||value.protected!==false||value.editable!==true||!readable(value.text)||
     !Number.isSafeInteger(value.start)||value.start<0||value.start>Number.MAX_SAFE_INTEGER-limits.units||
     !value.target||value.revision===undefined||value.revision===null)return null
  const {target,revision,start,text}=value
  return Object.freeze({target,revision,start,text})
}
function same(a,b){
  return !!a&&!!b&&a.target===b.target&&a.start===b.start&&a.revision===b.revision&&a.text===b.text
}
// The host owns authorization and must render the exact before/after to
// the person. The gate does no prediction. It consumes each approval once.
export class SelectionGate{
  #port
  #input=null
  #review=null
  #writing=false
  constructor(port){
    insist(port&&typeof port.read==='function'&&typeof port.replace==='function','Use an explicit selection port.')
    this.#port=port
  }
  close(){this.#input=null;this.#review=null}
  read(){
    if(this.#writing)return null
    this.close()
    try{this.#input=snapshot(this.#port.read(null))}catch{return null}
    return this.#input?.text??null
  }
  prepare(after){
    this.#review=null
    const v=this.#input
    insist(!this.#writing&&v&&readable(after)&&after!==v.text,'Read and check a different draft first.')
    return this.#review=Object.freeze({before:v.text,after,start:v.start,length:v.text.length})
  }
  cancel(){this.#review=null}
  approve(review){
    if(this.#writing||!review||review!==this.#review)return 'refused'
    const input=this.#input
    this.close()
    this.#writing=true
    let sent=false
    try{
      if(!same(input,snapshot(this.#port.read(input))))return 'refused'
      sent=true
      // A port rechecks the anchor itself before its one synchronous write.
      // Only report a match when it can verify the postcondition.
      const receipt=this.#port.replace(input,review.after)
      return ['confirmed','submitted','refused'].includes(receipt)?receipt:'uncertain'
    }catch{return sent?'uncertain':'refused'}
    finally{this.#writing=false}
  }
}

// Explicit registration by an application for ONE ordinary textarea it
// owns. No document search, active-element inspection or global listeners.
// An editor with its own model should implement replace in its transaction.
export function ordinaryTextArea(node){
  insist(node?.localName==='textarea'&&node.getAttribute('data-one-button')==='plain-text','Register an ordinary textarea first.')
  let revision=0
  const changed=()=>{revision++}
  node.addEventListener('input',changed)
  let alive=true
  function read(expected){
    if(!alive||!node.isConnected||node.readOnly||node.disabled||node.matches(':disabled')||
       node.getAttribute('data-one-button')!=='plain-text'||node.closest('[hidden],[inert],[aria-hidden="true"]')||
       node.getAttribute('aria-disabled')==='true'||node.getAttribute('aria-readonly')==='true'||
       node.form||node.autocomplete&&node.autocomplete!=='off')return null
    const start=node.selectionStart,end=node.selectionEnd
    if(end<=start||end-start>limits.units||
       (expected&&(expected.start!==start||expected.text.length!==end-start||expected.revision!==revision)))return null
    return {target:node,revision,start,text:node.value.slice(start,end),editable:true,protected:false}
  }
  const port={read,replace:(old,after)=>{
    if(!same(old,snapshot(read(old)))||after.includes('\r'))return 'refused'
    const end=old.start+old.text.length
    if(node.maxLength>=0&&node.value.length-old.text.length+after.length>node.maxLength)return 'refused'
    node.setRangeText(after,old.start,end,'select')
    revision++
    node.dispatchEvent(new node.ownerDocument.defaultView.Event('input',{bubbles:true}))
    const current=snapshot(read(null))
    return current&&current.target===old.target&&current.start===old.start&&current.text===after?'confirmed':'uncertain'
  }}
  const gate=new SelectionGate(port)
  return {gate,disconnect(){alive=false;gate.close();node.removeEventListener('input',changed)}}
}
