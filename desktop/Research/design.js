// Construct contact schedules against an affine timing offset plus one
// arbitrary outlier. No test targets or user timing records participate.
import {readFileSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const file=fileURLToPath(new URL('../Web/rings.json',import.meta.url))
const spacing=440, tolerance=160

function witnesses(size) {
  // A pair of schedules must disagree after deleting every pair of
  // indices. Represent the deletion pairs with two unsigned bit sets.
  const pairs=[]
  for(let i=0;i<size;i++)for(let j=i+1;j<size;j++)pairs.push((1<<i)|(1<<j))
  const all=pairs.reduce(([lo,hi],_,i)=>i<31?[lo|(1<<i),hi]:[lo,hi|(1<<(i-31))],[0,0])
  const list=[]
  for(let c=2;c<size;c++)for(let a=0;a<c-1;a++)for(let b=a+1;b<c;b++) {
    const mask=(1<<a)|(1<<b)|(1<<c)
    let lo=0,hi=0
    pairs.forEach((pair,i)=>{
      if(pair&mask)return
      if(i<31)lo|=1<<i
      else hi|=1<<(i-31)
    })
    list.push([a,b,c,lo,hi])
  }
  const delta=new Int16Array(size)
  return (left,right)=>{
    for(let i=0;i<size;i++)delta[i]=(left[i]-right[i])*spacing
    let x=0,y=0
    for(let t=0;t<list.length;t++){
      const w=list[t],a=w[0],b=w[1],c=w[2]
      const area=(c-b)*delta[a]-(c-a)*delta[b]+(b-a)*delta[c]
      if(Math.abs(area)<=4*tolerance*(c-a))continue
      x|=w[3];y|=w[4]
      if(x===all[0] && y===all[1])return true
    }
    return false
  }
}

function choose(length,verbose=false) {
  if(length<6 || length>10)throw Error('Unexpected code length')
  const safe=witnesses(length)
  const suffix=Array.from({length:8**(length-4)},(_,v)=>{
    const slots=Array.from({length:length-4},(_,i)=>v>>>(3*i)&7)
    const cost=slots.reduce((s,d,i)=>s+d*(10-i),0)
    return {v,slots,cost}
  }).sort((a,b)=>a.cost-b.cost || a.v-b.v)
  const codes=[]
  for(let number=0;number<64;number++) {
    const p=number%8,q=number>>3
    const word=[p,7-p,q,7-q]
    let complete=false
    outer: for(const {slots} of suffix) {
      const next=word.concat(slots)
      for(let i=codes.length-1;i>=0;i--)if(!safe(next,codes[i]))continue outer
      codes.push(next)
      complete=true
      break
    }
    if(!complete)break
  }
  if(verbose)console.log(length,'passes assigned',codes.length,'symbols')
  return codes
}

function design() {
  for(let length=6;length<=10;length++){
    const codes=choose(length,true)
    if(codes.length===64)return {version:1,spacing,tolerance,lead:1200,tail:2400,codes}
  }
  throw Error('No complete design in this search')
}
const trained=JSON.stringify(design(),null,0)+'\n'
if(process.argv.includes('--write'))writeFileSync(file,trained,{flag:'wx'})
else if(readFileSync(file,'utf8')!==trained)throw Error('The shipped schedule differs from the design')
console.log('Codebook verified.')
