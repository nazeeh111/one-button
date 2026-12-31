import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {rng} from '../../src/domain.js'
import {range} from '../../protocol/rewrite.js'
import {family,spans} from '../../protocol/utterance.js'
import {offer,reviewOffer,slotTime} from '../../workshop/phrases.js'
import {WordSession} from '../messages.js'
import {paths,toggle,pairChoices} from '../scope.js'

const random=rng(8741206)
function* trials(){
  for(let n=1;n<=10;n++){
    const estimates=['1'.repeat(n),'0'.repeat(n),range(n).map(i=>i%2?'0':'1').join(''),'1'.repeat(Math.ceil(n/2)).padEnd(n,'0')]
    for(const [j,p] of estimates.entries())for(let i=0;i<2**n;i++)yield ['exhaustive'+j,n,i,p,i.toString(2).padStart(n,'0')]
  }
  for(const m of [3,7,15,31])for(const regime of ['exact','exception','sparse','fair','reverse','alone'])for(let i=0;i<128;i++){
    const proposal='1'+range(m-1).map(()=>random()<.65?'1':'0').join('')
    let target=proposal
    if(regime==='exception')target=toggle(proposal,Math.floor(random()*m))
    if(regime==='sparse')target=[...proposal].map(c=>random()<.1?c==='1'?'0':'1':c).join('')
    if(regime==='fair')target=range(m).map(()=>random()<.5?'1':'0').join('')
    if(regime==='reverse')target=[...proposal].map(c=>c==='1'?'0':'1').join('')
    if(regime==='alone')target='0'.repeat(m)
    yield [regime,m,i,proposal,target]
  }
}
const text=bits=>['red',...[...bits].map(bit=>bit==='1'?'red':'blue')].join(' ')
const values=p=>family([spans(Array(p.length+2).join('blue ').trimEnd()),spans(text(p))])
function simulated(p){
  const s=new WordSession({initial:values(p),destination:'the pad',repairs:false,groupsEnabled:false})
  assert.equal(s.draft.scope(1).proposal,p)
  const ask=()=>s.startScope(1,'red',()=>{})
  ask()
  return {s,ask}
}
function stats(route){
  return [route.length,route.reduce((v,r)=>v+slotTime(r[0]),0),route.reduce((v,r)=>v+500*Math.max(0,r[1]-2),0)]
}
function single(p,t){return [...p].map((bit,i)=>[Number(bit!==t[i]),2])}
function pair(p,t){
  return range(Math.ceil(p.length/2)).map(j=>{
    const set=pairChoices(p.slice(j*2,j*2+2))
    return [set.indexOf(t.slice(j*2,j*2+2)),set.length]
  })
}
function shortcuts(p,t){
  if(!t.includes('0'))return [[0,p.length===1?2:3]]
  if(!t.includes('1'))return [[1,p.length===1?2:3]]
  return [[2,3],...pair(p,t)]
}
const cached=new Map()
function prefix(p,t){
  let j=0,credit=0
  const slots=[]
  while(j<t.length){
    const bits=p.slice(j,j+4)
    const key=bits+' '+credit
    if(!cached.has(key)){
      const plan=offer({depth:bits.length,policy:'reserve',credit,query:prefix=>{
        const prediction=bits[prefix.length]
        // offer uses .01+.98*prob, so the displayed accuracy is 0.90.
        return {value:prediction,prob:((prediction==='1'?.9:.1)-.01)/.98}
      }})
      reviewOffer(plan,bits.length)
      cached.set(key,plan)
    }
    const list=cached.get(key).leaves
    const index=list.findIndex(l=>t.startsWith(l.bits,j))
    assert.ok(index>=0)
    slots.push([index,list.length])
    j+=list[index].bits.length
    credit=list[index].nextCredit
  }
  return slots
}
// The oracle chooses only among current visible outcomes. Its target never
// enters the production WordSession until translated into an answer.
function routes(p,t){
  const out=[],available=paths(p)
  const match=available.find(r=>r.bits===t)
  if(match)out.push([match.id])
  const wrong=range(t.length).filter(i=>t[i]!==p[i])
  if(t.length>=3&&wrong.length===1){
    const i=wrong[0]
    out.push(['one',...(t.length>6?['set'+Math.floor(i/6)*6]:[]),'flip'+i])
  }
  if(t.length>=2)out.push(['choose',...pair(p,t).map(([j])=>'pair'+j)])
  assert.ok(out.length)
  return out
}
function follow(s,route){
  const out=[]
  for(const name of route){
    const f=s.state
    const i=f.items.findIndex(v=>v.id===name)
    assert.ok(i>=0&&f.effect===null,'invisible answer '+name+' in '+f.title)
    // Include all displayed choices, including Back or Read, for the
    // loaded production rows. The ideal comparison menus omit navigation.
    out.push([i,f.items.length])
    s.choose(name,f.serial)
  }
  assert.equal(s.state.key,'message')
  return out
}
const header=['regime','m','id','proposal','target','misses','direct_correct','route','best_route']
for(const key of ['binary','pairs','prefix','quick','configured','actual','fast','fewest','correction'])for(const x of ['presses','ms','reading'])header.push(key+'_'+x)
const lines=[header.join(',')]
let count=0
for(const [regime,m,id,p,t] of trials()){
  const baseline=[single(p,t),pair(p,t),prefix(p,t),shortcuts(p,t),[[0,1]]]
  const candidates=routes(p,t).map(route=>{
    const {s}=simulated(p)
    const cost=stats(follow(s,route))
    assert.equal(s.text,text(t))
    return {route:route.join(' '),cost}
  })
  const actual=candidates[0]
  const fast=candidates.slice().sort((a,b)=>a.cost[1]-b.cost[1]||a.cost[0]-b.cost[0])[0]
  const fewest=candidates.slice().sort((a,b)=>a.cost[0]-b.cost[0]||a.cost[1]-b.cost[1])[0]
  // Deliberately choose the first wrong direct suggestion. Charge undo,
  // returning to the selected occurrence and choosing the value again.
  const {s}=simulated(p)
  const wrong=paths(p).find(o=>o.bits!==undefined&&o.bits!==t)
  const mistake=follow(s,[wrong.id])
  assert.notEqual(s.text,text(t))
  const recover=[]
  const pick=id=>{
    const f=s.state,j=f.items.findIndex(r=>r.id===id)
    assert.ok(j>=0,id)
    recover.push([j,f.items.length]);s.choose(id,f.serial)
  }
  pick('undo');pick('change')
  while(s.state.key==='groups')pick('set0')
  pick('at1');pick('value0')
  const repeated=follow(s,actual.route.split(' '))
  assert.deepEqual(stats(repeated),actual.cost)
  assert.equal(s.text,text(t))
  const added=stats([...mistake,...recover])
  lines.push([regime,m,id,p,t,[...t].filter((v,k)=>p[k]!==v).length,Number(p===t),actual.route,fast.route,
    ...baseline.flatMap(r=>stats(r)),...actual.cost,...fast.cost,...fewest.cost,...added].join(','))
  count++
  if(count%2048===0)console.log('Checked',count,'private masks.')
}
assert.equal(count,11256)
const path=new URL('masks.csv',import.meta.url),bytes=lines.join('\n')+'\n'
if(process.argv.includes('--write'))writeFileSync(path,bytes,{flag:'wx'})
else assert.equal(readFileSync(path,'utf8'),bytes,'published follower traces changed')
console.log('Verified',count,'private masks, direct and alternate routes, and simulated corrections.')
