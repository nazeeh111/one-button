import { secondsOf, clockText, detail, atTime } from './domain.js'
import { makeRenderer } from './render.js'
import { packProject, packWord, packLibrary } from './book.js'
import { rig } from './rig.js'
import { encode } from './webm.js'
export function surface(w,h) {
  const c=document.createElement('canvas')
  c.width=w
  c.height=h
  return c
}
export function basename(s) {
  return s.normalize('NFKD').replace(/[^a-zA-Z0-9_]+/g,'-').replace(/^-|-$/g,'').slice(0,64)||'one-button'
}
export function download({blob,name}){
  const a=document.createElement('a')
  const url=URL.createObjectURL(blob)
  a.href=url
  a.download=name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
export function captions(p){
  const stamp=s=>String(Math.floor(s/3600)).padStart(2,'0')+':'+clockText(s%3600)+'.000'
  let t=0
  let v='WEBVTT\n\n'
  for(const c of p.clips){
    const words=(c.caption||detail(c,p.kind)).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replace(/\s+/g,' ')
    v+=stamp(t)+' --> '+stamp(t+c.seconds)+'\n'+words+'\n\n'
    t+=c.seconds
  }
  return v
}
export function forScript(v) {
  return JSON.stringify(v).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
}
function playOffline(project) {
  const {atTime,secondsOf,clockText,detail}=OB.domain
  const {makeRenderer}=OB.render
  const canvas=document.querySelector('canvas')
  const renderer=makeRenderer(canvas,(w,h)=>{
    const v=document.createElement('canvas');v.width=w;v.height=h;return v
  })
  const button=document.querySelector('button'),status=document.querySelector('p')
  const length=secondsOf(project)
  document.title=project.title
  document.querySelector('h1').textContent=project.title
  let start=null,offset=0,id
  const draw=t=>{
    const index=renderer.film(project,t)
    const clip=atTime(project,t).clip
    canvas.setAttribute('aria-label',detail(clip,project.kind))
    status.textContent=clockText(t)+' / '+clockText(length)+' · '+(index+1)+' of '+project.clips.length
  }
  function pause(){
    if(start===null)return
    cancelAnimationFrame(id)
    offset=Math.min(length,(performance.now()-start)/1000)
    start=null
    button.textContent=offset>=length?'Replay':'Resume'
  }
  function step(now){
    const t=Math.min(length,Math.max(0,(now-start)/1000))
    draw(t)
    if(t>=length){pause();return}
    id=requestAnimationFrame(step)
  }
  function toggle(){
    if(start!==null){pause();return}
    if(offset>=length)offset=0
    start=performance.now()-offset*1000
    button.textContent='Pause'
    id=requestAnimationFrame(step)
  }
  document.addEventListener('click',toggle)
  document.addEventListener('keydown',event=>{
    if([' ','Enter','1','F13'].includes(event.key)){
      event.preventDefault()
      if(!event.repeat)toggle()
    }
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  document.fonts.ready.then(()=>{if(start===null)draw(offset)})
  draw(0)
}
// Only the renderer, licences, font and explicitly chosen project enter this file.
export function playerMarkup(project,engine,face,licenses) {
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>One Button film</title>'+
    '<style>'+face+'body{background:#000;color:white;font:16px Inter,system-ui,sans-serif;margin:0;display:grid;place-content:center;min-height:100dvh}main{width:min(100vw,154dvh)}h1,p{margin:0;font-size:1em;overflow-wrap:anywhere}header,footer{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px}canvas{width:100%;display:block}button{color:black;background:white;padding:12px 24px;border:none;border-radius:40px;font:inherit}p{color:#ccc}button:focus-visible{outline:4px solid #ffbd70}</style>'+
    '<main><header><h1></h1></header><canvas role="img" width="1280" height="720"></canvas><footer><button type="button">Play</button><p></p></footer></main>'+
    '<script>'+engine+'\n;('+playOffline.toString()+')('+forScript(project)+')<'+ '/script><script type="application/json" id="licenses">'+forScript(licenses)+'<'+ '/script></html>'
}
export function printable(project) {
  return playerMarkup(project,document.querySelector('#engine').textContent,document.querySelector('#face').textContent,document.querySelector('#licenses').textContent)
}
export async function makeFile(type,b,payload={}) {
  const p=b.project, c=b.clip
  const name=basename(p.title)
  const make=(ext,content,mime='application/json')=>({name:name+ext,blob:new Blob([content],{type:mime})})
  switch(type) {
    case 'library':return {name:'Private-One-Button.library.json',blob:new Blob([packLibrary(b.s)],{type:'application/json'})}
    case 'project':return make('.onebutton.json',packProject(p))
    case 'word':return {name:basename(payload.word.name)+'.move.json',blob:new Blob([packWord(payload.word)],{type:'application/json'})}
    case 'player':return make('.html',printable(p),'text/html')
    case 'rig':return make('-shot-'+(b.s.index+1)+'.glb',rig(c),'model/gltf-binary')
    case 'captions':return make('.vtt',captions(p),'text/vtt')
    case 'still':{
      const canvas=surface(1920,1080)
      makeRenderer(canvas,surface).frame(c,.49,p.kind)
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
      if(!blob)throw Error('Could not create the image.')
      return {name:name+'-'+(b.s.index+1)+'.png',blob}
    }
  }
}
async function realTime(canvas,draw,length,progress,signal){
  if(!canvas.captureStream||typeof MediaRecorder==='undefined')throw Error('Video recording is unavailable here. Export the standalone player instead.')
  const type=['video/webm;codecs=vp8','video/mp4','video/webm'].find(m=>MediaRecorder.isTypeSupported(m))
  if(!type)throw Error('This browser cannot record video. Use the standalone player.')
  const stream=canvas.captureStream(24)
  const recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:5200000})
  const pieces=[]
  try{
    const blob=await new Promise((resolve,reject)=>{
      let id=0
      recorder.ondataavailable=ev=>{if(ev.data.size)pieces.push(ev.data)}
      recorder.onstop=()=>{cancelAnimationFrame(id);resolve(new Blob(pieces,{type}))}
      recorder.onerror=ev=>{cancelAnimationFrame(id);reject(ev.error||Error('Video recording failed.'))}
      const stop=()=>{cancelAnimationFrame(id);if(recorder.state!=='inactive')recorder.stop()}
      signal.addEventListener('abort',stop,{once:true})
      draw(0)
      recorder.start(1000)
      const start=performance.now()
      function next(time){
        if(signal.aborted){stop();return}
        const t=Math.max(0,(time-start)/1000)
        draw(Math.min(length,t))
        progress(t/length)
        if(t<length)id=requestAnimationFrame(next)
        else stop()
      }
      id=requestAnimationFrame(next)
    })
    if(!signal.aborted&&!blob.size)throw Error('No video was recorded.')
    return blob
  }finally{stream.getTracks().forEach(t=>t.stop())}
}
export async function video(p,canvas,progress,signal){
  const length=secondsOf(p)
  const renderer=makeRenderer(canvas,surface)
  const draw=t=>renderer.film(p,t)
  let blob
  try{blob=await encode(canvas,draw,length,progress,signal)}
  catch(error){
    if(!['NotSupportedError','SecurityError','EncodingError'].includes(error.name))throw error
  }
  if(signal.aborted)return
  if(!blob)blob=await realTime(canvas,draw,length,progress,signal)
  if(signal.aborted)return
  return {name:basename(p.title)+(blob.type.includes('mp4')?'.mp4':'.webm'),blob}
}
