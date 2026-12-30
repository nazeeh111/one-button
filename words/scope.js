// A proposal always includes the selected position. The mask describes
// only the other occurrences in reading order, never hidden fields.
import {insist,range} from '../protocol/rewrite.js'
export const inverse=bit=>bit==='1'?'0':'1'
export const toggle=(proposal,i)=>proposal.slice(0,i)+inverse(proposal[i])+proposal.slice(i+1)
const valid=s=>typeof s==='string'&&s.length<=47&&!/[^01]/.test(s)

export function paths(proposal){
  insist(valid(proposal)&&proposal,'Choose a nonempty group.')
  const n=proposal.length,all='1'.repeat(n),none='0'.repeat(n)
  const rows=[]
  const add=(id,bits)=>{if(!rows.some(r=>r.bits===bits))rows.push({id,bits})}
  add('suggested',proposal);add('only',none);add('all',all)
  if(n>1)rows.push({id:'choose'})
  if(n>=3)rows.push({id:'one'})
  return rows
}
// Bit pairs are deliberately displayed as concrete word positions.
// The response that agrees at both positions precedes the two nearby
// corrections. Reversing the pair is always reachable.
export function pairChoices(bits){
  insist(valid(bits)&&[1,2].includes(bits.length),'Choose one or two occurrences.')
  return bits.length===1?[bits,inverse(bits)]:[bits,toggle(bits,0),toggle(bits,1),[...bits].map(inverse).join('')]
}
// Expose every correction even when it is also a direct shortcut.
// Hierarchical ranges keep each search page at six choices plus Back.
export function sets(n){
  insist(Number.isInteger(n)&&n>=1&&n<=47,'Check the group size.')
  if(n<=6)return range(n).map(i=>[i])
  let span=6
  while(Math.ceil(n/span)>6)span*=6
  return range(Math.ceil(n/span)).map(i=>range(Math.min(span,n-i*span)).map(j=>i*span+j))
}
