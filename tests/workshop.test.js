import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {readFileSync} from 'node:fs'
import {parts,range,known,cellEdit,stage,interpret,gridFor,emptyLaw,answer,synthesize,projectRows,learnFromGrid} from '../workshop/core.js'
import {rule,revise,example,teachingExample,initialState,rowsFor,compiled,mergeRules,transform,resizeScene,manufacture,composeTrack,pinsFromDrawing} from '../workshop/project.js'
import {inference,forecast,twoFutures,validModel,train} from '../workshop/learner.js'
import {treeStats,predicates,nextProbe,reverseWhen,editByExample} from '../workshop/revise.js'
import {repliesOnly} from '../workshop/reject.js'
import {Lesson} from '../workshop/encounters.js'
import {Archive,packet,readPacket,fileKey} from '../workshop/archive.js'
import {safeName,playerFile,portableFile,textTrack,svgPrint,csvScore,codeFile} from '../workshop/output.js'
import {hasSound,pcm,waveFile,midiFile,pitch} from '../workshop/sound.js'
import {launch} from '../workshop/mount.js'
import {localize} from '../workshop/lessons.js'
import {draw,milliseconds,filmAt} from '../workshop/art.js'
import {clipOf,visibleRows} from '../workshop/scenes.js'

const model=JSON.parse(readFileSync('workshop/model.json','utf8'))
const first=bit=>String(bit).repeat(64)
const release=readFileSync('docs/workshop.html','utf8')
const scripts=doc=>[...doc.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)]
const jsonTag=(doc,id)=>JSON.parse(scripts(doc).find(m=>m[1].includes('id="'+id+'"'))[2])
const snapshot=a=>JSON.stringify(a.state)
const mockStore=(value=null)=>{
  const calls=[]
  return {calls,getItem(k){calls.push('read');assert.equal(k,fileKey);return value},
    setItem(k,v){calls.push('write');assert.equal(k,fileKey);value=v},
    removeItem(k){calls.push('remove');value=null},
    contents:()=>value}
}

