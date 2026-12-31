// Optimistic references, with free knowledge of the best stopping point.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {groupModel} from '../../models/group-model.js'
import {lettersByGroup as groups,groupOf,signature,letterChoices,completeWord} from '../../protocol/groups.js'
import {sources} from './phrase-source.js'
const delay=i=>i===0?1125:1450+1600*i
const edges=new Map(groupModel.transitions.map(([a,b,f])=>[a+' '+b,f]))
const index=new Map()
for(const [w,f] of groupModel.frequencies){
  for(let j=1;j<=w.length;j++){
    const key=w.slice(0,j)
    if(!index.has(key))index.set(key,[])
    index.get(key).push([w,f])
  }
}
function exact(prefix,previous){
  const score=([w,f])=>(f+45*(edges.get(previous+' '+w)??0))*(prefix===w?4:1)
  return [...index.get(prefix)??[]].sort((a,b)=>score(b)-score(a)||(a[0]<b[0]?-1:1)).slice(0,3).map(a=>a[0])
}
const abc='abcdefghijklmnopqrstuvwxyz$'
const cache=new Map()
function probable(prefix){
  const hist=('^^'+prefix).slice(-2)
  if(cache.has(hist))return cache.get(hist)
  const p=new Array(27).fill(1/27)
  for(const [k,concentration] of [['',27],[hist.slice(-1),24],[hist,9]]){
    const counts=groupModel.characters[k]
    if(!counts)continue
    const total=counts.reduce((a,b)=>a+b,concentration)
    for(let i=0;i<27;i++)p[i]=(concentration*p[i]+counts[i])/total
  }
  const mass=s=>[...s].reduce((v,c)=>v+p[abc.indexOf(c)],0)
  const rank=list=>[...list].sort((a,b)=>Math.round(mass(b)*1e12)-Math.round(mass(a)*1e12))
  const order=rank(groups).map(g=>rank(g).join(''))
  cache.set(hist,order)
  return order
}
function type(key,order){
  const j=order.findIndex(s=>s.includes(key))
  return delay(j)+delay(order[j].indexOf(key))
}
const add=(a,b)=>a.map((x,i)=>x+b[i])
function residual(w){
  const digits=signature(w)
  return ['alphabet','past','future'].map(mode=>{
    const rank=letterChoices(digits,mode)
    let sum=0
    for(let i=0;i<w.length;i++)sum+=delay(rank(w.slice(0,i)).findIndex(r=>r.letter===w[i]))
    return sum
  })
}
function compare(w,previous,last,used){
  const fixed=[],ranked=[],later=[]
  let usedTimes=[0,0,0,0]
  let a=0,b=0,h=0
  for(let j=1;j<=w.length;j++){
    const before=w.slice(0,j-1),c=w[j-1],p=w.slice(0,j)
    a+=type(c,groups);b+=type(c,probable(before));h+=delay(groupOf(c))
    const slot=j===w.length?0:exact(p,previous).indexOf(w)
    if(slot>=0){
      fixed.push([2*j+1,a+delay(4+slot)])
      ranked.push([2*j+1,b+delay(4+slot)])
    }
    const start=j===24?0:4
    const options=completeWord(signature(p),previous)
    const index=options.findIndex(q=>q.word===w)
    // The list is reached by a separate answer. The final word ends
    // without a space. Exact spelling resolves the residual constraints.
    if(index===0)later.push([j+1,h+delay(start+last)])
    else if(index>0)later.push([j+2,h+delay(start+2)+delay((index-1)*2+last)])
    if(j===w.length){
      const enter=delay(start+(options.length?2:0)+(options.length>1?1:0))
      const times=residual(w)
      later.push([j*2+2,h+enter+times[2]+delay(last)])
      if(used.startsWith('x'))usedTimes=[w.length,...times]
    }
  }
  const fastest=rows=>rows.sort((p,q)=>p[1]-q[1]||p[0]-q[0])[0]
  return [...fastest(fixed),...fastest(ranked),...fastest(later),...usedTimes]
}
const cols=['set','line','fixed_presses','fixed_ms','ranked_presses','ranked_ms','later_presses','later_ms','literal','abc','past','future']
const rows=[cols.join(',')]
const prior=readFileSync(new URL('groups.csv',import.meta.url),'utf8').trim().split('\n').slice(1)
for(const [set,lines] of Object.entries(sources())){
  for(const [j,t] of lines.entries()){
    const r=prior[rows.length-1].split(',')
    const words=t.split(' '),trace=r[3].split(' ')
    assert.equal(r[0],set);assert.equal(+r[1],j+1);assert.equal(trace.length,words.length)
    let record=[1,0,1,0,1,0,0,0,0,0]
    for(const [i,w] of words.entries()){
      record=add(record,compare(w,words[i-1]??'',Number(i===words.length-1),trace[i]))
    }
    assert.ok(record[5]<=+r[5])
    rows.push([set,j+1,...record].join(','))
  }
  console.log('Scored',set,lines.length)
}
const path=new URL('matched.csv',import.meta.url)
const body=rows.join('\n')+'\n'
if(process.argv.includes('--write'))writeFileSync(path,body,{flag:'wx'})
else assert.ok(readFileSync(path,'utf8')===body,'matched trace changed')
console.log('Verified',rows.length-1,'matched word-model comparisons.')
