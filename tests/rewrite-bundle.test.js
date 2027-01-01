import test from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'

const html=readFileSync('docs/rewrite.html','utf8')
const bundle=new Script(html.match(/<script>([\s\S]*?)<\/script>/)[1])

// Drive the exact offline document by its visible events. The fixture supplies
// a monotonic clock, browser controls and an event loop. It cannot check font
// metrics, rendering, native speech or the platform's physical event delivery.
function pad({temporary=true,existing=null,words=false,personal=null,voice=false,switchApps=null}={}){
  const personalStats=[0,0],said=[]
  let cancels=0
  let now=0,serial=0,storage=existing,reads=0,writes=0
  const frame=new Map()
  function create(localName){
    const classes=new Set()
    return {localName,css:classes,dataset:{},style:{},children:[],listeners:{},hidden:false,attrs:{},scrollTop:0,
      classList:{toggle:(key,state)=>state?classes.add(key):classes.delete(key)},
      append(...items){this.children.push(...items)},
      replaceChildren(...items){this.children=items},
      setAttribute(key,value){this.attrs[key]=value},
      removeAttribute(key){delete this.attrs[key]},
      get lastElementChild(){return this.children.at(-1)},
      get textContent(){return this.value??this.children.map(c=>c.textContent).join(' ')},
      set textContent(v){this.value=v;this.children=[]},
      addEventListener(k,fn){this.listeners[k]=fn}
    }
  }
  const elements=new Map([...html.matchAll(/<(\w+)\b[^>]*\bid="([^"]+)"/g)].map(([,tag,id])=>[id,create(tag)]))
  function get(id){
    assert.ok(elements.has(id),'Missing #'+id)
    return elements.get(id)
  }
  get('columns').append(create('span'),create('span'))
  const document=Object.assign(create('document'),{body:create('body'),getElementById:get,createElement:create})
  const window=Object.assign(create('window'),{localStorage:{
    getItem(k){
      if(k==='one-button.messages/1'){personalStats[0]++;return personal}
      assert.equal(k,'one-button.rewrites/1');reads++;return storage
    },
    setItem(k,v){
      if(k==='one-button.messages/1'){personalStats[1]++;personal=v;return}
      assert.equal(k,'one-button.rewrites/1');writes++;storage=v
    }
  }})
  if(voice)window.speechSynthesis={
    getVoices:()=>[{lang:'en-US',localService:false},{lang:'en-US',localService:true}],
    cancel:()=>{cancels++},speak:u=>said.push(u)
  }
  class SpeechSynthesisUtterance{constructor(text){this.text=text}}
  const context={document,window,URLSearchParams,SpeechSynthesisUtterance,oneButtonSwitchApps:switchApps,location:{protocol:'file:',search:words?'?words':temporary?'?trial':''},
    performance:{now:()=>now},requestAnimationFrame:f=>{frame.set(++serial,f);return serial}}
  bundle.runInNewContext(context)
  const advance=ms=>{
    now+=ms
    const queue=[...frame.values()]
    frame.clear()
    for(const f of queue)f(now)
  }
  const down=(repeat=false)=>{
    let blocked=false
    window.listeners.keydown({key:' ',code:'Space',target:document.body,repeat,preventDefault(){blocked=true}})
    assert.ok(blocked)
  }
  const up=()=>window.listeners.keyup({key:' ',code:'Space'})
  const press=()=>{down();up()}
  const lit=()=>get('list').children.find(b=>b.attrs['aria-current']==='true')
  const path=names=>{
    for(const name of names.split(' ')){
      assert.ok(get('list').children.some(b=>b.dataset.choice===name),
        'No visible '+name+' in '+get('title').textContent)
      if(!lit()){advance(600);press()}
      for(let i=0;i<12&&lit()?.dataset.choice!==name;i++)advance(14000)
      assert.equal(lit()?.dataset.choice,name)
      advance(440)
      press()
    }
  }
  return {get,document,window,press,down,up,advance,lit,path,
    counts:()=>[reads,writes],raw:()=>storage,personalStats,personal:()=>personal,external:raw=>{personal=raw},
    said,cancels:()=>cancels,message:()=>get('rows').children[0].children.map(n=>n.textContent).join(''),
    lines:()=>get('rows').children.map(r=>r.children.slice(1).map(v=>v.textContent))}
}
test('offline bundle renders two honest partial futures and requires a separate press on the final review',()=>{
  const w=pad()
  assert.deepEqual(w.counts(),[0,0])
  w.down();w.advance(700);w.down(true);w.down();w.up()
  assert.equal(w.lit().dataset.choice,'credits')
  w.press()
  assert.equal(w.get('title').textContent,'Line 3 · Part 1')
  assert.equal(w.lines()[3][1],'Dawn, …. — …')
  assert.equal(w.get('columns').lastElementChild.textContent,'If you choose this')
  w.advance(2250)
  assert.equal(w.lines()[3][1],'Lake, …. — …')
  w.path('reply1 reply0 reply1 remember confirm review')
  assert.equal(w.lit().dataset.choice,'cancel')
  assert.deepEqual(w.counts(),[0,0])
  assert.deepEqual(w.lines()[2],['June Ana Reed / 042','Reed, J. — 042'])
  const old=w.get('list').children[1]
  w.window.listeners.blur()
  assert.equal(w.lit(),undefined)
  w.advance(100000);w.press()
  assert.equal(w.get('title').textContent,'Take your time')
  w.path('resume cancel')
  old.listeners.click()
  assert.equal(w.get('title').textContent,'Check the rewrite')
  w.path('review replace')
  assert.deepEqual(w.lines()[0],['Park, M. — 007'])
  w.path('undo')
  assert.deepEqual(w.lines()[0],['Mina Park / 007'])
})
test('the shipped input path supports unsolicited words, deliberate paste, unsupported storage refusal and slow recovery',()=>{
  const w=pad({temporary:false})
  assert.deepEqual(w.counts(),[1,0])
  w.path('credits except spell letters4 char1 done reply1 reply0 reply1 remember')
  assert.deepEqual(w.counts(),[1,0])
  w.path('confirm')
  assert.deepEqual(w.counts(),[3,1])
  assert.doesNotMatch(w.raw(),/Mina|June|042|:"z"/)
  w.path('review replace')
  assert.deepEqual(w.lines()[2],['z, J. — 042'])
  let prevented=false
  w.window.listeners.paste({preventDefault(){prevented=true},clipboardData:{getData(k){assert.equal(k,'text/plain');return 'North Sea / 99\nWind Over Stone / 04'}}})
  assert.ok(prevented)
  assert.equal(w.get('title').textContent,'Open this text?')
  w.advance(600);w.press()
  if(w.get('title').textContent==='Take your time')w.path('resume')
  w.path('confirm library saved0 use review')
  for(let i=0;i<9;i++)w.advance(12000)
  assert.equal(w.lit(),undefined)
  w.press()
  w.path('slower replace')
  assert.deepEqual(w.lines(),[['Sea, N. — 99'],['Stone, W. — 04']])
  const old=pad({temporary:false,existing:'{"format":"unsupported","recipes":[]}'})
  old.path('credits reply1 reply0 reply1 remember')
  assert.match(old.get('title').textContent,/protected/i)
  assert.deepEqual(old.counts(),[1,0])
  assert.equal(old.raw(),'{"format":"unsupported","recipes":[]}')
})
test('late edges across adjacent alternatives do not silently teach the displayed answer',()=>{
  const w=pad()
  w.path('credits')
  w.advance(2260);w.press()
  assert.equal(w.get('title').textContent,'Which did you mean?')
  w.path('neither')
  assert.equal(w.get('count').textContent,'100 meanings')
  assert.equal(w.get('title').textContent,'Line 3 · Part 1')
  w.path('reply1')
  assert.equal(w.get('count').textContent,'60 meanings')
})

const example='Paint blue beside blue. Leave blue alone.'
const changed='Paint gold beside gold. Leave blue alone.'
const initial='example remember confirm change set0 at3 spell letters1 char0 letters2 char2 letters1 char5 letters0 char3 done'
test('My words actually reopens a mistaken group, shows the resulting text, teaches a contrast and reuses it from the compiled file',()=>{
  const w=pad({words:true})
  assert.equal(w.get('title').textContent,'My words')
  w.path(initial+' suggested')
  assert.equal(w.message(),'Paint gold beside gold. Leave gold alone.')
  assert.equal(w.lit().dataset.choice,'fix')
  w.path('fix choose pair2')
  assert.equal(w.message(),changed)
  w.path('show')
  assert.equal(w.get('rows').children[0].textContent,changed)
  w.path('hide remember confirm leave saved saved0 use change set0 at3 value0')
  assert.equal(w.get('original').textContent,changed)
  w.path('opposite')
  assert.equal(w.message(),'Paint gold beside blue. Leave gold alone.')
  w.path('undo change set0 at3 value0 suggested use confirm confirm')
  assert.equal(w.lines()[0][0],changed)
  w.path('undo')
  assert.equal(w.lines()[0][0],'Mina Park / 007')
  assert.deepEqual(w.counts(),[0,0])
  assert.deepEqual(w.personalStats,[0,0])
})
test('reopening requires consent and sees forgetting in a second tab. Stale writes stop before storage',()=>{
  const w=pad({temporary:false})
  w.path('words')
  assert.deepEqual(w.personalStats,[0,0])
  w.path('cancel words confirm example remember')
  assert.deepEqual(w.personalStats,[1,0])
  w.path('confirm leave exit')
  assert.deepEqual(w.personalStats,[3,1])
  const saved=w.personal()
  assert.equal(JSON.parse(saved).entries[0].rows[0].join(''),example)
  w.external(null)
  w.path('words')
  assert.deepEqual(w.personalStats,[3,1])
  w.path('confirm')
  assert.equal(w.lit().dataset.choice,'new')
  assert.doesNotMatch(w.get('list').textContent,/My messages/)
  w.path('example remember')
  w.external(saved)
  w.path('confirm')
  assert.equal(w.get('title').textContent,'Check your messages')
  assert.equal(w.personal(),saved)
  assert.deepEqual(w.personalStats,[5,1])
  assert.deepEqual(w.counts(),[1,0])
})
test('voice uses an available local service, requires confirmation, stops by switch and ignores a late callback',()=>{
  const w=pad({words:true,voice:true})
  w.path('example speak')
  assert.equal(w.said.length,0)
  w.path('back speak confirm')
  assert.equal(w.said.length,1)
  assert.equal(w.said[0].text,example)
  assert.equal(w.said[0].voice.localService,true)
  assert.equal(w.get('speaking').hidden,false)
  w.advance(610)
  w.press()
  assert.equal(w.get('speaking').hidden,true)
  assert.equal(w.get('said').textContent,'')
  assert.equal(w.cancels(),1)
  w.path('speak confirm')
  w.said[0].onend()
  assert.equal(w.get('speaking').hidden,false)
  w.window.listeners.blur()
  assert.equal(w.get('speaking').hidden,true)
  assert.equal(w.cancels(),2)
  w.said[1].onerror()
  assert.equal(w.get('title').textContent,'Your message')
  assert.deepEqual(w.personalStats,[0,0])
})
test('the exact offline keyboard shows each constraint and applies a new name after review',()=>{
  const w=pad({words:true})
  w.path('bands band0 band1 band3 band2 band0')
  const strip=()=>w.get('rows').children[0].children.at(-1).children.map(n=>n.textContent)
  assert.deepEqual(strip(),['a–h','i–p','u–z','q–t','a–h'])
  w.path('fixGroups pos0 band3')
  assert.deepEqual(strip(),['u–z','i–p','u–z','q–t','a–h'])
  w.path('exact letterz letteri letterv letterr lettera')
  assert.deepEqual(strip(),[...'zivra'])
  w.path('endWord remember confirm use confirm confirm')
  assert.equal(w.lines()[0][0],'zivra')
  w.path('words bands tools personal allow band3')
  assert.match(w.get('list').textContent,/zivra/)
  w.path('endWord')
  assert.equal(w.message(),'zivra')
  assert.deepEqual(w.personalStats,[0,0])
})
test('repairing two parts of the compiled pad needs a fresh approval and one undo restores the full selection',()=>{
  const w=pad({temporary:false})
  const sample='light one\r\n\tblue blue blue\nlast'
  w.window.listeners.paste({preventDefault(){},clipboardData:{getData:()=>sample}})
  w.path('confirm write repair part1 change at1 bands band3 band1 band3 band2 band0 exact letterz letteri letterv letterr lettera endWord suggested fix choose pair2')
  w.path('another part0 change at1 spell letters0 char0 done review')
  assert.equal(w.lit().dataset.choice,'cancel')
  assert.equal(w.get('title').textContent,'Replace this text?')
  assert.equal(w.lines()[1][1],'\tzivra zivra blue')
  w.path('after back cancel review replace')
  assert.deepEqual(w.lines(),[['a one'],['\tzivra zivra blue'],['last']])
  w.path('undo')
  assert.deepEqual(w.lines(),[['light one'],['\tblue blue blue'],['last']])
  assert.deepEqual(w.personalStats,[0,0])
})

test('a parked workspace keeps the exact mid-sentence edit and never opens a personal shelf',()=>{
  let returns=0
  const w=pad({temporary:false,existing:'unread private document',personal:'unread shelf',switchApps:()=>returns++})
  assert.equal(w.get('title').textContent,'My words')
  w.path(initial+' suggested fix choose pair2')
  assert.equal(w.message(),changed)
  w.path('switch-apps')
  assert.equal(returns,1)
  assert.equal(w.message(),changed)
  assert.equal(w.lit(),undefined)
  w.window.listeners.blur()
  w.advance(135000)
  assert.equal(w.message(),changed)
  w.path('show')
  assert.equal(w.get('rows').children[0].textContent,changed)
  w.path('hide')
  assert.equal(w.message(),changed)
  assert.deepEqual(w.counts(),[0,0])
  assert.deepEqual(w.personalStats,[0,0])
  assert.equal(w.personal(),'unread shelf')
})
