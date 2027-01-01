import {nameHome} from './orchard.js'
import {Archive,readPacket,packet} from './archive.js'
import {newWork,teachingExample,compiled,rowsFor,palettes,limits,copy} from './project.js'
import {requireThat} from './core.js'
import {item,goBack} from './navigation.js'
import {Editor} from './editor.js'
import {creditFilm,timelineText} from './credits.js'
import {exampleWording} from '../protocol/wording.js'
import {Surface,clockText} from './surface.js'
import {Conductor} from './conductor.js'
import {reconstruct,storyHome} from './reprise.js'
import {documentary,showInk} from './documentary.js'
import {draw,milliseconds,filmAt} from './art.js'
import {Voice,hasSound,midiFile,waveFile} from './sound.js'
import {safeName,playerFile,portableFile,saveFile,movieType,recordMovie,textTrack,csvScore,svgPrint,codeFile} from './output.js'

const $=id=>document.getElementById(id)
const now=()=>performance.now()
const singleKeys=[' ','F13','1','Enter']
function localVoice(){
  return window.speechSynthesis?.getVoices().filter(v=>v.localService).sort((a,b)=>Number(b.lang.startsWith('en'))-Number(a.lang.startsWith('en')))[0]
}
function silence(){window.speechSynthesis?.cancel()}
function speak(words){
  const voice=localVoice()
  if(!voice)return
  silence()
  const line=new SpeechSynthesisUtterance(words)
  line.voice=voice;line.lang=voice.lang;line.rate=1
  speechSynthesis.speak(line)
}
function getStore(){try{return window.localStorage}catch{return null}}
export function launch(params,store,embedded=null,examples=[]){
  const lesson=params.has('lesson')||params.has('rows')||params.has('facts'),blank=params.has('empty')
  const demo=params.has('demo')&&examples.length>0
  const sandbox=params.has('trial')||params.has('credits')||params.has('wording')||lesson||blank||demo||embedded!==null
  const archive=new Archive(sandbox?null:store)
  if(embedded!==null){
    const value=readPacket(embedded)
    requireThat(value.kind==='project','Choose a portable project.')
    archive.state.projects=[value.value]
    archive.notice='Portable copy. Save another editable copy to keep changes.'
  }else if(params.has('credits'))archive.state.projects=[creditFilm()]
  else if(demo)archive.state.projects=[examples[0]()]
  else if(lesson)archive.state.projects=[teachingExample()]
  else if(blank)archive.state.projects=[newWork()]
  return archive
}
export function mount(model,ink=null){
  const examples=ink?[()=>copy(ink.film),()=>copy(ink.print)]:[]
  const params=new URLSearchParams(location.search)
  const switchApps=typeof globalThis.oneButtonSwitchApps==='function'?globalThis.oneButtonSwitchApps:null
  if(switchApps)params.set('trial','')
  const embedded=JSON.parse($('document').textContent)
  const special=ink&&embedded===null&&(params.has('ink')||document.documentElement.hasAttribute('data-ink'))
  const invent=ink&&embedded===null&&!special&&(params.has('name')||document.documentElement.hasAttribute('data-name'))
  let archive=launch(invent?new URLSearchParams('demo'):special?new URLSearchParams('trial'):params,embedded===null&&!special&&!invent&&!switchApps?getStore():null,embedded,examples)
  if(invent)archive.state.scene=1
  if(special)archive.state.projects=[copy(ink.film),copy(ink.print)]
  const output=new Voice()
  let playing=null,frame=0,waiting=false,held=new Set()
  let app,drive,surface
  const io={switchApps,changed:page=>drive.open(page),rest:()=>drive.rest(),speech:()=>!!localVoice(),
    movie:()=>!!movieType(hasSound(compiled(app.work))),play,save,open,examples,say,
    copyText:navigator.clipboard?.writeText?(text,done)=>{
      drive.rest('ready')
      waiting=true
      navigator.clipboard.writeText(text).then(()=>{waiting=false;done('Copied your words.')},()=>{waiting=false;done('Clipboard unavailable. Save a text file instead.')})
    }:null,
    studio:location.protocol==='https:'&&!embedded?()=>location.assign('./'):null}
  const finger=()=>app.prefs.click
  const pressed=()=>playing||waiting||document.hidden
  const valid=()=>!playing&&!waiting&&drive.page.view.home&&!drive.layer
  function run(act){
    if(pressed())return
    if(drive.scan.running)drive.rest('ready')
    try{act()}catch(err){app.problem(err)}
  }
  const handlers={
    busy:()=>!!pressed()||drive.scan.running,
    pick:(i,serial)=>run(()=>drive.direct(i,serial)),
    scene:i=>{if(valid())run(()=>app.edit(s=>{s.scene=i},()=>app.direct()))}
  }
  app=new Editor(archive,model,io)
  surface=new Surface(app,handlers)
  drive=new Conductor(app,now,display)
  // From this point onward a new director acts on an isolated editor.
  // Historical save events hit only reconstruct's in-memory recorder.
  function take(at){
    const snapshot=reconstruct(model,ink.times,at)
    const last=drive.scan.last
    const running=drive.scan.running
    archive=snapshot.archive
    app=snapshot.editor
    app.io=io
    surface=new Surface(app,handlers)
    drive=new Conductor(app,now,display)
    drive.scan.last=last
    drive.scan.running=running
    app.toast='Your turn after press '+at+'. Temporary cut. Save an editable copy to keep it.'
    const p=app.page
    app.show(p.title,p.lead,p.items,p.view)
  }
  function display(kind){
    if(playing)return
    if(kind==='page')surface.show(drive.page,drive.serial)
    surface.select(drive.scan)
    if(drive.scan.running){
      const row=drive.page.items[drive.scan.index]
      if(app.prefs.read){
        const spoken=row.view?.spoken||row.label
        const words=(drive.scan.index===0?[drive.page.title,drive.page.view.pattern||drive.page.lead,spoken]:[spoken]).join('. ')
        const seconds=words.trim().split(/\s+/).length*.49+.9
        drive.scan.floor=Math.min(30000,Math.max(drive.stepFloor,3400,Math.ceil(seconds*1000)))
        speak(words)
      }
      schedule()
    }else silence()
  }
  function animate(){
    frame=0
    if(playing||!drive.scan.running)return
    drive.tick(now())
    if(drive.scan.running&&!app.prefs.still)surface.active?.style.setProperty('--remaining',String(1-drive.scan.progress(now())))
    schedule()
  }
  function schedule(){
    if(!frame&&drive.scan.running&&!playing)frame=requestAnimationFrame(animate)
  }
  function pulse(){
    if(waiting||document.hidden)return
    const scan=drive.scan,t=now()
    if(playing){
      if(t-scan.last<app.prefs.guard)return
      scan.last=t;pauseMedia();return
    }
    drive.press(t)
  }
  function dark(){
    held.clear()
    if(playing)pauseMedia(true)
    if(drive.scan.running)drive.rest('blur')
    silence()
  }
  // Playback always yields to a single edge. A paused film offers a normal
  // switch menu, even if audio startup failed or there is no audio device.
  function enter(kind,film,done){
    const previous=drive.scan.running
    drive.rest('ready')
    playing={kind,film,done,previous,abort:new AbortController(),elapsed:0}
    surface.media(kind,film)
    surface.announce(kind==='record'?'Recording. Press to cancel.':'Playing. Press to pause.')
    return playing
  }
  function leave(seat,auto=false){
    if(playing!==seat)return false
    output.stop()
    playing=null
    surface.media(null)
    if(!auto&&seat.previous&&!document.hidden)drive.scan.running=true
    else drive.scan.pause(auto?'blur':'ready')
    return true
  }
  function pauseMedia(auto=false){
    const seat=playing
    if(!seat)return
    if(seat.kind==='speech'){
      if(leave(seat,auto)){
        silence()
        seat.done()
      }
      return
    }
    if(seat.kind==='record'){
      seat.abort.abort()
      return
    }
    if(!leave(seat,auto))return
    const {film,elapsed,done}=seat
    const c=filmAt(film,elapsed)
    app.show('Paused at '+clockText(elapsed),c.scene.name,[
      item('resume','Resume','From this moment',()=>play(film,done,elapsed)),
      item('play','Play again','Start from the beginning',()=>play(film,done)),
      goBack(done,'Finish watching')
    ],{paused:true,index:film.scenes.length===app.work.scenes.length?c.index:app.index})
    if(film.ink)showInk(surface.ctx,film,elapsed)
    else draw(surface.ctx,c.scene,c.elapsed,{mode:film.mode,still:true})
    surface.transport(elapsed,milliseconds(film))
  }
  function say(text,done){
    const voice=localVoice()
    if(!voice){app.toast='No local voice ready. Reading remains available.';done();return}
    const line=new SpeechSynthesisUtterance(text)
    line.voice=voice;line.lang=voice.lang
    const seat=enter('speech',null,done)
    line.onend=()=>{if(leave(seat))done()}
    line.onerror=()=>{if(leave(seat)){app.toast='Could not complete speech.';done()}}
    try{speechSynthesis.speak(line)}catch(err){leave(seat);throw err}
  }
  async function play(film,done,offset=0){
    const seat=enter('play',film,done)
    seat.elapsed=offset
    let message=''
    if(hasSound(film)){
      try{
        await output.unlock()
        if(playing!==seat)return
        output.start(film,offset)
      }catch{message='No audio device ready. Playing the visual track.'}
    }
    if(playing!==seat)return
    const origin=now()-offset,total=milliseconds(film)
    if(message)$('lead').textContent=message
    let previous=-1
    const tick=()=>{
      if(playing!==seat)return
      try{
        const t=Math.min(total,now()-origin)
        seat.elapsed=t
        const c=filmAt(film,t)
        if(previous!==c.index){
          previous=c.index
          $('screen').setAttribute('aria-label',c.scene.name+'. '+c.scene.caption)
        }
        if(film.ink)showInk(surface.ctx,film,t)
        else draw(surface.ctx,c.scene,c.elapsed,{mode:film.mode,still:app.prefs.still})
        surface.transport(t,total)
        if(t<total)requestAnimationFrame(tick)
        else if(leave(seat)){
          app.toast='Playback finished.'
          done()
        }
      }catch(err){if(leave(seat))app.problem(err)}
    }
    tick()
  }
  async function save({kind,value,index},done){
    const name=safeName(value.name||'Library')
    const write=(suffix,data,mime)=>saveFile(name+suffix,data,mime)
    try{
      if(kind==='words')write('.txt',value,'text/plain;charset=utf-8')
      else if(kind==='reading')write('.reading.json',JSON.stringify(value),'application/json')
      else if(['technique','project','library'].includes(kind))write('.'+kind+'.json',packet(kind,value),'application/json')
      else if(kind==='raw')write('.original.txt',value,'text/plain')
      else if(kind==='code')write('.mjs',codeFile(value),'text/javascript')
      else if(kind==='data')write('.csv',csvScore(value),'text/csv')
      else if(kind==='wave')write('.wav',waveFile(compiled(value)),'audio/wav')
      else if(kind==='midi')write('.mid',midiFile(compiled(value)),'audio/midi')
      else if(kind==='captions')write('.vtt',textTrack(value),'text/vtt')
      else if(kind==='svg'){
        const c=value.scenes[index]
        write('.svg',svgPrint(c.stage,rowsFor(value,c).rows,palettes[c.color][0]),'image/svg+xml')
      }else if(kind==='viewer'){
        const viewer=JSON.parse($('viewer').textContent)
        const license=JSON.parse($('credits').textContent)
        write('.html',playerFile(value,viewer,$('face').textContent,license),'text/html')
      }else if(kind==='portable'){
        write('.workshop.html',portableFile(JSON.parse($('frame').textContent),value),'text/html')
      }else if(kind==='recording'){
        const film=compiled(value)
        const seat=enter('record',film,done)
        let result
        try{
          result=await recordMovie(film,output,(canvas,t,total)=>{
            surface.ctx.drawImage(canvas,0,0)
            surface.transport(t,total)
          },seat.abort.signal)
        }finally{leave(seat,document.hidden)}
        write('.'+result.extension,result.blob)
      }else throw Error('Unavailable format.')
      done()
    }catch(err){
      if(err.message==='No recording kept.'||err.message==='Canceled')done('Recording canceled. No file kept.')
      else app.problem(err)
    }
  }
  function open(_,done){
    const file=$('file')
    drive.rest()
    waiting=true
    file.value=''
    file.oncancel=()=>{if(waiting){waiting=false;done(null)}}
    file.onchange=async()=>{
      if(!waiting)return
      const selected=file.files[0]
      try{
        if(!selected){waiting=false;done(null);return}
        requireThat(selected.size<=limits.bytes+512,'This file is too large.')
        const raw=await selected.text()
        waiting=false
        done(raw)
      }catch(err){waiting=false;app.problem(err)}
    }
    try{file.click()}catch(err){waiting=false;throw err}
  }
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(playing)pauseMedia()
      else if(!waiting)drive.rest()
      return
    }
    if(!singleKeys.includes(e.key)||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return
    e.preventDefault()
    const code=e.code||e.key
    if(e.repeat||held.has(code))return
    held.add(code)
    pulse()
  },true)
  window.addEventListener('keyup',e=>held.delete(e.code||e.key),true)
  window.addEventListener('blur',dark)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)dark()})
  document.addEventListener('click',e=>{
    if(!finger()||e.target===$('file')||e.target.closest?.('a[download]'))return
    e.stopImmediatePropagation();e.preventDefault()
    pulse()
  },true)
  $('press').addEventListener('click',pulse)
  $('pause').addEventListener('click',pulse)
  $('screen').addEventListener('click',()=>{if(playing)pulse()})
  const shortcut=(id,act)=>$(id).addEventListener('click',()=>{if(valid())run(act)})
  shortcut('play',()=>app.play())
  shortcut('undo',()=>{archive.undo();app.toast='Edit undone.';app.home()})
  shortcut('redo',()=>{archive.redo();app.toast='Edit restored.';app.home()})
  shortcut('access',()=>app.access(()=>app.home()))
  shortcut('export',()=>app.exports())
  if(archive.protected)app.toast=archive.notice
  if(embedded!==null)app.toast=archive.notice
  if(special)storyHome(app,ink,done=>play(documentary(ink),done),take)
  else if(invent)nameHome(app)
  else if(params.has('credits')&&!embedded)timelineText(app)
  else if(params.has('wording')&&!embedded)app.wordStart(exampleWording())
  else if(params.has('facts')&&!embedded)app.builder(0,app.work.rules[0],()=>app.home())
  else if(params.has('rows')&&!embedded)app.startGroup()
  else if(params.has('lesson')&&!embedded)app.teach()
  else app.home()
  document.fonts?.ready.then(()=>{if(!playing)surface.preview(drive.scan.running?drive.page.items[drive.scan.index]?.view:null)})
  if(!embedded&&location.protocol==='https:'&&location.hostname==='nazeeh111.github.io'&&['/one-button/workshop.html','/one-button/name.html'].includes(location.pathname)){
    const l=document.createElement('link')
    l.rel='manifest';l.href='manifest.webmanifest'
    document.head.append(l)
    navigator.serviceWorker?.register('./sw.js').catch(()=>{})
  }
}
