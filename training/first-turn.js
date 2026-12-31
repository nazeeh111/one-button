import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {groupModel} from '../models/group-model.js'
import {completeWord,signature} from '../protocol/groups.js'
import {bestTurn,planTurns,checkTurns} from '../protocol/first-turn.js'
const table=new Map()
const make=(id,movable=false)=>({id,movable,kind:'draft',weight:0})
for(const [word,f] of groupModel.frequencies){
  const code=signature(word)
  for(let i=1;i<=word.length;i++){
    const path=code.slice(0,i)
    if(!table.has(path)){
      const options=completeWord(path)
      const actions=[...Array.from({length:i<24?4:0},(_,i)=>make('band'+i))]
      if(options.length)actions.push(make('nextWord',true),make('endWord',true))
      if(options.length>1)actions.push(make('others',true))
      actions.push(make('exact',true))
      table.set(path,{rows:actions,path,options})
    }
    const item=table.get(path)
    const add=(id,n)=>{item.rows.find(r=>r.id===id).weight+=n*f}
    const j=item.options.findIndex(v=>v.word===word)
    if(j===0){
      add('nextWord',3);add('endWord',1)
      break
    }
    if(j>=1){add('others',4);break}
    add(i===word.length?'exact':'band'+code[i],4)
  }
}
const entries=[...table.values()].sort((a,b)=>a.path===b.path?0:a.path<b.path?-1:1)
const plan=planTurns(entries)
assert.ok(checkTurns(entries,plan))
const product=Object.fromEntries(plan.turns)
const greedy=entries.map(({path,rows})=>({path,...bestTurn(rows)})).filter(r=>r.id)
const info={...plan,menus:entries.length,unlimited:greedy.reduce((sum,r)=>sum+r.gain,0),greedy:greedy.map(r=>[r.path,r.id])}
const files={'models/word-turns.js':'export const wordTurns='+JSON.stringify(product),
    'models/turn-certificate.json':JSON.stringify(info)}
for(const [file,s] of Object.entries(files)){
  if(process.argv.includes('--write'))writeFileSync(file,s+'\n',{flag:'wx'})
  assert.equal(readFileSync(file,'utf8'),s+'\n')
}
console.log('Verified',entries.length,'observed menus,',plan.turns.length,'leading choices,',plan.prices.length,
  'prices, weighted saving',plan.benefit,'vs',info.unlimited,'with no limit.')
for(const id of ['nextWord','endWord','others','exact'])console.log(id,plan.turns.filter(t=>t[1]===id).length)
