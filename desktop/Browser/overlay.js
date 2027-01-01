import {QuickMenu} from '../../protocol/quick-menu.js'
import {appendQuick} from '../../protocol/quick.js'
import {pageChoice} from './shortcut.js'
import {ToolBook,ToolSession} from '../../protocol/tool-session.js'
import {Contact} from '../Web/rings.js'
import {capturePage,clusters,sameDestination,sameView,sections,inspectElement} from './surface.js'

// Runs in a site's own explicitly installed script or the extension's
// isolated world. No host API, receives no messages and has no storage.
export function connect(doc,book,css,release=()=>{},script=doc.currentScript){
  const win=doc.defaultView
  const workspace=script?.hasAttribute('data-ob-desk')===true&&typeof win?.oneButtonSwitchApps==='function'
  if(!win||win.top!==win&&!workspace||!doc.body)return
  const root=doc.createElement('div')
  // A first-party page can expose its own open UI tree to accessibility
  // tooling. In an extension's isolated world, keep the document out.
  const embedded=script?.hasAttribute('data-ob-embedded')===true
  const desk=embedded&&script?.hasAttribute('data-ob-desk')===true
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
  const tools=new ToolBook()
  let quick=null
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
    tools.clear();quick=null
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
  const rowEnd=()=>workspace?row('Switch apps',()=>{halt('Paused. Press to resume.');win.oneButtonSwitchApps()}):row('Release switch',close)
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
    const members=entries[focus]?.members
    if(members?.length){
      for(const item of members){
        const [x,y,w,h]=item.frame
        ctx.strokeStyle='#121212';ctx.lineWidth=5;ctx.strokeRect(x-2,y-2,w+4,h+4)
        ctx.strokeStyle='#ffbd70';ctx.lineWidth=2.5;ctx.strokeRect(x-2,y-2,w+4,h+4)
      }
      up=members.filter(item=>item.y>win.innerHeight/2).length>members.length/2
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
    // Never reflect taught words into an attribute readable by the host site.
    if(embedded)root.setAttribute('aria-label',['One Button page controls',heading.textContent,state.textContent,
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
    strip.style.setProperty('--n',String(rows.length<=6||rows.length===7&&win.innerWidth>=1140?rows.length:Math.ceil(rows.length/2)))
    const rendered=version
    buttons=rows.map(r=>{
      const b=make('button',strip)
      b.type='button';b.textContent=r.text
      if(r.detail)make('small',b).textContent=r.detail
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
  function home(msg=workspace?'List controls to edit. Switch apps keeps both prints in this tab.':'Choose visible controls or move down the page. Escape releases the switch.'){
    snapshot=null;spots=[];offset=0
    page('home',desk?'One Button · Switch controls':'One Button · '+win.location.host,(quick!==null?'Quick choice on. ':'')+msg,[
      row('List controls',()=>read(false)),row('My tools',openTools),row('Choose by ring',()=>read(true)),
      row('Page down',()=>scroll(1)),row('Page up',()=>scroll(-1)),
      row('Pace and learning',settings),rowEnd()
    ])
  }
  function openTools(){
    snapshot=seenWithoutBar(()=>capturePage(doc))
    const observed=snapshot
    const session=new ToolSession(snapshot.rows.map(r=>r.name),{book:tools,partial:snapshot.partial})
    function render(f){
      if(f.effect){
        if(f.effect.kind==='inspectControl')review(observed.rows[f.effect.index])
        else home()
        return
      }
      const actions=f.items.map(item=>{
        const control=observed.rows[item.control]
        return {...row(item.title,()=>{
          if(observed!==snapshot||!sameView(doc,observed)){
            halt('The page changed. Open My tools again.');return
          }
          // Recheck what was demonstrated before accepting an example. A
          // later activation will require two further host identity checks.
          if(['yes','no','keep'].includes(item.id)){
            const index=item.control
            if(!observed.rows[index]||!valid(observed.rows[index])){
              halt('Control changed. No example kept. Open My tools again.');return
            }
          }
          try{render(session.choose(item.id,f.serial))}
          catch{halt('Could not read these tools. Choose again.')}
        },control),detail:item.detail,members:item.members?.map(i=>observed.rows[i])}
      })
      const note=[f.proposed,f.note,f.key==='tools'?'Release switch clears these lessons.':''].filter(Boolean).join(' · ')
      page('tools',f.title,note,actions)
    }
    render(session.state)
  }
  function scroll(side){
    const amount=Math.max(80,Math.floor((win.innerHeight-bar.offsetHeight)*.78))
    win.scrollBy({top:amount*side,behavior:'instant'})
    home('Page moved. Choose a control or scroll again.')
  }
  function preferences(){
    const menu=new QuickMenu(quick)
    function render(frame){
      quick=frame.quick
      if(frame.effect){
        halt(quick===null?'Quick choice is off.':'Quick choice on for this connection. Use List controls.');return
      }
      const choices=frame.items.map(item=>({...row(item.title,()=>{
        try{render(menu.choose(item.id,frame.serial))}
        catch{halt('Open Quick choice again.')}
      }),detail:item.detail}))
      page('settings',frame.title,[frame.proposed,frame.note].filter(Boolean).join(' · '),choices)
    }
    render(menu.state)
  }
  function settings(){
    page('settings','Pace and learning','Adjust scanning and position. Quick choice is optional.',[
      row(quick===null?'Quick choice':'Quick choice · on',preferences),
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
      return {...row(first+' … '+last+' ('+part.length+')',()=>list(part)),members:part}
    })
    if(rows!==snapshot.rows)actions.push(row('All controls',()=>list(snapshot.rows)))
    else if(quick!==null){
      const hint=pageChoice(quick,rows.map(r=>r.name),speed)
      if(hint){
        const item=rows[hint.index]
        actions.splice(hint.slot,0,{...row('Quick · '+item.name,()=>review(item,null,null,hint),item),detail:hint.reason})
      }
    }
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
  function review(item,contact=null,proposed=null,hint=null){
    if(!valid(item)){halt('The page or control changed. Scan again.');return}
    const rows=[row('Cancel',()=>home()),row('Activate',()=>apply(item))]
    if(contact&&!contact.protect)rows.push(row('Wrong ring',()=>answer(contact,contact.reconsider(proposed))))
    rows.push(row('All controls',()=>list(snapshot.rows)),rowHome(),rowEnd())
    const description=desk?(item.element.id==='save'?'Request a local SVG containing both prints.':'Change this local artwork. You can undo edits.'):
      item.host?'Link to '+item.host+'. Destination and redirects depend on this site.':
      'This site controls the effect. Activation can change or send data.'
    const learning=quick!==null?' Quick choice keeps words from approved actions.':''
    page('review','Activate “'+item.name+'”?',description+' Check the outlined control.'+learning+
      (hint?' Suggestion from earlier choices. '+hint.reason:''),rows,{mark:item})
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
      if(alive()){
        if(quick!==null)quick=appendQuick(quick,item.name)
        halt('Activation requested. Check the page before trying again.')
      }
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
    if(e.key==='Escape'&&e.type==='keydown'){e.preventDefault();e.stopImmediatePropagation();if(workspace)halt('Paused. Press to resume.');else close();return}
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
  if(desk){
    // A first-party demo lets a direct visitor test the exact same review
    // and teaching flow. Never intercept clicks on extension host sites.
    listen(win,'click',event=>{
      if(!event.isTrusted||locked||!alive()||event.composedPath().includes(root))return
      const button=event.target?.closest?.('button')
      if(!button||button.hasAttribute('data-one-button-skip'))return
      event.preventDefault();event.stopImmediatePropagation()
      focus=-1
      snapshot=seenWithoutBar(()=>capturePage(doc))
      const item=snapshot.rows.find(r=>r.element===button)
      if(!item){halt('Choose a visible control.');return}
      review(item)
    })
  }else listen(win,'pointerdown',e=>{if(e.isTrusted&&!e.composedPath().includes(root))close()})
  home()
  raf=win.requestAnimationFrame(frame)
  return close
}
