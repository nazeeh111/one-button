// Second question policy. See WINDOWS.md at 89ca6bb.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {rng} from '../src/domain.js'
import {rhythms,windowQuestion,hasEvent} from '../protocol/rhythm.js'

const seed=607159,random=rng(seed)
const pick=n=>Math.floor(random()*n)
const rows=[]
const baseline=readFileSync('research/results/continuation.csv','utf8').trim().split('\n')
baseline.shift()

// Traverse a shared question prefix once. Every leaf is an intended loop.
function run(kind,example,expected=null){
  const items=rhythms(example),n=example.length
  const out={kind,example,n,targets:items.length,one:0,range:0,seen:0,oneDepth:0,rangeDepth:0,widest:0,
    floor:Math.ceil(Math.log2(items.length))}
  function tree(options,group,depth=0){
    const count=options.length
    if(count===1){
      const key=group?'rangeDepth':'oneDepth'
      out[key]=Math.max(out[key],depth)
      return
    }
    let q
    if(group)q=windowQuestion(n,options)
    else{
      for(let i=n;i<n*2;i++){
        const c=options.filter(w=>w[i%w.length]==='1').length,balance=Math.min(c,count-c)
        if(balance>(q?.balance||0))q={i,end:i,accent:true,balance}
      }
    }
    const length=q.end-q.i+1
    if(group){
      out.seen+=length*count
      out.widest=Math.max(out.widest,length)
    }
    out[group?'range':'one']+=count
    const branches=[[],[]]
    for(const u of options)branches[Number(hasEvent(u,q))].push(u)
    assert.equal(Math.min(...branches.map(s=>s.length)),q.balance)
    for(const rest of branches)tree(rest,group,depth+1)
  }
  tree(items,false)
  tree(items,true)
  if(expected!==null)assert.equal(out.one,expected)
  assert(out.rangeDepth>=out.floor)
  rows.push(out)
}
for(const s of baseline){
  const v=s.split(',')
  run(v[0],v[1],Number(v[9]))
}
for(let n=13;n<=60;n++)for(let k=0;k<5;k++){
  const rest=pick(n)
  run('new','1'.repeat(rest)+'0'+'1'.repeat(n-rest-1))
  const x=pick(n),y=(x+pick(n-1)+1)%n
  run('new',Array.from({length:n},(_,i)=>Number(i===x||i===y)).join(''))
  const bit=pick(2),m=pick(n-2)+1
  run('new',String(bit).repeat(m)+String(1-bit)+String(bit).repeat(n-m-1))
  const length=2+pick(Math.floor(n/2)-1)
  const unit=Array.from({length},()=>pick(2))
  if(unit.every(x=>x===unit[0]))unit[length-1]^=1
  run('new',unit.join('').repeat(n).slice(0,n))
}
const groups=['small','stress','new'].map(kind=>{
  const set=rows.filter(r=>r.kind===kind)
  const sum=k=>set.reduce((a,r)=>a+r[k],0)
  const maximum=k=>Math.max(...set.map(r=>r[k]))
  const extra=sum('seen')-sum('range')
  return {kind,strips:set.length,targets:sum('targets'),point:sum('one'),window:sum('range'),seen:sum('seen'),
    pointMax:maximum('oneDepth'),windowMax:maximum('rangeDepth'),widest:maximum('widest'),
    above:set.filter(r=>r.rangeDepth>r.floor).length,more:set.filter(r=>r.range>r.one).length,
    extra,breakEven:extra?(sum('one')-sum('range'))/extra:null}
})
const files={'windows.csv':[Object.keys(rows[0]).join(','),...rows.map(row=>Object.values(row).join(','))].join('\n'),
  'windows.json':JSON.stringify({seed,groups},null,2)}
for(const [name,body] of Object.entries(files)){
  const dest='research/results/'+name
  if(process.argv.includes('--check'))assert(readFileSync(dest,'utf8')===body+'\n',name+' does not reproduce')
  else writeFileSync(dest,body+'\n')
}
console.table(groups)
