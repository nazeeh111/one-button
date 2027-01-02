import test from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {Director} from '../recut/cut-menu.js'
import {CutBook} from '../recut/cutbook.js'
import {setupKite} from '../recut/kite.js'
import {suggest,teach} from '../recut/phrasing.js'
import {duration,satisfies} from '../recut/timing.js'
import {dwellFloor,uncertain} from '../recut/mount-cut.js'
import {SwitchScan} from '../src/scan.js'
import {directorFixture} from '../recut/benchmark/fixture.js'

const html=readFileSync('docs/recut.html','utf8')
const choose=(d,...ids)=>ids.forEach(id=>d.choose(id,d.serial))
function direct(d,vector){
  choose(d,'direct','ask')
  while(d.prompt.key==='ask'){
    const q=d.view.q
    let id
    if(q.bins)id='part'+q.bins.findIndex(([a,b])=>a<=vector[q.i]&&vector[q.i]<=b)
    else id=vector[q.i]>q.edge?'longer':'shorter'
    choose(d,id)
  }
  assert.equal(d.prompt.key,'done')
  choose(d,'inspect')
  assert.deepEqual(d.view.s.cut.map(duration),vector)
}
test('every configured pace leaves an accessible interval after the guard, on both first and subsequent rows',()=>{
  const inherited=new Director({prefs:{boundary:420,step:800}})
  assert.equal(inherited.prefs.boundary,420)
  for(const step of [800,1100,1600,2200,3000,4500,6500,9000,12000])
  for(const extra of [0,650,1200,2200])
  for(const guard of [0,100,120,280,450,500,700,750,1000])
  for(const cycles of [0,1,2,3,5])
  for(const boundary of [0,240,420,650])
  for(const review of [false,true]){
    const prefs={step,extra,guard,cycles,boundary},s=new SwitchScan(prefs)
    s.floor=dwellFloor(prefs,review)
    s.pulse(0,3,{clarifying:review})
    for(let k=0;k<3;k++){
      const margin=Math.max(review?240:0,boundary)
      const first=Math.max(margin+s.start,guard,review?280:0)+1
      const last=s.until-margin-1
      assert.ok(last-first>=398)
      assert.ok(!uncertain(s,first,review)&&!uncertain(s,last,review))
      if(review){
        assert.ok(uncertain(s,s.start+1,review))
        assert.ok(uncertain(s,s.until-1,review))
      }
      s.tick(s.until)
    }
  }
})
test('an edge either side of the live review boundary cannot approve a private full-source download',async()=>{
  for(const delay of [2849,2851]){
    const f=directorFixture(html)
    f.pick('save','edit')
    f.advance(delay);f.pulse()
    await f.ready()
    assert.equal(f.selected(),undefined)
    assert.match(f.text('note'),/Nothing selected/)
    assert.equal(f.files.length,0)
    f.advance(100);f.pulse()
    assert.equal(f.selected(),undefined)
    f.advance(500);f.pulse()
    assert.equal(f.selected(),'back')
    f.down(true);f.advance(3840);f.down(true);f.up()
    f.blur();f.advance(600);f.pulse()
    assert.equal(f.selected(),'back')
    assert.equal(f.files.length,0)
    f.pick('confirm');await f.ready()
    assert.equal(f.files.length,1)
  }
})
test('late press and focus loss never apply a preview',()=>{
  const f=directorFixture(html)
  f.pick('example')
  f.advance(2851);f.pulse()
  assert.equal(f.title(),'Preview · 20 s')
  f.advance(700);f.down(false)
  assert.equal(f.selected(),'preview')
  f.advance(4050);f.down(false)
  assert.equal(f.title(),'Preview · 20 s')
  f.up();f.blur()
  f.advance(2600);f.pulse()
  assert.equal(f.selected(),'preview')
  f.pick('back')
  assert.equal(f.title(),'Keep the ending')
})
test('the actual package permits the first choice after a 1000 ms guard at 800 ms, zero extra and one cycle',()=>{
  const f=directorFixture(html)
  f.pick('access','step','set0','set-0','cycles','set-0','extra','set-0','guard','set-5')
  const precise=id=>{
    f.advance(1100)
    for(let j=0;j<1000&&f.selected()!==id;j++)f.advance(50)
    assert.equal(f.selected(),id)
    f.advance(400);f.pulse()
  }
  precise('resume')
  assert.equal(f.title(),'Keep the ending')
  f.advance(1100);assert.equal(f.selected(),'example');f.pulse()
  assert.equal(f.title(),'Preview · 20 s')
})
test('canceling a partial preview retains the identical question, choices, answer history and witness',()=>{
  const b=new CutBook(setupKite()),d=new Director({book:b})
  choose(d,'direct','ask','part0','part0','part0')
  const old=structuredClone(d.view)
  choose(d,'rest','back')
  assert.deepEqual(d.view,old)
  choose(d,'home')
  const fresh=new Director({book:b})
  choose(fresh,'resume-timing')
  assert.deepEqual(fresh.view,old)
  choose(fresh,'undo')
  assert.equal(fresh.view.q.answers,2)
  choose(fresh,'back','resume-timing')
  assert.equal(fresh.view.q.answers,2)
  choose(fresh,'back','discard')
  assert.equal(b.timing,undefined)
})
test('save an old range or start against the pending direction, without undoing every directed answer',()=>{
  const vector=[96,31,64,25,72,48,144]
  const d=new Director({book:new CutBook(setupKite())})
  direct(d,vector)
  choose(d,'compare','delta1','spare')
  assert.deepEqual(d.view.s.cut.map(duration),[96,32,64,24,72,48,144])
  assert.ok(satisfies(d.view.s.spec,d.view.s.cut))
  choose(d,'back')
  assert.deepEqual(d.view.s.cut.map(duration),vector)
  choose(d,'compare','delta2','stay')
  assert.equal(d.view.s.cut[2].at,104)
  assert.equal(d.view.s.cut.filter((c,i)=>duration(c)!==vector[i]).length,2)
  choose(d,'back','back')
  assert.equal(d.prompt.key,'done')
  choose(d,'undo')
  assert.equal(d.prompt.key,'ask')
})
test('a rhythm or every detailed duration applied to its source preserves a deliberate off-center crop',()=>{
  const s=structuredClone(setupKite())
  s.cut[1]={at:72,from:0,to:32}
  assert.ok(satisfies(s.spec,s.cut))
  const beat=teach(s.spec.spans,s.cut)
  assert.deepEqual(suggest(s.spec,beat,'stretch',s.cut),s.cut)
  const d=new Director({book:new CutBook(s)})
  choose(d,'direct','teach','learn','use','stretch')
  assert.deepEqual(d.view.s.cut,s.cut)
  choose(d,'back')
  direct(d,s.cut.map(duration))
  assert.deepEqual(d.view.s.cut,s.cut)
})
