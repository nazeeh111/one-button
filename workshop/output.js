import {milliseconds,draw,filmAt} from './art.js'
import {compiled,validWork,rowsFor,validRule} from './project.js'
import {requireThat,validStage,validLaw} from './core.js'
import {hasSound} from './sound.js'
import {packet} from './archive.js'

export function safeText(value){
  return JSON.stringify(value).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
    .replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029')
}
export function safeName(name){
  const base=name.normalize('NFKC').replace(/[^\p{Letter}\p{Number}_-]+/gu,'-').slice(0,65).replace(/^-+|-+$/g,'')
  return base?'One-Button-'+base:'One-Button-Work'
}
// Use the pristine build template, never a serialization of the live DOM.
// Neither other projects nor active browser add-ons enter the copied file.
export function portableFile(frame,work){
  requireThat(typeof frame==='string'&&frame.includes('id="document">@@'+'PROJECT@@')&&frame.includes('id="frame">@@'+'BASE@@'),'Missing offline frame')
  const project=safeText(packet('project',work))
  return frame.replace(/@@(PROJECT|BASE)@@/g,(_,key)=>key==='PROJECT'?project:safeText(frame))
}
export function playerFile(work,engine,face,licenses){
  const film=compiled(work)
  requireThat(typeof engine==='string'&&!/<\/script/i.test(engine),'Unexpected viewer source')
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; font-src data:; img-src data:">'+
    '<title>One Button · Play</title><style>'+face+
    '*{box-sizing:border-box}body{margin:0;min-height:100vh;padding:20px;background:#070707;color:#fff;font:16px/1.45 Inter,system-ui,sans-serif;display:grid;align-content:center;justify-items:center}'+
    'main{width:min(1180px,100%,calc((100svh - 156px)*16/9));min-width:min(320px,100%)}'+
    'h1{font-size:22px;margin:0 0 12px;font-weight:550;overflow-wrap:anywhere}canvas{display:block;aspect-ratio:16/9;max-width:100%;width:100%}'+
    'footer{display:flex;align-items:center;gap:16px;margin-top:16px}button{cursor:pointer;padding:14px 20px;border:0;border-radius:12px;background:#fff;color:#111;font:inherit;font-weight:600}'+
    'button:focus-visible{outline:3px solid #ffbd70;outline-offset:4px}progress{flex:1;min-width:20px;width:40%;height:8px;accent-color:#ffbd70}output{font-variant-numeric:tabular-nums}p{margin:8px 0 0;color:#bdbdbd}</style>'+
    '</head><body><main><h1></h1><canvas width="1280" height="720" role="img"></canvas><footer><button type="button">Play</button><progress max="1" value="0" aria-label="Playback"></progress><output></output></footer>'+
    '<p>Press Space, Return, 1 or F13 to play and pause.'+(hasSound(film)?' Includes audio.':'')+'</p></main>'+
    '<script type="application/json" id="credits">'+safeText(licenses)+'<\/script><script>'+engine+'\nOB.player.viewer('+safeText(film)+')<\/script></body></html>'
}
export function textTrack(work){
  const performance=compiled(work)
  let start=0
  const timestamp=ms=>new Date(ms).toISOString().slice(11,23)
  let output='WEBVTT\n\n'
  for(const c of performance.scenes){
    const end=start+c.tempo*c.height
    const safe=c.caption.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    if(safe.trim())output+=timestamp(start)+' --> '+timestamp(end)+'\n'+safe+'\n\n'
    start=end
  }
  return output
}
export function svgPrint(s,rows,accent='#d65937'){
  requireThat(validStage(s)&&Array.isArray(rows)&&rows.length===s.height&&
    rows.every(r=>typeof r==='string'&&r.length===s.width&&/^[01]+$/.test(r))&&/^#[0-9a-f]{6}$/i.test(accent),'Invalid print')
  let ink=''
  for(const [y,row] of rows.entries())for(let x=0;x<row.length;x++){
    if(row[x]==='0')continue
    const cx=60+x*40,cy=60+y*40
    ink+='<g transform="translate('+cx+' '+cy+') rotate('+((x+y)%2)*90+')"><path d="M-18 -18H18Q18 18 -18 18Z" fill="#17202c"/><circle r="5.6" fill="'+accent+'"/></g>'
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+(80+s.width*40)+' '+(80+s.height*40)+'"><rect width="100%" height="100%" fill="#f2e4ce"/>'+ink+'</svg>'
}
export function csvScore(work){
  const film=compiled(work)
  let out='scene,beat,column,millisecond,active\n',at=0
  film.scenes.forEach((c,j)=>{
    c.rows.forEach((row,y)=>{
      for(let x=0;x<c.width;x++)out+=[j+1,y+1,x+1,at,row[x]].join(',')+'\n'
      at+=c.tempo
    })
  })
  return out
}
// A pure ES module with one exported function. Inject only a validated
// 64-character table. A user-supplied title can never become source code.
export function codeFile(r){
  requireThat(validRule(r),'Invalid rule')
  return [
    '// One Button · unfilled entries return null. No side effects.',
    'export const table='+safeText(r.law),
    'export function respond(left,center,right,previous,edge,odd){',
    '  const flags=[left,center,right,previous,edge,odd]',
    '  if(flags.some(v=>typeof v!=="boolean"))throw new TypeError("Expected six booleans")',
    '  const i=flags.reduce((k,v,j)=>k+(Number(v)<<j),0)',
    '  return table[i]==="?"?null:table[i]==="1"',
    '}',''
  ].join('\n')
}
export function saveFile(name,contents,type='application/octet-stream'){
  const blob=contents instanceof Blob?contents:new Blob([contents],{type})
  const href=URL.createObjectURL(blob)
  const a=document.createElement('a')
  a.href=href;a.download=name
  document.body.append(a)
  a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(href),60000)
}
export function movieType(withSound){
  if(typeof MediaRecorder==='undefined'||!HTMLCanvasElement.prototype.captureStream)return null
  const options=withSound?['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm','video/mp4']:
    ['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm','video/mp4']
  return options.find(type=>MediaRecorder.isTypeSupported(type))||null
}
export async function recordMovie(film,voice,onFrame,signal){
  const sound=hasSound(film),mime=movieType(sound)
  requireThat(mime,'No compatible recorder. The HTML player works offline.')
  if(sound)await voice.unlock()
  requireThat(!signal.aborted,'Canceled')
  const canvas=document.createElement('canvas')
  canvas.width=1280;canvas.height=720
  const g=canvas.getContext('2d',{alpha:false})
  const total=milliseconds(film)
  requireThat(total<=180000,'For longer films choose the offline player.')
  const stream=canvas.captureStream(24)
  let audio,recorder,animation
  try{
    if(sound) {
      audio=voice.context.createMediaStreamDestination()
      for(const track of audio.stream.getAudioTracks())stream.addTrack(track)
    }
    recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4800000})
    const chunks=[]
    let interrupted=false
    const done=new Promise((resolve,reject)=>{
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
      recorder.onerror=()=>reject(Error('Recording interrupted.'))
      recorder.onstop=()=>resolve()
    })
    const end=()=>{
      if(recorder.state!=='inactive')recorder.stop()
      voice.stop()
      cancelAnimationFrame(animation)
    }
    signal.addEventListener('abort',()=>{interrupted=true;end()},{once:true})
    const first=filmAt(film,0)
    draw(g,first.scene,first.elapsed)
    if(sound)voice.start(film,0,audio)
    recorder.start(1000)
    const start=performance.now()
    function advance(){
      if(signal.aborted)return
      const t=performance.now()-start
      if(t>=total){end();return}
      try{
        const {scene,elapsed}=filmAt(film,t)
        draw(g,scene,elapsed)
        onFrame(canvas,t,total)
        animation=requestAnimationFrame(advance)
      }catch{interrupted=true;end()}
    }
    advance()
    await done
    requireThat(!interrupted&&!signal.aborted&&chunks.length,'No recording kept.')
    return {blob:new Blob(chunks,{type:mime.split(';')[0]}),extension:mime.includes('mp4')?'mp4':'webm'}
  }finally{
    voice.stop();cancelAnimationFrame(animation)
    stream.getTracks().forEach(track=>track.stop())
    if(audio)audio.disconnect()
  }
}
