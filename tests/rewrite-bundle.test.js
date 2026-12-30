import test from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'

const html=readFileSync('docs/rewrite.html','utf8')
const bundle=new Script(html.match(/<script>([\s\S]*?)<\/script>/)[1])

// Drive the exact offline document by its visible events. The fixture supplies
// a monotonic clock, browser controls and an event loop. It cannot check font
// metrics, rendering, native speech or the platform's physical event delivery.
function pad({temporary=true,existing=null}={}){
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
    getItem(k){assert.equal(k,'one-button.rewrites/1');reads++;return storage},
    setItem(k,v){assert.equal(k,'one-button.rewrites/1');writes++;storage=v}
  }})
  const context={document,window,URLSearchParams,location:{protocol:'file:',search:temporary?'?trial':''},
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
    counts:()=>[reads,writes],raw:()=>storage,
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
