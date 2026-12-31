import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {lettersByGroup,signature,letterChoices,completeWord,vocabulary} from '../protocol/groups.js'
import {WordSession} from '../words/messages.js'
import {messages,startFamily} from '../protocol/utterance.js'
import {SwitchActor} from '../workshop/benchmark/switch.js'
import {Archive} from '../workshop/archive.js'

const bands='band3 band1 band3 band2 band0'
const pins='letterz letteri letterv letterr lettera'
const path=(s,seq)=>{
  for(const id of seq.split(' ')){
    const f=s.state
    assert.ok(f.items.some(item=>item.id===id),id+' is unavailable in '+f.key+' '+f.items.map(r=>r.id))
    assert.equal(f.effect,null)
    s.choose(id,f.serial)
  }
  return s.state
}
const displays=(s,id)=>s.state.items.find(o=>o.id===id)
const plain=()=>new WordSession({destination:'a draft'})
test('one group per letter leaves a path to every single character even after rejecting all words',()=>{
  assert.equal(lettersByGroup.join(''),'abcdefghijklmnopqrstuvwxyz')
  for(const c of lettersByGroup.join('')){
    const s=plain()
    const start=path(s,'bands band'+signature(c)+' exact')
    assert.deepEqual(start.items.filter(r=>r.id.startsWith('letter')).map(r=>r.title).sort(),[...lettersByGroup[signature(c)]])
    const pick=path(s,'letter'+c)
    assert.equal(pick.groups.pins,c)
    assert.throws(()=>s.choose('endWord',start.serial))
    assert.equal(path(s,'endWord').proposed,c)
    assert.equal(s.library.length,0)
  }
  for(const invalid of ['','4','1'.repeat(25),'__proto__'])assert.throws(()=>letterChoices(invalid))
  assert.throws(()=>letterChoices('0','future','i'))
  assert.throws(()=>letterChoices('01')('z'))
})
test('a user can repair any single group without losing later letters, undo and change the first group again',()=>{
  const s=plain()
  path(s,'bands band0 band1 band3 band2 band0 exact letterh letteri letterv letterr lettera')
  assert.equal(s.state.groups.pins,'hivra')
  path(s,'fixGroups pos0 band3')
  assert.equal(s.state.groups.pins,'.ivra')
  path(s,'undo tools redo exact letterz')
  assert.equal(s.state.groups.pins,'zivra')
  assert.equal(displays(s,'endWord').title,'zivra')
  path(s,'fixGroups pos2 drop')
  assert.equal(s.state.groups.pins,'zira')
  path(s,'fixGroups pos2 insert band3 exact letterv')
  assert.equal(s.state.groups.pins,'zivra')
  path(s,'fixGroups pos4 append band2 exact letters')
  assert.equal(s.state.groups.pins,'zivras')
  assert.equal(path(s,'endWord').proposed,'zivras')
})
test('keep group choices on a wrong completion, reopen a suggested word, use exact letters, append punctuation and cancel',()=>{
  const s=plain()
  path(s,'bands '+bands)
  assert.equal(displays(s,'endWord').title,'youth')
  assert.equal(displays(s,'nextWord').title,'youth ␣')
  path(s,'nextWord')
  assert.equal(s.state.groups.text,'youth ')
  path(s,'undo')
  assert.equal(s.state.groups.text,'')
  assert.equal(s.state.groups.cells.length,5)
  path(s,'exact '+pins+' tools exit back tools manual letters4 char2 done')
  assert.equal(s.text,'zivra.')
  path(s,'change at1 bands band1 tools exit discard')
  assert.equal(s.text,'zivra.')
  assert.equal(s.state.key,'position')
})
test('opt in to one saved word, inspect the suggestion, then revoke it. Saved examples never enter the public model',()=>{
  const model=[startFamily('zivra'),startFamily('Other Name')]
  assert.deepEqual(vocabulary(model).map(v=>v.word),['zivra'])
  const s=new WordSession({library:model})
  path(s,'bands band3 tools personal back back')
  assert.notEqual(displays(s,'endWord').title,'zivra')
  path(s,'tools personal allow')
  assert.equal(displays(s,'endWord').title,'zivra')
  assert.match(displays(s,'endWord').detail,/Saved words/)
  path(s,'tools personal')
  assert.notEqual(displays(s,'endWord').title,'zivra')
  path(s,'tools personal allow endWord')
  assert.equal(s.text,'zivra')
  path(s,'leave leave saved saved0 remove forget')
  const f=s.resume(s.serial,true)
  assert.doesNotMatch(JSON.stringify(f),/zivra/)
  path(s,'back bands band3')
  assert.notEqual(displays(s,'endWord').title,'zivra')
  assert.ok(completeWord('31320').every(c=>c.word!=='zivra'))
})
test('up to 24 groups, cancel and fixed order are always available in the typed and bundled controllers',()=>{
  const s=plain()
  path(s,'bands '+Array(24).fill('band1').join(' '))
  assert.equal(displays(s,'band0'),undefined)
  path(s,'tools order alphabet exact')
  assert.equal(s.state.items[0].title,'i')
  assert.equal(s.state.items.at(-1).id,'undo')
  path(s,Array(24).fill('letterp').join(' ')+' endWord')
  assert.equal(s.text,'p'.repeat(24))
  const fn=runInNewContext(readFileSync('desktop/Web/rewrite.js','utf8'))
  const call=packet=>JSON.parse(fn(JSON.stringify(packet)))
  let ui=call({op:'words',text:'',voice:true,writing:true,library:messages([]),temporary:true})
  const live=new WordSession({destination:'the writing draft',voice:true})
  for(const id of ('bands '+bands+' exact '+pins+' endWord use confirm').split(' ')){
    assert.deepEqual(ui.frame,JSON.parse(JSON.stringify(live.state)))
    ui=call({op:'select',id,serial:ui.frame.serial})
    live.choose(id,live.serial)
  }
  assert.deepEqual(ui.frame.effect,{kind:'useWords',after:'zivra'})
})
test('a word missing from all guesses becomes a film caption through the shared one-switch keyboard',()=>{
  const a=new SwitchActor(JSON.parse(readFileSync('workshop/model.json','utf8')),new Archive())
  const old=a.work.scenes[0].caption
  a.path('direct','words','bands',...bands.split(' '),'exact',...pins.split(' '),'endWord','use','confirm','cancel')
  assert.equal(a.work.scenes[0].caption,old)
  a.path('use','confirm','confirm')
  assert.equal(a.work.scenes[0].caption,'zivra')
  assert.equal(a.editor.messageShelf.library.length,0)
  a.path('back','tools','undo')
  assert.equal(a.work.scenes[0].caption,old)
})
