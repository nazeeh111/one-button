import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {directorFixture} from '../recut/benchmark/fixture.js'
import {CutBook} from '../recut/cutbook.js'
import {Director} from '../recut/cut-menu.js'
import {vault,moviePage,decode,deliver} from '../recut/delivery.js'
import {studioCut,saveSession,readSession,manifest,localCut,otio} from '../recut/reel.js'
import {retime,readCues} from '../recut/subtitles.js'
import {satisfies,duration} from '../recut/timing.js'
import {inspect} from '../recut/movie.js'
import {intro} from '../src/domain.js'
const read=path=>readFileSync(path,'utf8')
const html=read('docs/recut.html')
const choose=(f,...keys)=>keys.reduce((p,k)=>f.choose(k,p.serial),f.state)

test('packaged editor uses one debounced activation, no decision from silence, reversible preview and a stop through playback',()=>{
  const f=directorFixture(html)
  const pulse=f.pulse
  assert.equal(f.title(),'Keep the ending')
  f.advance(12000)
  assert.equal(f.selected(),undefined)
  pulse(false)
  assert.equal(f.selected(),undefined)
  pulse()
  assert.equal(f.selected(),'example')
  f.pulse(true,true)
  assert.equal(f.title(),'Keep the ending')
  f.advance(200);pulse()
  assert.equal(f.title(),'Keep the ending')
  f.advance(300);pulse()
  assert.equal(f.title(),'Preview · 20 s')
  f.pick('preview')
  assert.equal(f.busy(),true)
  f.advance(600)
  assert.match(f.frame(),/Sky whale/)
  pulse()
  assert.equal(f.busy(),false)
  f.pick('back')
  assert.equal(f.title(),'Keep the ending')
  f.pick('example','apply')
  assert.equal(f.title(),'When the Sea Looked Up')
  f.pick('rules','undo')
  assert.equal(f.title(),'Keep the ending')
  f.pick('rules','redo','pause')
  assert.equal(f.selected(),undefined)
  f.advance(9000);pulse()
  assert.equal(f.selected(),'play')
  f.advance(100000)
  assert.equal(f.selected(),undefined)
  assert.equal(f.title(),'When the Sea Looked Up')
})
test('the scanner can pass over every question, preserve a surprise and apply its rhythm to four message cards',async()=>{
  const f=directorFixture(html)
  f.pick('example','apply','direct','ask')
  const want=[72,32,64,24,96,48,144]
  for(let q=0;f.title()!=='One timing left'&&q<96;q++){
    const shot=Number(f.title().split(' ').at(-1))-1
    const item=f.rows().find(x=>{
      if(!['shorter','longer','part0','part1','part2'].includes(x.id))return false
      const a=x.title.match(/^(\d+) – (\d+) f$/)
      if(a)return want[shot]>=Number(a[1])&&want[shot]<=Number(a[2])
      return x.title.endsWith('· '+want[shot]+' f')
    })
    assert.ok(item,JSON.stringify(f.rows()))
    if(!q)f.pick(item.id,'undo')
    f.pick(item.id)
  }
  f.pick('inspect','apply','save','edit','confirm')
  await f.ready()
  const edited=readSession(await f.files[0].text())
  assert.deepEqual(edited.cut.map(duration),want)
  assert.equal(edited.cut[5].at+60-edited.cut[5].from,312)
  assert.equal(edited.cut.at(-1).at,336)
  f.pick('direct','teach','learn','home','reels','cards','apply','length','time360','apply','direct','use','stretch','apply')
  f.pick('save','edit','confirm')
  await f.ready()
  const newProject=readSession(await f.files[1].text())
  assert.equal(newProject.media.project.kind,'message')
  assert.equal(newProject.spec.target,360)
  assert.equal(newProject.cut.length,4)
  assert.ok(satisfies(newProject.spec,newProject.cut))
  assert.ok(new Set(newProject.cut.map(duration)).size>1)
  f.pick('direct','manage','forget','clear','direct')
  assert.ok(!f.rows().some(x=>x.id==='manage'))
  assert.equal(f.files.length,2)
})
test('proposals bind to one revision, including after undo or learning, with immutable framing',()=>{
  const b=new CutBook(),a=b.example(),other=b.example()
  assert.throws(()=>{a.after.cut[0].to=900})
  assert.throws(()=>b.apply({...a}))
  b.apply(a)
  assert.throws(()=>b.apply(a));b.back()
  assert.throws(()=>b.apply(other))
  const next=b.example();b.learn([1,3,1])
  assert.throws(()=>b.apply(next))
  const edited=new Director({book:b})
  choose(edited,'example')
  const old=edited.serial
  choose(edited,'back')
  assert.throws(()=>edited.choose('apply',old))
  assert.equal(edited.s.spec.target,816)
})
test('the portable edit carries only one approved project and checks the full edit on read',async()=>{
  const b=new CutBook()
  b.apply(b.example())
  const s=b.current
  assert.deepEqual(readSession(saveSession(s)),s)
  assert.throws(()=>readSession(saveSession(s).replace('"target":480','"target":490')))
  const blob=await deliver({type:'assembly'},b)
  const a=JSON.parse(await blob.blob.text())
  assert.deepEqual(a,manifest(s))
  assert.equal(a.output,480)
  assert.equal(a.clips[5].start,636)
  assert.equal(a.clips[6].end,816)
  assert.equal(a.audio,false)
  const local=localCut(750,'25',true,5),t=otio(local)
  assert.equal(t.tracks.children.length,2)
  assert.equal(t.tracks.children[0].children[3].source_range.start_time.value,450)
  assert.equal(t.tracks.children[1].kind,'Audio')
  assert.throws(()=>decode('project','{"format":"OneButton/cut-1","edit":{"unknown":1}}'))
  await assert.rejects(inspect(new Blob(['0000fake container'])))
})
test('a saved edit is read before a write, never overwritten, corrupted or stale data survives',async()=>{
  let data=null
  const k={getItem:()=>data,setItem:(key,v)=>{data=v},removeItem:()=>{data=null}}
  const locks={request:(key,f)=>Promise.resolve().then(f)}
  const v=vault(k,locks),old=vault(k,locks)
  assert.equal(v.exists,false)
  const s=studioCut()
  await v.write(s)
  assert.deepEqual(v.read(),s)
  await assert.rejects(old.write(s))
  await assert.rejects(v.write(s))
  const safe=data
  data='unreadable'
  await assert.rejects(v.write(null))
  await assert.rejects(vault(k,locks).write(null))
  assert.equal(data,'unreadable')
  data=safe
  await v.write(null)
  assert.equal(data,null)
})
test('plain subtitles crossing splices remain one continuous cue, omitted and clipped text are disclosed',()=>{
  const s=localCut(96,'24',false,2)
  s.spec.target=48
  s.cut=[{at:0,from:12,to:36},{at:24,from:12,to:36}]
  const q=retime('1\n00:00:00,000 --> 00:00:00,250\nGone\n\n2\n00:00:01,000 --> 00:00:03,200\nAcross & back\n',s)
  assert.equal(q.omitted,1);assert.equal(q.trimmed,1);assert.equal(q.count,1)
  assert.deepEqual(readCues(q.text),[{start:500,end:1700,text:'Across &amp; back'}])
  assert.throws(()=>readCues('00:00:00.000 --> 00:00:01.000\n<html>'))
})
test('offline player cannot inject markup from a title or caption and carries the expected script',()=>{
  const p=intro()
  p.title='</script><p>still text'
  p.clips[0].caption='</script><script>throw Error(1)</script>'
  const s=studioCut(p)
  const engine=html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1]
  const output=moviePage(s,engine,'','License')
  const code=output.match(/<script>([\s\S]*?)<\/script>/)[1]
  assert.equal((output.match(/<script/g)||[]).length,2)
  assert.ok(!output.includes('<p>still text'))
  const script=new Script(code)
  const ctx=directorFixture(html,{prepare:true})
  script.runInContext(ctx.context)
  assert.equal(ctx.context.document.title,p.title)
})
