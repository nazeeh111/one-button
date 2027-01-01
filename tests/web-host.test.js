import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {capturePage,clusters,inspectElement,sameDestination,sections} from '../desktop/Browser/surface.js'
import {connect} from '../desktop/Browser/overlay.js'

const read=path=>readFileSync(path,'utf8')
const book=JSON.parse(read('desktop/Web/rings.json'))

// Fixture objects implement the few standard DOM properties consumed by the
// adapter. The tests control time and event delivery. They do not grant browser
// permissions or substitute for a live render in an actual browser.
function fixture() {
  let frame=null,t=0,next=1,front=true
  const events=new Map(),actions=[]
  const win={
    location:{host:'example.invalid'},innerWidth:1200,innerHeight:800,devicePixelRatio:2,scrollX:0,scrollY:0,
    performance:{now:()=>t},getComputedStyle:()=>({position:'fixed',pointerEvents:'auto'}),
    requestAnimationFrame:f=>{frame=f;return next++},cancelAnimationFrame:()=>{frame=null},
    scrollBy:({top})=>{win.scrollY+=top},
    addEventListener:(type,fn)=>events.set(type,fn)
  }
  win.top=win
  const doc={
    body:{},defaultView:win,visibilityState:'visible',hasFocus:()=>front,location:{href:'https://example.invalid/test'},
    querySelectorAll:()=>actions,
    elementFromPoint:(x,y)=>actions.find(el=>{
      const b=el.getBoundingClientRect()
      return el.isConnected&&el.hit&&x>=b.left&&x<b.left+b.width&&y>=b.top&&y<b.top+b.height
    }),addEventListener:win.addEventListener
  }
  let shadow
  const ctx=new Proxy({},{get:()=>()=>{}})
  function create(tag){
    return {tag,ownerDocument:doc,isConnected:true,children:[],attrs:{},listeners:{},hidden:false,textContent:'',
      attachShadow:()=>{shadow=create('shadow');return shadow},
      append(el){this.children.push(el)},replaceChildren(){this.children=[]},remove(){this.isConnected=false},
      classList:{toggle(){}},style:{setProperty(){}},getContext:()=>ctx,
      setAttribute(key,value){this.attrs[key]=value},removeAttribute(key){delete this.attrs[key]},
      addEventListener(type,cb){this.listeners[type]=cb},
      getBoundingClientRect:()=>({top:0,bottom:200}),offsetHeight:130}
  }
  doc.documentElement=create('html');doc.body=doc.documentElement;doc.createElement=create
  const add=(name,tag='button',attributes={})=>{
    const b={left:27+100*(actions.length%8),top:30+62*Math.floor(actions.length/8),width:80,height:42}
    const el={
      localName:tag,target:'',ownerDocument:doc,innerText:name,baseURI:doc.location.href,attributes,b,clicks:0,
      hidden:false,hit:true,isConnected:true,isContentEditable:false,
      click(){this.clicks++},checkVisibility(){return !this.hidden},
      getBoundingClientRect(){return {...this.b}},
      matches(sel){return sel.includes(':disabled')?!!this.disabled:sel.includes('a[href]')},
      closest(sel){return sel.startsWith('form')?(this.excluded?this:null):this},
      querySelector(){return this.editorChild||null},getAttribute(k){return this.attributes[k]??null}
    }
    actions.push(el)
    return el
  }
  function bar(){return shadow.children.find(el=>el.tag==='aside')}
  function rows(){return bar().children.at(-1).children}
  function pick(name,trusted=true) {
    const row=rows().find(a=>a.textContent===name)
    assert.ok(row,name+' unavailable in '+rows().map(x=>x.textContent))
    row.listeners.click({isTrusted:trusted})
    return row
  }
  const wait=ms=>{
    const until=t+ms
    while(t<until){t=Math.min(t+25,until);frame?.()}
  }
  const send=(key=' ',trusted=true)=>{
    const evt={key,isTrusted:trusted,preventDefault(){},stopImmediatePropagation(){}}
    events.get('keydown')({...evt,type:'keydown'})
    events.get('keyup')({...evt,type:'keyup'})
  }
  return {win,doc,events,actions,add,bar,rows,pick,wait,send,blur:()=>{front=false}}
}

