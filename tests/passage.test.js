import test from 'node:test'
import assert from 'node:assert/strict'
import {PassageSession,segments,replaceParts} from '../words/passage.js'
import {WordDraft} from '../protocol/utterance.js'
import {Pad} from '../rewrite/pad.js'
import {Station} from '../rewrite/station.js'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const text='light one\r\n\tblue blue blue\nlast'
const answer='a one\r\n\tzivra zivra blue\nlast'
const first='part1 change at1 bands band3 band1 band3 band2 band0 exact letterz letteri letterv letterr lettera endWord suggested fix choose pair2'
const second='another part0 change at1 spell letters0 char0 done'
const choose=(s,seq)=>{
  for(const k of seq.split(' ')){
    assert.ok(s.state.items.some(r=>r.id===k),k+' in '+s.state.key)
    s.choose(k,s.serial)
  }
  return s.state
}
test('replace by original offsets, retaining all tab and newline bytes, including double-width UTF-16 values at chunk boundaries',()=>{
  const raw='Ω'.repeat(511)+'🦋 z\t \t a\n\r\n🪶\r    y'
  const fields=segments(raw)
  assert.deepEqual(fields.map(v=>v.line),[1,1,1,3,4])
  assert.equal(fields[1].original,'🦋 z')
  assert.ok(fields.every(p=>raw.slice(p.start,p.start+p.original.length)===p.original))
  const drafts=new Map([[4,new WordDraft(' end')],[1,new WordDraft('z')],[2,new WordDraft('🌙')]])
  const r=replaceParts(raw,fields,drafts)
  assert.equal(r.after,'Ω'.repeat(511)+'z\t \t🌙\n\r\n🪶\r end')
  assert.equal(r.changed,2)
  assert.ok(r.allowed)
  assert.throws(()=>replaceParts(' '+raw,fields,drafts))
  for(const wrong of ['',' ','\t\n','ab\u0000','\u202e','a'.repeat(4097)])assert.throws(()=>segments(wrong))
})
test('earlier parts keep their own histories, and a canceled review can be continued and revised',()=>{
  const s=new PassageSession(text)
  choose(s,first+' '+second)
  assert.equal(s.result().after,answer)
  choose(s,'another part1 undo')
  assert.equal(s.result().after,answer.replace('blue','zivra'))
  const f=choose(s,'redo review')
  assert.deepEqual(f.effect,{kind:'review',after:answer,changed:2,missing:0})
  assert.throws(()=>s.choose('exit',f.serial))
  s.resume(f.serial,false)
  assert.throws(()=>s.resume(f.serial,true))
  choose(s,'reset back reset reset')
  assert.equal(s.result().after,'a one\r\n\tblue blue blue\nlast')
  assert.equal(s.drafts.get(1).past.length,0)
  assert.equal(choose(s,'exit back exit discard').effect.kind,'close')
  assert.deepEqual(s.library,[])
})
test('editing the selection never exposes the message shelf and stale input invalidates approval',()=>{
  const pad=new Pad({name:'Test',text})
  const p=new Station(pad,{changed:()=>{}})
  p.home()
  const ids=seq=>{
    for(const k of seq.split(' ')){
      assert.ok(p.choose(k,p.page.id),k+' on '+p.page.title)
      assert.ok(!p.page.items.some(v=>['remember','saved','export','speak'].includes(v.id)))
    }
  }
  ids('write repair '+first+' '+second+' review')
  assert.equal(p.page.items[0].id,'cancel')
  assert.equal(pad.current.text,text)
  ids('cancel review')
  pad.set({name:'New',text:'other'})
  assert.equal(p.choose('replace',p.page.id),false)
  assert.equal(pad.current.text,'other')
  assert.equal(p.messageShelf,undefined)
})
test('the review is unavailable above the host limit and undo recovers without losing the original',()=>{
  const full='a\n'+'b'.repeat(4094)
  const s=new PassageSession(full)
  choose(s,'set0 part0 change at1 spell letters0 char2 letters0 char2 done')
  assert.equal(s.result().after.length,4097)
  assert.equal(s.result().allowed,false)
  assert.ok(!s.state.items.some(v=>v.id==='review'))
  choose(s,'undo')
  assert.equal(s.result().after,full)
})
test('the native bridge reaches the same edits through visible decisions. No storage, execution or speech request is emitted',()=>{
  const fn=runInNewContext(readFileSync('desktop/Web/rewrite.js','utf8'))
  const call=packet=>JSON.parse(fn(JSON.stringify(packet)))
  let s=call({op:'passage',text})
  for(const id of (first+' '+second+' review').split(' ')){
    assert.equal(s.frame.effect,null)
    s=call({op:'select',id,serial:s.frame.serial})
    assert.ok(s.ok,id)
  }
  assert.deepEqual(s.frame.effect,{kind:'review',after:answer,changed:2,missing:0})
  assert.equal(call({op:'finish',serial:s.frame.serial,ok:false}).frame.key,'section')
  assert.equal(call({op:'clear'}).ok,true)
  assert.equal(call({op:'select',id:'review',serial:s.frame.serial}).ok,false)
})
