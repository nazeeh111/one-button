import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Editor} from '../src/editor.js'
import {Book} from '../src/book.js'
import {makeClip, copy, validClip, fields, same, intro} from '../src/domain.js'
import {hypotheses,applyWord} from '../src/language.js'
import {rehearsal} from '../src/replay.js'
import {Session, targets, studySeed, runSession} from '../research/tasks.js'

test('answering one probe preserves all unrelated rules in a three-part lesson',()=>{
  const b=new Book(),e=new Editor(b)
  b.edit({...b.clip,size:'Small',light:'Low',lens:'Push in'},'setup')
  e.run('words');e.run('record')
  b.edit({...b.clip,size:'Large',light:'Bright',lens:'Pull out'},'example')
  e.run('words');e.run('teach')
  const intended={ops:[{key:'size',how:'step',value:2},{key:'light',how:'invert'},{key:'lens',how:'set',value:'Pull out'}]}
  let count=0
  while(e.view().probe) {
    const before=e.route.groups
    const q=e.view().probe
    const answer=applyWord(intended,q.start).result[q.key]
    const index=q.outcomes.findIndex(row=>same(row.result,answer))
    e.run('answer-'+index)
    const after=e.route.groups
    assert.ok(hypotheses(after)>0&&hypotheses(after)<hypotheses(before))
    before.forEach((ops,i)=>{if(ops[0].key!==q.key)assert.deepEqual(after[i],ops)})
    assert.ok(++count<=3)
  }
  assert.equal(count,3)
  e.run('save');e.run('suggested')
  const c=makeClip({size:'Medium',light:'Shadow',lens:'Pan right',place:'City'})
  assert.deepEqual(applyWord(b.s.words[0],c).result,applyWord(intended,c).result)
})
test('a shortcut is only a preview until committed, and undo restores the earlier project and model',()=>{
  const demo=rehearsal()
  const b=new Book(),e=new Editor(b)
  b.storeWord(demo.word.name,demo.word.ops)
  const before=copy(b.s)
  e.run('quick');e.run('back')
  assert.deepEqual(b.s,before)
  e.run('quick');e.run('apply')
  assert.deepEqual(b.clip.path,demo.message.clips[0].path)
  e.run('undo')
  assert.deepEqual(b.s,before)
})
test('a preset and an inferred word can both be corrected on unseen cards',()=>{
  for(const policy of ['induced','preset']){
    const session=runSession(studySeed,'shift',policy)
    assert.equal(session.turns.length,12)
    assert.ok(session.applied>0)
  }
})
test('learning is optional. Rejecting a proposed change without feedback changes no history',()=>{
  const b=new Book(),e=new Editor(b)
  const before=copy(b.s)
  for(const id of ['explore','ideas','Continue','back','back','back'])e.run(id)
  assert.deepEqual(b.s,before)
  assert.equal(b.canUndo,false)
  b.configure('learn',false)
  for(const id of ['explore','ideas','Contrast','keep'])e.run(id)
  assert.deepEqual(b.s.memory,{})
  assert.deepEqual(b.s.examples,[])
})
test('the switch score is reproducible and the boat is unchanged after a rejection',()=>{
  const {frames,film,word,message,presses}=rehearsal()
  assert.equal(presses,31)
  assert.deepEqual(film.clips[1],intro().clips[1])
  assert.equal(message.clips[0].caption,'I made this for you.')
  assert.deepEqual(film.clips[0].path,message.clips[0].path)
  assert.equal(word.name,'Undertow')
  assert.ok(frames.every(row=>validClip(row.clip)))
})
