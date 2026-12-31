// Ambiguous letters are constraints. Looking up a word is optional. Losing
// every dictionary hypothesis never invalidates an entered group.
import {groupModel} from '../models/group-model.js'
import {insist,range} from './rewrite.js'

export const lettersByGroup=Object.freeze([...groupModel.groups])
export const groupLimit=24
export const groupOf=c=>lettersByGroup.findIndex(g=>g.includes(c))
export const signature=word=>[...word].map(groupOf).join('')
const alphabet='abcdefghijklmnopqrstuvwxyz$'
const check=code=>typeof code==='string'&&code.length<=groupLimit&&!/[^0-3]/.test(code)
const contexts=new Map()
const column=c=>alphabet.indexOf(c)
function weights(history){
  const key=history.slice(-2)
  if(!contexts.has(key)){
    const counts=Object.hasOwn(groupModel.characters,key)?groupModel.characters[key]:null
    const prior=key?weights(key.slice(1)):range(27).map(()=>1/27)
    const strength=[27,24,9][key.length]
    const total=strength+(counts?counts.reduce((a,b)=>a+b,0):0)
    contexts.set(key,Object.freeze(prior.map((x,i)=>((counts?.[i]??0)+strength*x)/total)))
  }
  return contexts.get(key)
}
// Backwards sum over all suffixes compatible with the groups. A state is
// just the last two letters, so the number of states per step is bounded.
// Reuse this local table throughout one attempt. Nothing personal is cached.
export function letterChoices(code,method='future',pins=''){
  insist(check(code)&&code&&['future','past','alphabet'].includes(method),'Choose letter groups first.')
  insist(typeof pins==='string'&&(!pins||pins.length===code.length&&[...pins].every((c,j)=>c==='.'||groupOf(c)===Number(code[j]))),'Check fixed letters.')
  const choices=[...code].map((i,j)=>!pins||pins[j]==='.'?lettersByGroup[i]:pins[j])
  const memo=choices.map(()=>new Map())
  function suffix(j,key){
    if(j===choices.length)return weights(key)[26]
    const cache=memo[j]
    if(!cache.has(key)){
      const row=weights(key)
      let total=0
      for(const c of choices[j])total+=row[column(c)]*suffix(j+1,key[1]+c)
      cache.set(key,total)
    }
    return cache.get(key)
  }
  return prefix=>{
    const j=prefix?.length
    insist(typeof prefix==='string'&&/^[a-z]*$/.test(prefix)&&j<code.length&&code.startsWith(signature(prefix))&&[...prefix].every((c,i)=>choices[i].includes(c)),'Check the letters already chosen.')
    const key=('^^'+prefix).slice(-2),row=weights(key)
    const masses=[...choices[j]].map(c=>[c,row[column(c)]*(method==='future'?suffix(j+1,key[1]+c):1)])
    const sum=masses.reduce((s,[,mass])=>s+mass,0)
    const result=masses.map(([letter,mass])=>({letter,probability:mass/sum,rank:Math.round(1e12*mass/sum)}))
    if(method!=='alphabet')result.sort((a,b)=>b.rank-a.rank)
    return result
  }
}
let dictionary
function index(){
  const lists=new Map(),edges=new Map()
  for(const [word,f] of groupModel.frequencies){
    const code=signature(word)
    for(let n=1;n<=code.length;n++){
      const key=code.slice(0,n)
      if(!lists.has(key))lists.set(key,[])
      lists.get(key).push([word,f])
    }
  }
  for(const [a,b,f] of groupModel.transitions){
    if(!edges.has(a))edges.set(a,new Map())
    edges.get(a).set(b,f)
  }
  return {lists,edges}
}
export function vocabulary(library){
  const seen=new Map()
  for(const family of library)for(const row of family.rows){
    for(const word of row.join('').match(/[A-Za-z]+/g)??[]){
      // Never invent a lowercase variant of a saved spelling.
      if(word.length<=groupLimit&&/^[a-z]+$/.test(word))seen.set(word,(seen.get(word)??0)+1)
    }
  }
  return [...seen].map(([word,n])=>({word,n,code:signature(word)}))
}
export function completeWord(code,previous='',personal=[],room=groupLimit){
  insist(check(code)&&code,'Choose up to 24 groups.')
  const {lists,edges}=dictionary??=index()
  const bigram=edges.get(previous.toLowerCase())
  const best=[]
  const offer=(word,score,local)=>{
    if(word.length>room)return
    const k=best.findIndex(x=>x.word===word)
    if(k>=0&&best[k].score>=score)return
    if(k>=0)best.splice(k,1)
    // Compare only three visible choices. Ties have stable lexical order.
    const before=best.findIndex(x=>x.score<score||x.score===score&&x.word>word)
    if(before<0&&best.length<3)best.push({word,score,local})
    if(before>=0)best.splice(before,0,{word,score,local})
    if(best.length>3)best.pop()
  }
  for(const [word,f] of lists.get(code)??[]){
    const score=(f+45*(bigram?.get(word)??0))*(code.length===word.length?4:1)
    if(best.length===3&&score<best[2].score)continue
    offer(word,score,false)
  }
  for(const {word,n,code:k} of personal){
    if(k.startsWith(code))offer(word,1000000000+(code===k?1000000:0)+n,true)
  }
  return best.map(({word,local})=>({word,local}))
}
