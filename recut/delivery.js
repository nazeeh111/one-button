import {check} from './timing.js'
import {importMoves,exportMoves} from '../protocol/exchange.js'
import {position,saveSession,readSession,otio,manifest,studioCut,localCut} from './reel.js'
import {parseImport} from '../src/book.js'
import {inspect} from './movie.js'
import {loadLesson,saveLesson} from './phrasing.js'
import {surface,forScript} from '../src/export.js'
import {makeRenderer} from '../src/render.js'
import {encode} from '../src/webm.js'
import {retime} from './subtitles.js'

// Optional, explicit, single-slot save. Read and validate existing bytes
// before offering any change. Serialize writers in cooperating tabs. Never
// overwrite an earlier edit, even a damaged or unknown future edition.
export function vault(storage,locks){
  const key='onebutton.recut.v1'
  let baseline=storage.getItem(key)
  function read(){
    const raw=storage.getItem(key)
    check(raw===baseline,'The saved edit changed in another tab. Keep an export and reopen the app.')
    if(raw===null)return null
    const s=readSession(raw)
    check(s.media.type==='studio','That saved cut needs its source video.')
    return s
  }
  function write(s){
    return locks.request(key,()=>{
      const old=read()
      const raw=s?saveSession(s):null
      check(s?s.media.type==='studio'&&old===null:!!old,'Check the saved copy before making changes.')
      if(s)storage.setItem(key,raw)
      else storage.removeItem(key)
      check(storage.getItem(key)===raw,'Could not verify the saved change. Export a backup.')
      baseline=raw
      return true
    })
  }
  return {exists:baseline!==null,read,write}
}
export function decode(type,raw,s){
  switch(type){
    case 'project':{
      const data=JSON.parse(raw)
      if(data?.format==='OneButton/cut-1')return {s:readSession(raw)}
      const {project}=parseImport(raw)
      check(project,'Choose a single film or message.')
      return {s:studioCut(project)}
    }
    case 'lesson':return loadLesson(raw)
    case 'trade':return importMoves(raw)
    case 'subtitles':return retime(raw,s)
    default:throw Error('Choose a local edit, caption file or rhythm.')
  }
}
export async function videoSource(file,prior=null){
  const {frames,rate,sound}=await inspect(file)
  const s=prior??localCut(frames,rate,sound)
  check(s.media.type==='video'&&s.media.frames===frames&&s.media.rate===rate&&s.media.sound===sound,
    'Choose the matching movie. The frame count, rate or audio track differs.')
  return {s,file}
}

// The player is made from a fixed renderer plus the disclosed current
// source, never by serializing the live application or its history.
function runPlayer(source,edit){
  const v=document.querySelector('canvas'),b=document.querySelector('button'),status=document.querySelector('output')
  const draw=OB.render.makeRenderer(v,(w,h)=>{
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    return c
  })
  document.title=source.title
  document.querySelector('h1').textContent=source.title
  let from=0,id=0,start=0,last=-Infinity
  function paint(i){
    const cut=edit.clips.find(c=>i<c.at+c.end-c.start)
    draw.film(source,(cut.start+i-cut.at)/24)
    status.textContent=(i/24).toFixed(2)+' / '+(edit.output/24).toFixed(2)+' s'
  }
  function stop(){
    if(!id)return
    cancelAnimationFrame(id);id=0
    b.textContent='Resume'
  }
  function animate(t){
    from=Math.max(0,Math.floor((t-start)*24/1000))
    if(from>=edit.output){
      paint(edit.output-1);from=0;stop();b.textContent='Replay';return
    }
    paint(from);id=requestAnimationFrame(animate)
  }
  function toggle(){
    const t=performance.now()
    if(t-last<280)return
    last=t
    if(id){stop();return}
    b.textContent='Pause'
    start=t-from*1000/24
    id=requestAnimationFrame(animate)
  }
  document.addEventListener('keydown',e=>{
    if(![' ','Enter','1','F13'].includes(e.key)||e.metaKey||e.ctrlKey||e.altKey)return
    e.preventDefault()
    if(!e.repeat)toggle()
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  document.addEventListener('click',toggle)
  document.fonts.ready.then(()=>{if(!id)paint(from)})
  paint(0)
}
export function moviePage(s,engine,face,licenses){
  check(s.media.type==='studio'&&engine.includes('OB["render"]'))
  const close='<'+'/script>'
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';script-src \'unsafe-inline\';font-src data:">'+
    '<title>One Button · Recut</title><style>'+face+'body{margin:0;background:#08090b;color:#fff;font:16px Inter,system-ui;display:grid;min-height:100dvh;place-content:center}'+
    'main{width:min(100vw,145vh,1440px)}canvas{display:block;width:100%;height:auto}h1{font-size:clamp(20px,3vw,32px);margin:16px}'+
    'footer{display:flex;align-items:center;gap:14px;padding:16px;flex-wrap:wrap}button{padding:14px 36px;border:0;border-radius:7px;background:#ffbd70;font:600 18px Inter,system-ui}'+
    'output{margin-left:auto;font-variant-numeric:tabular-nums}</style></head><body><main><h1></h1><canvas width="1280" height="720" aria-label="Silent film"></canvas>'+
    '<footer><button>Play</button><span>Press Space or tap</span><output></output></footer></main>'+
    '<script type="application/json">'+forScript(licenses)+close+'<script>'+engine+'\n;('+runPlayer.toString()+')('+
    forScript(s.media.project)+','+forScript(manifest(s))+')'+close+'</body></html>'
}

export async function deliver(effect,book,assets,progress,signal){
  const s=book.current
  const json=(name,v)=>({name,blob:new Blob([v],{type:'application/json'})})
  switch(effect.type){
    case 'otio':return json('my-cut.otio',JSON.stringify(otio(s),null,2)+'\n')
    case 'assembly':return json('my-cut.assembly.json',JSON.stringify(manifest(s),null,2)+'\n')
    case 'edit':return json('my-cut.onecut.json',saveSession(s))
    case 'trade':return json('my-move.exchange.json',exportMoves(book.exchange))
    case 'rhythm':return json('my-rhythm.json',saveLesson(book.lesson))
    case 'captions':return {name:'my-cut.vtt',blob:new Blob([effect.text],{type:'text/vtt'})}
    case 'player':return {name:'my-cut.html',blob:new Blob([moviePage(s,assets.engine,assets.face,assets.licenses)],{type:'text/html'})}
    case 'webm':{
      check(s.media.type==='studio')
      const canvas=surface(1280,720),renderer=makeRenderer(canvas,surface)
      const draw=t=>renderer.film(s.media.project,position(s,Math.round(t*24)).source/24)
      let blob=null
      try{blob=await encode(canvas,draw,s.spec.target/24,progress,signal)}
      finally{renderer.clear()}
      if(signal.aborted)return null
      check(blob,'This browser could not encode WebM. Try the offline player.')
      return {name:'my-cut.webm',blob}
    }
    default:throw Error('Check your export choice.')
  }
}