test('the browser adapter sees only visible permitted controls and keeps shape and identity',()=>{
  const f=fixture()
  const later=f.add('Later'),earlier=f.add('Earlier'),nav=f.add('Next page','a',{href:'/next'})
  later.b.top=178
  f.add('  ').empty=true
  f.add('From a form').excluded=true
  f.add('Editor').isContentEditable=true
  f.add('Contains an input').editorChild=true
  f.add('Muted').disabled=true
  f.add('Hidden').hidden=true
  f.add('Behind a dialog').hit=false
  f.add('Direction\u202eflip')
  f.add('Not a page','a',{href:'#link'}).target='other'
  f.add('Custom URL','a',{href:'custom:unknown'})
  f.add('Offscreen').b.left=-200
  const snapshot=capturePage(f.doc)
  assert.deepEqual(snapshot.rows.map(r=>r.element),[earlier,nav,later])
  assert.equal(snapshot.rows[1].host,'example.invalid')
  assert.equal(sameDestination(f.doc,snapshot,snapshot.rows[1]),true)
  nav.attributes.href='/other'
  assert.equal(sameDestination(f.doc,snapshot,snapshot.rows[1]),false)
  earlier.attributes['aria-expanded']='true'
  assert.equal(sameDestination(f.doc,snapshot,snapshot.rows[0]),false)
  f.blur()
  assert.equal(sameDestination(f.doc,snapshot,snapshot.rows[2]),false)
})

test('a snapshot refuses every stale identity and a fresh element with a duplicate label',()=>{
  for(const change of ['label','removed','occluded','frame','disabled','location','scroll','focus','viewport','state']){
    const f=fixture(),original=f.add('Expand'),s=capturePage(f.doc)
    assert.ok(inspectElement(original,f.doc))
    switch(change){
      case 'label':original.innerText='Fold';break
      case 'removed':original.isConnected=false;f.add('Expand').b=original.b;break
      case 'occluded':original.hit=false;break
      case 'frame':original.b.width+=1;break
      case 'disabled':original.disabled=true;break
      case 'location':f.doc.location.href+='#changed';break
      case 'scroll':f.win.scrollY++;break
      case 'focus':f.blur();break
      case 'viewport':f.win.innerWidth--;break
      case 'state':original.attributes['aria-pressed']='true';break
    }
    assert.equal(sameDestination(f.doc,s,s.rows[0]),false,change)
  }
})

test('a dense screen keeps every control behind a visible mark or the full list',()=>{
  for(let n=1;n<=256;n++){
    const rows=Array.from({length:n},(_,i)=>({name:'Item '+i,x:i%17*21,y:Math.floor(i/17)*31}))
    const spots=clusters(rows)
    assert.deepEqual(new Set(spots.flatMap(s=>s.items)),new Set(rows))
    for(const a of spots)for(const b of spots)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=42)
    const divide=list=>list.length<=1?list:sections(list).flatMap(divide)
    assert.deepEqual(divide(rows),rows)
  }
})

test('unknown page, three contacts, fresh explicit confirmation and one-shot submission',()=>{
  const f=fixture()
  for(const name of ['Windward','Reframe','Pin here','Choose a shade','Trace'])f.add(name)
  const off=connect(f.doc,book,'')
  f.pick('Choose by ring')
  f.events.get('blur')({target:f.rows()[0]})
  f.pick('Quick')
  assert.equal(f.bar().hidden,true)
  for(const interval of [1890,4090,1450]){f.wait(interval);f.send()}
  assert.match(f.bar().children[0].children[0].textContent,/Reframe/)
  assert.ok(f.actions.every(el=>el.clicks===0))
  const request=f.pick('Activate',false)
  assert.equal(f.actions[1].clicks,0)
  f.pick('Activate')
  request.listeners.click({isTrusted:true})
  assert.deepEqual(f.actions.map(e=>e.clicks),[0,1,0,0,0])
  off()
  assert.equal(f.doc.documentElement.children[0].isConnected,false)
})

