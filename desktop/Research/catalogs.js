import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {controlWords} from '../../protocol/controls.js'
import {quickText,appendQuick} from '../../protocol/quick.js'
import {pageSchedule,pageChoice} from '../Browser/shortcut.js'

const file=name=>fileURLToPath(new URL(name,import.meta.url))
const tables=JSON.parse(execFileSync('python3',['-B',file('catalogs.py'),process.argv[2]],{encoding:'utf8'}))
const text=process.argv[3]
const onlyWords=process.argv.includes('--original')
const observe=s=>onlyWords?normalized(s):s
const pageSize=180
const normalized=s=>controlWords(s)?.join(' ')??''
function events(labels){
  const sides=new Map()
  // Every split contributes a prefix and a suffix operation. The reference
  // checker instead compares all ordered pairs of original strings.
  for(const [i,s] of labels.entries()){
    if(labels.indexOf(s)!==i)continue
    for(let j=s.indexOf(' ');j>0;j=s.indexOf(' ',j+1)){
      const first=s.slice(0,j),last=s.slice(j+1)
      for(const [kind,change,fixed] of [['p',first,last],['s',last,first]]){
        const id=JSON.stringify([kind,fixed])
        if(!sides.has(id))sides.set(id,[])
        sides.get(id).push({kind,change,fixed,i})
      }
    }
  }
  const sets=new Map()
  for(const list of sides.values())for(const a of list)for(const b of list){
    if(a.i===b.i)continue
    const key=JSON.stringify([a.kind,a.change,b.change])
    if(!sets.has(key))sets.set(key,[])
    sets.get(key).push([a.i,b.i,a.fixed])
  }
  return sets
}
const sources=Object.fromEntries(Object.entries(tables).map(([k,v])=>[k,events(v)]))
function pairs(first,last){
  const found=new Map()
  for(const [k,changes] of sources[first])for(const [a,b,x] of changes)
    for(const [c,d,y] of sources[last].get(k)??[]){
      if(x===y||new Set([tables[first][a],tables[first][b],tables[last][c],tables[last][d]]).size!==4)continue
      const ids=[a,b,c,d]
      found.set(ids.join(),ids)
    }
  return [...found.values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]||a[3]-b[3])
}
const measure=()=>({n:0,offered:0,hit:0,novel:0,novelOffers:0,novelHits:0,originalWords:0,wrong:0,
  faster:0,slower:0,ordinaryMS:0,chosenMS:0,firstWrong:null,firstNone:null})
function account(ledger,prior,page,index,word,ids,missing){
  const raw=prior.map(observe).reduce(appendQuick,quickText([]))
  const h=pageChoice(raw,onlyWords?page.map(observe):page,1600)
  const novel=!prior.map(normalized).includes(word)
  ledger.n++
  if(novel)ledger.novel++
  if(h){
    ledger.offered++
    if(novel)ledger.novelOffers++
    if(normalized(page[h.index])===word)ledger.originalWords++
    if(!missing&&index===h.index){
      ledger.hit++
      if(novel)ledger.novelHits++
    }else{
      ledger.wrong++
      ledger.firstWrong??=[...ids,Math.floor(ids[3]/pageSize)*pageSize+h.index]
    }
  }else ledger.firstNone??=ids
  if(!missing){
    const {paths,slots}=pageSchedule(page.length,1600)
    const [group,ms]=paths[index]
    const selected=h?.index===index?slots[h.slot-1]:ms+(h&&group>=h.slot?1600:0)
    ledger.ordinaryMS+=ms;ledger.chosenMS+=selected
    ledger.faster+=Number(selected<ms);ledger.slower+=Number(selected>ms)
    assert.ok(selected<=ms+1600)
  }
  return [h?.index??-1,h?.slot??0]
}
const result={}
for(const left of Object.keys(tables))for(const right of Object.keys(tables)){
  const all=pairs(left,right),key=left+'-'+right
  const first=tables[left],last=tables[right]
  const covered=new Set()
  const normal=measure(),inserted=measure(),unavailable=measure()
  const test={eligible:0,changedOffered:0,any:0}
  for(const ids of all){
    const [a,b,c,d]=ids,offset=Math.floor(d/pageSize)*pageSize,index=d-offset
    const page=last.slice(offset,offset+pageSize),prior=[first[a],first[b],last[c]]
    const parts=new Set([...prior,last[d]].flatMap(x=>controlWords(x)??[]))
    const between=first.find(s=>controlWords(s)?.every(t=>!parts.has(t)))
    assert.ok(between)
    const expected=normalized(last[d])
    const start=account(normal,prior,page,index,expected,ids,false)
    const extra=account(inserted,[prior[0],prior[1],between,prior[2]],page,index,expected,ids,false)
    if(!onlyWords){
      const unmarked=prior.map(normalized).reduce(appendQuick,quickText([]))
      const legacy=pageChoice(unmarked,page.map(normalized),1600)
      if(legacy){
        const altered=page.slice()
        altered[index]=/(?:\.\.\.|…)$/.test(last[d])?last[d].replace(/(?:\.\.\.|…)$/,''):last[d]+'…'
        const h=pageChoice(prior.reduce(appendQuick,quickText([])),altered,1600)
        test.eligible++
        if(h)test.any++
        if(h?.index===index)test.changedOffered++
      }
    }
    page[index]=last[c]
    const gone=account(unavailable,prior,page,index,expected,ids,true)
    if(text==='--trace')console.log(JSON.stringify([key,ids,start,extra,gone]))
    covered.add(d)
  }
  result[key]={catalog:last.length,covered:covered.size,normal,inserted,unavailable}
  if(!onlyWords)result[key].punctuation=test
  if(text!=='--trace')console.log(key,last.length,covered.size,all.length,normal.hit,normal.wrong,
    normal.ordinaryMS-normal.chosenMS,inserted.hit,unavailable.offered,unavailable.originalWords)
}
if(text!=='--trace'){
  const path=file(onlyWords?'catalog-results.json':'catalog-guarded.json'),json=JSON.stringify(result,null,2)+'\n'
  if(text==='--write')writeFileSync(path,json)
  else assert.equal(json,readFileSync(path,'utf8'),'Catalog results changed')
}
