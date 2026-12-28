import {test} from 'node:test'
import assert from 'node:assert/strict'
import {SwitchScan} from '../src/scan.js'
import {Book,defaults,storageKey} from '../src/book.js'
import {Editor} from '../src/editor.js'

test('confirmation only occurs after a real change of lit choice, never by waiting',()=>{
  const scan=new SwitchScan({...defaults(),boundary:240,guard:100})
  scan.begin(4,0)
  assert.deepEqual(scan.pulse(140,4),{type:'pick',index:0})
  scan.tick(scan.until)
  assert.deepEqual(scan.pulse(scan.start+40,4),{type:'clarify',previous:0,index:1})
  assert.equal(scan.pulse(scan.start+50,4).type,'ignored')
  scan.open(4,4000,true)
  assert.ok(scan.span()>=2850)
  scan.tick(scan.until)
  assert.deepEqual(scan.pulse(scan.start+20,4),{type:'pick',index:1})
  scan.open(4,8000)
  scan.tick(scan.until)
  assert.equal(scan.pulse(scan.start+241,4).type,'pick')
  scan.tick(scan.until);scan.tick(scan.until);scan.tick(scan.until)
  assert.deepEqual(scan.pulse(scan.start+99,4),{type:'clarify',previous:3,index:0})
})
test('cancelling a late press leaves the current draft and the working project intact',()=>{
  const e=new Editor(new Book())
  e.go('draw',{path:[[4,4]]})
  const a=e.view()
  e.clarify(a,0,1)
  assert.equal(e.route.id,'clarify')
  assert.equal(e.view().items[0].label,'Up')
  e.run('cancel')
  assert.deepEqual(e.route.path,[[4,4]])
  e.clarify(e.view(),0,1)
  e.run('previous')
  assert.deepEqual(e.route.path,[[4,4],[4,3]])
  e.clarify(e.view(),0,1)
  e.run('current')
  assert.deepEqual(e.route.path,[[4,4],[4,3],[5,3]])
  assert.equal(e.book.canUndo,false)
})
test('a v1 save without the new setting is read without a write or lost data',()=>{
  const source=new Book()
  source.create('message')
  source.edit({...source.clip,caption:'Before the update'},'caption')
  const prefs=defaults()
  delete prefs.boundary
  const raw=JSON.stringify({version:1,prefs,state:source.s})
  let current=raw
  const storage={getItem:()=>current,setItem:(k,v)=>{assert.equal(k,storageKey);current=v}}
  const b=new Book(storage)
  assert.equal(current,raw)
  assert.equal(b.prefs.boundary,0)
  assert.equal(b.clip.caption,'Before the update')
  b.configure('boundary',240)
  const reopened=new Book(storage)
  assert.equal(reopened.prefs.boundary,240)
  assert.deepEqual(reopened.s,source.s)
  const invalid=JSON.stringify({version:1,prefs:{...prefs,boundary:'bad'},state:source.s})
  assert.equal(new Book({getItem:()=>invalid}).status,'protected')
})