test('page input respects rejections, timing repair, scrolling, missed frames and detached roots',()=>{
  const f=fixture()
  for(const name of ['Shore','Slope','Sky','Sea','Sun'])f.add(name)
  connect(f.doc,book,'')
  f.pick('Choose by ring');f.pick('Quick')
  for(const n of [1890,2110,1450]){f.wait(n);f.send()}
  assert.match(f.bar().children[0].children[0].textContent,/Sun/)
  f.pick('Wrong ring')
  // Independent post-review timing. Fresh contact centers plus a 730 ms lag.
  for(const interval of [1930,2260,1930]) {f.wait(interval);f.send()}
  assert.match(f.bar().children[0].children[0].textContent,/Slope/)
  f.actions[1].b.left+=4
  f.pick('Activate')
  assert.ok(f.actions.every(el=>el.clicks===0))
  f.pick('Page down');assert.ok(f.win.scrollY>0)
  f.pick('Choose by ring');f.pick('Quick');f.wait(8000)
  assert.ok(!f.bar().hidden&&f.actions.every(el=>el.clicks===0))
  f.pick('List controls');f.pick('Sky')
  f.events.get('resize')()
  assert.ok(f.rows().some(b=>b.textContent==='Activate'))
  f.actions[2].b.top+=1
  f.events.get('resize')()
  assert.ok(!f.rows().some(b=>b.textContent==='Activate'))
  f.pick('List controls');f.pick('Sky')
  f.events.get('blur')({target:f.win})
  assert.ok(!f.rows().some(b=>b.textContent==='Activate'))
  f.send('Escape')
  assert.ok(!f.doc.documentElement.children[0].isConnected)
})

