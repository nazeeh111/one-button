import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {newPrints,makeEdit,labelsAt} from '../desktop/Night/studio.js'
import {printArt,printPair,describe} from '../desktop/Night/prints.js'
import {sampleControl,learnControls} from '../protocol/controls.js'
import {appendQuick,quickText,quickChoice,forgetQuick} from '../protocol/quick.js'
import {pageSchedule} from '../desktop/Browser/shortcut.js'
import {readFileSync} from 'node:fs'
const sequence=(state,...keys)=>keys.reduce((s,id)=>makeEdit(s,id),state)
test('the two stories are independent and every scene state can be made exactly',()=>{
  const empty=newPrints()
  const hashes=new Set()
  for(const index of [0,1]){
    const start=index?makeEdit(empty,'cross'):empty
    for(const sky of [0,1,2])for(const moon of [0,1,2])for(const lens of [0,1,2])for(const a of [false,true])for(const b of [false,true]){
      const cut=sequence(start,...Array((sky-index+3)%3).fill('sky'),...Array(moon).fill('phase'),
        ['wide','frameA','frameB'][lens],...(a?['lightA']:[]),...(b?['lightB']:[]))
      assert.deepEqual(cut.pair[index],{sky,moon,lens,a,b})
      assert.equal(cut.pair[1-index],start.pair[1-index])
      const text=printArt(index,cut.pair[index])
      assert.ok(text.includes('<title>'+describe(index,cut.pair[index])+'</title>'))
      assert.doesNotMatch(text,/NaN|undefined|Infinity|<script|<image|onload|xlink/i)
      hashes.add(createHash('sha256').update(text.replace(/<title>.*?<\/title>/,'')).digest('hex'))
    }
  }
  assert.equal(hashes.size,216)
  assert.deepEqual(empty,newPrints())
  assert.equal(sequence(empty,'out'),empty)
  assert.throws(()=>makeEdit(empty,'add callback'))
  const x=sequence(empty,'all','phase','cross','frameA','lightB','sky','cross')
  const svg=printPair(x.pair)
  for(const id of svg.matchAll(/url\(#([a-z]+)\)/g))assert.equal(svg.split('id="'+id[1]+'"').length,2)
  assert.deepEqual(sequence(x,'cross','cross'),x)
})
test('Quick choice can move later to preserve a host schedule or decline the offer',()=>{
  const labels0=labelsAt(0),labels1=labelsAt(1)
  const history=[labels0.frameA,labels0.lightA,labels0.cross,labels1.frameA].reduce(appendQuick,quickText([]))
  const rule=learnControls([sampleControl(labels0.lightA,true),sampleControl(labels0.all,false),sampleControl(labels0.lightB,true)])
  for(const [id,name] of Object.entries(labels1))assert.equal(rule.classify(name),id.startsWith('light')?'match':'outside')
  const screen=Array.from({length:80},(_,i)=>i===79?labels1.lightA:'Command '+i)
  for(const step of [800,1600,12000]){
    const {paths,slots}=pageSchedule(screen.length,step)
    for(let earliest=1;earliest<=5;earliest++){
      const result=quickChoice(history,screen,paths,slots,step,earliest)
      assert.equal(result.index,79)
      assert.equal(result.slot,earliest)
    }
    assert.throws(()=>quickChoice(history,screen,paths,slots,step,0))
    assert.throws(()=>quickChoice(history,screen,paths,slots,step,6))
    assert.equal(quickChoice(forgetQuick(history,1),screen,paths,slots,step),null)
    const other=screen.slice().reverse()
    assert.equal(quickChoice(history,other,paths,slots,step,5),null)
  }
})
test('the actual lighting desk is standalone and uses the same controller as the optional page package',()=>{
  const page=readFileSync('docs/tools.html','utf8')
  assert.ok(page.includes(readFileSync('docs/one-button-page.js','utf8').trim()))
  assert.doesNotMatch(page,/%%[A-Z]+%%|<script[^>]+src=|<iframe|<form|\bfetch\(|localStorage|sessionStorage|\.clipboard/)
  assert.equal((page.match(/<button id="/g)||[]).length,13)
})
