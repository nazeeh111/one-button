import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Book,packLibrary,parseImport,additions} from '../src/book.js'
import {lineFilm} from '../src/line.js'
import {copy,maxProjects} from '../src/domain.js'
import {Editor} from '../src/editor.js'

function source(){
  const b=new Book()
  b.addProject(lineFilm())
  b.create('message')
  b.edit({...b.clip,caption:'The door is blue.'},'draft')
  b.change('phrase',s=>{s.phrases=['I like the light.']})
  b.storeWord('Daybreak',[{how:'set',key:'ink',value:lineFilm().clips[0].ink}],['palette','seconds'])
  b.edit({...b.clip,light:'Bright'},'lighting')
  b.configure('click',true)
  return b
}
test('a private library backup preserves projects, named rules and saved phrases only',()=>{
  const original=source(),raw=packLibrary(original.s)
  const doc=JSON.parse(raw)
  assert.deepEqual(Object.keys(doc),['format','projects','words','phrases'])
  assert.equal(doc.format,'OneButton/library-1')
  assert.match(raw,/The door is blue/)
  assert.doesNotMatch(raw,/demonstration|examples|memory|usage|guard|prefs|click/)
  const receiver=new Book()
  const payload=parseImport(raw).library
  const initial=copy(receiver.s)
  const delta=additions(receiver.s,payload)
  assert.equal(delta.projects.length,2)
  assert.equal(delta.words.length,1)
  assert.deepEqual(receiver.s,initial)
  receiver.merge(payload)
  assert.deepEqual(receiver.s.projects,original.s.projects)
  assert.deepEqual(receiver.s.words,original.s.words)
  assert.deepEqual(receiver.s.phrases,original.s.phrases)
  assert.deepEqual(receiver.s.memory,{})
  assert.equal(receiver.prefs.click,false)
  assert.equal(receiver.merge(payload),false)
  receiver.undo()
  assert.deepEqual(receiver.s,initial)
})
test('same name and different meanings survive a reviewed restore and repeated imports are idempotent',()=>{
  const b=new Book(),e=new Editor(b)
  const w=b.storeWord('Daybreak',[{key:'size',how:'invert'}])
  const before=copy(b.s),packet=parseImport(packLibrary(source().s))
  e.go('importing',{packet})
  e.run('inventory')
  assert.deepEqual(b.s,before)
  assert.ok(e.view().items.some(row=>row.label==='Daybreak 2'))
  e.run('back');e.run('merge')
  assert.deepEqual(b.s.words[0],w)
  assert.equal(b.s.words[1].name,'Daybreak 2')
  assert.equal(b.merge(packet.library),false)
  e.run('undo')
  assert.deepEqual(b.s,before)
})
test('bad imports and capacity limits leave the entire library untouched',()=>{
  const good=JSON.parse(packLibrary(source().s))
  const b=new Book(),e=new Editor(b)
  b.change('fill',s=>{while(s.projects.length<maxProjects)s.projects.push({...copy(s.projects[0]),title:'Film '+s.projects.length})})
  const before=copy(b.s)
  assert.throws(()=>b.merge(good),/not enough space/)
  e.go('importing',{packet:{library:good}})
  assert.equal(e.view().title,'Library unchanged')
  e.run('back')
  for(const bad of [{...good,projects:[]},{...good,phrases:[{}]},{...good,words:[...good.words,...good.words]}]){
    assert.throws(()=>parseImport(JSON.stringify(bad)))
  }
  assert.deepEqual(b.s,before)
})
test('selecting backup through a switch first offers a private disclosure and cancellation',()=>{
  const b=source(),requested=[]
  const e=new Editor(b,name=>requested.push(name))
  for(const item of ['studio','projects','backup'])e.run(item)
  assert.equal(e.view().items[0].id,'cancel')
  assert.match(e.view().note,/private messages/)
  e.run('cancel')
  assert.deepEqual(requested,[])
  e.run('backup');e.run('prepare')
  assert.deepEqual(requested,['library'])
})
