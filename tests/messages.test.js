import test from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {WordDraft,plainWords,spans,family,partition,inspectLink,forgetExample,checkFamily,startFamily,messages,readMessages} from '../protocol/utterance.js'
import {WordSession,sampleWords} from '../words/messages.js'
import {WordShelf,privateKey} from '../words/host.js'
import {paths,pairChoices} from '../words/scope.js'
import {SwitchActor} from '../workshop/benchmark/switch.js'
import {Archive} from '../workshop/archive.js'
import {textTrack} from '../workshop/output.js'

const gold='Paint gold beside gold. Leave blue alone.'
const model=JSON.parse(readFileSync('workshop/model.json','utf8'))
function choose(s,ids){
  for(const id of ids.split(' ')){
    const f=s.state
    if(id==='ok'||id==='deny'){
      assert.ok(f.effect)
      s.resume(f.serial,id==='ok')
    }else{
      assert.ok(f.items.some(o=>o.id===id),id+' on '+f.title+' among '+f.items.map(o=>o.id))
      s.choose(id,f.serial)
    }
  }
  return s.state
}
const goldLesson='example remember confirm ok change set0 at3 spell letters1 char0 letters2 char2 letters1 char5 letters0 char3 done choose pair2'
const mutation='change set0 at3 value0'
test('a contrast refines the relation without treating exact agreement as permanent authority',()=>{
  const d=new WordDraft(sampleWords)
  const initial=d.scope(3)
  assert.equal(initial.proposal,'11')
  assert.deepEqual(initial.matches,[7,11])
  const choice=d.preview(3,'gold','10',0)
  assert.equal(choice.text,gold)
  assert.equal(d.text,sampleWords)
  d.apply(3,'gold','10',0)
  const taught=d.remember()
  assert.equal(d.family.rows.length,1)
  assert.deepEqual(inspectLink(taught,3,11),{compatible:false,sameRole:true,contrast:1,examples:2})
  assert.equal(partition(taught)[7],3)
  assert.equal(partition(taught)[11],11)
  const b=new WordDraft(taught)
  assert.equal(b.scope(3).proposal,'10')
  assert.equal(b.apply(3,'violet','01',0),'Paint violet beside blue. Leave violet alone.')
  assert.equal(b.history(true,1),sampleWords)
  assert.throws(()=>b.apply(3,'red','11',0))
  assert.equal(b.history(false,2),'Paint violet beside blue. Leave violet alone.')
  assert.equal(b.remember().rows.length,3)
  assert.equal(new WordDraft(forgetExample(taught,1)).scope(3).proposal,'11')
  assert.equal(new WordDraft(taught).scope(3).proposal,'10')
  assert.equal(forgetExample(startFamily('hello'),0),null)
})
test('complete partitions for small patterns are exactly refinements of the signature groups',()=>{
  function* partitions(n,prefix=[]){
    if(prefix.length===n){yield prefix;return}
    for(let i=0;i<=Math.max(-1,...prefix)+1;i++)yield* partitions(n,[...prefix,i])
  }
  const all=[...partitions(5)]
  assert.equal(all.length,52)
  for(const sample of all){
    const rows=[spans('x x x x x'),spans(sample.join(' '))]
    if(rows[0].join('')===rows[1].join(''))continue
    const groups=partition(family(rows))
    for(const p of all){
      let consistent=true,compatible=true
      for(let j=0;j<5;j++)for(let k=0;k<j;k++)if(p[j]===p[k]){
        if(rows.some(row=>row[2*j+1]!==row[2*k+1]))consistent=false
        if(groups[2*j+1]!==groups[2*k+1])compatible=false
      }
      assert.equal(consistent,compatible)
    }
  }
})
test('match exact Unicode, punctuation and gaps, replace an early word, reframe and edit a protected suffix',()=>{
  for(const text of ['私の家 から 🦋','cafe\u0301 café','  A…A.  ','a+b+c;', '📚','if (a_f) { call(a_f); }', 'word '.repeat(90)]){
    assert.equal(spans(text).join(''),text)
    assert.ok(spans(text).length<=97)
    assert.deepEqual(readMessages(messages([startFamily(text)]))[0],startFamily(text))
  }
  const s=new WordSession({source:'Light the sea',destination:'a draft'})
  const f=choose(s,'current change at3 spell more unicode hex0 char2 hex1 char0 hex0 char0 hex0 char5 keep done')
  assert.equal(f.proposed,'Light ★ sea')
  assert.equal(choose(s,'more gaps at2 spell letters0 char2 space done').proposed,'Lightc ★ sea')
  assert.equal(choose(s,'undo undo').proposed,'Light the sea')
  assert.equal(choose(s,'redo more split new').proposed,'Light ★ sea')
  assert.equal(s.draft.past.length,0)
  const accent=new WordDraft('cafe\u0301 café')
  assert.equal(accent.scope(1).matches.length,0)
  assert.ok(!plainWords('\ud800'))
})
test('repeated correction can be used once, taught, inspected, contradicted and forgotten entirely by visible choices',()=>{
  const s=new WordSession({destination:'local pad',portable:true,voice:true})
  const f=choose(s,goldLesson)
  assert.equal(f.proposed,gold)
  assert.equal(s.library[0].rows.length,1)
  const pending=choose(s,'remember confirm')
  assert.equal(pending.effect.kind,'keepWords')
  assert.throws(()=>s.resume(pending.serial-1,true))
  assert.throws(()=>s.choose('confirm',pending.serial))
  choose(s,'ok leave saved saved0 use')
  const q=choose(s,mutation)
  assert.equal(q.proposed,gold)
  assert.deepEqual(q.selected,[3,7])
  assert.equal(choose(s,'choose pair3').proposed,'Paint gold beside blue. Leave gold alone.')
  assert.equal(s.library[0].rows.length,2)
  choose(s,'undo more links set0 at3 inspect')
  assert.deepEqual(s.state.items.slice(0,2).map(v=>v.detail),['Agree in all examples','Differ in example 2'])
  const b=new WordSession({library:s.library,portable:true})
  const x=choose(b,'saved saved0 export export')
  assert.deepEqual(checkFamily(JSON.parse(x.effect.library)),s.library[0])
  choose(b,'deny examples example1 remove forget ok')
  assert.equal(b.library[0].rows.length,1)
  choose(b,'saved0 remove forget ok')
  assert.deepEqual(b.library,[])
  assert.ok(!JSON.stringify(b.state).includes('gold'))
})
test('a one-off exception can target the last occurrence of a 48-word pattern, and pairwise overrides are complete',()=>{
  const input=Array(48).fill('oak').join(' ')
  const s=new WordSession({source:input})
  choose(s,'current change set0 set0 at1 spell letters0 char0 done one set36 set6 flip46')
  assert.equal(s.text,Array(47).fill('a').join(' ')+' oak')
  for(const proposal of ['0','1','01','10','11','00']){
    assert.equal(new Set(pairChoices(proposal)).size,2**proposal.length)
    assert.equal(pairChoices(proposal)[0],proposal)
    assert.equal(paths(proposal)[0].bits,proposal)
  }
})
test('sensitive outputs have separate, expiring requests. Nothing is spoken, stored or opened by silence',()=>{
  const s=new WordSession({voice:true,source:'An example',destination:'draft'})
  choose(s,'current show hide speak back remember back use back')
  assert.equal(s.state.effect,null)
  assert.equal(s.library.length,0)
  const request=choose(s,'speak confirm')
  assert.deepEqual(request.effect,{kind:'speakWords',after:'An example'})
  choose(s,'deny')
  assert.throws(()=>s.resume(request.serial,true))
  assert.equal(choose(s,'use confirm').effect.kind,'useWords')
  assert.throws(()=>s.choose('confirm',s.serial))
  const noVoice=new WordSession({source:'Test'})
  assert.ok(!choose(noVoice,'current').items.some(v=>v.id==='speak'||v.id==='use'))
})
test('bad or stale shelves are never overwritten, even with valid-looking incoming wording',()=>{
  const raw=messages([startFamily('Test this.')])
  const store={raw:null,writes:0,getItem(k){assert.equal(k,privateKey);return this.raw},setItem(k,v){assert.equal(k,privateKey);this.raw=v;this.writes++}}
  const a=new WordShelf(store)
  assert.equal(store.writes,0)
  a.change(raw)
  const b=new WordShelf(store)
  a.change(messages([]))
  assert.throws(()=>b.change(raw))
  assert.equal(store.raw,messages([]))
  for(const invalid of ['not json',JSON.stringify({format:'unsupported',entries:[]}),JSON.stringify({...JSON.parse(raw),something:'extra'})]){
    store.raw=invalid
    const shelf=new WordShelf(store)
    assert.equal(shelf.protected,true)
    assert.throws(()=>shelf.change(raw))
    assert.equal(store.raw,invalid)
  }
  assert.throws(()=>family([['x','a',''],['x']]))
  assert.throws(()=>family([spans('A'),spans('A')]))
  assert.throws(()=>messages(Array(13).fill(startFamily('x'))))
  assert.throws(()=>checkFamily({...startFamily('x'),script:'no'}))
  assert.throws(()=>new WordDraft('a a').preview(1,'b','01',0))
  assert.throws(()=>new WordDraft('a a').apply(1,'b'.repeat(300),'1',0))
})
test('the Apple bundle and web controller expose identical decisions including forgetting one example and restoring a suffix',()=>{
  const core=runInNewContext(readFileSync('desktop/Web/rewrite.js','utf8'))
  const call=raw=>JSON.parse(core(JSON.stringify(raw)))
  const s=new WordSession({destination:'the writing draft',temporary:true,voice:true})
  const begin={op:'words',text:'',writing:true,voice:true,temporary:true,library:messages([])}
  let swift=call(begin)
  const sequence=goldLesson+' remember confirm ok leave saved saved0 use '+mutation+' suggested use confirm'
  for(const id of sequence.split(' ')){
    assert.deepEqual(swift.frame,JSON.parse(JSON.stringify(s.state)))
    swift=call(id==='ok'?{op:'finish',serial:s.serial,ok:true}:{op:'select',id,serial:s.serial})
    choose(s,id)
  }
  assert.deepEqual(swift.frame.effect,{kind:'useWords',after:gold})
  assert.deepEqual(call({op:'clear'}),{ok:true})
  assert.deepEqual(call({op:'select',id:'current',serial:1}),{ok:false})
})
test('a personal language transfers to a film caption without carrying its other examples into the project',()=>{
  const a=new SwitchActor(model,new Archive())
  const start=a.work.scenes[0].caption
  a.path('direct','words',...goldLesson.split(' ').filter(k=>k!=='ok'),'remember','confirm','use','confirm','cancel')
  assert.equal(a.work.scenes[0].caption,start)
  a.path('use','confirm','confirm')
  assert.equal(a.work.scenes[0].caption,gold)
  assert.ok(textTrack(a.work).includes(gold))
  assert.ok(!JSON.stringify(a.work).includes(sampleWords))
  a.path('back','tools','undo')
  assert.equal(a.work.scenes[0].caption,start)
  assert.equal(a.editor.messageShelf.library[0].rows.length,2)
})
test('changing an older assignment leaves later explicit reversals in place and never records history as an example',()=>{
  const d=new WordDraft('oak oak oak oak')
  d.apply(1,'fir','111',0)
  d.apply(5,'oak','000',1)
  d.apply(3,'teak','00',2)
  d.apply(8,'!', '',3)
  const old=d.text
  const view=d.previewRevision(0,'001',4,'sea')
  assert.deepEqual(view.kept,[3,5])
  assert.equal(view.text,'sea teak oak sea!')
  assert.equal(d.text,old)
  assert.throws(()=>d.revise(0,'001',2,'sea'))
  assert.throws(()=>d.revise(0,'011',4,'s'.repeat(300)))
  assert.equal(d.revise(0,'001',4,'sea'),view.text)
  assert.equal(d.history(true,5),old)
  assert.equal(d.history(false,6),view.text)
  const raw=messages([d.remember()])
  assert.doesNotMatch(raw,/fir|operations|history/)
})
test('reopen a group, cancel, change a replacement and leave later edits intact, or request independent decisions in a fixed order',()=>{
  const s=new WordSession({destination:'a draft'})
  choose(s,goldLesson+' change set0 at5 spell letters0 char0 done')
  const later='Paint gold a gold. Leave blue alone.'
  assert.equal(s.text,later)
  choose(s,'more history edit0 where back spell more clear letters4 char0 done back')
  assert.equal(s.text,later)
  choose(s,'spell more clear letters4 char0 done update')
  assert.equal(s.text,'Paint y a y. Leave blue alone.')
  choose(s,'undo more individual back more history edit0 where bit0 undo bit1 bit1')
  assert.equal(s.text,'Paint gold a gold. Leave gold alone.')
  assert.equal(s.library[0].rows.length,1)
})
test('an unfamiliar supplementary Unicode scalar is reachable with the same switch spelling control',()=>{
  const s=new WordSession()
  choose(s,'new more unicode hex0 char1 hex2 char3 hex0 char0 hex1 char5 hex0 char1 keep done')
  assert.equal(s.text,'🂱')
})
test('an edited draft can save only the final wording without retaining its unsaved source or enrolling both examples',()=>{
  const s=new WordSession({source:'This secret'})
  choose(s,'current change at3 spell letters1 char2 done remember onlyCurrent')
  assert.equal(s.state.review,true)
  const raw=choose(s,'confirm').effect.library
  assert.doesNotMatch(raw,/secret/)
  assert.equal(readMessages(raw).length,1)
  assert.equal(readMessages(raw)[0].rows.length,1)
  choose(s,'ok')
  assert.equal(s.draft.original,'This i')
  assert.equal(s.draft.past.length,0)
})
