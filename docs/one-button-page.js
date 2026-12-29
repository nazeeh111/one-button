(()=>{
'use strict'
const OB=Object.create(null)

OB["rings"]=(()=>{
// Contact timing is a proposal channel. This module has no DOM, OS or
// network interfaces. The caller owns display, fresh target checks and review.
function checkBook(book){
  if(!book || book.version!==1 || book.spacing!==440 || book.tolerance!==160 ||
    book.lead!==1200 || book.tail!==2400 || !Array.isArray(book.codes) || book.codes.length!==64)return false
  for(let i=0;i<64;i++){
    const row=book.codes[i], p=i%8,q=i>>3
    if(!Array.isArray(row) || row.length!==8 || row[0]!==p || row[1]!==7-p || row[2]!==q || row[3]!==7-q ||
       !Array.from(row).every(x=>Number.isInteger(x) && x>=0 && x<8))return false
  }
  return true
}

// At any fixed slope, compatible intercept intervals must overlap.
// Intersect all the exact rational slope constraints by cross multiplication.
function possible(offsets,error,skip=-1){
  let low=-1e9,ld=1,high=1e9,hd=1
  for(let i=0;i<offsets.length;i++)if(i!==skip){
    for(let j=i+1;j<offsets.length;j++)if(j!==skip){
      const d=offsets[j]-offsets[i],den=j-i
      const u=d+2*error,v=d-2*error
      if(v*ld>low*den){low=v;ld=den}
      if(u*hd<high*den){high=u;hd=den}
      if(low*hd>high*ld)return false
    }
  }
  return true
}
function compatibleTimes(offsets,error,protectedMode) {
  if(possible(offsets,error))return true
  if(protectedMode){
    for(let i=0;i<offsets.length;i++)if(possible(offsets,error,i))return true
  }
  return false
}

// A fresh clock after an explicit correction. The same visible objects keep
// their original IDs. Only the contact times of surviving objects change.
function repairMarks(count,i,scale=1){
  if(!Number.isInteger(count)||count<2||count>64||!Number.isInteger(i)||i<0||i>=count||![1,2,3].includes(scale))throw Error('Bad correction')
  let waits
  if(count<=10){
    const c=330*(2*i-count+1)
    waits=[Math.max(c,0),Math.max(-c,0),Math.max(c,0)]
  }else{
    const across=Math.ceil(Math.sqrt(count)),down=Math.ceil(count/across)
    const x=i%across,y=Math.floor(i/across)
    waits=[x,across-1-x,y,down-1-y].map(v=>440*v)
  }
  return waits.map(t=>(1200+t)*scale)
}

class Contact {
  constructor(book,count,{protect=true,scale=1}={}){
    if(!checkBook(book) || !Number.isInteger(count) || count<2 || count>64 ||
       ![1,2,3].includes(scale) || typeof protect!=='boolean')throw Error('Invalid ring configuration')
    this.codes=book.codes.slice(0,count).map(row=>row.map(slot=>(book.lead+slot*book.spacing)*scale))
    this.error=book.tolerance*scale
    this.limit=(book.lead+7*book.spacing+book.tail)*scale
    this.scale=scale
    this.protect=protect
    this.budget=protect?8:4
    this.taps=[]
    this.restarted=0
    this.left=this.codes.map((_,i)=>i)
    this.done=false
  }
  press(ms){
    if(this.done)throw Error('A new selection is required')
    if(!Number.isSafeInteger(ms) || ms<0 || ms>this.limit){
      this.done=true
      return {kind:'interrupted'}
    }
    this.taps.push(ms)
    return this.decide()
  }
  reconsider(excluding=null){
    if(!this.done||this.protect||!this.taps.length||this.taps.length>4)throw Error('No quick attempt to reconsider')
    this.protect=true
    this.budget=8
    this.done=false
    this.left=this.codes.map((_,i)=>i).filter(i=>i!==excluding)
    const available=this.decide()
    if(available.kind!=='more')return available
    // A truthful rejection or an empty Quick set means the one outlier
    // was already in the prefix. Rebind only the surviving hypotheses.
    this.restarted=this.taps.length
    this.left.forEach((index,rank)=>{
      const next=repairMarks(this.left.length,rank,this.scale)
      this.codes[index]=this.codes[index].slice(0,this.restarted).concat(next)
      this.budget=this.restarted+next.length
    })
    return available
  }
  decide(){
    if(this.taps.length-this.restarted>=3){
      this.left=this.left.filter(i=>compatibleTimes(this.taps.map((t,j)=>t-this.codes[i][j]).slice(this.restarted),this.error,this.protect&&!this.restarted))
    }
    if(this.left.length===1){
      this.done=true
      return {kind:'review',index:this.left[0]}
    }
    if(this.left.length===0 || this.taps.length===this.budget){
      this.done=true
      return {kind:'none'}
    }
    return {kind:'more',count:this.left.length}
  }
}

return {checkBook,possible,compatibleTimes,repairMarks,Contact}
})()

OB["surface"]=(()=>{
// Explicitly scoped. Read visible action labels only. Do not read values,
// selectors from remote scripts, editable content, forms or nested documents.
const selector='button,a[href],summary,[role="button"]'
const excluded='form,input,textarea,select,[contenteditable]:not([contenteditable="false"]),[inert],[hidden],[aria-hidden="true"],[aria-disabled="true"],[data-one-button-skip]'
const blocked=/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u

function accessibleName(el){
  const name=String(el.getAttribute('aria-label')||el.innerText||el.getAttribute('title')||'').trim().replace(/\s+/gu,' ')
  if(!name||name.length>100||blocked.test(name))return null
  return name
}

function inspectElement(el,doc){
  if(!el?.isConnected||typeof el.click!=='function'||el.ownerDocument!==doc||!el.matches(selector)||el.closest(excluded)||
     el.matches(':disabled,[disabled],[form],[download]')||el.isContentEditable||
     el.querySelector('input,textarea,select,[contenteditable],iframe,object,embed'))return null
  const win=doc.defaultView,tag=el.localName
  if(!['a','summary','button'].includes(tag)&&el.getAttribute('role')!=='button')return null
  if(el.checkVisibility&&!el.checkVisibility({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true}))return null
  const b=el.getBoundingClientRect()
  if(!(b.width>=5&&b.height>=5))return null
  const x=Math.floor(b.left+b.width/2),y=Math.floor(b.top+b.height/2)
  if(x<0||x>=win.innerWidth||y<0||y>=win.innerHeight)return null
  const hit=doc.elementFromPoint(x,y)
  if(!hit||hit.closest(selector)!==el)return null
  let href='',host=''
  if(tag==='a'){
    let link
    try{link=new URL(el.getAttribute('href'),el.baseURI)}catch{return null}
    if(!/^https?:$/.test(link.protocol)||link.username||link.password||!['','_self','_blank'].includes(el.target))return null
    href=link.href;host=link.host
  }
  const name=accessibleName(el)
  if(!name)return null
  const descriptor=[tag,name,href,el.target||'',el.getAttribute('role'),el.getAttribute('aria-expanded'),
    el.getAttribute('aria-pressed'),el.getAttribute('aria-checked'),el.getAttribute('title'),el.getAttribute('type'),
    tag==='summary'?el.parentElement?.open:null,b.left,b.top,b.width,b.height]
  return {element:el,name,host,x,y,frame:[b.left,b.top,b.width,b.height],signature:JSON.stringify(descriptor)}
}

function environment(doc){
  const w=doc.defaultView
  return JSON.stringify([doc.location.href,w.innerWidth,w.innerHeight,w.scrollX,w.scrollY,w.devicePixelRatio])
}

function capturePage(doc,limit=256){
  const rows=[],before=environment(doc)
  const list=doc.querySelectorAll(selector)
  const end=Math.min(4000,list.length)
  let i=0
  for(;i<end&&rows.length<limit;i++){
    const row=inspectElement(list[i],doc)
    if(row)rows.push(row)
  }
  rows.sort((a,b)=>a.y-b.y||a.x-b.x)
  if(environment(doc)!==before)return {rows:[],before,partial:true}
  return {rows,before,partial:i<list.length}
}

function clusters(rows){
  const spots=[]
  for(const row of rows) {
    let nearest=null,distance=42**2
    for(const group of spots){
      const d=(row.x-group.x)**2+(row.y-group.y)**2
      if(d<distance){nearest=group;distance=d}
    }
    if(nearest)nearest.items.push(row)
    else spots.push({x:row.x,y:row.y,items:[row]})
  }
  return spots
}

function sameView(doc,snapshot){
  return environment(doc)===snapshot.before
}

function sameDestination(doc,snapshot,row){
  if(doc.visibilityState!=='visible'||!doc.hasFocus()||!snapshot.rows.includes(row)||!sameView(doc,snapshot))return false
  const current=inspectElement(row.element,doc)
  return current!==null&&current.signature===row.signature&&current.element===row.element
}

function sections(rows){
  const n=Math.min(5,rows.length)
  if(!n)return []
  const count=Math.floor(rows.length/n),tail=rows.length%n
  const edge=i=>count*i+Math.min(i,tail)
  return Array.from({length:n},(_,i)=>rows.slice(edge(i),edge(i+1)))
}

return {inspectElement,capturePage,clusters,sameView,sameDestination,sections}
})()

OB["overlay"]=(()=>{
const {Contact}=OB["rings"]
const {capturePage,clusters,sameDestination,sameView,sections,inspectElement}=OB["surface"]

// Runs in a site's own explicitly installed script or the extension's
// isolated world. No host API, receives no messages and has no storage.
function connect(doc,book,css,release=()=>{}){
  const win=doc.defaultView
  if(!win||win.top!==win||!doc.body)return
  const root=doc.createElement('div')
  // A first-party page can expose its own open UI tree to accessibility
  // tooling. In an extension's isolated world, keep the document out.
  const embedded=doc.currentScript?.hasAttribute('data-ob-embedded')===true
  const shadow=root.attachShadow({mode:embedded?'open':'closed'})
  const make=(name,parent)=>{const el=doc.createElement(name);parent.append(el);return el}
  make('style',shadow).textContent=css
  const canvas=make('canvas',shadow),ctx=canvas.getContext('2d')
  canvas.setAttribute('aria-hidden','true')
  const bar=make('aside',shadow)
  bar.setAttribute('aria-label','One Button page controls')
  const head=make('header',bar),heading=make('strong',head),state=make('span',head)
  state.setAttribute('role','status')
  const note=make('p',bar),strip=make('section',bar)
  root.setAttribute('role','group')
  root.setAttribute('aria-label','One Button page controls')
  root.setAttribute('aria-keyshortcuts','Space Enter F13 1')
  doc.body.append(root)
  const abort=new AbortController()
  const now=()=>Math.floor(win.performance.now())
  const row=(text,fn,marker=null)=>({text,fn,marker})
  const listen=(el,name,fn)=>el.addEventListener(name,fn,{capture:true,signal:abort.signal})
  let phase='off',entries=[],focus=-1,started=0,turns=0,down=false,last=-10000
  let snapshot=null,spots=[],current=null,active=null,offset=0,stamp=0,previous=0,raf=0
  let speed=1600,slow=1,top=false,version=0,closed=false,buttons=[],locked=false
  function close(){
    if(closed)return
    closed=true
    abort.abort()
    win.cancelAnimationFrame(raf)
    snapshot=null;current=null;active=null;spots=[];entries=[];buttons=[]
    root.remove();release()
  }
  function alive(){
    if(closed)return false
    if(!root.isConnected||root.ownerDocument!==doc){close();return false}
    return true
  }
  if(win.getComputedStyle(root).position!=='fixed'||win.getComputedStyle(bar).pointerEvents!=='auto'){
    close();return
  }
  const rowHome=()=>row('Home',()=>home())
  const rowEnd=()=>row('Release switch',close)
  function seenWithoutBar(fn){
    const value=bar.hidden
    bar.hidden=true
    try{return fn()}finally{bar.hidden=value}
  }
  function plane(){
    const scale=Math.min(2,win.devicePixelRatio||1)
    const width=Math.round(win.innerWidth*scale),height=Math.round(win.innerHeight*scale)
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    ctx.setTransform(scale,0,0,scale,0,0)
    ctx.clearRect(0,0,win.innerWidth,win.innerHeight)
  }
  function loop(x,y,r,w,c){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()
  }
  function paint(t){
    plane()
    const mark=entries[focus]?.marker||active
    let up=top
    if(mark){
      const [x,y,w,h]=mark.frame
      for(const [weight,color] of [[7,'#101010'],[3,'#ffbd70']]){
        ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.strokeRect(x-3,y-3,w+6,h+6)
      }
      up=mark.y>win.innerHeight/2
    }
    bar.classList.toggle('top',up)
    if(phase!=='rings'&&phase!=='round')return
    const group=spots.slice(offset,offset+64)
    for(let i=0;i<group.length;i++){
      if(current&&!current.left.includes(i))continue
      const {x,y}=group[i]
      const distance=current?(current.codes[i][current.taps.length]-(t-stamp))/current.scale:1200
      const radius=7+11*Math.max(0,Math.min(1,distance/1200))
      loop(x,y,7,5,'#0c0c0c');loop(x,y,7,2,'white')
      loop(x,y,radius,5,'#0c0c0c');loop(x,y,radius,3,'#ffbf72')
      if(distance<=0)loop(x,y,3,6,'#ffbf72')
    }
  }
  function highlight(){
    for(let i=0;i<buttons.length;i++) {
      if(i===focus)buttons[i].setAttribute('aria-current','true')
      else buttons[i].removeAttribute('aria-current')
    }
    state.textContent=focus<0?'Space · Start scanning':'Space · '+entries[focus].text
    root.setAttribute('aria-label',['One Button page controls',heading.textContent,state.textContent,
      note.textContent,entries.map(r=>r.text).join(', ')].join('. '))
    paint(now())
    if(focus>=0){
      const b=buttons[focus].getBoundingClientRect(),v=bar.getBoundingClientRect()
      if(b.bottom>v.bottom||b.top<v.top)bar.scrollTop+=b.top-v.top-8
    }
  }
  function page(type,title,explanation,rows,options={}){
    const scan=focus>=0
    phase=type;version++
    current=null;active=options.mark??null
    entries=rows;turns=0;started=now()
    focus=scan?0:-1
    heading.textContent=title
    note.textContent=explanation
    bar.hidden=false;bar.scrollTop=0
    strip.replaceChildren()
    strip.style.setProperty('--n',String(Math.min(6,rows.length)))
    const rendered=version
    buttons=rows.map(r=>{
      const b=make('button',strip)
      b.type='button';b.textContent=r.text
      b.addEventListener('click',ev=>{
        if(!ev.isTrusted||rendered!==version||closed||locked)return
        focus=-1
        r.fn()
      })
      return b
    })
    highlight()
  }
  function halt(message){
    focus=-1;current=null
    home(message)
  }
  function home(msg='Choose visible controls or move down the page. Escape releases the switch.'){
    snapshot=null;spots=[];offset=0
    page('home','One Button · '+win.location.host,msg,[
      row('List controls',()=>read(false)),row('Choose by ring',()=>read(true)),
      row('Page down',()=>scroll(1)),row('Page up',()=>scroll(-1)),
      row('Pace and position',settings),rowEnd()
    ])
  }
  function scroll(side){
    const amount=Math.max(80,Math.floor((win.innerHeight-bar.offsetHeight)*.78))
    win.scrollBy({top:amount*side,behavior:'instant'})
    home('Page moved. Choose a control or scroll again.')
  }
  function settings(){
    page('settings','Pace and position','Timed rings are optional. Listing always works without motion.',[
      row('Slower · '+speed/1000+' s',()=>{speed=Math.min(12000,Math.round(speed*1.5));settings()}),
      row('Faster',()=>{speed=Math.max(800,Math.round(speed*2/3));settings()}),
      row('Rings · '+(slow===1?'standard':'slower'),()=>{slow=slow===1?2:1;settings()}),
      row(top?'Move to bottom':'Move to top',()=>{top=!top;settings()}),
      row('Rest',()=>halt('Resting. Press to resume.')),rowHome()
    ])
  }
  function read(rings){
    snapshot=seenWithoutBar(()=>capturePage(doc))
    if(!snapshot.rows.length){halt('No available buttons or links here. Try another part of the page.');return}
    spots=clusters(snapshot.rows);offset=0
    if(rings&&spots.length>1)ringsPage()
    else list(snapshot.rows)
  }
  function list(rows){
    const actions=sections(rows).map(part=>{
      if(part.length===1){
        const item=part[0]
        return row(item.name,()=>review(item),item)
      }
      const first=part[0].name.slice(0,18),last=part.at(-1).name.slice(0,18)
      return row(first+' … '+last+' ('+part.length+')',()=>list(part))
    })
    if(rows!==snapshot.rows)actions.push(row('All controls',()=>list(snapshot.rows)))
    const prefix=snapshot.partial?'Partial result. ':''
    page('list',rows.length+' visible choices',prefix+'Choose an item to inspect. Pressing a group opens a shorter list.',[...actions,rowHome()])
  }
  function ringsPage(){
    const n=Math.min(64,spots.length-offset)
    const actions=[]
    for(const [text,protect] of [['Allow one slip',true],['Quick',false]]) {
      if(n>=2)actions.push(row(text,()=>begin(new Contact(book,n,{protect,scale:slow}))))
    }
    if(n===1)actions.push(row('One marker',()=>list(spots[offset].items)))
    if(spots.length>64)actions.push(row('Next set',()=>{offset=offset+n<spots.length?offset+n:0;ringsPage()}))
    page('rings',n+' rings on this page','Watch one ring. Press each time it closes. Wait out a round to stop. Check the result before acting.',[
      ...actions,row('All controls',()=>list(snapshot.rows)),rowHome(),rowEnd()
    ])
  }
  function begin(contact){
    if(!snapshot||doc.visibilityState!=='visible'||!doc.hasFocus()){halt('Return to this page and choose again.');return}
    version++;phase='round';focus=-1;active=null
    current=contact;bar.hidden=true
    root.setAttribute('aria-label','One Button page controls. Press when the ring closes. Round '+(contact.taps.length+1))
    stamp=previous=now()
    paint(stamp)
  }
  function answer(contact,result){
    if(result.kind==='more'){begin(contact);return}
    focus=0
    if(result.kind==='review'){
      const group=spots[offset+result.index]
      if(group.items.length===1)review(group.items[0],contact,result.index)
      else list(group.items)
      return
    }
    if(result.kind==='none'&&!contact.protect){
      page('repair','No match','Allow one mistimed press and keep the measurements already made.',[
        row('Reuse presses',()=>answer(contact,contact.reconsider())),row('All controls',()=>list(snapshot.rows)),rowHome()
      ])
    }else halt('Nothing selected. Try the list or another pace.')
  }
  const valid=item=>snapshot&&seenWithoutBar(()=>sameDestination(doc,snapshot,item))
  function review(item,contact=null,proposed=null){
    if(!valid(item)){halt('The page or control changed. Scan again.');return}
    const rows=[row('Cancel',()=>home()),row('Activate',()=>apply(item))]
    if(contact&&!contact.protect)rows.push(row('Wrong ring',()=>answer(contact,contact.reconsider(proposed))))
    rows.push(row('All controls',()=>list(snapshot.rows)),rowHome(),rowEnd())
    const description=item.host?'Link to '+item.host+'. Destination and redirects depend on this site.':
      'This site controls the effect. Activation can change or send data.'
    page('review','Activate “'+item.name+'”?',description+' Check the outlined control.',rows,{mark:item})
  }
  function apply(item){
    if(locked||phase!=='review'||item!==active||!alive())return
    locked=true
    try{
      if(!valid(item)){halt('No request. The destination changed.');return}
      phase='submitted';version++
      // No stored action can be replayed by an event triggered by the page.
      snapshot=null;active=null;current=null
      item.element.click()
      if(alive())halt('Activation requested. Check the page before trying again.')
    }catch{if(alive())halt('Could not confirm the outcome. Check the page.')}
    finally{locked=false}
  }
  function press(t){
    if(locked||t-last<280||!alive())return
    last=t
    if(phase==='round'){
      if(t-previous>300){halt('Timing interrupted.');return}
      const c=current
      answer(c,c.press(t-stamp))
    }else if(focus<0){started=t;turns=0;focus=0;highlight()}
    else entries[focus].fn()
  }
  function editable(el){
    return el?.isContentEditable||el?.matches?.('input,textarea,select,[role="textbox"],[role="searchbox"],[role="combobox"]')
  }
  function keyboard(e){
    if(!e.isTrusted||!alive()||e.isComposing)return
    if(e.type==='keyup'&&[' ','F13','Enter','1'].includes(e.key))down=false
    if(e.key==='Escape'&&e.type==='keydown'){e.preventDefault();e.stopImmediatePropagation();close();return}
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||![' ','F13','Enter','1'].includes(e.key))return
    if(editable(doc.activeElement)||editable(e.target)){close();return}
    if(e.key==='Enter'&&shadow.activeElement?.matches(':focus-visible'))return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(e.type==='keyup')return
    if(e.repeat||down)return
    down=true
    press(now())
  }
  function frame(){
    if(!alive())return
    const t=now()
    if(phase==='round'){
      if(t-previous>300||t-stamp>current.limit)halt('Timed selection stopped. No request sent.')
      else {previous=t;paint(t)}
    }else if(focus>=0&&t-started>=speed+(focus===0?650:0)){
      started=t;focus=(focus+1)%entries.length
      if(focus===0&&++turns>=3)focus=-1
      highlight()
    }
    raf=win.requestAnimationFrame(frame)
  }
  function changed(){
    // Browser and nested scroll views can deliver no-op geometry events.
    // Check actual coordinates and referenced objects, including nested panes.
    if(closed||!snapshot||phase==='home'||phase==='settings')return
    if(!sameView(doc,snapshot)){
      halt('Window or scroll position changed. Choose again.')
      return
    }
    const unchanged=seenWithoutBar(()=>{
      const relevant=active?[active]:snapshot.rows
      return relevant.every(row=>inspectElement(row.element,doc)?.signature===row.signature)
    })
    if(!unchanged)halt('A control moved, changed or was covered. Choose again.')
  }
  listen(win,'keydown',keyboard)
  listen(win,'keyup',keyboard)
  listen(win,'blur',e=>{
    // Removing a focused tile also emits a captured blur. Only losing
    // the browser window itself is a signal to discard the snapshot.
    if(e.target!==win)return
    down=false
    halt('Page paused. No selection has been retained.')
  })
  listen(doc,'visibilitychange',()=>{if(doc.hidden){down=false;halt('Page paused. Press to start over.')}})
  listen(win,'resize',changed)
  listen(win,'scroll',e=>{if(e.target!==root&&e.target!==bar)changed()})
  listen(win,'pagehide',close)
  listen(win,'pointerdown',e=>{if(e.isTrusted&&!e.composedPath().includes(root))close()})
  home()
  raf=win.requestAnimationFrame(frame)
  return close
}

return {connect}
})()

const key=Symbol.for('one-button.page.v1')
if(typeof window[key]==='function'){window[key]();return}
const release=()=>{delete window[key]}
const drop=OB.overlay.connect(document,{"version":1,"spacing":440,"tolerance":160,"lead":1200,"tail":2400,"codes":[[0,7,0,7,0,0,0,0],[1,6,0,7,2,0,0,2],[2,5,0,7,0,0,2,1],[3,4,0,7,0,2,0,1],[4,3,0,7,2,0,0,0],[5,2,0,7,0,0,0,2],[6,1,0,7,0,2,1,0],[7,0,0,7,1,0,3,0],[0,7,1,6,0,2,2,0],[1,6,1,6,0,0,4,0],[2,5,1,6,2,2,0,0],[3,4,1,6,0,0,0,5],[4,3,1,6,0,1,3,0],[5,2,1,6,0,4,0,0],[6,1,1,6,4,0,0,0],[7,0,1,6,0,2,0,1],[0,7,2,5,2,0,0,0],[1,6,2,5,0,0,0,2],[2,5,2,5,1,0,2,0],[3,4,2,5,1,3,0,0],[4,3,2,5,0,0,0,7],[5,2,2,5,0,0,4,0],[6,1,2,5,0,0,2,3],[7,0,2,5,2,0,0,3],[0,7,3,4,0,2,0,2],[1,6,3,4,0,4,0,0],[2,5,3,4,4,0,0,0],[3,4,3,4,0,1,0,4],[4,3,3,4,0,1,2,1],[5,2,3,4,2,1,0,1],[6,1,3,4,0,3,3,0],[7,0,3,4,0,0,0,1],[0,7,4,3,0,0,3,0],[1,6,4,3,2,1,1,0],[2,5,4,3,0,0,0,2],[3,4,4,3,1,0,2,0],[4,3,4,3,2,0,0,3],[5,2,4,3,0,2,1,0],[6,1,4,3,0,0,0,4],[7,0,4,3,1,3,0,0],[0,7,5,2,0,2,0,0],[1,6,5,2,0,0,3,3],[2,5,5,2,2,1,0,1],[3,4,5,2,0,2,3,0],[4,3,5,2,0,2,0,3],[5,2,5,2,3,0,1,0],[6,1,5,2,1,0,3,0],[7,0,5,2,0,0,0,6],[0,7,6,1,1,0,2,0],[1,6,6,1,3,0,0,0],[2,5,6,1,0,0,0,4],[3,4,6,1,0,4,0,0],[4,3,6,1,0,0,5,0],[5,2,6,1,0,0,3,3],[6,1,6,1,0,1,0,1],[7,0,6,1,2,2,0,0],[0,7,7,0,2,0,0,2],[1,6,7,0,0,2,0,0],[2,5,7,0,3,0,2,0],[3,4,7,0,0,1,4,0],[4,3,7,0,0,0,1,2],[5,2,7,0,2,1,1,0],[6,1,7,0,0,4,1,0],[7,0,7,0,0,0,0,4]]},":host{all:initial!important;position:fixed!important;display:block!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;visibility:visible!important;opacity:1!important;color-scheme:dark!important}\n*{box-sizing:border-box;font:500 16px/1.35 -apple-system,BlinkMacSystemFont,\"Segoe UI\",sans-serif}\ncanvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}\naside{position:absolute;pointer-events:auto;bottom:12px;left:50%;transform:translateX(-50%);width:min(1160px,calc(100% - 24px));max-height:calc(100% - 24px);overflow:auto;border:2px solid #868686;color:white;background:#101010;border-radius:18px;padding:14px 16px}\naside.top{bottom:auto;top:12px}\n[hidden]{display:none!important}\nheader{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}\nstrong{font-size:18px;font-weight:650;overflow-wrap:anywhere}\nspan{color:#ffcd8f;font-size:14px;text-align:right}\np{margin:0 0 12px;color:#ddd;font-size:15px;overflow-wrap:anywhere}\nsection{display:grid;gap:6px;grid-template-columns:repeat(var(--n),minmax(0,1fr))}\nbutton{display:block;background:#292929;color:white;text-align:center;padding:10px 8px;min-height:50px;font-size:15px;font-weight:600;border-radius:10px;border:1px solid #505050;cursor:pointer;touch-action:manipulation;overflow-wrap:anywhere}\nbutton:hover{background:#3c3c3c}\nbutton[aria-current=true]{background:white;color:black;box-shadow:inset 0 0 0 3px #ffbd70}\nbutton:focus-visible{outline:3px solid #ffbd70;outline-offset:1px}\n@media(max-width:860px){section{grid-template-columns:repeat(min(3,var(--n)),minmax(0,1fr))}button{min-height:44px}}\n@media(max-width:520px){section{grid-template-columns:repeat(2,minmax(0,1fr))}aside{padding:12px}*{font-size:14px}header{flex-wrap:wrap}}\n",release)
if(drop)window[key]=drop
})()
