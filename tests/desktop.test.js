import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Desk} from '../desktop/Web/controller.js'
import {Contact,checkBook} from '../desktop/Web/rings.js'
import {decodePairs,decode,cells,smaller} from '../desktop/Web/aim.js'

const book=JSON.parse(readFileSync('desktop/Web/rings.json','utf8'))
const copy=value=>JSON.parse(JSON.stringify(value))
function tap(d,t){
  while(d.busy&&d.now<t)d.tick(Math.min(t,d.now+30))
  d.pulse(t);d.release()
}
function pick(d,id){
  if(!d.scanning)tap(d,d.now+1000)
  assert.ok(d.rows.some(r=>r.id===id),id+' missing in '+d.mode)
  for(let i=0;i<d.rows.length&&d.lit?.id!==id;i++)d.tick(d.since+d.interval)
  assert.equal(d.lit.id,id)
  tap(d,d.since+d.interval/2)
}
function byRing(d,index,protect=false,wrong=-1){
  pick(d,protect?'safe':'quick')
  const before=copy(d.state)
  for(let i=0;d.mode==='contact'&&i<8;i++){
    const c=d.contact
    const ms=i===wrong?810:c.codes[index][i]+390-i*32+(i%2===0?160:-160)
    tap(d,d.origin+ms)
  }
  assert.equal(d.mode,'review')
  assert.equal(d.proposal.index,index)
  assert.deepEqual(d.state,before)
}
function chooseItem(d,index){
  pick(d,'list')
  const name='item-'+index
  while(!d.rows.some(r=>r.id===name)){
    const group=d.rows.find(row=>{
      const [type,a,b]=row.id.split('-')
      return type==='group'&&Number(a)<=index&&index<=Number(b)
    })
    assert.ok(group)
    pick(d,group.id)
  }
  pick(d,name)
}

test('practice reaches every item in a fresh traversal by ring and by list',()=>{
  for(const [task,n] of [[0,5],[1,16],[3,64]]){
    const d=new Desk(book,task)
    for(let i=0;i<n;i++){
      const index=(i*19+3)%n
      byRing(d,index)
      pick(d,'cancel')
      byRing(d,index,true,i%3)
      pick(d,'cancel')
      chooseItem(d,index)
      assert.equal(d.proposal.index,index)
      pick(d,'cancel')
    }
    assert.equal(d.effects,0)
  }
})

test('a wrong ring can be rejected and repaired without repeating the first three presses',()=>{
  for(const attempt of [[1890,2110,1450],[2550,4090,1450]]){
    const d=new Desk(book)
    pick(d,'quick')
    for(const t of attempt)tap(d,d.origin+t)
    if(d.mode==='review')assert.equal(d.proposal.index,4)
    else assert.equal(d.mode,'repair')
    assert.equal(d.effects,0)
    pick(d,'recover')
    assert.deepEqual(d.contact.taps,attempt)
    for(let i=3;d.mode==='contact'&&i<8;i++)tap(d,d.origin+d.contact.codes[1][i]+250)
    assert.equal(d.mode,'review')
    assert.equal(d.proposal.index,1)
    assert.equal(d.effects,0)
    pick(d,'commit')
    assert.equal(d.state.lights[1],true)
    pick(d,'undo')
    assert.equal(d.state.lights[1],false)
  }
})

test('scripted replay is distinguishable from real input and cannot authorize an action',()=>{
  const d=new Desk(book)
  pick(d,'show')
  while(d.busy)d.tick(d.now+23)
  assert.equal(d.mode,'example')
  assert.equal(d.proposal.index,4)
  assert.equal(d.effects,0)
  assert.ok(!d.rows.some(r=>r.id==='commit'))
  pick(d,'recover-demo')
  assert.equal(d.mode,'result')
  assert.equal(d.chosen,1)
  assert.equal(d.effects,0)
  pick(d,'show')
  tap(d,d.now+1000)
  assert.equal(d.mode,'home')
  assert.equal(d.effects,0)
})

