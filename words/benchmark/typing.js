import assert from 'node:assert/strict'
import {signature} from '../../protocol/groups.js'
import {SwitchScan} from '../../src/scan.js'
import {WordSession} from '../messages.js'

const delay=i=>i===0?1125:1450+1600*i
// Start at a visible keyboard with one wake. Every action including Done,
// restarting a group, consent and undo goes through the displayed clock.
export class Writer{
  constructor(library=[],firstTurn=false,watch=null){
    this.watch=watch
    this.s=new WordSession({library,destination:'local draft',firstTurn})
    const home=this.s.state
    this.f=this.s.choose('bands',home.serial)
    this.moves=1
    this.ms=0
    this.reading=0
    this.suggestions=0
    this.scan=new SwitchScan({step:1600,extra:650,guard:280,boundary:220,cycles:2})
    assert.equal(this.scan.pulse(0,this.f.items.length).type,'start')
  }
  has(id){return this.f.items.some(r=>r.id===id)}
  pick(id){
    const {items,serial}=this.f
    const i=items.findIndex(r=>r.id===id)
    assert.ok(i>=0,'missing '+id+' on '+this.f.key+' '+items.map(v=>v.id).join(' '))
    if(this.watch)this.watch(this.f,id,i)
    const scan=this.scan
    for(let j=0;j<i;j++)assert.ok(scan.tick(scan.until))
    assert.equal(scan.index,i)
    this.ms=(scan.start+scan.until)/2
    assert.deepEqual(scan.pulse(this.ms,items.length),{type:'pick',index:i})
    this.moves++
    this.reading+=500*Math.max(0,items.length-2)
    this.suggestions+=Number(this.has('endWord')&&this.f.groups?.pins.includes('.'))
    this.f=this.s.choose(id,serial)
    scan.open(this.f.items.length,this.ms,this.f.review)
    return i
  }
  do(ids){return ids.split(' ').map(s=>this.pick(s))}
  bands(code){for(const i of code)this.pick('band'+i)}
  letters(word){
    this.pick('exact')
    const ranks=[...word].map(c=>this.pick('letter'+c))
    assert.equal(this.f.groups.pins,word)
    return ranks
  }
  cost(){return [this.moves,this.ms]}
  done(want){
    assert.equal(this.f.key,'message')
    assert.equal(this.s.text,want)
    assert.equal(this.f.effect,null)
    return this.cost()
  }
}
export function phrase(target,watch=null){
  const live=new Writer([],!!watch,watch)
  const trace=[]
  let addMoves=0,addMS=0
  const words=target.split(' ')
  for(const [i,w] of words.entries()){
    assert.ok(/^[a-z]{1,24}$/.test(w),'alphabet and length')
    const last=i===words.length-1
    const accept=last?'endWord':'nextWord'
    const start=live.cost()
    let hit=false
    const code=signature(w)
    for(let k=1;k<=w.length;k++){
      live.pick('band'+code[k-1])
      const opt=live.f.items.find(r=>r.id===accept)
      if(opt?.title===w+(last?'':' ␣')){
        live.pick(accept)
        trace.push(k+'a')
        hit=true
        break
      }
      if(live.f.items.find(r=>r.id==='others')?.detail.split(' · ').includes(w)){
        live.pick('others')
        const item=live.f.items.find(r=>r.id.startsWith(accept)&&r.title===w+(last?'':' ␣'))
        assert.ok(item)
        live.pick(item.id)
        trace.push(k+(item.id.endsWith('1')?'b':'c'))
        hit=true
        break
      }
    }
    if(!hit){
      // Exact fallback. Compare to a matched restart that asks for every
      // group again, using the very same letter ranks and finish choices.
      const ranks=live.letters(w)
      live.pick(accept)
      trace.push('x'+ranks.join(''))
      addMoves+=w.length
      addMS+=[...code].reduce((t,i)=>t+delay(+i),0)
    }
    assert.ok(live.ms>start[1])
    if(!last)assert.equal(live.f.groups.text,words.slice(0,i+1).join(' ')+' ')
  }
  const [n,ms]=live.done(target)
  return [trace.join(' '),n,ms,live.reading,live.suggestions,n+addMoves,ms+addMS]
}
