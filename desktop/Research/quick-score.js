// Forecast the current screen before looking up the next requested target.
import {strict as assert} from 'node:assert'
import {readFileSync,writeFileSync} from 'node:fs'
import {controlWords} from '../../protocol/controls.js'
import {quickText,appendQuick,readQuick,currentIndex,evidence,chooseSlot,quickChoice} from '../../protocol/quick.js'
import {sections} from '../Browser/surface.js'
import {pageSchedule} from '../Browser/shortcut.js'
import {quickSessions,scenarios} from './quick-cases.js'

const mode=process.argv[2]||'--check'
const policies=['list','recent','frequency','first','suffix','change','fixed','combined','ideal']
const step=1600
const menu=(i,n)=>[1,500+(i?650+i*step:0),500*Math.max(0,n-2)]
const add=(a,b)=>a.map((n,i)=>n+b[i])
const zero=()=>[0,0,0]
const setup=[[0,1],[5,7],[0,7],[1,2]].map(v=>menu(...v)).reduce(add,zero())
const outside=[[0,1],[0,7],[1,5]].map(v=>menu(...v)).reduce(add,[0,1600,0])
function tree(indexes){
  const paths=[]
  function walk(list,via){
    const groups=sections(list)
    for(const [j,g] of groups.entries()){
      const branch=[...via,[j,groups.length+(via.length?2:1)]]
      if(g.length===1)paths[g[0]]=branch
      else walk(g,branch)
    }
  }
  walk(indexes,[])
  return paths
}
const cache=new Map()
function view(n){
  if(!cache.has(n))cache.set(n,{...pageSchedule(n,step),routes:tree(Array.from({length:n},(_,i)=>i))})
  return cache.get(n)
}
function propose(raw,labels,schedule){
  const {paths,slots}=schedule,prior=readQuick(raw),find=currentIndex(labels)
  const votes=evidence(prior,find)
  const repeated=votes.filter(v=>v.kind==='sequence'),changes=votes.filter(v=>v.kind==='change')
  const max=Math.max(0,...repeated.map(v=>v.depth))
  const once=w=>({index:find(w),weight:1})
  const valid=v=>v.index>=0
  const recent=prior.length?[once(prior.at(-1))].filter(valid):[]
  const place=signals=>chooseSlot(paths,slots,step,signals)
  const edges=repeated.map(v=>({...v,weight:1}))
  const combined=quickChoice(raw,labels,paths,slots,step)
  const weights=new Map()
  for(const v of votes)weights.set(v.index,(weights.get(v.index)||0)+v.weight)
  const best=Array.from(weights.entries()).sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0]
  return {list:null,recent:place(recent),frequency:place(prior.map(once).filter(valid)),
    first:place(edges.length?edges:recent),suffix:place(repeated.filter(v=>v.depth===max)),
    change:place(changes),fixed:best?{index:best[0],slot:1}:null,combined}
}
function trial(index,hint,v){
  const path=v.routes[index]
  const hit=hint?.index===index,offered=!!hint
  const slot=hint?.slot??Infinity
  const cost=path.reduce((sum,[j,n],i)=>add(sum,menu(j+(i===0&&j>=slot?1:0),n+(i===0&&offered?1:0))),zero())
  const extra=cost[1]-v.paths[index][1]
  assert.ok(extra===0||extra===step)
  const use=hit&&v.slots[slot-1]<v.paths[index][1]
  const result=add(outside,use?menu(slot,path[0][1]+1):cost)
  return {offered,hit,use,result,extra}
}
function gain(current,other){return Number(((other-current)/1000).toFixed(3))}
const round=n=>Math.round(n*1000)/1000
function mean(vals,div=1){return round(vals.reduce((a,b)=>a+b,0)/vals.length/div)}
function summarize(data,policy){
  const warm=[],total=[]
  let offered=0,right=0,used=0,novel=0,novelHits=0,delayed=0,maxExtra=0,ahead=0,slower=0,firstLoss=null,worst=null
  for(const session of data){
    let sum=policy==='list'||policy==='ideal'?zero():setup
    let old=zero()
    for(const [j,s] of session.events.entries()){
      const t=s.evaluated[policy]
      offered+=Number(t.offered);right+=Number(t.hit);used+=Number(t.use)
      novel+=Number(s.novel);novelHits+=Number(t.hit&&s.novel)
      maxExtra=Math.max(t.extra,maxExtra)
      const base=s.evaluated.list.result
      if(t.result[1]>base[1]){
        delayed++
        if(!firstLoss)firstLoss={run:session.run,case:session.scenario,turn:j+1,requested:s.label,offered:s.options[policy],extra:t.extra}
      }
      warm.push(t.result)
      sum=add(sum,t.result)
      old=add(old,base)
    }
    total.push(sum)
    if(old[1]>sum[1])ahead++
    if(old[1]<sum[1])slower++
    if(!worst||gain(sum[1],old[1])<worst.gain)worst={run:session.run,case:session.scenario,gain:gain(sum[1],old[1])}
  }
  function avg(all){
    return [mean(all.map(x=>x[0])),mean(all.map(x=>x[1]),1000),mean(all.map(x=>x[1]+x[2]),1000)]
  }
  const p95=warm.map(x=>x[1]).sort((a,b)=>a-b)[Math.ceil(warm.length*.95)-1]/1000
  return {offered,right,used,novel,novelHits,delayed,maxExtra,warm:avg(warm),p95,session:avg(total),ahead,slower,worst,firstLoss}
}
function run(){
  const data=[]
  for(const session of quickSessions()){
    const {screens,...id}=session
    const events=[],seen=new Set()
    let raw=quickText([])
    const v=view(session.size)
    for(const screen of screens){
      const labels=screen.labels
      const choices=propose(raw,labels,v)
      // Private answer becomes available to the scorer and upper bound here.
      const i=screen.target
      assert.ok(i>=0&&i<labels.length)
      choices.ideal=v.paths[i][1]>v.slots[0]+500?{index:i,slot:1}:null
      const evaluated={},options={},receipt={}
      for(const k of policies){
        const h=choices[k],t=trial(i,h,v)
        evaluated[k]=t
        options[k]=h?labels[h.index]:null
        receipt[k]=[h?.index??-1,h?.slot??0,...t.result]
      }
      const word=controlWords(labels[i]).join(' ')
      events.push({label:labels[i],novel:!seen.has(word),evaluated,options})
      if(mode==='--trace')console.log(JSON.stringify([id.run,id.scenario,i,labels,receipt]))
      // As in the product, only a confirmed request updates the history.
      raw=appendQuick(raw,labels[i])
      seen.add(word)
    }
    data.push({...id,events})
  }
  const report={setup,policies}
  for(const c of ['all',...scenarios]){
    const rows=data.filter(x=>c==='all'||x.scenario===c)
    report[c]=Object.fromEntries(policies.map(k=>[k,summarize(rows,k)]))
  }
  if(mode==='--trace')return
  const path=new URL('quick-results.json',import.meta.url),text=JSON.stringify(report,null,2)+'\n'
  if(mode==='--write')writeFileSync(path,text)
  else assert.equal(readFileSync(path,'utf8'),text,'Score changed')
  const cells=rows=>Object.fromEntries(Object.entries(rows).map(([key,r])=>[key,{
    offers:r.offered,correct:r.right,new:r.novelHits,press:r.session[0],s:r.session[1],reading:r.session[2],ahead:r.ahead
  }]))
  console.table(cells(report.all))
  console.table(cells(Object.fromEntries(scenarios.map(c=>[c,report[c].combined]))))
}
run()
