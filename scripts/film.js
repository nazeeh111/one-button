// Offline reference renderer. Produces a silent master from the same frame functions as the UI.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { surface } from './surfaces.js'
import { intro, secondsOf } from '../src/domain.js'
import { rehearsal,replayFrame } from '../src/replay.js'
import { parseImport } from '../src/book.js'
import { readFileSync } from 'node:fs'

const isDemo=process.argv.includes('--replay')
const file=process.argv.find(a=>a.endsWith('.json'))
const project=file?parseImport(readFileSync(file,'utf8')).project:intro()
if(!project)throw Error('Expected an exported project JSON file.')
const show=isDemo?rehearsal():null
const w=Number(process.env.WIDTH||(isDemo?1280:1920))
if(!Number.isInteger(w)||w<320||w>3840||w%32)throw Error('WIDTH must be a multiple of 32 between 320 and 3840.')
const fps=24
const duration=isDemo?show.duration:secondsOf(project)
const totalFrames=Math.round(duration*fps)
const first=Number(process.env.FIRST_FRAME||0)
const frames=Number(process.env.FRAME_COUNT||totalFrames-first)
if(!Number.isInteger(first)||!Number.isInteger(frames)||first<0||frames<1||first+frames>totalFrames)throw Error('Invalid frame range')
mkdirSync('dist',{recursive:true})
const out=process.argv.find(a=>a.endsWith('.mp4'))||('dist/'+(isDemo?'switch-replay':'when-the-sea-looked-up')+'.mp4')
if(existsSync(out))throw Error('Choose an unused output path: '+out)
const {draw,canvas}=surface(w)
const ctx=canvas.getContext('2d')
const useStack=process.argv.includes('--stack')
const cmd=useStack?'stack+':'ffmpeg'
const child=spawn(cmd,[...(useStack?['media','ffmpeg']:[]),'-hide_banner','-loglevel','error','-n',
  '-f','rawvideo','-pixel_format','rgba','-video_size',w+'x'+canvas.height,
  '-framerate',String(fps),'-i','pipe:0','-an','-c:v','libx264','-preset','fast',
  '-pix_fmt','yuv420p','-threads','3','-crf','17','-movflags','+faststart',out],{stdio:['pipe','inherit','inherit']})
const finish=once(child,'exit')
child.stdin.on('error',err=>{console.error(err.message);process.exitCode=1})
console.log('Rendering',out,frames,'frames')
for(let i=0;i<frames;i++){
  if(child.exitCode!==null||child.stdin.destroyed)throw Error('Encoder stopped early')
  const t=(first+i)/fps
  if(show)replayFrame(ctx,draw,show,t)
  else draw.film(project,t)
  if(!child.stdin.write(Buffer.from(canvas.data())))await once(child.stdin,'drain')
  if(i%(fps*2)===0)console.log(i+'/'+frames,Math.round(process.memoryUsage().rss/1048576)+' MiB')
}
child.stdin.end()
const [code]=await finish
if(code!==0)throw Error('Encoder failed with code '+code)
console.log(frames, 'frames written to',out)
