// Examples are a fixed public vocabulary independent of the source, saved
// library, earlier choices and future document. No example is ever inserted.
import {parseLine,edges,limits,decision,insist,validSlot,range} from './rewrite.js'

const words='Bay Sun Fir Fox Cove Glen Ivy Oak Ray Elm Ink Sky Reed Dawn Oak Fern Peak Vale Tea Wind Pine West Holly Fern Iris Palm Zinc Tide Dune Rail Plum Ash'.split(' ')
function token(digit,i){
  return digit?String(i+1).padStart(2,'0'):words[i]
}
function examples(){
  const lines=new Set()
  for(const digit of [false,true]){
    const one=token(digit,0),other=token(!digit,0)
    for(let n=1;n<=limits.fields;n++){
      const block=range(n).map(i=>token(digit,i))
      lines.add(block.join(' '))
      if(n>1){
        lines.add([other,...block.slice(1)].join(' '))
        lines.add([...block.slice(0,-1),other].join(' '))
      }
    }
    for(const p of edges){
      lines.add(p+' '+one);lines.add(one+' '+p)
      // Short mixed cases are often easier to answer than absence.
      lines.add(one+' '+p+' '+other)
      lines.add(one+' '+p+' '+token(digit,1))
    }
  }
  for(let n=2;n<=5;n++){
    for(let mask=1;mask<(1<<n)-1;mask++){
      const w=range(n).map(i=>token(!!(mask&(1<<i)),i))
      lines.add(w.join(' '))
      if(n<=4)for(let j=1;j<n;j++)lines.add(w.slice(0,j).join(' ')+' / '+w.slice(j).join(' '))
    }
  }
  return Object.freeze([...lines].sort((a,b)=>a.length-b.length).map(parseLine))
}
let rows
export function probeLines(){return rows??=examples()}
export function probeFor(atom,mode='time',step=1600){
  insist(validSlot(atom),'Check the chosen output part.')
  if(atom.via.length<2)return null
  const examples=probeLines()
  const q=decision(atom,examples,range(examples.length),mode,step)
  return q?{...q,example:examples[q.row].value}:null
}
export function nextProbe(rule,mode='time',step=1600){
  for(const [slot,a] of rule.atoms.entries()){
    if(a.via.length<2)continue
    const q=probeFor(a,mode,step)
    if(q)return {...q,slot}
  }
  return null
}
