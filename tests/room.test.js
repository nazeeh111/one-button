import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {Script} from 'node:vm'
import {readFileSync} from 'node:fs'
import {Shelf,programs} from '../src/shelf.js'
import {packagedHTML,ready,park,failed} from '../src/room.js'
import {Conductor} from '../workshop/conductor.js'
import {Editor} from '../workshop/editor.js'
import {launch} from '../workshop/mount.js'
import {Book} from '../src/book.js'
import {Editor as Director} from '../src/editor.js'
import {Desk} from '../desktop/Web/controller.js'

const read=name=>readFileSync(name,'utf8')
const html=read('docs/start.html')
const payload=html.match(/id="apps">([\s\S]*?)<\/script>/)[1]
const editions=JSON.parse(payload)
const source=html.match(/id="room-script">([\s\S]*?)<\/script>/)[1]
const choose=(s,...ids)=>ids.reduce((state,id)=>s.choose(id,state.serial),s.state)
test('one offline file carries exactly the six real editors and nine launches, never the live project',()=>{
  assert.deepEqual(Object.keys(editions),['index','workshop','rewrite','desktop','tools','recut'])
  assert.ok(!payload.includes('<'))
  for(const [k,v] of Object.entries(editions))assert.equal(v,read('docs/'+k+'.html'))
  assert.throws(()=>packagedHTML(editions,'__proto__'))
  assert.throws(()=>packagedHTML({index:null},'studio'))
  assert.equal(Object.keys(programs).length,9)
  for(const [key,[,,file,variant]] of Object.entries(programs)){
    const child=packagedHTML(editions,key)
    assert.ok(child.includes('default-src \'none\''))
    assert.equal(child.replace(/<head><meta http-equiv="Content-Security-Policy"[\s\S]*?<\/script>/,'<head>'),editions[file])
    assert.ok(child.includes('oneButtonSwitchApps'))
    const bridge=new Script(child.match(/<head>[\s\S]*?<script>([\s\S]*?)<\/script>/)[1])
    const events={},signals=[],flags=[]
    const window={}
    const doc={documentElement:{setAttribute:k=>flags.push(k)}}
    bridge.runInNewContext({window,document:doc,parent:{postMessage:data=>signals.push(data)},addEventListener:(k,f)=>events[k]=f})
    assert.deepEqual(flags,variant?['data-'+variant]:[])
    events.DOMContentLoaded()
    window.oneButtonSwitchApps('not passed to the host')
    assert.deepEqual(signals,[ready,park])
    events.error(new Error('private material'))
    assert.deepEqual(signals,[ready,park,failed])
  }
})
test('an app selection freezes the chooser and a late or canceled close leaves every other draft alone',()=>{
  const s=new Shelf()
  const start=s.state
  for(const key of Object.keys(programs)){
    if(programs[key][3])choose(s,'stories')
    const step=choose(s,key)
    assert.deepEqual(step.effect,{kind:'open',key})
    assert.throws(()=>s.choose(key,start.serial))
    assert.throws(()=>s.resume(step.serial-1,true))
    s.resume(step.serial,true)
  }
  assert.equal(s.recent.length,9)
  assert.throws(()=>choose(s,'close'))
  choose(s,'open','words','remove')
  assert.equal(s.state.items[0].id,'back')
  assert.equal(s.state.effect,null)
  choose(s,'back')
  assert.equal(s.recent.length,9)
  const destroy=choose(s,'studio','remove','close')
  assert.deepEqual(destroy.effect,{kind:'remove',key:'studio'})
  s.resume(destroy.serial,true)
  assert.equal(s.recent.length,8)
  assert.ok(!s.recent.includes('studio'))
  assert.throws(()=>s.resume(destroy.serial,true))
  const open=choose(s,'studio')
  s.resume(open.serial,false)
  assert.equal(s.recent.length,8)
  choose(s,'pace','slower','bounce','guard3')
  assert.equal(s.prefs.step,2200)
  assert.equal(s.prefs.guard,750)
  assert.equal(choose(s,'rest').effect.kind,'rest')
})
function host(){
  const queued=new Map(),events={},nodes={},timeouts=new Map()
  let time=10000,id=0
  const make=tag=>{
    const el={localName:tag,attrs:{},children:[],events:{},hidden:false,inert:false,
      setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},
      replaceChildren(...values){this.children=values},append(...values){this.children.push(...values)},
      addEventListener(k,fn){this.events[k]=fn},scrollIntoView(){},focus(){this.focused=true},
      remove(){this.removed=true}}
    if(tag==='iframe')el.contentWindow={focus(){this.active=true}}
    return el
  }
  const get=k=>nodes[k]??=make(k)
  get('apps').textContent=payload
  for(const kind of ['tools','words','studio','ink','eleven','practice'])get('art').append({id:'art-'+kind})
  const document={getElementById:get,createElement:make,addEventListener:(k,f)=>events[k]=f}
  const window={addEventListener:(k,f)=>events[k]=f}
  const packet={document,window,location:{protocol:'file:'},performance:{now:()=>time},
    requestAnimationFrame:f=>{queued.set(++id,f);return id},cancelAnimationFrame:i=>queued.delete(i),
    setTimeout:f=>{timeouts.set(++id,f);return id},clearTimeout:i=>timeouts.delete(i)}
  new Script(source).runInNewContext(packet)
  const advance=ms=>{
    time+=ms
    const list=Array.from(queued.values())
    queued.clear()
    for(const fn of list)fn(time)
  }
  const button=()=>get('choices').children.find(b=>b.attrs['aria-current']==='true')
  const edge=(repeat=false,key=' ')=>{
    events.keydown({key,repeat,preventDefault(){}})
    events.keyup({key})
  }
  const pick=(...labels)=>{
    for(const label of labels){
      if(!button()){advance(800);edge()}
      let guard=12
      while(guard--&&button()?.children[0].textContent!==label)advance(13000)
      assert.equal(button()?.children[0].textContent,label,get('choices').children.map(b=>b.children[0].textContent).join(' / '))
      advance(780);edge()
    }
  }
  const notify=(frame,data,origin='null')=>events.message({source:frame.contentWindow,data,origin})
  return {get,pick,button,edge,advance,notify,timeouts,events}
}
test('packaged switch host resumes the same isolated frames, rejects wrong senders, expires failed loads and discards only on approval',()=>{
  const {get,pick,button,edge,advance,notify,timeouts}=host()
  const landing=get('landing'),room=get('room')
  edge(true)
  assert.ok(!button())
  pick('Night Shift')
  const art=room.children[0]
  const expired=[...timeouts.values()][0]
  assert.equal(art.attrs.sandbox,'allow-scripts allow-downloads')
  assert.equal(art.attrs.referrerpolicy,'no-referrer')
  assert.ok(art.inert)
  notify(art,ready,'https://elsewhere.invalid')
  assert.ok(!landing.hidden)
  notify(art,ready)
  assert.ok(!art.inert&&landing.hidden&&art.contentWindow.active)
  assert.equal(get('current').textContent,'Night Shift')
  assert.equal(get('dock').hidden,false)
  notify(art,{kind:'open',key:'words'})
  assert.ok(landing.hidden)
  expired()
  assert.ok(landing.hidden)
  notify(art,park)
  assert.ok(art.inert&&art.hidden&&!landing.hidden&&!button())
  edge()
  assert.ok(!button(),'bounce on switching should not start')
  pick('Write & speak')
  const words=room.children[1]
  notify(words,ready)
  notify(art,park)
  assert.ok(landing.hidden&&!words.hidden)
  advance(500)
  get('return').events.click({isTrusted:false})
  assert.ok(landing.hidden)
  get('return').events.click({isTrusted:true})
  assert.ok(!landing.hidden&&get('dock').hidden&&words.hidden)
  pick('Open apps','Night Shift','Resume')
  assert.ok(!art.hidden&&words.hidden&&room.children.length===2)
  notify(art,park)
  pick('Open apps','Night Shift','Close this app','Cancel')
  assert.ok(!art.removed)
  pick('Night Shift','Close this app','Close Night Shift')
  assert.ok(art.removed&&!words.removed)
  pick('Workshop')
  const failedFrame=room.children[2]
  notify(failedFrame,failed)
  assert.ok(failedFrame.removed&&!landing.hidden)
  pick('Computer practice')
  const lost=room.children[3]
  ;[...timeouts.values()][0]()
  assert.ok(lost.removed&&!landing.hidden)
  notify(lost,ready)
  assert.ok(!landing.hidden)
  pick('Film studio')
  advance(900);edge()
  assert.ok(room.children[4].removed&&!landing.hidden)
  pick('Interactive films','Ink Tide')
  const film=room.children[5]
  notify(film,ready)
  assert.ok(landing.hidden)
  notify(film,park)
  pick('Pace & pause','Pause')
  assert.ok(!button())
})
test('guest controls park Studio, Workshop and computer practice without editing a project or replaying an input',()=>{
  let count=0
  const park=()=>count++
  const director=new Director(new Book(null),()=>{})
  const state=JSON.stringify(director.book.s)
  director.switchApps=park
  director.run('switch-apps')
  assert.equal(JSON.stringify(director.book.s),state)
  const archive=launch(new URLSearchParams('empty'),null)
  let driver
  const editor=new Editor(archive,JSON.parse(read('workshop/model.json')),{switchApps:park,changed:p=>driver.open(p)})
  driver=new Conductor(editor,()=>10000)
  editor.home()
  const live=editor.page
  const snapshot=JSON.stringify(archive.state)
  assert.equal(live.items.some(i=>i.id==='switch-apps'),false)
  const index=driver.page.items.findIndex(i=>i.id==='switch-apps')
  assert.equal(driver.select(index),true)
  assert.equal(editor.page,live)
  assert.equal(JSON.stringify(archive.state),snapshot)
  assert.equal(driver.scan.running,false)
  const practice=new Desk(JSON.parse(read('desktop/Web/rings.json')))
  practice.switchApps=park
  practice.main()
  practice.run('switch-apps',2200)
  assert.equal(practice.scanning,false)
  assert.equal(count,3)
})
