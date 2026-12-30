import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {replayInk} from '../scripts/ink-score.js'
import {documentary,captionsInk} from '../workshop/documentary.js'
import {reconstruct,storyHome} from '../workshop/reprise.js'
import {compiled,rowsFor,validState} from '../workshop/project.js'
import {milliseconds,filmAt} from '../workshop/art.js'
import {hasSound,waveFile} from '../workshop/sound.js'
import {readPacket} from '../workshop/archive.js'
import {SwitchActor} from '../workshop/benchmark/switch.js'
const load=p=>JSON.parse(readFileSync(p))
const ink=load('workshop/ink.json')
const model=load('workshop/model.json')
const score=load('demo/ink-tide.score.json')
test('444 physical-edge times determine the film, the print and all the actual menu choices in simulation',()=>{
  const r=replayInk(ink.times)
  assert.equal(ink.times.length,444)
  assert.deepEqual(score.edges,ink.times)
  assert.deepEqual(score.choices,r.selected)
  assert.deepEqual(r.film,ink.film)
  assert.deepEqual(r.print,ink.print)
  assert.deepEqual(readPacket(readFileSync('demo/ink-tide.project.json','utf8')).value,ink.film)
  assert.deepEqual(readPacket(readFileSync('demo/after-the-tide.project.json','utf8')).value,ink.print)
  assert.deepEqual(readPacket(readFileSync('demo/undertide.technique.json','utf8')).value,ink.film.rules[1])
  assert.equal(ink.times.at(-1),2255700)
  assert.equal(score.report.fromDrawing,23)
  assert.equal(score.report.answered,26)
  assert.equal(score.report.pins,6)
  assert.equal(score.report.groups,25)
  assert.equal(score.report.differentFromFirst,13)
  assert.equal(score.report.filmKnown,45)
  assert.equal(score.report.posterKnown,49)
  const a=reconstruct(model,ink.times)
  assert.deepEqual(a.archive.state.projects,[r.film,r.print])
  assert.equal(a.archive.store,null)
  assert.deepEqual(a.outputs,['viewer','svg'])
  assert.ok(validState(a.archive.state))
})
test('takeover at the first disagreement makes a different cut and leaves the drawing intact',()=>{
  const took=reconstruct(model,ink.times,ink.branch)
  const e=took.editor
  assert.equal(ink.branch,257)
  const unchanged=rowsFor(ink.film,ink.film.scenes[0]).rows
  assert.equal(e.page.items[0].view.rowBits,ink.comparison.first)
  assert.equal(e.page.items[1].view.rowBits,ink.comparison.chosen)
  assert.equal(e.page.items[1].id,score.choices[ink.branch])
  const first=e.page.items[0].id
  assert.ok(e.choose(first))
  assert.equal(e.page.view.work.rules[1].law[11],'1')
  assert.equal(ink.film.rules[1].law[11],'0')
  assert.equal(took.archive.scene.name,'the orchard')
  const size=Math.max(...e.page.items.filter(i=>i.view?.reply).map(i=>i.view.reply.length))
  assert.equal(e.page.view.groups.length,size)
  assert.deepEqual(rowsFor(e.work,e.work.scenes[0]).rows,unchanged)
  assert.equal(e.work.rules[1].law[11],'?')
  assert.deepEqual(took.outputs,[])
  assert.ok(e.choose('undo'))
  assert.equal(e.page.items[1].id,score.choices[ink.branch])
  assert.throws(()=>reconstruct(model,ink.times,445))
  assert.throws(()=>reconstruct(model,[0,0],2))
})
test('a switch can reach the very last press from a set of 445 starting points',()=>{
  const a=new SwitchActor(model)
  let took=-1
  storyHome(a.editor,ink,()=>{},i=>{took=i})
  a.path('branch','pick')
  while(!a.ids.includes('n444')){
    assert.ok(a.ids.length<8&&a.ids.some(s=>s.startsWith('range')))
    a.path(a.ids.filter(s=>s.startsWith('range')).at(-1))
  }
  a.path('n444')
  assert.equal(a.page.title,'After press 444')
  a.path('take')
  assert.equal(took,444)
  assert.equal(a.outputs.length,0)
})
test('the making of uses the same creative scenes at authored tempo and never autoplays on load',()=>{
  const film=compiled(ink.film),doc=documentary(ink)
  for(const [i,ms] of [14600,26100,32850].entries())assert.deepEqual(filmAt(doc,ms).scene,film.scenes[i])
  assert.equal(milliseconds(film),19575)
  assert.equal(milliseconds(doc),52000)
  assert.equal(hasSound(doc),true)
  const wav=waveFile(doc)
  assert.equal(wav.length,44+52000*24*2)
  assert.ok(wav.subarray(44,44+14600*48).every(n=>!n))
  for(const [x,y] of [[14600,20675],[26100,32850],[32850,39600]])assert.ok(wav.subarray(44+x*48,44+y*48).some(Boolean))
  assert.equal(captionsInk(),readFileSync('demo/ink-tide-making.vtt','utf8'))
  const page=readFileSync('docs/ink.html','utf8')
  assert.match(page,/<html data-ink lang="en">/)
  assert.doesNotMatch(page,/\bautoplay\b|<script\s+src=|%%[A-Z]+%%/i)
  for(const source of page.matchAll(/<script>([\s\S]+?)<\/script>/g))new Script(source[1])
})
