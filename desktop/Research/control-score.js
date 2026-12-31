// Blind screen-transfer study. Generate traces by driving the production
// switch controller. Evaluation-only substitutes replace its membership map.
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {episodes,changes} from './control-cases.js'
import {ToolSession,ToolBook} from '../../protocol/tool-session.js'
import {controlWords,learnControls,sampleControl,statusOn} from '../../protocol/controls.js'
import {sections} from '../Browser/surface.js'

const update=process.argv.includes('--write')
const traces=process.argv.includes('--trace')
const keys=['list','exact','word','shortest','two','first','balanced','ideal']
const train={exact:'seed',word:'seed',shortest:'balanced',two:'two',first:'first',balanced:'balanced'}
function output(path,data){
  const file=new URL(path,import.meta.url)
  const text=JSON.stringify(data,null,2)+'\n'
  if(update)writeFileSync(file,text)
  else assert.equal(readFileSync(file,'utf8'),text,'Drift in '+path)
}
function move(session,id,steps){
  const f=session.state,i=f.items.findIndex(v=>v.id===id)
  assert.ok(i>=0,id+' missing in '+f.key)
  steps.push([i,f.items.length])
  return session.choose(id,f.serial)
}
function find(session,id,index,steps){
  while(session.state.key==='groups'){
    const edges=session.state.items.filter(m=>m.id.startsWith('set')).map(m=>Number(m.id.slice(3)))
    const base=edges.filter(j=>j<=index).at(-1)
    move(session,'set'+base,steps)
    index-=base
  }
  return move(session,id,steps)
}
function score(steps,approval=false){
  let ms=approval?1600:0,extra=0
  for(const [i,n] of steps){
    assert.ok(i>=0&&i<n)
    ms+=500+1600*i+(i?650:0)
    extra+=Math.max(0,n-2)*500
  }
  return [steps.length,ms,ms+extra]
}
function teach(scene,order){
  const {train,seed,negative,positive}=scene,book=new ToolBook()
  const s=new ToolSession(train,{book,order})
  const steps=[[0,1],[1,7]],chosen=[seed]
  move(s,'new',steps)
  find(s,'teach'+seed,seed,steps)
  move(s,'keep',steps)
  if(order!=='seed'){
    move(s,'teach',steps)
    find(s,'teach'+negative,negative,steps)
    move(s,'no',steps)
    chosen.push(negative)
  }
  if(order==='first'||order==='balanced')while(s.state.items.some(r=>r.id==='ask')){
    const question=move(s,'ask',steps)
    const i=question.items.find(r=>r.id==='yes').control
    assert.ok(!chosen.includes(i))
    chosen.push(i)
    move(s,positive.includes(i)?'yes':'no',steps)
    assert.equal(s.state.key,'results')
  }
  const rule=learnControls(book.sets[0])
  const status=statusOn(rule,train)
  return {book,trace:{chosen,steps,cost:score(steps),membership:confusion(status,positive)}}
}
// Few independent words occur in this generator. Breadth by rule length,
// preserving insertion order, implements the declared lexicographic tie break.
function shortest(samples){
  const literals=learnControls(samples).literals
  const fits=(rule,words)=>rule.every(t=>words.includes(t.word)!==t.without)
  function* choose(n,first=0){
    if(n===0){yield [];return}
    for(let i=first;i<=literals.length-n;i++)for(const tail of choose(n-1,i+1))yield [literals[i],...tail]
  }
  for(let n=1;n<=literals.length;n++)for(const rule of choose(n)){
    if(rule.some(t=>!t.without)&&samples.every(s=>fits(rule,s.words)===s.keep))return word=>fits(rule,controlWords(word))
  }
  throw Error('No fitting hypothesis')
}
function confusion(status,wanted){
  const cells=[0,0,0,0,0,0,0,0]
  status.forEach((s,i)=>{cells[2*['match','open','outside','manual'].indexOf(s)+(wanted.includes(i)?0:1)]++})
  return cells
}
function retrieve(task,policy,lessons,scene){
  const {wanted,labels,targets}=task
  const learned=lessons[train[policy]||'seed'].book
  const filter=policy==='ideal'?(_,i)=>wanted.includes(i)
    :policy==='exact'?w=>w.toLowerCase()===scene.train[scene.seed].toLowerCase()
    :policy==='word'?w=>controlWords(w).includes(scene.verb.toLowerCase())
    :policy==='shortest'?shortest(learned.sets[0]):null
  const status=policy==='list'?null:filter?labels.map((s,i)=>filter(s,i)?'match':'outside'):statusOn(learnControls(learned.sets[0]),labels)
  const selected=labels.map((_,i)=>i).filter(i=>status?.[i]==='match')
  class Reference extends ToolSession {membership(){return status}}
  const Controller=filter?Reference:ToolSession
  const trials={}
  for(const target of new Set(targets)){
    const steps=[[0,1],[status?1:0,7]]
    if(!status){
      let part=labels.map((_,i)=>i),depth=0
      while(part.length>1){
        const groups=sections(part),i=groups.findIndex(g=>g.includes(target))
        part=groups[i]
        steps.push([i,groups.length+(depth++?2:1)])
      }
      assert.equal(part[0],target)
    }else{
      const session=new Controller(labels,{book:learned})
      const i=selected.indexOf(target)
      if(i<0)move(session,'all',steps)
      else if(selected.length>3)move(session,'matches',steps)
      const result=find(session,'control'+target,i<0?target:i,steps)
      assert.deepEqual(result.effect,{kind:'inspectControl',index:target})
    }
    steps.push([1,5])
    trials[target]={steps,cost:score(steps,true)}
  }
  return {membership:status?confusion(status,wanted):null,accepted:selected,trials}
}
const zeros=n=>Array(n).fill(0)
const add=(sum,values)=>sum.map((n,i)=>n+values[i])
const mean=(nums,div=1)=>Math.round(1000*nums.reduce((a,b)=>a+b,0)/(div*nums.length))/1000
const avg=costs=>[mean(costs.map(n=>n[0])),mean(costs.map(n=>n[1]),1000),mean(costs.map(n=>n[2]),1000)]
const p95=nums=>nums.toSorted((a,b)=>a-b)[Math.ceil(nums.length*.95)-1]/1000
function summarize(rows){
  const result={}
  for(const k of keys){
    let counts=zeros(8),fallback=0,histogram=zeros(13),ahead=0,firstLoss=null,firstGain=null,firstMismatch=null
    const warm=[],total=[]
    for(const row of rows){
      const {wanted,targets,paths,run,change,labels}=row
      const p=paths[k],base=paths.list
      counts=add(counts,p.membership||zeros(8))
      if(p.membership&&!firstMismatch){
        const i=labels.findIndex((_,i)=>p.accepted.includes(i)!==wanted.includes(i))
        if(i>=0)firstMismatch={run,change,label:labels[i],wanted:wanted.includes(i)}
      }
      let accumulated=row.training[k]||zeros(3),list=zeros(3),first=0
      for(const [n,target] of targets.entries()){
        const cost=p.trials[target].cost
        if(p.membership&&!p.accepted.includes(target))fallback++
        warm.push(cost)
        accumulated=add(accumulated,cost)
        list=add(list,base.trials[target].cost)
        if(!first&&accumulated[1]<=list[1])first=n+1
        const item={run,change,trial:n+1,target,label:labels[target],ms:cost[1],list:base.trials[target].cost[1]}
        if(!firstLoss&&item.ms>item.list)firstLoss=item
        if(!firstGain&&item.ms<item.list)firstGain=item
      }
      total.push(accumulated)
      histogram[first]++
      if(accumulated[1]<list[1])ahead++
    }
    result[k]={counts,fallback,warm:avg(warm),p95:p95(warm.map(x=>x[1])),total:avg(total),ahead,histogram,firstLoss,firstGain,firstMismatch}
  }
  return result
}
function synthetic(){
  const rows=[],trainings=[]
  for(const scene of episodes()){
    const lessons=Object.fromEntries(['seed','two','first','balanced'].map(k=>[k,teach(scene,k)]))
    const training=Object.fromEntries(Object.entries(train).map(([k,v])=>[k,lessons[v].trace.cost]))
    const info=Object.fromEntries(Object.entries(lessons).map(([k,v])=>[k,v.trace]))
    trainings.push(info)
    const {test,...source}=scene
    if(traces)console.log(JSON.stringify({source,info}))
    for(const task of test){
      assert.equal(task.labels.length,scene.size)
      assert.equal(new Set(task.labels).size,scene.size)
      assert.ok(!task.wanted.includes(-1))
      const paths=Object.fromEntries(keys.map(k=>[k,retrieve(task,k,lessons,scene)]))
      const row={run:scene.run,training,...task,paths}
      rows.push(row)
      if(traces)console.log(JSON.stringify(row))
    }
  }
  const teaching={}
  for(const k of Object.keys(trainings[0])){
    const data=trainings.map(t=>t[k])
    teaching[k]={examples:mean(data.map(d=>d.chosen.length)),cost:avg(data.map(d=>d.cost)),
      counts:data.map(d=>d.membership).reduce(add,zeros(8))}
  }
  const difference=trainings.map(t=>t.balanced.cost[1]-t.first.cost[1])
  const paired={faster:difference.filter(d=>d<0).length,same:difference.filter(d=>d===0).length,slower:difference.filter(d=>d>0).length}
  const report={teaching,paired,all:summarize(rows)}
  for(const key of changes)report[key]=summarize(rows.filter(t=>t.change===key))
  if(!traces){
    output('control-results.json',report)
    console.log({teaching,paired})
    console.table(Object.fromEntries(keys.map(k=>{
      const s=report.all[k]
      return [k,{warm:s.warm.join(' / '),cold:s.total.join(' / '),fallback:s.fallback,ahead:s.ahead,never:s.histogram[0]}]
    })))
  }
}
function external(path){
  const raw=readFileSync(path)
  assert.equal(createHash('sha256').update(raw).digest('hex'),'35273737c149c3900286e92149fb88605670f3637b2b7d83288e7035cbfbb8d3')
  const strings=Object.entries(JSON.parse(raw)).filter(([k])=>k.startsWith('command.')&&!k.endsWith('qualifiedName')).map(([,s])=>s)
  assert.equal(strings.length,158)
  const words=strings.map(s=>controlWords(s)??[])
  const tokens=[...new Set(words.flat())].sort()
  const tasks=[]
  for(const token of tokens){
    const indexes=words.map((_,i)=>i),all=indexes.filter(i=>words[i].includes(token))
    if(all.length<3||all.length>30)continue
    const [a,,b]=all
    const neg=indexes.filter(i=>words[i].length&&!all.includes(i))
    const c=neg.find(i=>words[a].some(w=>words[i].includes(w)))??neg[0]
    const key=i=>words[i].join(' ')
    const sample=[...new Map([a,b,c].map(i=>[key(i),i])).values()]
    const rule=learnControls(sample.map(i=>sampleControl(strings[i],all.includes(i))))
    const held=indexes.filter(i=>!sample.some(j=>key(i)===key(j)))
    const status=statusOn(rule,held.map(i=>strings[i]))
    const counts=confusion(status,held.map((n,i)=>all.includes(n)?i:-1))
    tasks.push({token,sample,counts})
  }
  const summary={commands:strings.length,tasks:tasks.length,counts:tasks.reduce((n,e)=>add(n,e.counts),zeros(8))}
  output('control-external.json',{summary,tasks})
  console.log(summary)
}
const where=process.argv.indexOf('--external')
if(where>=0)external(process.argv[where+1])
else synthetic()
