import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {once} from 'node:events'
import {spawn,spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {documentary,showInk,captionsInk} from '../workshop/documentary.js'
import {waveFile} from '../workshop/sound.js'
import {milliseconds} from '../workshop/art.js'

const story=documentary(JSON.parse(readFileSync('workshop/ink.json')))
const fps=24
const frames=milliseconds(story)*fps/1000
assert.equal(frames,1248)
const vtt='demo/ink-tide-making.vtt'
if(process.argv.includes('--captions'))writeFileSync(vtt,captionsInk(),{flag:'wx'})
else assert.equal(readFileSync(vtt,'utf8'),captionsInk())
const pics=[38,223,316,366,571,651,846,1111,1196]
const stack=process.argv.includes('--stack')
const execute=process.argv.includes('--movie')
const inspect=process.argv.includes('--stills')
const renderer='workshop/Frames.swift'
const digest=createHash('sha256').update(readFileSync(renderer)).digest('hex').slice(0,16)
const root='work/native/ink'
mkdirSync(root,{recursive:true})
mkdirSync('work/native/cache',{recursive:true})
const binary=root+'/draw-'+digest
let layers=[]
let layerNumber=0
function surface(width,height,ops){
  const gradient=(...args)=>({args,stops:[],addColorStop(t,color){this.stops.push([t,color])}})
  let state={globalAlpha:1,font:'500 32px Inter',textAlign:'left',textBaseline:'alphabetic',fillStyle:'#000000'}
  const stack=[]
  const api={
    canvas:{width,height},
    createLinearGradient:gradient,
    createRadialGradient:gradient,
    setTransform:(...nums)=>assert.deepEqual(nums,[1,0,0,1,0,0]),
    drawImage:(source,x,y)=>ops.push(['image',source.id,x,y]),
    save:()=>{stack.push({...state});ops.push(['save'])},
    restore:()=>{assert.ok(stack.length);state=stack.pop();ops.push(['restore'])},
    measureText:s=>({width:[...s].reduce((n,ch)=>n+(' iI.,l'.includes(ch)?9:'mw'.includes(ch)?27:18),0)}),
    fillText:(s,x,y)=>{
      const [weight,size]=state.font.split(' ')
      ops.push(['text',s,x,y,parseFloat(size),Number(weight),state.fillStyle,state.textAlign,state.textBaseline])
    }
  }
  for(const key of ['scale','translate','rotate','beginPath','moveTo','lineTo','arc','ellipse',
    'closePath','quadraticCurveTo','bezierCurveTo','roundRect','fill','stroke','fillRect']){
    api[key]=(...args)=>{assert.ok(args.every(Number.isFinite));ops.push([key,...args])}
  }
  return new Proxy(api,{
    set(_,name,value){
      if(['fillStyle','strokeStyle','lineWidth','lineCap','globalAlpha'].includes(name))ops.push([name,value])
      else if(!['textAlign','textBaseline','font'].includes(name))throw Error('Unknown canvas attribute '+name)
      state[name]=value
      return true
    },
    get(obj,name){return Object.hasOwn(obj,name)?obj[name]:state[name]}
  })
}
// Offscreen bitmap layers are drawn once, just as in Workshop.
globalThis.document={createElement(name){
  assert.equal(name,'canvas')
  const layer={ops:[],id:++layerNumber}
  layers.push(layer)
  return {id:layer.id,getContext(){return surface(this.width,this.height,layer.ops)}}
}}
function paint(number){
  layers=[]
  const ops=[]
  showInk(surface(1280,720,ops),story,number*1000/fps)
  return JSON.stringify({number,ops,layers})+'\n'
}
if(!execute&&!inspect){
  for(const frame of pics)assert.ok(paint(frame).length>150)
  console.log('Verified Ink Tide timeline, drawing instructions and caption timing.')
  process.exit(0)
}
if(!existsSync(binary)){
  const result=spawnSync('xcrun',['swiftc','-swift-version','5','-warnings-as-errors','-module-cache-path','work/native/cache',renderer,'-o',binary],{stdio:'inherit'})
  assert.equal(result.status,0,'Swift renderer failed')
}
async function render(stills){
  const destination='dist/ink-tide.mp4'
  if(!stills&&existsSync(destination))throw Error('Preserve the existing film before making a new master.')
  const stream=spawn(binary,stills?[root]:[],{stdio:['pipe',stills?'ignore':'pipe','inherit']})
  const jobs=[once(stream,'exit')]
  if(!stills){
    mkdirSync('dist',{recursive:true})
    const audio=root+'/sound.wav'
    const waveform=Buffer.from(waveFile(story))
    if(existsSync(audio))assert.ok(waveform.equals(readFileSync(audio)),'Old sound needs review')
    else writeFileSync(audio,waveform,{flag:'wx'})
    const writer=spawn(stack?'stack+':'ffmpeg',[...(stack?['media','ffmpeg']:[]),'-hide_banner','-v','error','-n',
      '-f','rawvideo','-pixel_format','rgba','-video_size','1280x720','-framerate',String(fps),'-i','pipe:0','-i',audio,
      '-map','0:v','-map','1:a','-c:v','libx264','-preset','fast','-pix_fmt','yuv420p','-threads','3','-crf','16',
      '-c:a','aac','-b:a','128k','-ar','48000','-movflags','+faststart',destination],{stdio:['pipe','inherit','inherit']})
    writer.stdin.on('error',()=>stream.stdout.destroy())
    stream.stdout.pipe(writer.stdin)
    jobs.push(once(writer,'exit'))
  }
  stream.stdin.on('error',err=>console.error('Renderer input closed',err.code))
  for(const index of (stills?pics:Array.from({length:frames},(_,i)=>i))){
    if(!stream.stdin.write(paint(index)))await once(stream.stdin,'drain')
    if(!stills&&index%120===0)console.log('Frame',index,'of',frames)
  }
  stream.stdin.end()
  for(const [status] of await Promise.all(jobs))assert.equal(status,0,'Render failed')
}
// Each process needs its own background command stream.
if(execute&&inspect)throw Error('Render stills and the movie in separate runs.')
if(inspect)await render(true)
if(execute)await render(false)
console.log('Rendered',execute?frames+' motion frames':pics.length+' selected stills.')