test('timing interruptions, switch bounce, late frames, resize and silent reviews are inert',()=>{
  const d=new Desk(book)
  d.pulse(100);d.pulse(1000);d.release()
  assert.equal(d.mode,'home')
  d.pulse(250);d.release()
  assert.equal(d.mode,'home')
  d.tick(1e6)
  assert.equal(d.index,1)
  pick(d,'quick')
  d.tick(d.now+301)
  assert.equal(d.mode,'home')
  pick(d,'quick')
  for(let i=0;i<90;i++)d.tick(d.now+100)
  assert.equal(d.mode,'home')
  byRing(d,4)
  for(let i=0;i<24;i++)d.tick(d.now+4000)
  assert.equal(d.scanning,false)
  tap(d,d.now+500)
  assert.equal(d.lit.id,'cancel')
  d.geometryChanged(516,350)
  assert.equal(d.mode,'home')
  assert.equal(d.effects,0)
})

test('calculator by list and ring, undo and independent task state',()=>{
  const d=new Desk(book)
  pick(d,'apps');pick(d,'task-1')
  for(const index of [0,15,5,14]){
    byRing(d,index)
    pick(d,'commit')
  }
  assert.equal(d.state.calc.display,'12')
  pick(d,'apps');pick(d,'task-0')
  byRing(d,2)
  pick(d,'commit')
  assert.ok(d.state.lights[2])
  pick(d,'apps');pick(d,'task-1')
  assert.equal(d.state.calc.display,'12')
  pick(d,'undo')
  assert.equal(d.state.calc.display,'5')
  for(const index of [12,9,3,13,14]){
    chooseItem(d,index)
    pick(d,'commit')
  }
  assert.equal(d.state.calc.display,'Error')
  assert.ok(d.state.lights[2])
})

test('reaching a point by line or grid needs a separate commit and supports negative origins',()=>{
  const d=new Desk(book,2)
  d.geometryChanged(901,395)
  pick(d,'lines')
  for(const t of [1200,3600,2400,2400].map((v,i)=>v+210+i*87))tap(d,d.origin+1000+t)
  assert.equal(d.mode,'review')
  assert.equal(d.effects,0)
  assert.deepEqual([d.point.x,d.point.y],[225,197])
  pick(d,'fine')
  assert.equal(d.box.w,226)
  pick(d,'center')
  pick(d,'commit')
  assert.equal(d.state.stars.length,1)
  pick(d,'grid')
  while(d.mode==='grid')pick(d,'zone-0')
  assert.equal(d.point.x,0)
  assert.equal(d.point.y,0)
  pick(d,'commit')
  const b={x:-300,y:-12,w:130,h:29}
  const pair=decodePairs(b,4800,[200,5080,360,5240])
  assert.deepEqual(pair,{x:-300,y:-12,delay:200})
  assert.deepEqual(decode(b,4800,[200,200,5000]),pair)
  assert.deepEqual(smaller(b,pair),{x:-300,y:-12,w:33,h:8})
  assert.equal(cells(b).reduce((sum,c)=>sum+c.w*c.h,0),130*29)
  assert.equal(decodePairs(b,4800,[1,2,3]),null)
  assert.equal(decode(b,4800,[1,,3]),null)
})

test('the timing channel fails closed on unknown versions, malformed inputs and exhausted codes',()=>{
  const other=copy(book)
  other.codes[0][0]=7
  assert.equal(checkBook(other),false)
  for(const n of [0,1,65,-1,1.5])assert.throws(()=>new Contact(book,n))
  for(const e of [-1,6700,null,NaN,Infinity]){
    const c=new Contact(book,16)
    assert.equal(c.press(e).kind,'interrupted')
    assert.throws(()=>c.press(1000))
  }
  const c=new Contact(book,5,{protect:false})
  for(const v of [1400,4480,1400])c.press(v)
  assert.equal(c.done,true)
  assert.throws(()=>c.press(980))
})

test('no single missed or mistimed pulse can apply a practice action on its own',()=>{
  const d=new Desk(book)
  pick(d,'options');pick(d,'scale')
  assert.equal(d.scale,2)
  pick(d,'home')
  byRing(d,0,true,2)
  pick(d,'rest')
  assert.deepEqual(d.state.lights,[false,false,false,false,false])
})

test('the generated desktop instrument is self-contained and scoped to practice',()=>{
  const doc=readFileSync('docs/desktop.html','utf8')
  assert.match(doc,/One Button · Computer practice/)
  assert.doesNotMatch(doc,/\bfetch\(|XMLHttpRequest|localStorage|sessionStorage|<script[^>]+src=|%%[A-Z]+%%/)
  assert.ok(doc.includes(JSON.stringify(book)))
  assert.ok(doc.includes('Watch a correction'))
})
