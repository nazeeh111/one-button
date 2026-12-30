import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Columns} from '../protocol/columns.js'
import {recipe} from '../protocol/rewrite.js'
import {collection,Session} from '../rewrite/session.js'
import {storageKey} from '../rewrite/pad.js'
import {Archive,fileKey} from '../workshop/archive.js'
import {validWork,initialState} from '../workshop/project.js'
import {creditFilm} from '../workshop/credits.js'
import {launch} from '../workshop/mount.js'
import {SwitchActor} from '../workshop/benchmark/switch.js'
import {textTrack} from '../workshop/output.js'
const model=JSON.parse(readFileSync('workshop/model.json','utf8'))
const target=['Mist, R. — 02','Sun, W. — 14','Tide, T. — 03']
const captions=a=>a.work.scenes.map(s=>s.caption)
const last=recipe([{form:'raw',via:['w0']}])
function sessionFor(cells,rule){
  const s=new Session(cells.source,{library:[rule]})
  for(const id of ['library','saved0','use','review'])s.choose(id,s.serial)
  return s.state
}
test('transfer credits to scene titles and captions, inspect the actual destination, cancel and recover the movie intact',()=>{
  const archive=launch(new URLSearchParams('credits'),{getItem(){assert.fail('temporary film read the personal library')}})
  const a=new SwitchActor(model,archive)
  const start=creditFilm()
  assert.deepEqual(a.work,start)
  a.path('tools','rewrite','try','reply1','reply0','reply1','remember','confirm','review','cancel','review','confirm')
  assert.equal(a.page.title,'Check the rewrite')
  a.path('review')
  assert.equal(a.page.items[0].id,'cancel')
  assert.deepEqual(a.page.view.draftRows.map(r=>r.original),start.scenes.map(s=>s.caption))
  assert.deepEqual(a.page.view.draftRows.map(r=>r.alternative),target)
  a.path('inspect','before','next','prev','back','next','after','back','back','cancel')
  assert.deepEqual(a.work,start)
  a.path('review','apply')
  const expected=creditFilm()
  expected.scenes.forEach((s,i)=>{s.caption=target[i]})
  assert.deepEqual(a.work,expected)
  assert.ok(validWork(a.work))
  const captionsFile=textTrack(a.work)
  for(const v of target)assert.ok(captionsFile.includes(v))
  assert.doesNotMatch(captionsFile,/Mina|Theo|June|Park|Lane|Reed/)
  a.path('tools','undo')
  assert.deepEqual(a.work,start)
  a.path('tools','redo')
  assert.deepEqual(a.work,expected)
  a.path('tools','rewrite','names','library','saved0','use','review','apply')
  assert.deepEqual(a.work.scenes.map(s=>s.name),target)
  assert.deepEqual(captions(a),target)
  assert.equal(a.outputs.length,0)
})
test('a shared rule library opens only on request. A concurrent timeline edit voids approval',()=>{
  const raw=initialState()
  raw.projects=[creditFilm()]
  const data=new Map([[fileKey,JSON.stringify(raw)],[storageKey,collection([last])]])
  const calls=[]
  const store={getItem(k){calls.push(k);return data.get(k)??null},setItem(k,v){data.set(k,v)}}
  const a=new SwitchActor(model,new Archive(store))
  assert.deepEqual(calls,[fileKey])
  a.path('tools','rewrite','caption','cancel','caption')
  assert.deepEqual(calls,[fileKey])
  a.path('confirm','library','saved0','use','review')
  assert.deepEqual(calls,[fileKey,storageKey])
  assert.deepEqual(a.page.view.draftRows.map(s=>s.alternative),['Mist','Sun','Tide'])
  const old=a.page.id
  a.archive.edit(s=>{s.projects[0].scenes[0].caption='An independent edit'})
  assert.equal(a.editor.choose('apply',old),false)
  assert.equal(captions(a)[0],'An independent edit')
  assert.equal(data.get(storageKey),collection([last]))
})
test('projection leaves different destination cells intact if the source is missing, protected or unchanged',()=>{
  const source=['Bay / 01','Original','No field','Tea / 02','','Fog / 03']
  const dest=source.map((v,i)=>'Keep '+i)
  const columns=new Columns(source,dest,2)
  const r=recipe([{form:'raw',via:['>/']}])
  const s=new Session(columns.source,{library:[r]})
  for(const id of ['library','saved0','use','lines','line3','protect','review'])s.choose(id,s.serial)
  const proof=columns.prepare(s.state,()=>true)
  assert.deepEqual(proof.output,['01','Keep 1','Keep 2','Keep 3','Keep 4','03'])
  assert.equal(proof.changes,2)
  assert.throws(()=>columns.take(proof,3,source,dest))
  assert.throws(()=>columns.take(proof,2,source,dest))
  const current=columns.prepare(s.state,()=>true)
  assert.throws(()=>columns.take(current,2,source,[...dest.slice(0,-1),'other']))
  assert.throws(()=>columns.prepare(s.state,()=>false))
  const another=new Columns(['Hello','Cool sea'],['Opening line','The light'],1)
  const p=another.prepare(sessionFor(another,last),()=>true)
  assert.deepEqual(another.take(p,1,['Hello','Cool sea'],['Opening line','The light']),['Opening line','sea'])
})
