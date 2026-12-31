import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {SwitchActor} from '../workshop/benchmark/switch.js'
import {launch} from '../workshop/mount.js'
import {nameGroups,nameHome,namedCut} from '../workshop/orchard.js'
import {lettersByGroup,completeWord} from '../protocol/groups.js'
import {textTrack} from '../workshop/output.js'
import {compiled,validState} from '../workshop/project.js'
import {readPacket} from '../workshop/archive.js'
const load=p=>JSON.parse(readFileSync(p))
const model=load('workshop/model.json'),ink=load('workshop/ink.json')
function start(){
  const a=launch(new URLSearchParams('demo'),{getItem(){throw Error('unexpected read')}},null,[()=>structuredClone(ink.film)])
  assert.equal(a.store,null)
  a.state.scene=1
  const p=new SwitchActor(model,a)
  nameHome(p.editor)
  return p
}
test('a missed name can be taught in the demonstration, rejected, changed, played, accepted separately and undone',()=>{
  assert.equal(nameGroups.reduce((n,i)=>n*lettersByGroup[i].length,1),9216)
  assert.deepEqual(completeWord(nameGroups.join('')).map(w=>w.word),['youth','youthful'])
  const p=start()
  p.path('watch')
  assert.equal(p.outputs[0].type,'play')
  p.path('join','exact','letterz','letteri','letterv','letterr','lettera','endWord','remember','confirm')
  assert.equal(p.editor.messageShelf.library[0].rows[0].join(''),'zivra')
  p.path('use','confirm','ending1','keep','cancel','back','ending0','watch','back','back')
  assert.deepEqual(p.work,ink.film)
  p.path('use','confirm','ending2','watch','keep','confirm')
  const expected=readPacket(readFileSync('demo/zivra.project.json','utf8')).value
  assert.deepEqual(p.work,expected)
  assert.ok(validState(p.archive.state))
  assert.deepEqual(compiled(p.work),p.outputs.at(-1).data)
  assert.equal(textTrack(p.work).trimEnd()+'\n',readFileSync('demo/zivra.vtt','utf8'))
  assert.ok(readFileSync('docs/zivra.html','utf8').includes('it drew one word. zivra'))
  p.path('tools','undo')
  assert.deepEqual(p.work,ink.film)
  assert.equal(p.editor.messageShelf.library.length,1)
})
test('even the simulated clues can be changed, any outcome may be declined, no output on title or cut cancellation',()=>{
  const a=start()
  a.path('join','fixGroups','pos0','band0','exact','lettera','letteri','letterv','letterr','lettera','endWord','use','confirm','ending0','keep','cancel')
  assert.deepEqual(a.work,ink.film)
  assert.equal(a.outputs.length,0)
  a.path('keep','confirm')
  assert.equal(a.work.name,'aivra')
  assert.equal(a.work.scenes[0].caption,'i wrote “aivra” in the dark.')
  assert.equal(a.editor.messageShelf.library.length,0)
  const b=start()
  b.path('name','new','letters1','char3','done','use','confirm','ending1','keep','confirm')
  assert.equal(b.work.name,'j')
  assert.equal(b.work.scenes[1].camera,'Pull back')
  assert.throws(()=>namedCut(ink.film,'x'.repeat(25),0))
  assert.throws(()=>namedCut(ink.film,'x',4))
})
