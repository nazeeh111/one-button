// Complete small enumeration and the selected single-accent stress cases.
// Predeclared at 46d68f1. No human interactions or labels are included.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {rhythms,continuation,asRhythm} from '../protocol/rhythm.js'

// Visit a shared question prefix once, still checking each compatible
// intention independently at the leaves. Reproduce the original CSV bytes.
function simulate(example,choices,early){
  const depths=new Map()
  function walk(remaining,answers){
    const s=continuation(example,answers,early)
    if(s.choice){
      assert.deepEqual(remaining,[s.choice])
      depths.set(s.choice,answers.length)
      return
    }
    const i=s.next.i
    for(const value of [false,true]){
      const keep=remaining.filter(u=>(u[i%u.length]==='1')===value)
      assert(keep.length&&keep.length<remaining.length)
      walk(keep,[...answers,[i,value]])
    }
  }
  walk(choices,[])
  return depths
}
function optimum(n,options){
  // Minimize the worst remaining number of binary membership questions.
  const cache=new Map()
  function depth(list){
    if(list.length<2)return 0
    const key=list.join('/')
    if(cache.has(key))return cache.get(key)
    let best=Infinity
    for(let j=n;j<2*n;j++){
      const left=list.filter(w=>w[j%w.length]==='0')
      if(!left.length||left.length===list.length)continue
      const right=list.filter(w=>w[j%w.length]==='1')
      best=Math.min(best,1+Math.max(depth(left),depth(right)))
    }
    cache.set(key,best)
    return best
  }
  return depth(options)
}
const rows=[]
function tryStrip(kind,example){
  const choices=rhythms(example),n=example.length
  const r={kind,example,n,targets:choices.length,short:0,whole:0,earlyExact:0,exact:0,early:0,balanced:0,
    longEarly:0,longBalanced:0,best:kind==='small'?optimum(n,choices):''}
  const early=simulate(example,choices,true),balanced=simulate(example,choices,false)
  for(const target of choices){
    const a=early.get(target),b=balanced.get(target)
    r.short+=Number(target===choices[0])
    r.whole+=Number(target===asRhythm(example))
    r.earlyExact+=Number(early.has(target))
    r.exact+=Number(balanced.has(target))
    r.early+=a
    r.balanced+=b
    r.longEarly=Math.max(r.longEarly,a)
    r.longBalanced=Math.max(r.longBalanced,b)
  }
  rows.push(r)
}
for(let n=2;n<=12;n++)for(let x=1;x<(1<<n)-1;x++)tryStrip('small',x.toString(2).padStart(n,'0'))
for(let n=13;n<=60;n++)for(let j=0;j<n;j++)tryStrip('stress','0'.repeat(j)+'1'+'0'.repeat(n-j-1))

function total(kind){
  const list=rows.filter(r=>r.kind===kind)
  const out={kind,strips:list.length,ambiguous:list.filter(r=>r.targets>1).length}
  for(const k of ['targets','short','whole','earlyExact','exact','early','balanced'])out[k]=list.reduce((n,r)=>n+r[k],0)
  for(const k of ['targets','longEarly','longBalanced'])out['max'+k]=Math.max(...list.map(r=>r[k]))
  if(kind==='small')out.suboptimal=list.filter(r=>r.longBalanced>r.best).length
  return out
}
const summary=['small','stress'].map(total)
console.table(summary)
const data={'continuation.csv':[Object.keys(rows[0]).join(','),...rows.map(r=>Object.values(r).join(','))].join('\n'),
  'continuation.json':JSON.stringify(summary,null,2)}
for(const [file,body] of Object.entries(data)){
  const target='research/results/'+file
  if(process.argv.includes('--check'))assert.equal(readFileSync(target,'utf8')===body+'\n',true,'Changed '+file)
  else writeFileSync(target,body+'\n')
}
assert(rows.every(r=>r.exact===r.targets&&r.earlyExact===r.targets))
