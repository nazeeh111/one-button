import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {offer,reviewOffer} from '../workshop/phrases.js'
import {range,interpret,known} from '../workshop/core.js'
import {GroupLesson} from '../workshop/groups.js'
import {teachingExample,copy,rowsFor} from '../workshop/project.js'
import {Archive} from '../workshop/archive.js'
import {SwitchActor} from '../workshop/benchmark/switch.js'
import {Wording,readWording,exampleWording,align,verifyWording,wording} from '../protocol/wording.js'

const model=JSON.parse(readFileSync('workshop/model.json'))
const opposite='1001010110100011010010011110000011001110100110101100011011000101'
test('counter-predictions can answer two questions at no extra midpoint time for any timing preset',()=>{
  const query=prefix=>({value:prefix.length?'1':'0',prob:prefix.length?.73:.2})
  for(const step of [800,1000,1250,1600,2000,2600,3200,4000,5000,6500,8000,10000,12000]){
    const clock={step,extra:650}
    const ex=offer({query,depth:2,policy:'contrary',clock})
    assert.deepEqual(ex.leaves.map(v=>v.bits),['0','11','10'])
    assert.equal(ex.leaves[0].nextCredit,0)
    assert.ok(ex.leaves.slice(1).every(v=>v.nextCredit>0))
    assert.ok(reviewOffer(ex,2))
    for(const depth of [1,2,3,4])for(const credit of [0,step,1250]){
      for(const charge of [0,250,500,1000]){
        const reading={balance:step,cost:charge}
        const plan=offer({query,depth,clock,credit,policy:'attention',reading})
        assert.ok(reviewOffer(plan,depth))
        for(const leaf of plan.leaves){
          assert.ok(leaf.nextCredit>=0&&leaf.nextReading>=0)
          assert.equal(leaf.nextCredit,credit+leaf.reference-leaf.ms)
          assert.equal(leaf.nextReading,step+leaf.reference-leaf.ms-charge*(plan.leaves.length-2))
        }
      }
    }
  }
  assert.throws(()=>reviewOffer({leaves:[{bits:'0'},{bits:'01'}]},2))
  assert.throws(()=>offer({depth:4,query:()=>({prob:NaN,value:'0'})}))
})
test('a group can be withdrawn, stale choices cannot be applied, and cost balances roll back together',()=>{
  const w=teachingExample()
  const l=new GroupLesson(w,0)
  const initial=copy(l.work)
  const prefs={step:1600,extra:650}
  const p=l.choices(model,[],true,prefs)
  const group=p.leaves.find(l=>l.bits.length>1)
  assert.ok(group)
  l.chooseLeaf(group)
  assert.equal(l.answered,group.bits.length)
  assert.equal(l.balance,group.nextReading)
  assert.throws(()=>l.chooseLeaf(group),/current row/)
  l.undo()
  assert.deepEqual(l.work,initial)
  assert.equal(l.credit,0)
  assert.equal(l.balance,1600)
  assert.deepEqual(l.choices(model,[],true,prefs),p)
  assert.throws(()=>l.chooseLeaf(group))
  const next=l.choices(model,[],true,{step:3500,extra:650})
  l.chooseLeaf(next.leaves[0])
  l.oneAtATime()
  assert.ok(l.choices(model,[],true,prefs).leaves.every(v=>v.bits.length===1))
})
test('a multi-answer menu can revert to singles at any point and changes only explicitly answered situations',()=>{
  const archive=new Archive();archive.state.projects=[teachingExample()]
  const a=new SwitchActor(model,archive)
  a.path('finish','group')
  const group=a.ids.filter(t=>t.startsWith('group')&&t.length>=7)[0]
  a.path(group,'undo')
  assert.equal(a.page.view.summary,'0 answered · 0 choices')
  a.path('single')
  a.teach(opposite).path('apply')
  const r=rowsFor(a.work,a.editor.scene)
  assert.deepEqual(r.rows,interpret(a.editor.scene.stage,opposite).rows)
  assert.equal(known(a.work.rules[0].law),r.uses.size)
})
test('using every one of the ordered combinations survives unlearnable text edits and leaves a verifiable source',()=>{
  const choices=exampleWording()
  for(let mask=0;mask<32;mask++){
    const a=new Wording(choices)
    const target=mask.toString(2).padStart(5,'0')
    while(!a.done){
      const p=a.choices()
      const matches=p.leaves.filter(l=>target.startsWith(l.bits,a.used))
      assert.equal(matches.length,1)
      a.choose(matches[0].bits,p.generation)
      assert.throws(()=>a.choose(matches[0].bits,p.generation))
    }
    const proof=a.result()
    const expected=choices.pairs.map((pair,i)=>pair[+target[a.open.indexOf(i)]||0]).join('')
    assert.equal(a.text,expected)
    assert.equal(verifyWording(choices,proof),expected)
    proof.text+='?'
    assert.throws(()=>verifyWording(choices,proof))
  }
  const a=new Wording(choices)
  assert.throws(()=>a.result())
  const first=a.choices()
  a.write('might want',first.generation)
  a.allRemaining('0',a.generation)
  assert.equal(a.text,'I might want to walk to the river with you. Today.')
  assert.equal(verifyWording(choices,a.result()),a.text)
  const changed=copy(choices);changed.pairs[1][0]='prefer'
  assert.throws(()=>verifyWording(changed,a.result()))
  assert.throws(()=>verifyWording(choices,a.result(),{cost:1000}))
  a.undo();a.undo()
  assert.equal(a.used,0)
  assert.equal(a.preview.includes('might want'),false)
  assert.equal(a.credit,0)
})
test('exact source text survives Unicode, repeated words, line ends, empty segments and punctuation',()=>{
  const samples=['','🏳️‍🌈','café','café','e e  e','one\ntwo\nthree','好。朝です。','a ,b','A — 🌑 B','  no\tchange  ','مرحبًا','a'.repeat(160)]
  for(const a of samples)for(const b of samples){
    const aligned=new Wording(align(a,b))
    assert.equal(aligned.before,a)
    assert.equal(aligned.after,b)
    if(!aligned.done)aligned.allRemaining('0',aligned.generation)
    assert.equal(aligned.text,a)
    if(aligned.undo())aligned.allRemaining('1',aligned.generation)
    assert.equal(aligned.text,b)
  }
  assert.throws(()=>readWording({...exampleWording(),execute:true}))
  assert.throws(()=>align('\u202e','safe'))
  assert.throws(()=>wording(range(65).map(()=>['','X'])))
  assert.throws(()=>wording([['x'.repeat(161),'X']]))
  const long=new Wording(wording([['x'.repeat(160),'X'],['Y','Z']]))
  assert.equal(long.choices().lines.length,1)
})
test('disabling suggestions restores stable order and composed characters stay whole',()=>{
  const a=new Wording(exampleWording(),{fixed:true})
  while(!a.done){
    const p=a.choices()
    assert.deepEqual(p.leaves.map(v=>v.bits),['0','1'])
    a.choose('1',p.generation)
  }
  assert.equal(verifyWording(exampleWording(),a.result(),{fixed:true}),a.after)
  const before='🧑‍🚀',after='🧑‍🌾'
  assert.deepEqual(align(before,after).pairs,[[before,after]])
  const b=new SwitchActor(model)
  b.archive.state.preferences.assist=false
  b.path('direct','wording','sample')
  assert.ok(!b.ids.includes('group'))
  b.path('single')
  assert.deepEqual(b.ids.slice(0,2),['words0','words1'])
})
test('a switch director can refuse both drafts, apply the result to a caption and undo the whole change',()=>{
  const a=new SwitchActor(model)
  const old=a.editor.scene.caption
  a.path('direct','wording','sample','group','own','letters1','char1','letters2','char2','letters2','char3','letters0','char4','done','more','first')
  assert.equal(a.page.title,'Your words')
  assert.equal(a.page.view.writing,'I hope to walk to the river with you. Today.')
  a.path('save','text','confirm')
  assert.equal(a.outputs[0].data.kind,'words')
  assert.equal(a.outputs[0].data.value,'I hope to walk to the river with you. Today.')
  assert.equal(a.editor.scene.caption,old)
  assert.equal(a.page.title,'Your words')
  a.path('apply','confirm')
  assert.equal(a.editor.scene.caption,'I hope to walk to the river with you. Today.')
  a.path('tools','undo')
  assert.equal(a.editor.scene.caption,old)
})
