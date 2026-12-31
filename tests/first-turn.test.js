import test from 'node:test'
import assert from 'node:assert/strict'
import {bestTurn,planTurns,checkTurns} from '../protocol/first-turn.js'
import {wordTurns} from '../models/word-turns.js'
import {WordSession} from '../words/messages.js'
import {rng} from '../src/domain.js'

const rows=values=>values.map((weight,i)=>({kind:'draft',id:'a'+i,movable:i>0,weight}))
const charge=(n,step=1600,extra=650)=>(n+.5)*step+extra*(n?1:.5)
function price(layout,step,extra){
  return layout.reduce((n,r,i)=>n+r.weight*charge(i,step,extra),0)
}
function brute(menus,step,extra){
  let best=0
  for(let mask=1;mask<2**menus.length;mask++){
    const keys=menus.filter((r,i)=>mask&(1<<i))
    if(keys.some(a=>keys.some(b=>a!==b&&a.path.startsWith(b.path))))continue
    let gain=0
    for(const {rows:v} of keys){
      const cost=price(v,step,extra)
      let next=cost
      for(const row of v){
        if(row.movable)next=Math.min(next,price([row,...v.filter(v=>v!==row)],step,extra))
      }
      gain+=cost-next
    }
    best=Math.max(best,gain)
  }
  return best
}
test('preserve every possible path while achieving a checked upper bound, including ties, missing parents and zero traffic',()=>{
  const u=rng(71506)
  for(let j=0;j<140;j++){
    const menus=['a','ab','aca','acb','acbd','b','c','c0','c1'].map(path=>({path,rows:rows(Array.from({length:5},()=>Math.floor(u()*8)))}))
    const step=[800,1600,12000][j%3],extra=[0,650,2200][j%3]
    const plan=planTurns(menus,{step,extra})
    assert.ok(checkTurns(menus,plan))
    assert.equal(brute(menus,step,extra),plan.benefit)
    if(plan.benefit)assert.throws(()=>checkTurns(menus,{...plan,prices:[]}))
  }
  assert.deepEqual(planTurns([{path:'x',rows:rows([0,0])}]).turns,[])
})
test('an overlapping, mismatched or ineligible offer has no valid certificate',()=>{
  const menus=['a','ab'].map((path,i)=>({path,rows:rows([0,9-i])}))
  const plan=planTurns(menus)
  assert.ok(checkTurns(menus,plan))
  assert.throws(()=>checkTurns(menus,{...plan,benefit:0}))
  assert.throws(()=>checkTurns(menus,{...plan,turns:[['a','a1'],['ab','a1']]}))
  assert.throws(()=>checkTurns(menus,{...plan,turns:[['a','a0']]}))
  assert.throws(()=>checkTurns(menus,{...plan,prices:[['b',plan.benefit]]}))
  assert.throws(()=>bestTurn([{kind:'review',id:'confirm',movable:true,weight:1}]))
  assert.throws(()=>bestTurn(rows([-9,8])))
  assert.throws(()=>bestTurn(rows([0,Number.MAX_SAFE_INTEGER])))
  assert.throws(()=>planTurns(menus.concat(menus)))
  assert.throws(()=>planTurns([{path:'__proto__',rows:rows([1,2])}]))
})
function choose(s,ids){
  for(const id of ids)s.choose(id,s.serial)
  return s.state
}
const enter=prefix=>['bands',...[...prefix].map(i=>'band'+i)]
const ids=f=>f.items.map(r=>r.id)
test('the actual keyboard keeps fixed order unless invited. Reorder one draft command without changing any other choice',()=>{
  const entries=Object.entries(wordTurns)
  assert.equal(entries.length,672)
  const seen=new Set(entries.map(e=>e[0]))
  for(const [k] of entries){
    for(let n=1;n<k.length;n++)assert.ok(!seen.has(k.slice(0,n)))
  }
  for(const [prefix,first] of entries.filter(([,id],i)=>i%37===0||id==='exact')){
    const s=new WordSession()
    const old=choose(s,enter(prefix))
    assert.equal(old.items[0].id,'band0')
    const f=choose(s,['tools','lead'])
    assert.deepEqual(ids(f),[first,...ids(old).filter(r=>r!==first)])
    assert.equal(f.effect,null)
    assert.deepEqual(f.groups,old.groups)
    assert.equal(s.text,'')
    for(const item of f.items)assert.deepEqual(old.items.find(v=>v.id===item.id),item)
    assert.deepEqual(ids(choose(s,['tools','lead'])),ids(old))
    choose(s,['fixGroups','back','tools','exit','discard'])
    assert.equal(s.state.key,'words')
    assert.equal(s.library.length,0)
  }
})
test('the pointwise first-pass bound includes the longer first highlight at every supported pace',()=>{
  for(const step of [800,1100,1600,2200,3000,4500,6500,9000,12000])for(const extra of [0,650,1200,2200]){
    for(let n=1;n<=11;n++)for(let i=0;i<n;i++)for(let j=0;j<n;j++){
      const moved=j===i?0:j+Number(j<i)
      const cost=charge(moved,step,extra)-charge(j,step,extra)
      assert.ok(cost<=step+extra/2)
    }
  }
})
