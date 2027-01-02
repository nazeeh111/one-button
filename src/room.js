import {Shelf,programs} from './shelf.js'
import {SwitchScan} from './scan.js'

// No external program, file or URL can be supplied. An app may signal
// ready, ask to return to the chooser, or report a loading error.
// There is deliberately no message from the parent into an application.
export const ready='one-button:ready:1'
export const park='one-button:park:1'
export const failed='one-button:failed:1'

function bootstrap(attribute){
  const flag=attribute?'document.documentElement.setAttribute("data-'+attribute+'","");':''
  // Build script delimiters in two pieces to keep the outer file inert.
  return '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; font-src data:; media-src data: blob:; form-action \'none\'; base-uri \'none\'">'+
    '<script>(()=>{'+flag+
    'const send=type=>parent.postMessage(type,"*");'+
    'let error=false;'+
    'addEventListener("error",()=>{error=true;send("'+failed+'")});'+
    'addEventListener("DOMContentLoaded",()=>{if(!error)send("'+ready+'")},{once:true});'+
    'window.oneButtonSwitchApps=()=>send("'+park+'");'+
    'addEventListener("click",e=>{const a=e.target?.closest?.("a[href]");if(a&&!a.hasAttribute("download")){e.preventDefault();e.stopImmediatePropagation();window.oneButtonSwitchApps()}},true);'+
    '})();<'+'/script>'
}
export function packagedHTML(code,key){
  if(!Object.hasOwn(programs,key))throw Error('Unknown app')
  const [,,file,attribute]=programs[key]
  const html=code[file]
  if(typeof html!=='string'||!/<head\s*>/i.test(html))throw Error('Missing app')
  return html.replace(/<head\s*>/i,matched=>matched+bootstrap(attribute))
}
export function mount(){
  const by=id=>document.getElementById(id)
  const shelf=new Shelf(),scan=new SwitchScan(shelf.prefs),now=()=>Math.floor(performance.now())
  const cards=by('choices'),pane=by('room'),landing=by('landing'),hint=by('hint'),status=by('status')
  const frames=new Map()
  const code=JSON.parse(by('apps').textContent)
  const art=by('art'),caption=by('caption'),about=by('about')
  let current=null,buttons=[],held=false,frame=0,rendered=0,waiting=null,gate=-1
  const cancelFrame=()=>{if(frame)cancelAnimationFrame(frame);frame=0}
  function show(i){
    const entry=shelf.items[i]
    if(!entry)return
    const id=entry.id
    const scene=Object.hasOwn(programs,id)?id:id==='stories'?'ink':'tools'
    const display=['ink','name'].includes(scene)?'ink':scene==='eleven'?'eleven':scene==='practice'?'practice':
      scene==='recut'||scene==='studio'||scene==='workshop'?'studio':scene==='words'?'words':'tools'
    for(const child of art.children)child.hidden=child.id!=='art-'+display
    caption.textContent=entry.title
    about.textContent=entry.detail
  }
  function highlight(){
    const live=scan.running
    buttons.forEach((b,i)=>{
      const selected=live&&i===scan.index
      if(selected)b.setAttribute('aria-current','true')
      else b.removeAttribute('aria-current')
    })
    if(live){
      show(scan.index)
      const b=buttons[scan.index]
      status.textContent='Press for '+shelf.items[scan.index].title
      b.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
    }else status.textContent='Press Space to start scanning'
  }
  function loop(){
    frame=0
    if(!scan.running||current)return
    if(scan.tick(now()))highlight()
    if(scan.running)frame=requestAnimationFrame(loop)
  }
  function pause(){
    held=false
    scan.pause('rest')
    cancelFrame()
    if(!current)highlight()
  }
  function render(){
    const state=shelf.state
    rendered=state.serial
    const saved=rendered
    scan.prefs=shelf.prefs
    if(scan.running)scan.open(state.items.length,now(),state.review)
    by('title').textContent=state.title
    by('note').textContent=state.note
    by('pace').textContent='Menu pace · '+state.pace
    cards.replaceChildren()
    buttons=state.items.map((v,i)=>{
      const b=document.createElement('button')
      b.type='button'
      const title=document.createElement('strong')
      title.textContent=v.title
      const text=document.createElement('span')
      text.textContent=state.recent.includes(v.id)?'Open now':v.id==='close'?'Discard':v.id==='back'?'←':'→'
      if(['pace','slower','faster','bounce'].includes(v.id))text.textContent=v.detail
      if(v.detail==='Current')text.textContent='Current'
      b.append(title,text)
      b.setAttribute('aria-label',v.title+(v.detail?' · '+v.detail:''))
      const preview=()=>{if(!scan.running&&!current&&saved===rendered)show(i)}
      b.addEventListener('focus',preview)
      b.addEventListener('pointerenter',preview)
      b.addEventListener('click',event=>{
        if(!event.isTrusted||saved!==rendered||current||now()<gate)return
        scan.pause('ready');cancelFrame()
        pick(v.id,saved)
      })
      cards.append(b)
      return b
    })
    show(state.key==='home'?2:0)
    highlight()
  }
  function retire(key){
    const windowFrame=frames.get(key)
    if(!windowFrame)return false
    frames.delete(key)
    windowFrame.remove()
    return true
  }
  function inApp(record){
    clearTimeout(waiting)
    waiting=null
    record.ready=true
    landing.hidden=true
    by('dock').hidden=false
    by('current').textContent=programs[record.key][0]
    pane.hidden=false
    hint.hidden=true
    record.element.hidden=false
    record.element.inert=false
    record.element.focus({preventScroll:true})
    record.element.contentWindow?.focus()
  }
  function returnToShelf(record,ok,notice=''){
    if(record!==current)return
    clearTimeout(waiting)
    waiting=null
    record.element.inert=true
    record.element.hidden=true
    if(!ok&&!record.ready)retire(record.key)
    current=null
    gate=now()+shelf.prefs.guard
    held=false
    scan.pause('ready')
    pane.hidden=true;hint.hidden=true
    by('dock').hidden=true
    landing.hidden=false
    landing.focus({preventScroll:true})
    shelf.resume(record.serial,ok||record.ready)
    render()
    status.textContent='Press Space to start scanning'
    if(notice)by('note').textContent=notice
  }
  function open(key,serial){
    const existing=frames.get(key)
    const element=existing||document.createElement('iframe')
    const record={serial,key,element,ready:!!existing}
    current=record
    pane.hidden=false
    gate=now()+shelf.prefs.guard
    if(existing){inApp(record);return}
    hint.hidden=false
    hint.textContent='Opening '+programs[key][0]+'. Press again to cancel.'
    element.title=programs[key][0]
    element.setAttribute('sandbox','allow-scripts allow-downloads')
    element.setAttribute('referrerpolicy','no-referrer')
    element.inert=true
    try{
      element.srcdoc=packagedHTML(code,key)
      frames.set(key,element)
      pane.append(element)
    }catch{returnToShelf(record,false);return}
    waiting=setTimeout(()=>{if(current===record&&!record.ready)returnToShelf(record,false)},30000)
  }
  function pick(id,serial){
    if(serial!==rendered||current)return
    const result=shelf.choose(id,serial)
    if(!result.effect){render();return}
    const {kind,key}=result.effect
    scan.pause('ready')
    held=false
    cancelFrame()
    if(kind==='open'){open(key,result.serial);return}
    const ok=kind==='rest'||kind==='remove'&&retire(key)
    shelf.resume(result.serial,ok)
    render()
  }
  // A second, outer way out remains available even if an app loses focus
  // or another control covers its internal return action. Returning keeps
  // the same private frame and never approves a pending choice.
  by('return').addEventListener('click',event=>{
    if(event.isTrusted&&current?.ready&&now()>=gate)returnToShelf(current,true)
  })
  window.addEventListener('message',e=>{
    const active=current
    if(!active||e.source!==active.element.contentWindow||e.origin!=='null')return
    if(e.data===ready&&!active.ready)inApp(active)
    else if(e.data===park&&active.ready)returnToShelf(active,true)
    else if(e.data===failed)returnToShelf(active,false,'This app reported a problem. Your other apps remain available.')
  })
  const keys=[' ','Enter','F13','1']
  window.addEventListener('keydown',event=>{
    if(event.altKey||event.metaKey||event.ctrlKey||event.isComposing)return
    if(event.key==='Escape'){pause();return}
    if(!keys.includes(event.key))return
    if(event.key==='Enter'&&event.target?.localName==='button'&&event.target.matches(':focus-visible'))return
    event.preventDefault()
    if(event.repeat||held||now()<gate||document.hidden)return
    held=true
    if(current){
      if(!current.ready)returnToShelf(current,false,'Opening canceled.')
      else if(event.target===by('return'))returnToShelf(current,true)
      else current.element.contentWindow?.focus()
      return
    }
    const pulse=scan.pulse(now(),buttons.length,{clarifying:shelf.state.review})
    if(pulse.type==='start'){
      highlight()
      if(!frame)frame=requestAnimationFrame(loop)
    }else if(pulse.type==='pick')pick(shelf.items[pulse.index].id,rendered)
  },true)
  window.addEventListener('keyup',event=>{if(keys.includes(event.key))held=false},true)
  window.addEventListener('blur',pause)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  window.addEventListener('pagehide',pause)
  render()
  if(location.protocol==='https:'&&location.hostname==='nazeeh111.github.io'&&location.pathname==='/one-button/start.html'){
    const link=document.createElement('link')
    link.rel='manifest';link.href='./manifest.webmanifest';document.head.append(link)
    navigator.serviceWorker?.register('./sw.js').catch(()=>{})
  }
}
