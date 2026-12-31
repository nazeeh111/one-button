// The intended name stays on this side of the boundary. Only menu IDs go
// into the running application. No participant data or timing is used.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {SwitchActor} from '../workshop/benchmark/switch.js'
import {launch} from '../workshop/mount.js'
import {nameGroups,nameHome,namedCut} from '../workshop/orchard.js'
import {WordSession} from '../words/messages.js'
import {packet} from '../workshop/archive.js'
import {compiled} from '../workshop/project.js'
import {textTrack} from '../workshop/output.js'
import {milliseconds} from '../workshop/art.js'
import {lettersByGroup} from '../protocol/groups.js'
const load=p=>JSON.parse(readFileSync(p))
const model=load('workshop/model.json'),ink=load('workshop/ink.json')
const check=(file,data)=>{
  if(process.argv.includes('--write'))writeFileSync(file,data,{flag:'wx'})
  else assert.equal(readFileSync(file,'utf8'),data)
}
const madeUp='zivra'
function replay(startWithClues){
  const a=launch(new URLSearchParams('demo'),null,null,[()=>structuredClone(ink.film)])
  a.state.scene=1
  const p=new SwitchActor(model,a)
  nameHome(p.editor)
  if(startWithClues)p.path('join')
  else p.path('name','bands',...nameGroups.map(n=>'band'+n))
  assert.ok(!JSON.stringify(p.page.view.message.items).includes(madeUp))
  p.path('exact',...[...madeUp].map(c=>'letter'+c),'endWord','use','confirm','ending2','watch')
  assert.deepEqual(p.work,ink.film)
  assert.equal(p.outputs.length,1)
  assert.equal(p.outputs[0].type,'play')
  p.path('keep','confirm')
  assert.deepEqual(compiled(p.work),p.outputs[0].data)
  assert.deepEqual(p.work,namedCut(ink.film,madeUp,2))
  assert.deepEqual(p.editor.messageShelf.library,[])
  const result=structuredClone(p.work)
  const events=structuredClone(p.events)
  p.path('tools','undo')
  assert.deepEqual(p.work,ink.film)
  return {events,result}
}
const a=replay(true),b=replay(false)
assert.deepEqual(a.result,b.result)
const score={simulation:true,groups:nameGroups,seconds:milliseconds(compiled(a.result))/1000,fromExample:a.events,fromBlankSpelling:b.events}
check('demo/zivra.score.json',JSON.stringify(score,null,2)+'\n')
check('demo/zivra.project.json',packet('project',a.result)+'\n')
check('demo/zivra.vtt',textTrack(a.result).trimEnd()+'\n')
console.log('Named film agrees after',a.events.length,'and',b.events.length,'simulated edges. Both previews match the resulting movie. Undo verified.')

if(process.argv.includes('--all')){
  const names=new Set()
  function visit(word){
    if(word.length<nameGroups.length){
      for(const c of lettersByGroup[nameGroups[word.length]])visit(word+c)
      return
    }
    const s=new WordSession({limit:24,destination:'a film title, up to 24 units'})
    for(const id of ['bands',...nameGroups.map(g=>'band'+g),'exact',...[...word].map(c=>'letter'+c),'endWord','use','confirm']){
      const f=s.state
      assert.equal(f.effect,null)
      assert.ok(f.items.some(v=>v.id===id))
      s.choose(id,f.serial)
    }
    assert.deepEqual(s.state.effect,{kind:'useWords',after:word})
    assert.equal(s.library.length,0)
    assert.ok(!names.has(word));names.add(word)
    const signatures=new Set()
    for(let ending=0;ending<3;ending++){
      const work=namedCut(ink.film,s.state.effect.after,ending)
      assert.equal(work.name,word)
      const captions=work.scenes.map(s=>s.caption)
      assert.ok(captions.some(line=>line.includes(word)))
      signatures.add(JSON.stringify(captions))
    }
    assert.equal(signatures.size,3)
    if(names.size%1024===0)console.log(names.size,'different names')
  }
  visit('')
  assert.equal(names.size,9216)
  console.log('Verified 9216 exact name choices from the same clues and 27648 distinct combinations of title and story.')
}