test('extension needs an explicit browser action and includes no all-sites grant or network client',()=>{
  const manifest=JSON.parse(read('desktop/Browser/manifest.json'))
  assert.deepEqual(manifest.permissions,['activeTab','scripting'])
  for(const key of ['host_permissions','content_scripts','externally_connectable','web_accessible_resources'])assert.ok(!(key in manifest))
  const worker=read('desktop/Browser/worker.js'),code=read('docs/one-button-page.js')
  new Script(code);new Script(worker)
  assert.match(worker,/action\.onClicked/)
  assert.match(worker,/frameIds:\[0\]/)
  assert.doesNotMatch(worker+code,/\bfetch\(|XMLHttpRequest|WebSocket|localStorage|sessionStorage|\.clipboard|postMessage|sendMessage/)
  assert.ok(read('docs/results.html').includes(code.trim()))
  assert.ok(code.includes(JSON.stringify(book)))
})
test('teach, reject, transfer and activate a new control using only switch edges',()=>{
  const f=fixture()
  for(const name of ['Mute guitar','Mute voice','Mute all','Solo guitar'])f.add(name)
  const off=connect(f.doc,book,'')
  const current=()=>f.rows().find(b=>b.attrs['aria-current']==='true')
  let presses=0
  const pulse=()=>{f.send();presses++}
  function select(...titles){
    for(const name of titles){
      if(!current()){f.wait(500);pulse()}
      let guard=0
      while(current()?.textContent!==name&&guard++<f.rows().length){
        f.wait(current()===f.rows()[0]?2250:1600)
      }
      assert.equal(current()?.textContent,name,f.rows().map(x=>x.textContent).join(' / '))
      f.wait(425);pulse()
    }
  }
  select('My tools','Make a tool','1 · Mute guitar','Make a tool','Teach from the list','3 · Mute all','Exclude these words')
  select('Teach a difference','Why include it?','Back','Why leave it out?','Back','Cancel')
  select('Teach from the list','2 · Mute voice','Include these words','Close tools')
  assert.ok(f.actions.every(a=>a.clicks===0))
  for(const [i,name] of ['Mute all','Different','Piano • Mute','Mute harp'].entries())f.actions[i].innerText=name
  select('My tools')
  assert.ok(!f.rows().some(b=>b.textContent.includes('Mute all')))
  select('3 · Piano • Mute','Cancel','My tools','4 · Mute harp')
  assert.ok(f.actions.every(a=>a.clicks===0))
  select('Activate')
  assert.deepEqual(f.actions.map(a=>a.clicks),[0,0,0,1])
  assert.ok(presses>20)
  select('My tools','All controls','1 · Mute all','Cancel','My tools','Inspect or forget','Forget this tool','Forget permanently')
  assert.ok(f.rows().some(b=>b.textContent==='Make a tool'))
  assert.equal(f.doc.body.children[0].attrs['aria-label'],'One Button page controls')
  off()
})
test('changed labels and expired controls refuse lessons and requests, releasing clears the book',()=>{
  const f=fixture()
  const light=f.add('Light voice')
  let off=connect(f.doc,book,'')
  f.pick('My tools');f.pick('Make a tool');f.pick('1 · Light voice')
  light.innerText='Light all'
  const stale=f.pick('Make a tool')
  f.pick('My tools')
  assert.ok(f.rows().some(b=>b.textContent==='Make a tool'))
  stale.listeners.click({isTrusted:true})
  f.pick('Make a tool');f.pick('1 · Light all');f.pick('Make a tool')
  f.pick('1 · Light all')
  light.b.left+=20
  f.pick('Activate')
  assert.equal(light.clicks,0)
  f.pick('My tools');f.pick('All controls');f.pick('1 · Light all')
  f.pick('Release switch')
  off()
  off=connect(f.doc,book,'')
  f.pick('My tools')
  assert.ok(f.rows().some(b=>b.textContent==='Make a tool'))
  assert.ok(!f.rows().some(b=>b.textContent==='Forget all tools'))
  off()
})
test('optional Quick choice learns only submissions, preserves list access and refuses stale suggestions',()=>{
  const f=fixture()
  for(const name of ['Arm guitar','Mute guitar','Arm piano','Reset','Mute all'])f.add(name)
  while(f.actions.length<23)f.add('Other '+f.actions.length)
  const target=f.add('Piano · Mute')
  const off=connect(f.doc,book,'')
  const pick=(...names)=>names.forEach(n=>f.pick(n))
  const firstGroup='Arm guitar … Mute all (5)'
  pick('Pace and learning','Quick choice','Cancel','List controls')
  assert.ok(!f.rows().some(b=>b.textContent.startsWith('Quick ·')))
  pick('Home','Pace and learning','Quick choice','Enable')
  for(const name of ['Arm guitar','Mute guitar','Arm piano'])pick('List controls',firstGroup,name,'Activate')
  pick('List controls')
  assert.equal(f.rows()[0].textContent,firstGroup)
  assert.equal(f.rows()[1].textContent,'Quick · Piano · Mute')
  pick('Quick · Piano · Mute')
  assert.equal(f.rows()[0].textContent,'Cancel')
  assert.match(f.bar().children[1].textContent,/arm → mute/)
  pick('Cancel','List controls',firstGroup,'Mute all','Cancel','List controls','Quick · Piano · Mute')
  target.innerText='Mute all'
  pick('Activate')
  assert.equal(target.clicks,0)
  target.innerText='Piano · Mute'
  pick('List controls','Quick · Piano · Mute','Activate')
  assert.equal(target.clicks,1)
  pick('Pace and learning','Quick choice · on','Recent choices','2 · guitar · mute','Forget this choice','Forget permanently')
  pick('Stop and forget','Cancel','Stop and forget','Stop and forget','Pace and learning')
  assert.ok(f.rows().some(b=>b.textContent==='Quick choice'))
  assert.ok(f.actions.filter(a=>a.clicks).every(a=>a.clicks===1))
  assert.ok(!JSON.stringify(f.doc.body.children[0].attrs).includes('mute'))
  off()
})

// Execute both released inline programs together. Coordinates, keyboard,
// animation ticks and downloads are simulated. A separate live check
// exercises the browser's own layout, hit tests and trusted event delivery.
function night(){
  const f=fixture(),nodes={},files=[]
  const html=read('docs/tools.html')
  const inline=[...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].filter(m=>!m[1].includes('application/json'))
  assert.equal(inline.length,2)
  assert.equal(inline[1][2].trim(),read('docs/one-button-page.js').trim())
  const buttons=[...html.matchAll(/<button id="(\w+)"[^>]*>([^<]*)<\/button>/g)]
  for(const id of ['status','scene','print','where','cue'])nodes[id]=f.doc.createElement('div')
  for(const [i,[,id,label]] of buttons.entries()){
    const item=f.add(label)
    nodes[id]=item
    Object.assign(item,{id,hidden:id==='reconnect',excluded:id==='reconnect',
      hasAttribute:k=>k==='data-one-button-skip'&&id==='reconnect',
      addEventListener:(type,fn)=>{item[type+'Handler']=fn},
      click(){this.clicks++;this.clickHandler?.()},
      focus(){this.focused=true},
      setAttribute(k,v){this.attributes[k]=v}
    })
    Object.defineProperty(item,'textContent',{set(value){item.innerText=value},get(){return item.innerText}})
    item.b.top=20+Math.floor(i/2)*68
    item.b.left=780+160*(i%2)
    item.b.width=140
  }
  const make=f.doc.createElement
  f.doc.createElement=tag=>tag==='a'?{click(){files.push(this.download)},remove(){}}:make(tag)
  f.doc.getElementById=k=>nodes[k]
  const captured=[]
  const context={
    window:f.win,location:{search:''},document:f.doc,AbortController,URLSearchParams,Blob,
    URL:{createObjectURL(blob){captured.push(blob);return 'blob:offline'},revokeObjectURL(){}},
    setTimeout:()=>0
  }
  for(const [,attrs,source] of inline){
    f.doc.currentScript={hasAttribute:name=>attrs.includes(' '+name)}
    new Script(source).runInNewContext(context)
  }
  const current=()=>f.rows().find(b=>b.attrs['aria-current']==='true')
  const events=[]
  const pulse=()=>{f.send(' ');events.push('Space')}
  function choose(name){
    if(!current()){f.wait(550);pulse()}
    let count=0
    while(current()?.textContent!==name&&count++<f.rows().length)f.wait(current()===f.rows()[0]?2250:1600)
    assert.equal(current()?.textContent,name,f.rows().map(b=>b.textContent).join(' / '))
    f.wait(450);pulse()
  }
  const via=(...names)=>names.forEach(choose)
  const list=(group,name)=>via('List controls',group,name,'Activate')
  return {...f,nodes,captured,files,via,list,presses:()=>events.length}
}
test('Night Shift · switch-only fresh desk, transfer, countermand, undo and deliberate SVG save',async t=>{
  const f=night(),{via,nodes,list}=f
  const dark=nodes.print.innerHTML
  via('Pace and learning','Quick choice','Enable')
  list('Save prints … Frame cabin (3)','Frame train')
  list('Light cabin … Light train (2)','Light train')
  const train=nodes.print.innerHTML
  assert.match(nodes.status.textContent,/Lit train/)
  list('Sky color … Harbor (2)','Harbor')
  list('Undo … Frame ferry (3)','Frame ferry')
  via('List controls','Quick · Ferry light')
  const proposed=nodes.print.innerHTML
  assert.match(f.bar().children[1].textContent,/frame → light/)
  f.wait(37000)
  assert.equal(nodes.print.innerHTML,proposed)
  via('Cancel')
  assert.equal(nodes.print.innerHTML,proposed)
  list('Beacon light … Ferry light (2)','Beacon light')
  const beacon=nodes.print.innerHTML
  assert.match(nodes.status.textContent,/Lit beacon/)
  list('Undo … Frame ferry (3)','Undo')
  assert.equal(nodes.print.innerHTML,proposed)
  list('Beacon light … Ferry light (2)','Beacon light')
  assert.equal(nodes.print.innerHTML,beacon)
  via('List controls','Undo … Frame ferry (3)','Save prints','Cancel')
  assert.deepEqual(f.files,[])
  list('Undo … Frame ferry (3)','Save prints')
  const edges=f.presses()
  assert.deepEqual(f.files,['Night-Shift.svg'])
  assert.equal(f.captured.length,1)
  const saved=await f.captured[0].text()
  assert.ok(train!==dark)
  for(const expected of [train,beacon])assert.ok(saved.includes(expected.slice(expected.indexOf('<title>'),-6)))
  assert.doesNotMatch(saved,/onclick|javascript:|<script|one-button.quick|<image|http[s]?:\/\/(?!www.w3.org\/2000\/svg)/i)
  assert.match(nodes.status.textContent,/Night-Shift.svg/)
  via('Release switch')
  assert.ok(nodes.reconnect.focused&&!nodes.reconnect.hidden)
  nodes.reconnect.onclick({isTrusted:true})
  via('Pace and learning')
  assert.ok(f.rows().some(b=>b.textContent==='Quick choice'))
  assert.equal(nodes.print.innerHTML,beacon)
  t.diagnostic('Night Shift used '+edges+' simulated switch presses through the first SVG request.')
})
test('Night Shift · teach a word set in the railway and choose a reordered harbor control',()=>{
  const f=night(),{via,list,nodes}=f
  via('My tools','Make a tool','7 – 11','11 · Light train','Make a tool')
  via('Teach from the list','1 – 6','6 · Light all','Exclude these words')
  via('Teach from the list','7 – 11','10 · Light cabin','Include these words')
  via('Close tools')
  assert.ok(f.actions.every(v=>v.clicks===0))
  list('Sky color … Harbor (2)','Harbor')
  via('My tools')
  assert.deepEqual(f.rows().filter(b=>b.textContent.includes(' · ')).map(r=>r.textContent),['11 · Beacon light','12 · Ferry light'])
  via('12 · Ferry light','Activate')
  assert.match(nodes.status.textContent,/Lit ferry/)
  assert.equal(nodes.lightA.clicks,1)
  assert.equal(nodes.all.clicks,0)
})
