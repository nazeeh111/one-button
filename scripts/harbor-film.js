// Render the browser scene through a small native drawing layer. No npm
// installation, external media or GUI permission is required on a Mac.
import {existsSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {spawn,spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {drawHarbor} from '../desktop/Web/harbor.js'
import {performanceScore,captions} from './harbor-score.js'
const score=performanceScore()
const root='work/native/harbor'
mkdirSync(root,{recursive:true})
mkdirSync('work/native/cache',{recursive:true})
const verify=process.argv.includes('--check')
function deliver(file,value){
  const bytes=Buffer.from(value)
  if(verify||existsSync(file)){
    if(!readFileSync(file).equals(bytes))throw Error('Unexpected replay at '+file)
  }else writeFileSync(file,bytes,{flag:'wx'})
}
deliver('demo/the-wrong-light.json',JSON.stringify(score,null,2)+'\n')
deliver('demo/the-wrong-light.vtt',captions(score))
console.log('The Wrong Light',score.frames,'frames. Extra taps:',score.corrections)
if(verify)process.exit(0)

function painting(lights,whale=true){
  // Record the same canvas operations as the interactive application.
  const out=[]
  const gradients=(kind,args)=>({kind,args,colors:[],addColorStop(t,c){this.colors.push([t,c])}})
  const api={
    createLinearGradient:(...args)=>gradients('linear',args),
    createRadialGradient:(...args)=>gradients('radial',args)
  }
  for(const key of ['save','restore','scale','translate','beginPath','moveTo','lineTo','arc',
    'closePath','quadraticCurveTo','bezierCurveTo','fill','stroke','fillRect']){
    api[key]=(...values)=>{out.push([key,...values])}
  }
  const ctx=new Proxy(api,{set(obj,name,value){
    if(!['fillStyle','strokeStyle','lineWidth','globalAlpha'].includes(name))throw Error('Unsupported '+name)
    out.push([name,value])
    return true
  }})
  drawHarbor({getContext:()=>ctx},lights,[],1280,512,1,whale)
  return out
}
const full=score.original.map(()=>true)
const data={score,dark:painting(score.original),lit:painting(full,false),arrival:painting(full)}
const plan=JSON.stringify(data)
const swift='desktop/Artwork/Replay.swift'
const key=createHash('sha256').update(plan).update(readFileSync(swift)).digest('hex').slice(0,12)
const instructions=root+'/'+key+'.json'
deliver(instructions,plan)
const bin=root+'/draw-'+key
if(!existsSync(bin)){
  const c=spawnSync('xcrun',['swiftc','-swift-version','5','-warnings-as-errors','-module-cache-path','work/native/cache',swift,'-o',bin],{stdio:'inherit'})
  if(c.status!==0)throw Error('Could not build the replay renderer')
}
const posters=spawnSync(bin,[instructions,'--posters',root],{stdio:'inherit'})
if(posters.status!==0)throw Error('Could not render the stills')
if(process.argv.includes('--posters'))process.exit(0)
const target='dist/the-wrong-light.mp4'
mkdirSync('dist',{recursive:true})
if(existsSync(target))throw Error('Master exists. Check it before rendering to a new output folder.')
const stack=process.argv.includes('--stack')
const writer=spawn(stack?'stack+':'ffmpeg',[...(stack?['media','ffmpeg']:[]),'-hide_banner','-v','error','-n',
  '-f','rawvideo','-pixel_format','rgba','-video_size','1280x720','-framerate','24','-i','pipe:0',
  '-an','-c:v','libx264','-preset','fast','-pix_fmt','yuv420p','-threads','3','-crf','16','-movflags','+faststart',target],{stdio:['pipe','inherit','inherit']})
const frames=spawn(bin,[instructions,'--film'],{stdio:['ignore','pipe','inherit']})
const finished=Promise.all([once(frames,'exit'),once(writer,'exit')])
writer.stdin.on('error',()=>{frames.stdout.destroy()})
frames.stdout.pipe(writer.stdin)
const [[a],[b]]=await finished
if(a!==0||b!==0)throw Error('Frame generation or video encoding failed')
console.log('Rendered',target)
