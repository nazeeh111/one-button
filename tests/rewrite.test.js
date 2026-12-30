import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {Rewrite,parseLine,parseSelection,demonstrate,separator,recipe,loadRecipe,shape,resolve,validRecipe,validSlot,selector,spaceSize,limits} from '../protocol/rewrite.js'
import {Session,collection,loadCollection,demonstrations} from '../rewrite/session.js'
import {createReader} from '../rewrite/mac.js'

const sample=demonstrations[0].text
const desired='Park, M. — 007\nLane, T. — 011\nReed, J. — 042\nLake, A. — 052'
const answer='reply1 reply0 reply1'
const build='sample credit test'
function choose(s,ids){
  for(const id of ids.split(' ')){
    const {items,serial,title}=s.state
    assert.ok(items.some(v=>v.id===id),'missing '+id+' in '+title+' among '+items.map(v=>v.id))
    s.choose(id,serial)
  }
  return s.state
}
function take(s,ok){return s.resume(s.state.serial,ok)}
const single=(form,...via)=>recipe([{form,via}])
test('short ordinary text, exact line endings, no normalization and explicit grammar',()=>{
  const raw='Zoë 小林 / 001\r\n\r\ne\u0301lan رشا / 00\n—\r🎬\tA / 008\r'
  const r=new Rewrite(raw,recipe([{form:'number',via:['n0']},separator('tab'),{form:'raw',via:['W0']}]))
  assert.equal(r.output(0),'1\tZoë\r\n\r\n0\te\u0301lan\n—\r8\t🎬\r')
  assert.equal(shape('étoile','initial'),null)
  assert.equal(shape('Réalisé','upper'),'RéALISé')
  assert.equal(shape('0000000','number'),'0')
  assert.equal(shape('To','number'),null)
  const escaped=parseLine('x 31 / y')
  assert.equal(resolve(escaped,'</','number'),'31')
  assert.equal(resolve(escaped,'>/','raw'),'y')
  assert.equal(resolve(parseLine('x / 31 / y'),'>/','raw'),null)
  assert.equal(resolve(parseLine('x // y'),'>/','raw'),null)
  for(const text of ['','','/','   ','\r\n','a\0','a\u0081','a\u202e','a\ud800','a\udfff','a'.repeat(65),'a '.repeat(33),'a\n'.repeat(65),' '.repeat(256)+'a','a '.repeat(2049)])assert.throws(()=>parseSelection(text))
})
test('portable recipes cannot encode application names, original data or executable instructions',()=>{
  const a={form:'raw',via:['N0']},r=recipe([a])
  assert.ok(Object.isFrozen(r.atoms[0].via))
  assert.deepEqual(loadRecipe(JSON.stringify(r)),r)
  for(const s of [null,'','a','N32','n-1','E00','N1.','>','>>','<\n','launch'])assert.ok(!selector(s))
  for(const f of [{...a,backup:'run'},{...a,text:'source'},{...a,via:['W1','W1']},{form:'constructor',via:[]},{form:'comma',via:[],backup:'N0'},JSON.parse('{"form":"raw","via":["F0"],"__proto__":{}}')])assert.equal(validSlot(f),false)
  for(const bad of [{...r,focus:'A'},{...r,atoms:[separator('dot')]},{...r,atoms:[a,...Array(limits.atoms).fill(a)]},{...r,atoms:new Array(1)},{...r,format:'x'}])assert.equal(validRecipe(bad),false)
  assert.throws(()=>loadRecipe(' '.repeat(17000)))
  assert.throws(()=>loadCollection('{"format":"one-button.rewrites/1","recipes":[],"secret":true}'))
  assert.throws(()=>collection(Array(13).fill(r)))
})
test('agreement now preserves the freedom to disagree on a new document',()=>{
  const seed=parseLine('Edge Storm / 014')
  const r=recipe([demonstrate(seed,1)])
  const first=new Rewrite('Amber Lake / 01\nBlue River / 03',r)
  assert.equal(first.plan().first,null)
  assert.equal(first.output(0),'Lake\nRiver')
  assert.equal(spaceSize(r),5)
  const later=new Rewrite('The Red Door / 002',first.rule)
  const plan=later.plan()
  assert.deepEqual(plan.first.options.map(o=>o.value),['Red','Door'])
  assert.throws(()=>later.output(0))
  assert.throws(()=>later.answer(2,0))
  later.answer(1,0)
  assert.equal(later.output(1),'Door')
  assert.throws(()=>later.answer(0,0))
  assert.ok(later.undo())
  assert.equal(later.count,first.count)
  assert.throws(()=>later.output(1))
  later.restrict(0,'F1',2)
  assert.equal(later.output(3),'Red')
  assert.throws(()=>later.restrict('0','F1',3))
})
test('fallback is taught, partial and reversible. Exceptions beat every automatic value',()=>{
  const text='first / second\nthird fourth\nfifth 98'
  const r=new Rewrite(text,single('raw','>/'))
  assert.equal(r.output(0),'second\nthird fourth\nfifth 98')
  r.backup(0,'w0',0)
  assert.equal(r.output(1),'second\nfourth\nfifth')
  r.override(1,0,0,1)
  r.writeOnce(2,0,'私 🌊',2)
  assert.equal(r.output(3),'second\nthird\n私 🌊')
  assert.ok(!JSON.stringify(r.rule).includes('私'))
  r.protect(2,3)
  assert.equal(r.output(4),'second\nthird\nfifth 98')
  r.protect(2,4);r.backup(0,null,5)
  assert.equal(r.output(6),'second\nthird\n私 🌊')
  assert.ok(!r.rule.atoms[0].backup)
  r.override(1,0,null,6)
  assert.equal(r.output(7),'second\nthird fourth\n私 🌊')
  assert.throws(()=>r.writeOnce(1,0,'\n',7))
  assert.throws(()=>r.writeOnce(1,0,'🚂'.repeat(33),7))
  while(r.undo()){}
  assert.equal(r.output(r.generation),'second\nthird fourth\nfifth 98')
})
test('compose the credits with no suggestion, reverse an answer and carry only the technique',()=>{
  const s=new Session(sample)
  const v=choose(s,'build field field1 raw join set0 sepcomma field field0 initial join set0 sepdot join set0 sepdash field field2 raw test')
  assert.equal(v.key,'ask');assert.equal(v.remaining,100)
  assert.throws(()=>s.choose('reply0',0))
  const ready=choose(s,answer+' undo reply1')
  assert.equal(ready.key,'ready')
  const saved=choose(s,'remember')
  assert.equal(saved.effect.kind,'remember')
  assert.ok(!/Mina|Park|042|.appId./.test(saved.effect.library))
  assert.throws(()=>s.choose('review',saved.serial))
  assert.throws(()=>s.resume(saved.serial-1,true))
  take(s,true)
  const r=choose(s,'review')
  assert.equal(r.effect.after,desired)
  assert.equal(take(s,false).key,'ready')
  const b=new Session(demonstrations[1].text,{library:loadCollection(saved.effect.library)})
  assert.equal(choose(b,'library saved0 use review').effect.after,'Mist, R. — 02\nSun, W. — 14\nTide, T. — 03\nStar, F. — 21')
  take(b,false)
  const remove=new Session('X',{library:loadCollection(saved.effect.library)})
  assert.equal(choose(remove,'library saved0 forget').effect.library,collection([]))
  assert.equal(take(remove,true).key,'start')
})
test('reject every proposed value, intentionally coin new words, undo or use one different occurrence',()=>{
  const s=new Session(sample)
  const v=choose(s,build+' except spell letters4 char1 letters0 char4 letters4 char0 done')
  assert.equal(v.key,'ask')
  const r=choose(s,answer)
  assert.equal(r.table[2].after,'zey, J. — 042')
  assert.equal(r.table[2].override,true)
  const exported=choose(s,'export')
  assert.ok(!JSON.stringify(exported.effect).includes('zey'))
  take(s,true)
  assert.equal(choose(s,'lines line2 except part0 field token0').table[2].after,'June, J. — 042')
  assert.equal(choose(s,'undo').table[2].after,'zey, J. — 042')
  assert.equal(choose(s,'lines line2 protect').table[2].after,'June Ana Reed / 042')
  assert.equal(choose(s,'undo review').effect.after,desired.replace('Reed','zey'))
})
test('the user can teach a backup on a missing line, remove it and continue editing',()=>{
  const s=new Session('Light / Dawn\nHigh Sun',{library:[single('raw','>/')]})
  assert.equal(choose(s,'library saved0 use').table[1].status,'missing')
  assert.equal(choose(s,'missing backup orw0').table[1].after,'Sun')
  assert.equal(choose(s,'meaning part0 drop').table[1].status,'missing')
  assert.equal(choose(s,'undo review').effect.after,'Dawn\nSun')
})
test('the same trusted native bundle is decidable through JSON. Unrecognized messages clear the draft',()=>{
  for(const read of [createReader(),runInNewContext(readFileSync('desktop/Web/rewrite.js','utf8'))]){
    const send=o=>JSON.parse(read(JSON.stringify(o)))
    const source='Mina Park / 007\nTheo Lane / 011\nJune Ana Reed / 042\nAri Dawn Lake / 052'
    let reply=send({op:'open',library:collection([]),text:source,step:1600,mode:'time'})
    for(const id of (build+' '+answer+' review').split(' ')){
      assert.ok(!reply.frame.items.some(v=>v.id==='export'))
      reply=send({op:'select',serial:reply.frame.serial,id})
    }
    assert.equal(reply.frame.effect.after,desired)
    assert.deepEqual(send({op:'wrong',text:'private'}),{ok:false})
    assert.deepEqual(send({op:'select',serial:reply.frame.serial,id:'review'}),{ok:false})
    assert.equal(read('{bad'), '{"ok":false}')
  }
})
