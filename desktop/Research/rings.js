// The published data are proposals only. No effect is executed in this study.
import {Contact} from '../Web/rings.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const book=JSON.parse(readFileSync(new URL('../Web/rings.json',import.meta.url)))
let seed=620847
function u(){
  seed=seed+0x6D2B79F5|0
  let t=Math.imul(seed^seed>>>15,1|seed)
  t^=t+Math.imul(t^t>>>7,61|t)
  return ((t^t>>>14)>>>0) / (2**32)
}
function fixed(n,index){
  const k=Math.min(5,n),q=Math.floor(n/k),r=n%k
  let first=0
  for(let i=0;i<k;i++){
    const size=q+Number(i<r)
    if(first+size>index){
      const [ms,p]=size<2?[0,0]:fixed(size,index-first)
      return [ms+scan(i),p+1]
    }
    first+=size
  }
  throw Error('missing target')
}
const scan=i=>i?1450+i*1600:1125
const profiles=['stable','drift','one','quadratic','wide','two','lost']
const kinds=['flat','groups','quick','protected']
const data=['n,profile,method,trials,exact,wrong,none,interrupted,presses,ms']
const stream=['n,index,t1,t2,t3,t4,t5,t6,t7,t8,quick,protected']
const count=512
for(const n of [5,12,24,40,64])for(const profile of profiles){
  const stats=kinds.map(()=>({exact:0,wrong:0,none:0,interrupted:0,presses:0,ms:0}))
  for(let trial=0;trial<count;trial++) {
    const order=Array.from({length:n},(_,i)=>i)
    for(let i=n-1;i>=1;i--){
      const j=Math.floor(u()*(i+1))
      ;[order[i],order[j]]=[order[j],order[i]]
    }
    const wanted=Math.floor(u()*n),index=order.indexOf(wanted)
    const a=100+u()*500,b=-70+u()*140,first=u(),second=u()
    const replacements=[u()*6680,u()*6680]
    const times=book.codes[index].map((slot,i)=>{
      const jitter=2*u()-1
      const delta=profile==='stable'?250+50*jitter:profile==='wide'?250+340*jitter:
        profile==='quadratic'?100+42*i*i+100*jitter:a+b*i+160*jitter
      let v=book.lead+slot*book.spacing+delta
      if(profile==='lost' && i===Math.floor(3*first))return -1
      if(profile==='one' && i===Math.floor(3*first))v=replacements[0]
      if(profile==='two'){
        if(i===Math.floor(2*first))v=replacements[0]
        if(i===2+Math.floor(2*second))v=replacements[1]
      }
      return Math.round(v)
    })
    const answers=[]
    for(const [j,method] of kinds.entries()) {
      const s=stats[j]
      if(j<2){
        const [ms,p]=j===0?[scan(index),1]:fixed(n,index)
        s.exact++;s.ms+=ms;s.presses+=p
        continue
      }
      const contact=new Contact(book,n,{protect:j===3})
      for(const ms of times) {
        const valid=ms>=0&&ms<=contact.limit
        s.ms+=valid?ms:contact.limit
        s.presses+=Number(valid)
        const result=contact.press(ms)
        if(result.kind==='more')continue
        const flag=result.kind==='review'?order[result.index]===wanted?'exact':'wrong':result.kind
        s[flag]++
        answers.push([result.kind==='review'?result.index:result.kind,contact.taps.length].join('/'))
        break
      }
    }
    assert.equal(answers.length,2)
    stream.push([n,index,...times,...answers].join(','))
  }
  for(const [i,m] of kinds.entries()) {
    const s=stats[i]
    assert.equal(s.exact+s.wrong+s.none+s.interrupted,count)
    data.push([n,profile,m,count,...Object.values(s)].join(','))
  }
}
const out=new URL('./rings.csv',import.meta.url)
const rendered=data.join('\n')+'\n'
if(process.argv.includes('--write'))writeFileSync(out,rendered,{flag:'wx'})
else assert.equal(readFileSync(out,'utf8'),rendered)
if(process.argv.includes('--vectors'))writeFileSync('work/native/ring-vectors.csv',stream.join('\n')+'\n')
console.log((stream.length-1)+' synthetic tasks. '+(data.length-1)+' dimension, profile and method combinations.')
