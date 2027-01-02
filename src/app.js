import {inStudio} from '../recut/mount-cut.js'
import {filmQuestions} from './pair-menu.js'
import {premiere} from './premiere.js'
import {firstLight,opening,editScreening} from './short.js'
import { batchProposal } from '../protocol/timeline.js'
import { parsePacket } from '../protocol/review.js'
import { demoSources } from './desk.js'
import { projectFiles } from './parcel.js'
import { Book, parseImport, settings, maxLibraryBytes } from './book.js'
import { paceCards, proposePace } from './pace.js'
import { Editor } from './editor.js'
import { View, $ } from './view.js'
import { SwitchScan } from './scan.js'
import { detail, atTime, secondsOf, clockText, clamp } from './domain.js'
import { makeRenderer } from './render.js'
import { rehearsal, replayFrame } from './replay.js'
import { lineFilm } from './line.js'
import {startBoard} from './keyboard.js'
import { surface, makeFile, download, video } from './export.js'

function getStorage(){
  try{return window.localStorage}catch{return null}
}
function voice(){
  return window.speechSynthesis?.getVoices().filter(v=>v.localService).sort((a,b)=>Number(b.lang.startsWith('en'))-Number(a.lang.startsWith('en')))[0]
}
function speak(text){
  const local=voice()
  if(!local)return false
  window.speechSynthesis.cancel()
  const line=new SpeechSynthesisUtterance(text)
  line.voice=local
  line.lang=local.lang
  window.speechSynthesis.speak(line)
  return true
}
let audio=null
function tickSound() {
  try{
    audio??=new AudioContext()
    if(audio.state==='suspended')audio.resume().catch(()=>{})
    const signal=audio.createBuffer(1,Math.ceil(audio.sampleRate*.026),audio.sampleRate)
    const d=signal.getChannelData(0)
    for(let i=0;i<d.length;i++)d[i]=.075*(2*Math.random()-1)*(1-i/d.length)**4
    const sound=audio.createBufferSource()
    sound.buffer=signal
    sound.connect(audio.destination)
    sound.start()
  }catch{}
}
export function mount(cut=null){
  const q=new URLSearchParams(location.search)
  if(!cut&&(document.documentElement.hasAttribute('data-premiere')||q.has('trial')&&q.has('screening'))){
    premiere(q.get('switch')==='click',(ending,step,click)=>mount({ending,step,click}))
    return
  }
  const workspace=typeof globalThis.oneButtonSwitchApps==='function'
  const trial=workspace||!!cut||q.has('trial')
  const book=new Book(trial?null:getStorage())
  book.trial=trial
  if(cut){
    editScreening(book,cut.ending)
    book.prefs.step=cut.step
    book.prefs.click=cut.click
  }else if(q.get('switch')==='click')book.prefs.click=true
  const scan=new SwitchScan(book.prefs)
  let childActive=false,childBook=null
  const editor=new Editor(book,effect)
  if(workspace)editor.switchApps=()=>{rest('ready');globalThis.oneButtonSwitchApps()}
  const view=new View(editor,scan,control)
  const screen=$('cinema'),canvas=$('movie'),out=makeRenderer(canvas,surface)
  let keyboard=false, showing=null, raf=0, lastKey=null, scanRaf=0, saving=false
  const active=()=>!document.hidden
  function onError(err){
    console.error(err)
    if(showing)closeScreen(false)
    if(view.v?.desk){editor.go('desk-error',{note:err?.message||String(err)});refresh();return}
    editor.go('error',{note:err?.message||String(err)})
    refresh()
  }
  function highlight(){
    view.switchDisplay()
    if(scan.running){
      const target=view.v.items[scan.index]
      if(book.prefs.cues)tickSound()
      if(book.prefs.read)speak(target.label)
    }else if(book.prefs.read)window.speechSynthesis?.cancel()
  }
  function animateScan(now){
    scanRaf=0
    if(!scan.running||showing)return
    if(scan.tick(now))highlight()
    if(scan.running){
      if(!book.prefs.still)view.active?.style.setProperty('--remaining',String(1-scan.progress(now)))
      scanRaf=requestAnimationFrame(animateScan)
    }
  }
  function schedule(){
    if(!scanRaf&&scan.running&&!showing)scanRaf=requestAnimationFrame(animateScan)
  }
  function refresh({focus=false}={}){
    if(showing)return
    view.render()
    if(scan.running){
      scan.open(view.targets.length,performance.now(),!!view.v.clarifying)
      highlight()
      schedule()
    }else if(focus&&keyboard)$('menu-title').focus({preventScroll:true})
  }
  function rest(reason='rest'){
    scan.pause(reason)
    window.speechSynthesis?.cancel()
    if(!showing)highlight()
  }
  function pulse(time=performance.now(),repeat=false){
    if(childActive||!active()||saving||repeat)return
    keyboard=false
    if(showing){
      if(time-scan.last>=book.prefs.guard){
        scan.last=time
        if(showing.type==='pace')pacePress(time)
        else closeScreen(true)
      }
      return
    }
    const pick=scan.pulse(time,view.targets.length,{repeat,clarifying:!!view.v.clarifying})
    if(pick.type==='ignored')return
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
    if(pick.type==='start'){highlight();schedule();return}
    if(pick.type==='clarify'){editor.clarify(view.v,pick.previous,pick.index);refresh();return}
    act(pick.index)
  }
  function act(i){
    const option=view.v.items[i]
    if(!option)return
    editor.flash=''
    try{option.run();refresh({focus:true})}catch(err){onError(err)}
  }
  function control(action,arg){
    try{
      if(showing){
        if(action==='stop')closeScreen(true)
        return
      }
      if(action==='pulse'){pulse();return}
      if(action==='rest'){
        if(scan.running)rest()
        else if(editor.stack.some(r=>r.id==='board')){editor.go('pref',{key:'step'});refresh()}
        else{ editor.show('settings');refresh() }
        return
      }
      if(scan.running)rest('ready')
      if(action==='choose'){act(arg);return}
      if(editor.stack.some(r=>r.id==='board')){
        if(action==='settings')editor.go('pref',{key:'step'})
        else if(action==='home')editor.back()
        refresh()
        return
      }
      if(['desk-busy','edit-busy'].includes(editor.route.id)){
        deskTask++
        editor.desk.generation++
      }
      if(action==='visit') {book.visit(arg);editor.home()}
      else if(action==='visit-shot')editor.select(arg)
      else if(action==='undo'||action==='redo')editor.undo(action==='redo')
      else if(action==='message') {
        if(book.kind==='message')editor.home()
        else editor.openMessage()
      }else if(action==='film'){
        if(book.kind==='film')editor.home()
        else {
          const index=book.s.projects.findIndex(p=>p.kind==='film')
          if(index<0)book.create('film')
          else book.visit(index)
          editor.home()
        }
      }else if(action==='add'){
        if(book.kind==='film')editor.show('ideas-add',{append:true,batch:0})
        else {editor.show('timeline');editor.run('blank')}
      }else if(action==='watch'||action==='show'){
        const {clip,kind}=view.v
        effect(action==='show'?'show':clip?'clip':'play',{clip:clip||book.clip,kind:kind||book.kind})
      }else if(action==='pad'){
        editor.home()
        startBoard(editor)
      }else if(action==='demo')effect('demo')
      else if(action==='home')editor.home()
      else editor.show(action)
      refresh({focus:true})
      if(window.innerWidth<=900&&!showing) {
        const region=['home','visit','visit-shot','film','message'].includes(action)?$('monitor'):$('deck')
        if(region.getBoundingClientRect().top>window.innerHeight*.7||region.getBoundingClientRect().bottom<0)region.scrollIntoView({block:'start'})
      }
    }catch(err){onError(err)}
  }
  function closeScreen(resume=true,redraw=true){
    if(!showing)return
    const was=showing
    showing=null
    cancelAnimationFrame(raf)
    was.abort?.abort()
    screen.hidden=true
    $('pace-card').hidden=true
    canvas.hidden=false
    screen.setAttribute('aria-label','Playback')
    $('workspace').inert=false
    $('leave').blur()
    if(resume&&was.returnScan&&active())scan.begin(view.targets.length,performance.now())
    else scan.pause(was.returnScan?'rest':'ready')
    if(redraw)refresh({focus:true})
  }
  function openScreen(type,label=''){
    showing={type,returnScan:scan.running}
    window.speechSynthesis?.cancel()
    scan.pause('playing')
    $('workspace').inert=true
    screen.hidden=false
    $('leave').textContent=type==='video'?'Cancel export':'Press to return'
    $('screen-note').textContent=label
    if(keyboard)$('leave').focus()
  }
  function startPace(){
    openScreen('pace')
    screen.setAttribute('aria-label','Choose a reading pace')
    showing.intervals=[]
    showing.mark=null
    canvas.hidden=true
    $('pace-card').hidden=false
    $('pace-count').textContent='Switch setup'
    $('pace-label').textContent='Find your pace'
    $('pace-instruction').textContent='Read five short labels. Press once when you’re ready for the next one. There’s no time limit. Nothing changes until you choose a pace.'
    $('pace-forward').textContent='Press to begin'
    $('leave').textContent='Cancel'
    if(keyboard)$('pace-forward').focus()
  }
  function pacePress(time){
    const s=showing
    if(s.mark!==null)s.intervals.push(time-s.mark)
    const n=s.intervals.length
    if(n===paceCards.length){
      const choice=proposePace(s.intervals,settings.step,book.prefs.guard)
      closeScreen(false,false)
      editor.show('pace-result',choice)
      refresh()
      return
    }
    s.mark=time
    $('pace-count').textContent='Label '+(n+1)+' of '+paceCards.length
    $('pace-label').textContent=paceCards[n]
    $('pace-instruction').textContent='Take as much time as you want.'
    $('pace-forward').textContent=n===paceCards.length-1?'Press to finish':'Press when ready'
    if(book.prefs.read)speak(paceCards[n])
  }
  function watch(type,info) {
    const demo=type==='demo'?rehearsal():null
    const project=type==='batch-play'?info.project:type==='play'?book.project:{clips:[info.clip||book.clip],kind:info.kind||book.kind}
    const length=demo?demo.duration:secondsOf(project)
    openScreen(type)
    if(type==='show'){
      out.frame(info.clip,.49,info.kind)
      canvas.setAttribute('aria-label',detail(info.clip,info.kind))
      return
    }
    let start=0, last=-1
    function draw(now){
      if(!showing||showing.type!==type)return
      if(!start)start=now
      const t=(now-start)/1000
      if(t>=length){closeScreen(true);return}
      const frame=Math.floor(t*30)
      if(frame!==last){
        last=frame
        if(demo){
          const row=replayFrame(canvas.getContext('2d'),out,demo,t)
          canvas.setAttribute('aria-label',row.story+' · '+row.choice)
        }else{
          const index=out.film(project,t)
          const shot=project.clips[index]
          canvas.setAttribute('aria-label',detail(shot,project.kind))
          $('screen-note').textContent=clockText(t)+' / '+clockText(length)
        }
      }
      raf=requestAnimationFrame(draw)
    }
    raf=requestAnimationFrame(draw)
  }
  async function record(){
    openScreen('video','Preparing video…')
    const token=showing
    const controller=new AbortController()
    token.abort=controller
    try{
      const file=await video(book.project,canvas,percent=>{
        if(showing===token)$('screen-note').textContent='Rendering · '+Math.min(100,Math.round(percent*100))+'%'
      },controller.signal)
      if(showing!==token||!file)return
      closeScreen(true,false)
      editor.go('file-ready',{file})
      refresh()
    }catch(error){if(showing===token)onError(error)}
  }
  let fileMode='select',timelineJob=null
  let deskTask=0
  function deskWork({job,task,next,editorOnly=false}){
    const token=++deskTask
    editor.go(editorOnly?'edit-busy':'desk-busy',{job})
    const busy=editor.route
    refresh()
    const live=()=>token===deskTask&&editor.route===busy
    Promise.resolve().then(()=>live()?task(live):undefined).then(value=>{
      if(token!==deskTask||editor.route!==busy)return
      editor.back()
      if(next)next(value)
      else editor.show('desk')
      refresh({focus:true})
    }).catch(err=>{
      if(token!==deskTask||editor.route!==busy)return
      editor.replace(editorOnly?'error':'desk-error',{note:err.message})
      refresh()
    })
  }
  $('desk-input').onchange=()=>{
    const files=Array.from($('desk-input').files)
    $('desk-input').value=''
    if(!files.length)return
    if(fileMode==='timeline'){
      const job=timelineJob
      timelineJob=null
      deskWork({job:'Checking timeline proposal',editorOnly:true,task:async()=>{
        if(files[0].size>1048576)throw Error('Select a proposal under 1 MiB.')
        return batchProposal(job,parsePacket(await files[0].text()))
      },next:value=>editor.show('batch',{value})})
    }else if(fileMode==='proposal'){
      deskWork({job:'Checking proposal',task:async live=>{
        if(files[0].size>1048576)throw Error('Select a proposal under 1 MiB.')
        const raw=await files[0].text()
        if(live())editor.desk.loadProposal(raw)
      }})
    }else deskWork({job:'Checking files',task:()=>editor.desk.start(files)})
  }
  function effect(action,data={}) {
    switch(action){
      case 'recut':{
        rest('ready')
        childActive=true;lastKey=null
        try{
          inStudio(book.project,childBook,book.prefs,session=>{
            childBook=session
            childActive=false;lastKey=null;scan.last=performance.now()
            editor.home('Your original is unchanged. More → Recut returns to this edit.')
            refresh({focus:true})
          })
        }catch(err){childActive=false;throw err}
        return
      }
      case 'rewrite':
      case 'workshop':{
        if(workspace){editor.switchApps();return}
        const local=location.protocol==='file:'
        const packaged=local&&/\/(One-Button|The-Eleventh-Shot)\.html$/.test(location.pathname)
        const title=action==='rewrite'?'Rewrite':'Workshop'
        const name=(packaged?title:action)+'.html'
        const url=new URL(name,location.href)
        window.open(url.href,'_blank','noopener,noreferrer')
        rest()
        editor.home(title+' opens separately. Keep the '+title+' file alongside the offline studio.')
        return
      }
      case 'desk-work':deskWork(data);return
      case 'desk-cancel':deskTask++;editor.desk.generation++;editor.back();return
      case 'desk-sample':deskWork({job:'Preparing example',task:()=>editor.desk.start(demoSources(),'Sample files')});return
      case 'desk-film':{
        const captured={project:structuredClone(book.project),s:{index:book.s.index},clip:structuredClone(book.clip),kind:book.kind}
        const epoch=deskTask+1
        deskWork({job:'Preparing project files',task:async()=>{
          const sources=await projectFiles(captured)
          if(epoch===deskTask)await editor.desk.start(sources,'Project files')
        }})
        return
      }
      case 'desk-download':download(data.file);editor.notify(data.title+' download requested');return
      case 'timeline-proposal':
        timelineJob=data.value
      case 'desk-proposal':
      case 'desk-select':{
        rest()
        fileMode=action==='timeline-proposal'?'timeline':action==='desk-proposal'?'proposal':'select'
        const input=$('desk-input')
        input.multiple=fileMode==='select'
        input.accept=fileMode!=='select'?'.json,application/json':''
        input.value=''
        input.click()
        return
      }
      case 'pace':startPace();return
      case 'rest':rest();return
      case 'direct':rest('ready');return
      case 'demo':
      case 'batch-play':
      case 'play':
      case 'show':
      case 'clip':watch(action,data);return
      case 'speak':
        if(!speak(data.text)){editor.go('error',{note:'No local voice is ready. Use Show full screen or Copy text.'});return}
        if(scan.running)scan.pause('rest')
        editor.notify('Speaking. Press to resume scanning.')
        return
      case 'voice-check':
        if(!voice()){
          book.configure('read',false)
          editor.go('error',{note:'No local voice found. Voice prompts remain off.'})
        }
        return
      case 'copy':
        if(!navigator.clipboard?.writeText){editor.go('error',{note:'Clipboard access is unavailable. Show the card full screen instead.'});return}
        navigator.clipboard.writeText(data.text).then(()=>{editor.notify('Copied exact text');$('explain').textContent=editor.flash},onError)
        return
      case 'import':
        rest()
        $('file').value=''
        $('file').click()
        return
      case 'save':
        download(data)
        editor.home('Download requested')
        return
      case 'video':record();return
      default:
        saving=true
        makeFile(action,book,data).then(file=>{
          saving=false
          if(!file)throw Error('That file type is unavailable.')
          editor.go('file-ready',{file})
          refresh({focus:true})
        }).catch(err=>{saving=false;onError(err)})
    }
  }

  $('file').onchange=async()=>{
    const file=$('file').files[0]
    if(!file)return
    try{
      if(file.size>maxLibraryBytes)throw Error('Choose a file up to 8 MiB.')
      editor.go('importing',{packet:parseImport(await file.text())})
      refresh()
    }catch(err){onError(err)}
  }
  document.addEventListener('keydown',event=>{
    if(childActive||event.isComposing||event.ctrlKey||event.metaKey||event.altKey)return
    if(event.key==='Tab'){
      keyboard=true
      if(scan.running)rest()
      return
    }
    if(event.key==='Escape'){
      event.preventDefault()
      if(showing)closeScreen(false)
      else if(scan.running||book.prefs.click){book.configure('click',false);rest('ready')}
      else {
        if(['desk-busy','edit-busy'].includes(editor.route.id)){deskTask++;editor.desk.generation++}
        editor.back();refresh({focus:true})
      }
      return
    }
    if(![' ','Enter','1','F13'].includes(event.key))return
    if(keyboard&&!scan.running&&event.target instanceof HTMLButtonElement&&['Enter',' '].includes(event.key))return
    event.preventDefault()
    if(event.repeat||lastKey===event.code&&event.code)return
    lastKey=event.code
    pulse(performance.now())
  },true)
  document.addEventListener('keyup',event=>{if(lastKey===event.code)lastKey=null},true)
  document.addEventListener('pointerdown',()=>{keyboard=false},true)
  document.addEventListener('click',event=>{
    if(childActive)return
    if(event.target===$('desk-input')||event.target===$('file')||event.target instanceof HTMLAnchorElement)return
    if(book.prefs.click&&!keyboard){
      event.preventDefault()
      event.stopImmediatePropagation()
      pulse()
      return
    }
    if(showing&&event.target!==$('leave')){
      if(showing.type==='pace')pulse()
      else closeScreen(true)
      return
    }
    if(!event.target.closest('button,a,#picture'))pulse()
  },true)
  function lost(){
    lastKey=null
    if(showing)closeScreen(false)
    if(scan.running)rest()
    window.speechSynthesis?.cancel()
  }
  window.addEventListener('blur',lost)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)lost()})
  window.addEventListener('storage',ev=>{
    if(!book.trial&&ev.key==='onebutton.studio.v1'&&ev.newValue!==book.written){
      book.status='conflict'
      book.storage=null
      view.head()
    }
  })
  if(location.protocol==='https:'){
    const l=document.createElement('link')
    l.rel='manifest'
    l.href='manifest.webmanifest'
    document.head.append(l)
    if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})
  }
  voice()
  refresh()
  document.fonts.ready.then(()=>{
    view.lastFrame=''
    view.navKey=''
    view.projectKey=''
    view.pictures.clear()
    if(!showing&&!scan.running)refresh()
  })
  if(cut){
    editor.home('Your cut is ready. Use Export to keep it. Undo removes the light pattern.')
    refresh()
  }else if(q.has('write')){startBoard(editor);refresh()}
  else if(q.has('pace'))startPace()
  else if(q.has('practice')){editor.show('practice',{round:0,good:0});refresh()}
  else if(q.has('desk')){editor.show('desk');refresh()}
  else if(q.has('demo')){editor.show('demonstration',{word:rehearsal().word});refresh()}
  else if(q.has('trial')&&q.has('line')){
    book.addProject(lineFilm())
    editor.show('line')
    refresh()
  }
  else if(q.has('trial')&&(q.has('pairs')||q.has('rhythm'))){
    const w=firstLight()
    book.storeWord(w.name,w.ops,['actor'])
    const job=filmQuestions(editor,book.s.words[0])
    if(q.has('rhythm'))editor.show('rhythm-lesson',{job,example:opening,answers:[],demo:true})
    else editor.show('proof-start',{job})
    refresh()
  }
  else if(q.has('trial')&&q.has('check')){
    const word=rehearsal().word
    book.storeWord(word.name,word.ops,['actor'])
    editor.show('check-scope',{word:book.s.words[0]})
    refresh()
  }
}
