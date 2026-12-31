import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {sources,pin} from './phrase-source.js'
import {rng} from '../../src/domain.js'
import {Writer,phrase} from './typing.js'
import {startFamily} from '../../protocol/utterance.js'
import {lettersByGroup,signature,groupOf} from '../../protocol/groups.js'
import {trial} from '../../research/copy-trial.js'

const read=p=>readFileSync(p,'utf8')
const save=(name,rows)=>{
  const data=rows.map(r=>r.join(',')).join('\n')+'\n'
  const path=new URL(name,import.meta.url)
  if(process.argv.includes('--write'))writeFileSync(path,data,{flag:'wx'})
  else assert.ok(readFileSync(path,'utf8')===data,'trace mismatch for '+name)
}
const diff=(a,b)=>a.map((n,i)=>n-b[i])
const historical=new Map()
for(const row of read('research/results/order.csv').trim().split('\n').slice(1)){
  const [set,line,error,policy,,moves,ms]=row.split(',')
  if(error==='0')historical.set([set,+line,policy].join(),[+moves,+ms])
}
function reference(target,set,i,policy){
  const result=trial(target,policy,0)
  const cost=[result.presses,result.ms]
  if(set!=='melville')assert.deepEqual(cost,historical.get([set,i,policy].join()))
  return cost
}
const targets=sources()
const controls=['rows','order','joint','ranked']
const data=[['set','line','length','route','presses','ms','reading','offers','restart_presses','restart_ms',...controls.flatMap(k=>[k+'_presses',k+'_ms'])]]
if(!process.argv.includes('--names')){
  for(const [set,lines] of Object.entries(targets)){
    for(const [k,t] of lines.entries()){
      const i=k+1
      data.push([set,i,t.length,...phrase(t),...controls.flatMap(p=>reference(t,set,i,p))])
      if(i%100===0)console.log(set,i)
    }
    console.log('Exact',set,lines.length,'normalized sha256',pin(lines))
  }
  save('groups.csv',data)
}
function novel(word,mode,issue=''){
  const live=new Writer()
  let code=signature(word)
  const correct=code
  if(mode!=='future')live.do('tools order '+mode)
  const setup=diff(live.cost(),[1,0])
  const middle=Math.floor(code.length/2)
  const pos=issue==='wrong'?0:middle
  const digit=code[pos]
  const q=String((+digit+1)%4)
  if(issue==='wrong')code=q+code.slice(1)
  if(issue==='skip')code=code.slice(0,pos)+code.slice(pos+1)
  if(issue==='extra')code=code.slice(0,pos)+q+code.slice(pos)
  live.bands(code)
  let repair=[0,0]
  if(issue){
    const starting=live.cost()
    live.pick('fixGroups')
    if(code.length>6)live.pick('set'+(6*Math.floor(pos/6)))
    live.pick('pos'+pos)
    if(issue==='skip')live.pick('insert')
    live.pick(issue==='extra'?'drop':'band'+digit)
    repair=diff(live.cost(),starting)
    assert.deepEqual(live.f.groups.cells,[...correct].map(i=>lettersByGroup[i][0]+'–'+lettersByGroup[i].at(-1)))
  }
  const ranks=live.letters(word)
  live.pick('endWord')
  const cost=live.done(word)
  return {ranks:ranks.join(''),cost,setup,repair}
}
function known(word){
  const live=new Writer([startFamily(word)])
  live.do('tools personal allow')
  const consent=diff(live.cost(),[1,0])
  live.pick('band'+groupOf(word[0]))
  const top=live.f.items.find(x=>x.id==='endWord')
  assert.equal(top.title,word)
  assert.ok(top.detail.startsWith('Saved words'))
  live.pick('endWord')
  return [...consent,...live.done(word)]
}
function teach(word){
  const live=new Writer()
  live.bands(signature(word));live.letters(word);live.pick('endWord')
  const past=live.done(word)
  live.do('remember confirm')
  assert.equal(live.f.effect.kind,'keepWords')
  const stored=JSON.parse(live.f.effect.library)
  assert.deepEqual(stored.entries,[startFamily(word)])
  return diff(live.cost(),past)
}
if(!process.argv.includes('--phrases')){
  const random=rng(614207)
  const names=[['id','word','alphabet','past','future','future_presses','future_ms','wrong_moves','wrong_ms','skip_moves','skip_ms','extra_moves','extra_ms','teach_moves','teach_ms','opt_moves','opt_ms','reuse_moves','reuse_ms']]
  for(let i=0;i<256;i++){
    const word=Array.from({length:4+Math.floor(random()*8)},()=>String.fromCharCode(97+Math.floor(random()*26))).join('')
    const f=novel(word,'future')
    const fees=['wrong','skip','extra'].flatMap(k=>{
      const result=novel(word,'future',k)
      assert.equal(result.ranks,f.ranks)
      return result.repair
    })
    const ranks=['alphabet','past'].map(k=>novel(word,k).ranks)
    names.push([i,word,...ranks,f.ranks,...f.cost,...fees,...teach(word),...known(word)])
    if(i%64===63)console.log(i+1,'exact invented spellings')
  }
  save('names.csv',names)
}
