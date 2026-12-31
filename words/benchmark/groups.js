import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {rng} from '../../src/domain.js'
import {SwitchScan} from '../../src/scan.js'
import {startFamily} from '../../protocol/utterance.js'
import {lettersByGroup,signature,groupOf} from '../../protocol/groups.js'
import {WordSession} from '../messages.js'
import {trial} from '../../research/copy-trial.js'

const read=p=>readFileSync(p,'utf8')
const save=(name,rows)=>{
  const data=rows.map(r=>r.join(',')).join('\n')+'\n'
  const path=new URL(name,import.meta.url)
  if(process.argv.includes('--write'))writeFileSync(path,data,{flag:'wx'})
  else assert.ok(readFileSync(path,'utf8')===data,'trace mismatch for '+name)
}
const pin=lines=>createHash('sha256').update(lines.join('\n')+'\n').digest('hex')
function sources(){
  const args=process.argv.slice(2).filter(a=>!a.startsWith('--'))
  const standard=read(args[0]||'work/phrases2.txt').replace(/^\uFEFF/,'').trim().split(/\r?\n/).map(r=>r.trim().toLowerCase())
  assert.equal(pin(standard),'4a0fdb068f4e6f3db0c713c51aa7a0dd15c50bc530bf628a95c630341fba7650')
  const english=read(args[1]||'work/unseen.txt').toLowerCase().match(/[a-z]+/g)
  const j=english.findIndex((_,k)=>english.slice(k,k+7).join(' ')==='when on board h m s beagle')
  const prose=Array.from({length:160},(_,i)=>english.slice(j+i*6,j+i*6+6).join(' '))
  assert.equal(pin(prose),'8bb14db9e6492924c49796a44ea08387b6ea5ce16cf995330ab023861d3b2c19')
  const uncommon=read('research/SPELLING.md').split('\x60\x60\x60text\n')[1].split('\n\x60\x60\x60')[0].split('\n')
  const melville=JSON.parse(execFileSync('python3',['-B','words/benchmark/group-data.py',...args.slice(2,3)]))
  return {standard,prose,uncommon,melville}
}

const delay=i=>i===0?1125:1450+1600*i
// Start at a visible keyboard with one wake. Every action including Done,
// restarting a group, consent and undo goes through the displayed clock.
class Writer{
  constructor(library=[]){
    this.s=new WordSession({library,destination:'local draft'})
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
const diff=(a,b)=>a.map((n,i)=>n-b[i])
function phrase(target){
  const live=new Writer()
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
