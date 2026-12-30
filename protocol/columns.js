// An adapter for parallel text fields in an existing structured editor.
// The application owns selection, authorization, revision and atomic edit.
import {insist,limits,parseSelection} from './rewrite.js'
function column(a,n){
  insist(Array.isArray(a)&&a.length===n&&n>0&&n<=limits.lines&&
    Array.from(a).every(t=>typeof t==='string'&&!/[\r\n]/.test(t)),'Use one text field per record.')
  return Object.freeze([...a])
}
export class Columns{
  #review=null
  #version
  constructor(input,destination,version){
    this.input=column(input,input?.length)
    this.original=column(destination,input.length)
    this.source=this.input.map(v=>v+'\n').join('')
    insist(parseSelection(this.source).length===this.input.length,'The source must include a usable field.')
    this.#version=version
    Object.freeze(this)
  }
  prepare(frame,accept){
    this.#review=null
    const audit=frame?.table
    insist(frame?.key==='ready'&&frame.effect?.kind==='review'&&Array.isArray(audit)&&audit.length===this.original.length,
      'Request a complete review first.')
    let count=0,changes=0
    const output=this.original.map((old,i)=>{
      const r=audit[i]
      insist(r.before===this.input[i]&&['kept','ready','missing'].includes(r.status)&&typeof r.after==='string'&&
        !/[\r\n]/.test(r.after)&&(r.status==='ready'||r.before===r.after),'Check the source fields again.')
      // A missing, deliberately kept or unchanged input never replaces a
      // different destination. This matters for names projected to captions.
      if(r.before===r.after)return old
      count++
      insist(accept(r.after,i),'The result does not fit at position '+(i+1)+'.')
      if(r.after!==old)changes++
      return r.after
    })
    insist(frame.effect.after===audit.map(r=>r.after+'\n').join('')&&count===frame.effect.changed,'Review mismatch.')
    insist(changes>0,'This would leave every destination unchanged.')
    const rows=this.original.map((v,i)=>Object.freeze({ordinal:i+1,original:v,alternative:output[i]}))
    return this.#review=Object.freeze({rows:Object.freeze(rows),changes,output:Object.freeze(output)})
  }
  cancel(){this.#review=null}
  take(proposal,version,source,destination){
    const review=this.#review
    this.cancel()
    insist(!!review&&review===proposal&&version===this.#version&&
      Array.isArray(source)&&this.input.length===source.length&&this.input.every((v,i)=>v===source[i])&&
      Array.isArray(destination)&&this.original.length===destination.length&&this.original.every((v,i)=>v===destination[i]),
      'The selected records changed. Please review them again.')
    return review.output
  }
}
