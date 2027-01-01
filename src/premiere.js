import {screening} from './short.js'
import {secondsOf,detail,atTime,clockText} from './domain.js'
import {makeRenderer} from './render.js'
import {surface} from './export.js'
import {SwitchScan} from './scan.js'
import {defaults,settings} from './book.js'

function element(tag,cls,text){
  const el=document.createElement(tag)
  if(cls)el.className=cls
  if(text!==undefined)el.textContent=text
  return el
}
export function premiere(clickAnywhere,openStudio){
  const prefs=defaults(),scan=new SwitchScan(prefs),timing=settings.step
  // The film offers illustrated choices. Leave extra time to see both.
  prefs.step=2200
  const controller=new AbortController()
  const on=(target,type,fn)=>target.addEventListener(type,fn,{capture:true,signal:controller.signal})
  const workspace=document.getElementById('workspace')
  workspace.hidden=true
  document.title='The Eleventh Shot · One Button'
  const root=element('main','screening'),shell=element('div','house')
  const header=element('header','house-head')
  const brand=workspace.querySelector('.brand').cloneNode(true)
  const format=element('span','format','Interactive short · 38 s · Silent')
  header.append(brand,format)
  const stage=element('div','house-stage'),canvas=surface(1280,720)
  canvas.className='screening-art'
  canvas.setAttribute('role','img')
  const painter=makeRenderer(canvas,surface)
  const overlay=element('div','house-text'),title=element('h1',''),body=element('p','')
  title.tabIndex=-1
  overlay.append(title,body)
  const sub=element('p','subtitle')
  const choice=element('div','house-choice')
  const rail=element('div','house-rail')
  rail.setAttribute('aria-hidden','true')
  const spots=Array.from({length:12},(_,i)=>element('span','',String(i+1)))
  rail.append(...spots)
  const controls=element('div','house-actions')
  const help=element('div','house-help')
  const pulse=element('button','house-pulse')
  const paceText=element('span','pace')
  help.append(pulse,paceText)
  stage.append(canvas,overlay,sub,choice,rail)
  shell.append(header,stage,controls,help)
  root.append(shell)
  document.body.prepend(root)
  const live=document.getElementById('live')
  let state='title',result=null,buttons=[],active=-1,frame=0,last=null
  let time=0,limit=0,origin=0,keyboard=false,down=null
  const cuts={whale:screening('whale'),moth:screening('moth')}
  // Keep the same text in editable clips and draw it as responsive type here.
  const artwork=cut=>({...cut.project,clips:cut.project.clips.map(c=>({...c,caption:''}))})
  const art={whale:artwork(cuts.whale),moth:artwork(cuts.moth)}
  const length=secondsOf(cuts.whale.project)
  const breakAt=cuts.whale.project.clips.slice(0,7).reduce((t,c)=>t+c.seconds,0)
  const photo=(character,i)=>{
    const pic=surface(720,405)
    makeRenderer(pic,surface).frame(art[character].clips[i],.45)
    pic.setAttribute('aria-hidden','true')
    return pic
  }
  const portraits={whale:photo('whale',10),moth:photo('moth',11)}
  let pulseKey=clickAnywhere?'Click':'Space'
  function status(text){
    live.textContent=text
    root.setAttribute('aria-label',text)
  }
  function stopScan(){
    if(active>=0)buttons[active]?.removeAttribute('data-lit')
    active=-1
    scan.pause('rest')
    pulse.textContent=pulseKey+' · Start scanning'
    if(state!=='playing')paceText.textContent=state==='finish'?'Your cut stays in this tab. Open the studio to export it.':'One press starts. Press again on your choice.'
  }
  function highlight(){
    if(active>=0)buttons[active]?.removeAttribute('data-lit')
    if(!scan.running){stopScan();return}
    active=scan.index
    const el=buttons[active]
    el.setAttribute('data-lit','true')
    pulse.textContent=pulseKey+' · '+el.getAttribute('aria-label')
    const upcoming=buttons[(active+1)%buttons.length]
    paceText.textContent='Next · '+upcoming.getAttribute('aria-label')
    el.style.setProperty('--remaining','1')
    status(el.getAttribute('aria-label')+' · '+(active+1)+' of '+buttons.length)
    const box=el.getBoundingClientRect()
    if(box.top<1||box.bottom>window.innerHeight-1)el.scrollIntoView({block:'nearest'})
  }
  function render(now){
    frame=0
    if(state==='playing'){
      if(last===null)last=now
      time=Math.min(limit,time+Math.max(0,now-last)/1000)
      last=now
      if(time>=limit){
        if(limit===breakAt)ask()
        else finish()
        return
      }
      showFrame()
    }else if(scan.running){
      if(scan.tick(now))highlight()
      if(active>=0)buttons[active].style.setProperty('--remaining',String(1-scan.progress(now)))
    }
    if(state==='playing'||scan.running)frame=requestAnimationFrame(render)
  }
  function displayMarks(i){
    const max=result?12:7
    spots.forEach((spot,j)=>{
      spot.className=(j<max&&(result||cuts.whale).marks[j]?'gold ':'')+(i===j?'here':'')
      spot.textContent=j>=max?'?':String(j+1)
    })
  }
  function showFrame(){
    const cut=result||cuts.whale
    const {clip,i}=atTime(cut.project,time)
    const f=Math.floor(time*24)
    if(f!==origin){
      painter.film(art[cut.ending],time)
      origin=f
    }
    if(canvas.dataset.shot!==String(i)){
      canvas.dataset.shot=String(i)
      const label='Shot '+(i+1)+' · '+detail(clip)
      canvas.setAttribute('aria-label',label)
      sub.textContent=clip.caption
      sub.hidden=!clip.caption
      displayMarks(i)
      status(label)
    }
    paceText.textContent=clockText(time)+' / '+clockText(length)
  }
  function control(label,action,pic=null,aside=''){
    const b=element('button','house-btn')
    b.type='button'
    if(pic){
      const description=element('div','picture-label')
      description.append(element('span','',label),element('small','',aside))
      b.append(pic,description)
      choice.append(b)
    }else {b.textContent=label;controls.append(b)}
    b.setAttribute('aria-label',label+(aside?' · '+aside:''))
    b.onclick=()=>{stopScan();action()}
    buttons.push(b)
    return b
  }
  function setPage(name,headline,line){
    cancelAnimationFrame(frame)
    frame=0;last=null
    stopScan()
    state=name
    root.dataset.scene=state
    title.textContent=headline
    body.textContent=line
    body.hidden=!line
    buttons=[]
    choice.replaceChildren()
    controls.replaceChildren()
    canvas.hidden=false
    sub.hidden=true
    rail.hidden=name==='title'
    overlay.hidden=!headline
    choice.hidden=name!=='choice'
    pulse.hidden=false
    paceText.textContent='One press starts. Press again on your choice.'
    if(keyboard)title.focus({preventScroll:true})
    status(headline+'. '+line)
  }
  function pace(){
    const value=prefs.step
    control('Pace · '+value/1000+' s',()=>{
      prefs.step=timing[(timing.indexOf(value)+1)%timing.length]
      ;({title:poster,choice:ask,finish,paused:pause})[state]()
      status('Pace · '+prefs.step/1000+' seconds')
    })
    if(typeof globalThis.oneButtonSwitchApps==='function')control('Switch apps',()=>{stopScan();globalThis.oneButtonSwitchApps()})
  }
  function poster(){
    result=null
    setPage('title','The Eleventh Shot','A moth carries the last light of day. You decide where it lands.')
    const hero=art.whale.clips[10]
    painter.frame(hero,.47)
    canvas.setAttribute('aria-label','A whale floats in the sky above a lighthouse at sunset.')
    control('Start the film',()=>play(0,breakAt))
    control('Go to the choice',ask)
    pace()
  }
  function play(start,end){
    setPage('playing','','')
    time=start;limit=end;origin=-1
    canvas.removeAttribute('data-shot')
    showFrame()
    pulse.textContent=pulseKey+' · Pause'
    frame=requestAnimationFrame(render)
    if(stage.getBoundingClientRect().top<0)stage.scrollIntoView({block:'start'})
  }
  function pause(){
    setPage('paused','Paused','Shot '+(atTime((result||cuts.whale).project,time).i+1)+' of 12')
    control('Resume film',()=>play(time,limit))
    control('Go to the choice',ask)
    control('Start over',poster)
    pace()
  }
  function ask(){
    result=null
    setPage('choice','Who gets the last light?','It appeared in shots 2, 4 and 7. One choice will teach the film how to continue.')
    displayMarks(-1)
    canvas.hidden=true
    const direct=character=>{result=cuts[character];play(breakAt,length)}
    control('The whale',()=>direct('whale'),portraits.whale,'Shot 11')
    control('The moth',()=>direct('moth'),portraits.moth,'Shot 12')
    control('Replay the opening',()=>play(0,breakAt))
    pace()
  }
  function finish(){
    const lines=result.marks.map((active,i)=>active?i+1:0).filter(Boolean)
    setPage('finish','Your cut','You taught a '+result.word.rhythm.length+'-shot rhythm. The light appears in shots '+lines.slice(0,-1).join(', ')+' and '+lines.at(-1)+'.')
    painter.frame(art[result.ending].clips[result.ending==='whale'?10:11],.48)
    canvas.setAttribute('aria-label','The '+result.ending+' carries the last light.')
    displayMarks(-1)
    control('Edit my film',()=>{
      cancelAnimationFrame(frame)
      controller.abort()
      painter.clear()
      root.remove()
      workspace.hidden=false
      live.textContent=''
      document.title='One Button · Film studio'
      openStudio(result.ending,prefs.step,clickAnywhere)
    })
    control('Choose again',ask)
    control('Play my cut',()=>play(0,length))
    pace()
    paceText.textContent='Your cut stays in this tab. Open the studio to export it.'
  }
  function press(){
    if(document.hidden)return
    keyboard=false
    const now=performance.now()
    if(state==='playing'){
      if(now-scan.last>=prefs.guard){scan.last=now;pause()}
      return
    }
    const event=scan.pulse(now,buttons.length)
    if(event.type==='start'){
      highlight()
      if(!frame)frame=requestAnimationFrame(render)
    }else if(event.type==='pick')buttons[event.index].onclick()
  }
  pulse.onclick=press
  on(document,'keydown',e=>{
    if(e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return
    if(e.key==='Tab'){stopScan();keyboard=true;return}
    if(e.key==='Escape'){
      e.preventDefault()
      if(state==='playing')pause()
      else{clickAnywhere=false;pulseKey='Space';stopScan()}
      return
    }
    if(![' ','Enter','1','F13'].includes(e.key))return
    if(keyboard&&e.target instanceof HTMLButtonElement&&[' ','Enter'].includes(e.key))return
    e.preventDefault()
    if(e.repeat||e.code&&e.code===down)return
    down=e.code
    press()
  })
  on(document,'keyup',e=>{if(e.code===down)down=null})
  on(document,'pointerdown',()=>{keyboard=false})
  on(root,'click',e=>{
    if(!keyboard&&clickAnywhere){
      e.stopImmediatePropagation();e.preventDefault();press()
    }else if(state==='playing'&&e.target!==pulse)press()
  })
  const lost=()=>{
    down=null
    if(state==='playing')pause()
    else stopScan()
  }
  // Capturing blur here would mistake a removed, previously focused button
  // for the window losing focus during setPage, interrupting its own cut.
  window.addEventListener('blur',lost,{signal:controller.signal})
  on(document,'visibilitychange',()=>{if(document.hidden)lost()})
  poster()
}