test('a half-taught moment shows both possible futures and never guesses unknown lights',()=>{
  const w=teachingExample(),s=w.scenes[0].stage,a=interpret(s,emptyLaw)
  assert.equal(a.ask.y,1);assert.deepEqual(a.ask.columns,[0,8])
  assert.equal(a.rows[1],'?????????')
  const branches=twoFutures(s,[emptyLaw],w.scenes[0].order,a.ask)
  assert.deepEqual(branches.map(x=>x.result.rows[1]),['0???????0','1???????1'])
  assert.equal(known(w.rules[0].law),0)
  const guess=forecast(s,[emptyLaw],w.scenes[0].order,model,[])
  assert.ok(guess.records.length>0&&guess.result.complete)
  assert.equal(known(w.rules[0].law),0)
  assert.throws(()=>compiled(w),/Complete/)
  const unshown=cellEdit(s,1,7,'1')
  assert.equal(visibleRows(w,{...w.scenes[0],stage:unshown})[7][1],'1')
  assert.equal(gridFor(interpret(unshown,emptyLaw),unshown)[64],'?')
  assert.throws(()=>answer(first(0),1,'1'),/explicit revision/)
})
test('for every one of the 256 distinct 3×3 endings, majority plus pins is exact and minimal',()=>{
  const s=stage(3,3)
  let conflicts=0
  for(let i=0;i<256;i++){
    const target='0'+i.toString(2).padStart(8,'0')
    s.seed=target.slice(0,3)
    s.wrap=!!(i&4)
    const result=synthesize(s,target)
    const output=gridFor(interpret(result.stage,result.law),s)
    assert.equal(output,target)
    const plain=learnFromGrid(s,target)
    if(plain.conflicts.length)conflicts++
    const hits=range(64).map(()=>[0,0])
    const all=interpret({...s,pins:target.slice(3)},emptyLaw)
    for(const [j,fact] of all.facts.slice(3).entries())hits[fact.code][+target[j+3]]++
    assert.equal(result.count,hits.reduce((n,pair)=>n+Math.min(...pair),0))
    assert.equal(result.count,known(result.stage.pins))
  }
  assert.ok(conflicts>0)
  assert.throws(()=>synthesize(cellEdit(s,0,1,'0'),s.seed+'111111'),/pin/)
})
test('all 164 bounded corrections have unique, balanced transcripts and keep unknowns open',()=>{
  assert.deepEqual(treeStats(),{leaves:164,min:7,max:8,total:1220,mass:1,counts:{7:92,8:72}})
  const old=rule('Two voices',first(1).slice(0,52)+'?'.repeat(12))
  for(const item of predicates){
    const replies=[]
    let p=nextProbe(replies)
    while(p.type==='ask'){
      replies.push([p.q,item.table[p.q]])
      p=nextProbe(replies)
    }
    assert.equal(p.item.id,item.id)
    const revised=editByExample(old,p.item.table)
    assert.equal(revised.law,reverseWhen(old.law,p.item.table))
    assert.equal(known(revised.law),52)
    const literal=repliesOnly(old,replies)
    assert.equal(literal.retained+literal.ungrounded,replies.length)
    for(const [i,v] of replies)assert.equal(literal.revised.law[i],i>=52?'?':v==='1'?'0':'1')
    for(let i=0;i<64;i++)if(!replies.find(x=>x[0]===i))assert.equal(literal.revised.law[i],'?')
  }
  assert.throws(()=>nextProbe([[1,'0'],[1,'1']]),/repeated/)
})
test('personal examples change a forecast without changing any chosen answer',()=>{
  assert.ok(validModel(model))
  const prior=inference(emptyLaw,model)
  const influenced=inference(emptyLaw,model,[first(1)])
  assert.equal(prior.explain(0).value,'0')
  assert.equal(influenced.explain(0).value,'1')
  assert.equal(influenced.explain(0).examples,1)
  const explicit=inference(answer(emptyLaw,0,'0'),model,Array(32).fill(first(1)))
  assert.equal(explicit.explain(0).value,'0')
  assert.throws(()=>train([emptyLaw]))
  const table=rule('Test',first(0),'example')
  const edited=revise(table,4,'1','a')
  assert.equal(transform(edited,'quiet').law[4],'?')
  assert.equal(transform(edited,'mirror').law[1],'1')
  assert.equal(transform(transform(edited,'invert'),'invert').law,edited.law)
  assert.equal(mergeRules(rule('Missing'),edited,'either').law[4],'1')
  assert.equal(mergeRules(rule('Missing'),edited,'both').law[0],'0')
  assert.equal(mergeRules(rule('Missing'),edited,'different').law,emptyLaw)
})
test('the user can contradict an entire prior, undo within a draft, and isolate a scene',()=>{
  const original=example(),identity=JSON.stringify(original)
  const l=new Lesson(original,0,'check')
  const q=l.result.ask,old=original.rules[q.bank].law[q.code]
  l.reply(old==='1'?'0':'1')
  assert.equal(l.answered,1)
  assert.ok(l.undo());assert.equal(l.answered,0)
  assert.equal(l.result.ask.code,q.code)
  assert.ok(!l.undo())
  while(!l.result.complete)l.reply(l.result.ask.code%3?'0':'1')
  const revised=localize(original,l.work,0)
  assert.deepEqual(revised.shared,[0])
  assert.equal(revised.work.rules.length,3)
  for(const i of [1,2])assert.deepEqual(rowsFor(original,original.scenes[i]),rowsFor(revised.work,revised.work.scenes[i]))
  assert.deepEqual(rowsFor(revised.work,revised.work.scenes[0]).rows,l.result.rows)
  assert.equal(JSON.stringify(original),identity)
  assert.ok(known(l.work.rules[0].law)<64)
  const no=new Lesson(l.work,0,'empty')
  assert.equal(no.rank(model,[],true).value,'0')
  assert.equal(known(no.work.rules[0].law),0)
})
test('the same rule can be code, a drawing, another timeline or a device-neutral projection',async()=>{
  const original=example(),c=original.scenes[2]
  const rows=rowsFor(original,c)
  const mapped=projectRows(rows,range(c.stage.width),['rest','beat'])
  assert.equal(mapped[0][0].value,'beat')
  assert.equal(mapped[0][1].value,'rest')
  const sprite='10'.repeat(40)+'1'
  original.scenes[2]=pinsFromDrawing(c,sprite)
  const fit=manufacture(original,2,'Echo')
  assert.equal(gridFor(interpret(fit.stage,fit.learned.law),fit.stage),sprite)
  const code=codeFile(fit.learned)
  const api=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(code))
  for(let i=0;i<64;i++)assert.equal(api.respond(...parts(i).map(Boolean)),fit.learned.law[i]==='?'?null:fit.learned.law[i]==='1')
  assert.throws(()=>api.respond(0,1,0,1,0,1))
  const larger=resizeScene(original.scenes[2],16,24)
  assert.equal(larger.order.length,23)
  assert.equal(larger.notes.length,16)
  assert.equal(composeTrack(larger,1,10,12).order.slice(9,12),'111')
})
test('the first read protects unknown formats, invalid values and sibling writes',()=>{
  const store=mockStore(),a=new Archive(store),b=new Archive(store)
  assert.deepEqual(store.calls,['read','read'])
  a.edit(s=>{s.projects[0].name='My only version'})
  const saved=store.contents()
  assert.equal(saved,snapshot(a))
  b.edit(s=>{s.projects[0].name='Other window'})
  assert.ok(b.protected&&b.temporary)
  assert.equal(store.contents(),saved)
  const c=new Archive(store)
  assert.equal(c.project.name,'My only version')
  const v=c.version
  c.edit(s=>{s.scene=1})
  assert.throws(()=>c.edit(s=>{s.scene=0},{expected:v}),/out of date/)
  const before=store.contents()
  assert.throws(()=>c.edit(s=>{s.preferences.step=0}))
  assert.equal(store.contents(),before)
  for(const value of ['[','null',JSON.stringify({...initialState(),other:0})]){
    const broken=mockStore(value),read=new Archive(broken)
    assert.ok(read.protected)
    assert.equal(read.original,value)
    read.edit(s=>{s.scene=1})
    assert.deepEqual(broken.calls,['read'])
    assert.equal(broken.contents(),value)
  }
  const missing={getItem(){throw Error('No storage')}}
  assert.ok(new Archive(missing).protected)
  const noWrite=new Archive({...mockStore(),setItem(){throw Error('Full')}})
  noWrite.edit(s=>{s.scene=1})
  assert.ok(noWrite.temporary)
  assert.equal(noWrite.state.scene,1)
})
test('forget is terminal for local history and temporary examples never touch a saved library',()=>{
  const store=mockStore(),a=new Archive(store)
  a.edit(s=>s.library.push(rule('Personal',first(1))))
  a.edit(s=>{s.scene=1})
  a.undo();a.redo()
  assert.equal(a.learning.length,1)
  a.edit(s=>s.library.splice(0),{forget:true})
  assert.throws(()=>a.undo())
  assert.equal(a.learning.length,0)
  const state=store.contents()
  const n=store.calls.length
  for(const q of ['trial','lesson','empty']){
    const sample=launch(new URLSearchParams(q),store)
    assert.ok(sample.temporary)
    assert.equal(store.calls.length,n)
    assert.equal(store.contents(),state)
  }
  assert.equal(launch(new URLSearchParams('empty'),store).project.scenes.length,0)
  a.forgetAll()
  assert.equal(store.contents(),null)
  assert.deepEqual(a.state,initialState())
})
test('standalone editor copies are clean, safely escaped, lossless, and do not grow across saves',()=>{
  const w=example()
  w.name='☾ </script><script>lost() & " @@BASE@@ 𝟙'
  w.scenes[0].caption='> \u2028 <i> & <img/> @@PROJECT@@'
  w.scenes[1].drawing='1'.repeat(81)
  w.rules[0].name='Private technique'
  const frame=jsonTag(release,'frame')
  const file=portableFile(frame,w)
  assert.ok(!file.includes('<script>lost()'))
  assert.equal(scripts(file).length,5)
  assert.equal(jsonTag(file,'frame'),frame)
  const stored=jsonTag(file,'document'),store=mockStore()
  const fresh=launch(new URLSearchParams('lesson&empty'),store,stored)
  assert.equal(store.calls.length,0)
  assert.deepEqual(fresh.project,w)
  assert.equal(portableFile(jsonTag(file,'frame'),fresh.project),file)
  assert.equal(readPacket(packet('project',w)).kind,'project')
  assert.throws(()=>readPacket(packet('project',w).replace('"scenes":','"raw":')))
  assert.throws(()=>readPacket(packet('project',w).replace('"name":','"unexpected":')))
  const viewer=playerFile(w,jsonTag(file,'viewer'),'',jsonTag(file,'credits'))
  assert.equal(scripts(viewer).length,2)
  assert.ok(!viewer.includes('Private technique')&&!viewer.includes('1'.repeat(81))&&!viewer.includes('<script>lost()'))
  assert.ok(textTrack(w).includes('&lt;img/&gt;'))
  assert.doesNotMatch(safeName(w.name),/[<>/]/)
  assert.equal(csvScore(w).trim().split('\n').length,w.scenes.reduce((s,c)=>s+c.stage.width*c.stage.height,1))
  const c=w.scenes[0]
  assert.match(svgPrint(c.stage,rowsFor(w,c).rows),/^<svg /)
  assert.throws(()=>svgPrint(c.stage,rowsFor(w,c).rows,'orange"/>'))
  for(const doc of [release,file,viewer,readFileSync('docs/lights.html','utf8')]){
    const blocks=scripts(doc)
    for(const [,attrs,source] of blocks)if(!attrs)new Script(source)
    assert.doesNotMatch(doc,/<script\s+src=|<iframe|<link rel="stylesheet"/i)
  }
})
test('empty notes are silent. Explicit pitches map to the expected duration and MIDI note events',()=>{
  const w=example();w.scenes=w.scenes.slice(0,1)
  const c=w.scenes[0]
  c.sound='Instrument'
  assert.equal(hasSound(compiled(w)),false)
  const beat=compiled(w)
  assert.equal(pitch(60),'C4')
  c.notes[5]=60
  c.tempo=180
  const film=compiled(w)
  assert.ok(hasSound(film))
  const samples=pcm(film)
  const size=milliseconds(film)
  assert.equal(samples.length,size*24)
  assert.ok(samples.some(v=>v!==0))
  const wav=waveFile(film)
  const view=new DataView(wav.buffer)
  assert.equal(view.getUint32(40,true),samples.length*2)
  assert.equal(view.getUint32(24,true),24000)
  const midi=midiFile(film)
  assert.equal(Buffer.from(midi).subarray(0,4).toString(),'MThd')
  assert.ok(Buffer.from(midi).includes(Buffer.from([144,60,49])))
  assert.ok(!Buffer.from(midiFile(beat)).includes(Buffer.from([144,60,49])))
  assert.equal(filmAt(film,size).elapsed,size-1)
})
test('all renderers consume finite geometry on every scene size and incomplete works',()=>{
  const w=example(),c=w.scenes[0]
  const calls=new Set()
  const g=new Proxy({canvas:{width:1280,height:720},measureText:t=>({width:[...t].length*18})},{
    get(obj,k){
      if(k in obj)return obj[k]
      if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop(){}})
      return (...args)=>{
        calls.add(k)
        if(!args.every(a=>typeof a!=='number'||Number.isFinite(a)))throw Error('Bad geometry in '+k)
      }
    }
  })
  for(const world of ['Blank','Orchard','Night sky','Tide pool','Harbor','City','Paper'])for(const character of ['Lantern','Moth','Jelly','Kite','Paper bird','Drawing']){
    for(const width of [1,9,16]){
      const shot=resizeScene({...c,world,character,points:[[7,0],[16,8]]},width,4)
      shot.stage.seed='1'.repeat(width)
      draw(g,clipOf(w,shot),340)
    }
  }
  for(const mode of ['Movie','Experiment','Poster','Instrument'])draw(g,clipOf(teachingExample(),teachingExample().scenes[0]),1300,{mode})
  assert.ok(calls.has('arc')&&calls.has('fillText'))
})
