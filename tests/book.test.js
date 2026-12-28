import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Book,packProject,parseImport,packWord,defaults,validState} from '../src/book.js'
import {makeClip,copy,blank} from '../src/domain.js'
import {SwitchScan} from '../src/scan.js'

function store(){
  return {value:null,getItem(){return this.value},setItem(k,v){this.value=v}}
}
test('a cold load leaves unknown, malformed or newer documents untouched',()=>{
  for(const raw of ['','{','null','{"version":2}',JSON.stringify({version:1,state:{}})]){
    const data=store()
    data.value=raw
    const b=new Book(data)
    b.create('message')
    assert.equal(data.value,raw)
    assert.equal(b.status,'protected')
    assert.ok(validState(b.s))
  }
})
test('two windows do not overwrite a more recent save',()=>{
  const disk=store(), a=new Book(disk), b=new Book(disk)
  a.create('message')
  b.create('film')
  assert.equal(b.status,'conflict')
  assert.equal(new Book(disk).kind,'message')
})
test('reload one project, undo an edit and its feedback, redo, branch, recover words',()=>{
  const disk=store(), book=new Book(disk)
  const word=book.storeWord('Double back',[{key:'size',how:'step',value:-1},{key:'lens',how:'invert'}])
  const before=copy(book.s)
  book.use(word)
  const after=copy(book.s)
  assert.notDeepEqual(before.memory,after.memory)
  book.undo()
  assert.deepEqual(book.s,before)
  book.undo(true)
  assert.deepEqual(book.s,after)
  book.undo()
  book.create('message')
  book.edit({...book.clip,caption:'Do you see it?'},'write')
  book.use(word)
  assert.equal(book.canRedo,false)
  const again=new Book(disk)
  assert.equal(again.clip.size,'Small')
  assert.deepEqual(again.s,book.s)
  assert.equal(again.clip.caption,'Do you see it?')
  again.avoid(makeClip())
  again.resetLearning()
  assert.equal(again.canUndo,false)
  assert.equal(again.s.words.length,1)
  assert.deepEqual(again.memory,{})
})
test('a scoped file never includes another film, learned weights, or message drafts',()=>{
  const b=new Book()
  b.create('message')
  b.edit({...b.clip,caption:'A private draft'},'write')
  b.visit(0)
  const doc=packProject(b.project)
  assert.doesNotMatch(doc,/private draft|memory/)
  assert.deepEqual(parseImport(doc).project,b.project)
  const word=b.storeWord('More light',[{key:'light',how:'step',value:1}])
  assert.deepEqual(parseImport(packWord(word)).word,word)
  for(const wrong of ['{}',doc.replace('Beacon','Made up'),packWord(word).replace('step','exec')])assert.throws(()=>parseImport(wrong))
})
test('locked fields survive edits, while failed writes remain usable',()=>{
  const data=store()
  data.setItem=()=>{throw Error('quota')}
  const b=new Book(data)
  b.change('lock',s=>{s.locks=['actor']})
  b.edit({...b.clip,actor:'None',place:'Forest'},'new world')
  assert.equal(b.status,'temporary')
  assert.equal(b.clip.actor,'Sky whale')
  assert.equal(b.clip.place,'Forest')
})
test('press to start, no accidental accept on rest, bounce, repeat or stalls',()=>{
  const scan=new SwitchScan({...defaults(),cycles:1})
  assert.equal(scan.pulse(1,3).type,'start')
  assert.equal(scan.pulse(30,3).type,'ignored')
  assert.equal(scan.pulse(500,3,{repeat:true}).type,'ignored')
  assert.equal(scan.tick(1680),false)
  scan.tick(5932)
  assert.equal(scan.index,1)
  assert.equal(scan.pulse(9000,3).index,1)
  scan.tick(9010)
  scan.tick(10900)
  assert.equal(scan.running,false)
  assert.equal(scan.pulse(12000,3).type,'start')
  assert.equal(scan.index,0)
  assert.equal(scan.pulse(12280,3).index,0)
  scan.pause('hidden')
  assert.equal(scan.pulse(14000,3).type,'start')
})
