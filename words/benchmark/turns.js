import {readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {sources} from './phrase-source.js'
import {Writer,phrase} from './typing.js'
import {compare} from './direct.js'
import {wordTurns} from '../../models/word-turns.js'
import {signature,groupOf} from '../../protocol/groups.js'
import {rng} from '../../src/domain.js'
const greedy=Object.fromEntries(JSON.parse(readFileSync('models/turn-certificate.json')).greedy)
const delay=i=>i===0?1125:1450+1600*i
const ordinary=['band0','band1','band2','band3','nextWord','endWord','others','exact','fixGroups','undo','tools']
function reordered(list,first){
  if(!first||!list.includes(first))return list
  return [first,...list.filter(id=>id!==first)]
}
class Observe{
  constructor(){
    this.shadow=0
    this.always=0
    this.hits=0
    this.moves=0
    this.benefit=0
    this.log=[]
    this.perWord=0
    this.greedyMoves=0
    this.net=0
  }
  observe(f,id,rank){
    let old=rank,free=rank
    if(f.key==='groupsInput'&&/^\.+$/.test(f.groups.pins)){
      const prefix=f.groups.cells.map(c=>groupOf(c[0])).join('')
      const current=f.items.map(x=>x.id)
      const plain=ordinary.filter(x=>current.includes(x))
      const choice=wordTurns[prefix]
      assert.deepEqual(reordered(plain,choice),current)
      old=plain.indexOf(id)
      free=reordered(plain,greedy[prefix]).indexOf(id)
      if(choice&&plain.indexOf(choice)>0){
        this.moves++;this.perWord++;this.hits+=Number(rank===0)
      }
      if(greedy[prefix]&&plain.indexOf(greedy[prefix])>0)this.greedyMoves++
      this.benefit+=delay(old)-delay(rank)
      this.net+=delay(free)-delay(old)
    }
    this.shadow+=delay(old)
    this.always+=delay(free)
    if(/^(endWord|nextWord)/.test(id)){
      assert.ok(this.perWord<=1&&this.benefit>=-1925)
      this.log.push([this.benefit,this.net])
      this.perWord=0;this.benefit=0;this.net=0
    }
  }
  report(clock,count){
    assert.equal(this.log.length,count)
    assert.equal(this.log.reduce((n,r)=>n+r[0],0),this.shadow-clock)
    return [this.shadow,this.always,this.moves,this.hits,this.greedyMoves,
      Math.max(...this.log.map(v=>-v[0])),Math.max(...this.log.map(v=>v[1]))]
  }
}
const prior=readFileSync(new URL('groups.csv',import.meta.url),'utf8').trim().split('\n').slice(1)
const comparison=readFileSync(new URL('matched.csv',import.meta.url),'utf8').trim().split('\n').slice(1)
const output=[['set','line','presses','ms','fixed_ms','greedy_ms','offers','hits','greedy_offers','max_loss','max_greedy_loss','matched_presses','matched_ms','route'].join(',')]
const source=sources()
const corpus=process.argv.slice(2).filter(a=>!a.startsWith('--')).slice(2,3)
source.edgeworth=JSON.parse(execFileSync('python3',['-B','words/benchmark/group-data.py','--edgeworth',...corpus]))
for(const [name,lines] of Object.entries(source)){
  for(const [i,t] of lines.entries()){
    const track=new Observe(),observe=track.observe.bind(track)
    const [route,n,ms]=phrase(t,observe)
    const words=t.split(' ')
    const costs=track.report(ms,words.length)
    let matched
    if(name!=='edgeworth'){
      const r=prior[output.length-1].split(',')
      assert.equal(r[0],name)
      assert.deepEqual([r[3],+r[4],+r[5]],[route,n,costs[0]])
      matched=comparison[output.length-1].split(',').slice(4,6).map(Number)
    }else{
      matched=[1,0]
      for(const [j,w] of words.entries()){
        const a=compare(w,words[j-1]??'',Number(j===words.length-1),route.split(' ')[j])
        matched[0]+=a[2];matched[1]+=a[3]
      }
    }
    output.push([name,i+1,n,ms,...costs,...matched,route].join(','))
  }
  console.log('Verified',name,lines.length,'full phrase routes')
}
const u=rng(814207)
for(let i=0;i<256;i++){
  const name=Array.from({length:4+Math.floor(u()*8)},()=>String.fromCharCode(97+Math.floor(26*u()))).join('')
  const track=new Observe()
  const live=new Writer([],true,track.observe.bind(track))
  live.bands(signature(name))
  const ranks=live.letters(name)
  live.pick('endWord')
  const [n,ms]=live.done(name)
  output.push(['invented',i+1,n,ms,...track.report(ms,1),'','',name+' '+ranks.join('')].join(','))
}
const path=new URL('turns.csv',import.meta.url),body=output.join('\n')+'\n'
if(process.argv.includes('--write'))writeFileSync(path,body,{flag:'wx'})
else assert.ok(readFileSync(path,'utf8')===body,'first-turn comparisons changed')
console.log(output.length-1,'complete traces matched. One-promotion bound holds at every word.')
