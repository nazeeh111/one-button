import {test} from 'node:test'
import assert from 'node:assert/strict'
import {alphabetRows,capacityFor,distribution,endings,initialCredit,plainCost,runCost,schedule,symbols} from '../src/spelling.js'
import {guidedScan,optimalScan} from '../src/order.js'
import {rng,copy} from '../src/domain.js'
import {Book,settings,defaults} from '../src/book.js'
import {Editor} from '../src/editor.js'
import {startBoard} from '../src/keyboard.js'

function permute(list){
  if(!list.length)return [[]]
  return list.flatMap((a,i)=>permute(list.filter((_,j)=>i!==j)).map(p=>[a,...p]))
}
// Independent enumeration of every row order, every internal order, and
// every ordered pair of disjoint offers on a small alphabet.
function exhaustive(q,offers,p,credit){
  const t=i=>i===0?(p.step+p.extra)/2:p.extra+p.step*(i+.5)
  const ref={' ':t(0),a:t(1)+t(0),b:t(1)+t(1),c:t(2)+t(0),d:t(2)+t(1)}
  const proposals=[[],...offers.map(o=>[o])]
  for(const a of offers)for(const b of offers)if(a.insert[0]!==b.insert[0])proposals.push([a,b])
  let best=Infinity
  for(const direct of proposals)for(const x of ['ab','ba'])for(const y of ['cd','dc'])for(const rows of permute([' ',x,y])){
    const arrival={}
    for(const [i,row] of rows.entries())for(const [j,c] of [...row].entries())
      arrival[c]=t(i+direct.length)+(c===' '?0:t(j))
    if(Object.keys(arrival).some(c=>10*arrival[c]>11*ref[c]+credit))continue
    let value=direct.length?.35*p.step:0
    for(const [c,weight] of Object.entries(q)){
      const directIndex=direct.findIndex(o=>o.insert[0]===c)
      const usual=arrival[c]+(c===' '?1:2)*p.step
      if(directIndex>=0){
        const item=direct[directIndex]
        value+=item.prob*(t(directIndex)+p.step-item.tail)+(weight-item.prob)*usual
      }else value+=weight*usual
    }
    best=Math.min(value,best)
  }
  return best
}

test('the joint optimizer attains the exhaustive minimum over 96 different small problems',()=>{
  const random=rng(19513)
  for(let i=0;i<96;i++){
    const p={step:settings.step[i%9],extra:settings.extra[i%4]}
    const raw=Array.from({length:5},()=>random()+.01)
    const sum=raw.reduce((a,b)=>a+b)
    const q=Object.fromEntries([...' abcd'].map((c,j)=>[c,raw[j]/sum]))
    const offers=[...'abcd'].map(c=>({insert:c,prob:q[c],tail:0}))
    offers.push({insert:'abc',prob:q.a*random(),tail:p.step*5},{insert:'ca',prob:q.c*random(),tail:p.step*3})
    const credit=i%5===0?0:Math.floor(random()*60*p.step)
    const plan=optimalScan([' ','ab','cd'],q,offers,p,credit)
    const oracle=exhaustive(q,offers,p,credit)
    assert.ok(Math.abs(plan.cost-oracle)<1e-7,'objective '+plan.cost+' vs '+oracle)
    assert.equal(new Set(plan.hints.map(s=>s[0])).size,plan.hints.length)
  }
})
test('every ordinary fallback meets its deadline at every pace, even after choosing the most delayed letter',()=>{
  for(const step of settings.step)for(const extra of settings.extra){
    const p={step,extra}
    let text='',base=0,actual=0,credit=initialCredit(p)
    for(let j=0;j<18;j++){
      const plan=guidedScan(text,180-text.length,false,p,null,credit,'joint')
      const order=[...symbols].sort((x,y)=>(plan.costs[y]-plainCost(y,p))-(plan.costs[x]-plainCost(x,p)))
      for(const c of symbols){
        assert.ok(10*plan.costs[c]<=credit+11*plainCost(c,p))
      }
      const ch=order[0]
      text+=ch
      actual+=plan.costs[ch]
      base+=plainCost(ch,p)
      credit=Math.min(60*step,credit+11*plainCost(ch,p)-10*plan.costs[ch])
      assert.ok(10*actual<=11*base+20*step)
      assert.ok(credit>=0)
    }
  }
})
test('prediction mass is normalized, no unsupported symbols are offered and budget limits reduce capacity',()=>{
  const prefs=defaults()
  for(const s of ['','I w','please giv','I want a','quokka','constructor','______']){
    const q=distribution(s)
    assert.ok(Math.abs(Object.values(q).reduce((a,b)=>a+b)-1)<1e-10)
    for(const {prob,insert} of endings(s,null,3,false).offers){
      assert.ok(insert.length<=3)
      assert.ok(prob>0&&prob<=q[insert[0]]+1e-9)
    }
    assert.equal(schedule(s,12,false,prefs,null,0).length,0)
    assert.equal(capacityFor(0,prefs),0)
    assert.equal(capacityFor(initialCredit(prefs),prefs),2)
    assert.equal(capacityFor(10*prefs.step-1,prefs),0)
  }
})
function typeOne(e,ch){
  const index=alphabetRows.findIndex(r=>r.includes(ch.toLowerCase()))
  if(ch===' '){e.run('pad-space');return}
  e.run('row-'+index)
  e.run('key-'+alphabetRows[index].indexOf(ch.toLowerCase()))
}
test('an unfamiliar draft stays private until explicitly shared. One key corrects a letter or a whole shortcut',()=>{
  const b=new Book(),events=[],e=new Editor(b,(type,payload)=>events.push([type,payload]))
  const w=startBoard(e,null,'joint'),prior=copy(b.s)
  e.run('capital')
  typeOne(e,'Z')
  typeOne(e,'a')
  e.run('erase')
  for(const c of 'ig!')typeOne(e,c)
  assert.equal(w.content,'Zig!')
  e.run('done')
  assert.deepEqual(b.s,prior)
  assert.deepEqual(events,[])
  e.run('copy')
  assert.deepEqual(events,[['copy',{text:'Zig!'}]])
  e.run('edit')
  e.run('symbols');e.run('row-0');e.run('key-3')
  assert.equal(w.content,'Zig!3')
  e.run('erase');e.run('done');e.run('card')
  assert.equal(b.clip.caption,'Zig!')
  e.run('undo')
  assert.deepEqual(b.s,prior)
})
test('the user can ignore, undo or disable personal completions and leave a draft intact',()=>{
  const b=new Book(),e=new Editor(b)
  b.change('example',s=>{s.phrases=['quokkarium']})
  const w=startBoard(e,null,'joint')
  assert.equal(w.personal,null)
  for(const ch of 'quo')typeOne(e,ch)
  assert.ok(!e.view().keyboard.hints.includes('kkarium'))
  e.run('board-tools');e.run('personal')
  const hints=e.view().keyboard.hints
  const i=hints.indexOf('kkarium')
  assert.ok(i>=0,'expected the opted-in suffix, got '+hints)
  const before=w.credit
  e.run('offer-'+i)
  assert.equal(w.content,'quokkarium')
  e.run('erase')
  assert.equal(w.credit,before)
  assert.equal(w.content,'quo')
  e.run('board-tools');e.run('mode');e.run('style-fixed')
  assert.equal(w.policy,'fixed')
  assert.equal(w.personal,null)
  e.run('exit');e.run('cancel')
  assert.equal(w.content,'quo')
  assert.ok(!b.s.projects.some(p=>p.clips.some(c=>c.caption===w.content)))
  assert.equal(runCost(w.content,b.prefs).presses,6)
})
