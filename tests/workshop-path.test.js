import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {SwitchActor} from '../workshop/benchmark/switch.js'
import {rowsFor,renderable,newWork,teachingExample,validState,copy} from '../workshop/project.js'
import {emptyLaw,interpret,known} from '../workshop/core.js'
import {Archive,packet} from '../workshop/archive.js'
import {nextProbe,predicates} from '../workshop/revise.js'
import {repliesOnly} from '../workshop/reject.js'
const model=JSON.parse(readFileSync('workshop/model.json','utf8'))
const actor=(work,io)=>{
  const archive=new Archive()
  if(work)archive.state.projects=[work]
  return new SwitchActor(model,archive,io)
}
const truth='0110100111101011010000011011110100001110010101010110101110010110'
const other='0011000100011001010100010001011000111011011100001001010001010001'
const out=(w,i=0)=>rowsFor(w,w.scenes[i]).rows

test('real switch clock from an empty movie to a named new technique, contradiction, transfer and exports',()=>{
  const a=actor(newWork())
  a.path('add','spark','look','world','v5','cast','v1','color','v2','back','teach','next')
  assert.ok(a.question)
  const wrong=a.question.code
  a.path(truth[wrong]==='1'?'0':'1','undo')
  assert.equal(a.question.code,wrong)
  a.teach(truth)
  assert.equal(a.page.title,'Scene ready')
  assert.equal(a.work.rules[0].law,emptyLaw)
  a.path('compare','flip','back','apply')
  assert.ok(renderable(a.work))
  assert.deepEqual(out(a.work),interpret(a.work.scenes[0].stage,truth).rows)
  assert.ok(known(a.work.rules[0].law)<64)
  a.path('teach','rules','current','save','name','letters0','char4','letters0','char2','letters1','char1','letters2','char2','done','confirm')
  assert.equal(a.archive.state.library[0].name,'echo')
  const learned=copy(a.archive.state.library[0])
  const previous=copy(a.work)
  a.path('saved0','transfer','mode1','confirm')
  assert.equal(a.work.mode,'Poster')
  assert.deepEqual(a.work.rules[0],learned)
  const used=known(learned.law)
  if(!renderable(a.work))a.path('next').teach(truth).path('apply')
  assert.deepEqual(out(a.work),interpret(a.work.scenes[0].stage,truth).rows)
  assert.ok(known(a.work.rules[0].law)>=used)
  assert.deepEqual(a.archive.state.projects[0],previous)
  assert.deepEqual(a.archive.state.library[0],learned)
  a.path('teach','check').teach(other).path('apply')
  assert.deepEqual(out(a.work),interpret(a.work.scenes[0].stage,other).rows)
  a.path('play','share','viewer','confirm','portable','confirm','other','svg','confirm','back','tech','rule0','code','confirm')
  assert.deepEqual(a.outputs.map(x=>x.data.kind||x.type),['play','viewer','portable','svg','code'])
  assert.equal(a.events.filter(x=>x.type!=='pick').length,1)
  assert.ok(a.events.every((x,i)=>!i||x.t>a.events[i-1].t))
  assert.ok(validState(a.archive.state))
})
test('no response during a lesson keeps all evidence, offers slow recovery and supports undo',()=>{
  const a=actor(teachingExample())
  a.path('finish','next','1','0')
  const q=a.question.code
  const current=JSON.stringify(a.archive.state)
  while(a.scan.running)a.waitSlot()
  assert.equal(a.scan.phase,'rest')
  a.time+=600000
  a.start()
  assert.equal(a.driver.layer,'recover')
  a.path('slower')
  assert.equal(a.question.code,q)
  assert.ok(a.scan.span(1)>=4000)
  assert.equal(JSON.stringify(a.archive.state),current)
  a.path('pause','settings','step','range5','step6500','back')
  assert.equal(a.question.code,q)
  assert.equal(a.editor.prefs.step,6500)
  a.path('pause','rest')
  assert.ok(!a.scan.running)
  a.start();a.path('resume','undo')
  assert.equal(a.page.view.summary.includes('1 answered'),true)
  a.path('pause','keep','apply')
  assert.equal(known(a.work.rules[0].law),1)
  a.path('tools','undo')
  assert.equal(known(a.work.rules[0].law),0)
})
test('bounce, a long stalled display, a boundary and stale direct input cannot select a wrong answer',()=>{
  const a=actor(teachingExample())
  a.archive.state.preferences.boundary=380
  a.path('finish','next')
  const q=a.question.code
  const serial=a.driver.serial
  assert.equal(a.press(a.time+80),'ignored')
  const before=a.scan.index
  a.time+=90000;a.driver.tick(a.time)
  assert.equal(a.scan.index,before+1)
  assert.equal(a.press(a.time+100),'clarify')
  assert.equal(a.driver.layer,'clarify')
  assert.equal(a.question.code,q)
  assert.equal(a.driver.direct(0,serial),false)
  a.path('neither')
  assert.equal(a.question.code,q)
  const target=a.current.id
  a.waitSlot()
  assert.equal(a.press(a.time+125),'clarify')
  a.path(target)
  assert.notEqual(a.question.code,q)
  assert.equal(known(a.work.rules[0].law),0)
  a.path('pause','leave','confirm')
  assert.equal(known(a.work.rules[0].law),0)
})
test('a wrong interpretation can be rejected without losing grounded answers or mutating linked scenes',()=>{
  const a=actor(),original=copy(a.work),given=[]
  const change=predicates[89].table
  a.path('teach','revise')
  let p=nextProbe(given)
  while(p.type==='ask'){
    assert.equal(a.page.view.code,p.q)
    const bit=change[p.q]
    a.path(bit==='1'?'flip':'same')
    given.push([p.q,bit])
    p=nextProbe(given)
  }
  assert.equal(a.page.title,'Is this your idea?')
  const saved=repliesOnly(a.work.rules[0],given)
  a.path('reject','only')
  if(a.question)assert.equal(a.page.view.work.rules[0].law,saved.revised.law)
  const direct=[...saved.revised.law].map((v,i)=>v==='?'?other[i]:v).join('')
  a.teach(direct)
  a.path('local','apply')
  assert.deepEqual(out(a.work),interpret(a.work.scenes[0].stage,direct).rows)
  for(let i=1;i<=2;i++)assert.deepEqual(out(a.work,i),out(original,i))
  assert.deepEqual(a.work.rules[0],original.rules[0])
})
test('a literal drawing becomes an exact rule with pins, while revisions retain sound and camera work',()=>{
  const a=actor(newWork())
  a.path('add','empty','action','camera','v2','path','add','range5','n8','range0','n4','back','back','sound','keys','range5','n6','octave60','range0','n60','back','back')
  const t=a.editor.scene
  assert.equal(t.camera,'Pull back')
  assert.deepEqual(t.points,[[8,4]])
  assert.equal(t.notes[5],60)
  a.path('look','draw','example','edit','range0','n2','range0','n4','ink','down','toggle','back','pattern','apply')
  const picture=a.editor.scene.drawing
  assert.equal(out(a.work).join(''),picture)
  a.path('learn','apply')
  assert.equal(out(a.work).join(''),picture)
  assert.equal(a.editor.scene.sound,'Instrument')
  assert.equal(a.editor.scene.camera,'Pull back')
  assert.ok(known(a.editor.scene.stage.pins)<72)
  a.path('back','back','back','direct','grid','pin','range0','n3','range0','n4','toggle','back','back','back')
  assert.notEqual(out(a.work).join(''),picture)
  a.path('tools','undo')
  assert.equal(out(a.work).join(''),picture)
})
test('position-independent correction, ambiguity and forgetting are accessible without typing',()=>{
  const a=actor()
  a.path('teach','rules','current','save','keep','confirm','saved0','inspect','row7','cell63')
  assert.match(a.page.title,/63/)
  const before=a.archive.state.library[0].law
  a.path('set?','confirm')
  assert.equal(a.archive.state.library[0].law[63],'?')
  assert.equal(a.work.rules[0].law,before)
  a.path('back','back','manage','remove','confirm')
  assert.equal(a.archive.state.library.length,0)
  assert.equal(a.archive.past.length,0)
  assert.equal(a.archive.future.length,0)
  a.path('projects','copy','projects','forget','confirm')
  assert.equal(a.archive.state.projects.length,1)
})
test('text from a single switch supports multiple scripts, deletion, recovery and cancellation',()=>{
  const a=actor(newWork())
  a.path('add','spark','caption','more','unicode','hex0','char2','hex1','char0','hex0','char0','hex0','char5','keep',
    'letters0','char0','delete','more','undo','done')
  assert.equal(a.editor.scene.caption,'★a')
  a.path('caption','more','clear','more','cancel')
  assert.equal(a.editor.scene.caption,'★a')
})
test('preview, extra approval, import checks, expiration and complete replacement',()=>{
  const a=actor(teachingExample(),{open:(_,done)=>done(packet('project',newWork('New import')))})
  a.path('finish','forecast')
  assert.equal(known(a.work.rules[0].law),0)
  a.path('apply')
  assert.ok(a.work.rules[0].origin.includes('a'))
  const original=copy(a.archive.state)
  a.path('share','open')
  assert.equal(a.archive.state.projects.length,1)
  a.path('confirm')
  assert.equal(a.archive.state.projects.length,2)
  const p=packet('library',original)
  a.editor.importText(p)
  const old=a.page.id
  a.path('confirm')
  assert.equal(a.archive.state.projects.length,2)
  assert.equal(a.editor.choose('confirm',old),false)
  a.path('confirm')
  assert.deepEqual(a.archive.state,original)
  assert.equal(a.archive.past.length,0)
})
