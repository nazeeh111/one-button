// Render fixed-size sections. Resume only verified sections from the same renderer
// and timeline. Every section starts at an absolute frame, including dissolves.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, existsSync, writeFileSync, renameSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { lineFilm } from '../src/line.js'
import { parseImport } from '../src/book.js'
import { secondsOf, intro } from '../src/domain.js'
import { rehearsal } from '../src/replay.js'
const replay=process.argv.includes('--replay')
const stack=process.argv.includes('--stack')
const line=process.argv.includes('--line')
if(line&&replay)throw Error('Choose one film.')
const document='demo/a-question-takes-wing.onebutton.json'
if(line&&JSON.stringify(parseImport(readFileSync(document,'utf8')).project)!==JSON.stringify(lineFilm()))throw Error('Rebuild the studio before mastering this film.')
const frames=Math.round(24*(replay?rehearsal().duration:secondsOf(line?lineFilm():intro())))
const startName=replay?'switch-replay':line?'a-question-takes-wing':'when-the-sea-looked-up'
const width=Number(process.env.WIDTH||(replay?1280:1920))
const content=createHash('sha256')
for(const file of ['src/domain.js','src/paint.js','src/actors.js','src/beacon.js','src/render.js','src/ink.js','scripts/film.js','scripts/surfaces.js','assets/InterVariable.woff2'])content.update(readFileSync(file))
if(line)content.update(readFileSync(document))
if(replay){content.update(readFileSync('src/replay.js'));content.update(JSON.stringify(rehearsal()))}
const id=content.digest('hex').slice(0,14)
const root='work/'+startName+'-'+width+'-'+id
const target='dist/'+startName+'.mp4'
mkdirSync(root,{recursive:true})
mkdirSync('dist',{recursive:true})
function media(bin,flags,opts={}) {
  return spawnSync(stack?'stack+':bin,[...(stack?['media',bin]:[]),...flags],{encoding:'utf8',...opts})
}
function verify(path,count) {
  if(!existsSync(path))return false
  const probe=media('ffprobe',['-v','error','-show_entries','stream=codec_name,width,height,nb_frames,duration,r_frame_rate','-of','json',path])
  if(probe.status!==0)return false
  const streams=JSON.parse(probe.stdout).streams
  return streams.length===1&&streams[0].codec_name==='h264'&&streams[0].width===width&&streams[0].height===width*9/16&&
    Number(streams[0].nb_frames)===count&&Math.abs(Number(streams[0].duration)-count/24)<.001&&streams[0].r_frame_rate==='24/1'
}
function safelyMove(path,dest) {
  if(existsSync(dest))throw Error('Existing output, choose another path: '+dest)
  renameSync(path,dest)
}
if(existsSync(target))throw Error('Output already exists. Verify it or choose a separate working tree before rendering: '+target)
let list=''
const slice=120
for(let i=0;i<frames;i+=slice){
  const n=Math.min(slice,frames-i),name='part-'+i+'.mp4',path=root+'/'+name
  list+="file '"+name+"'\n"
  if(verify(path,n)){console.log('Verified existing',path);continue}
  const tmp=root+'/writing-'+process.pid+'-'+name
  const proc=spawnSync(process.execPath,['scripts/film.js',...(stack?['--stack']:[]),...(replay?['--replay']:[]),...(line?[document]:[]),tmp],{stdio:'inherit',env:{...process.env,WIDTH:String(width),FIRST_FRAME:String(i),FRAME_COUNT:String(n)}})
  if(proc.status!==0||!verify(tmp,n))throw Error('Could not verify '+tmp)
  safelyMove(tmp,path)
  console.log('Checked',i+n,'of',frames)
}
writeFileSync(root+'/concat.txt',list)
const movie=root+'/master-'+process.pid+'.mp4'
const result=media('ffmpeg',['-n','-loglevel','error','-f','concat','-safe','1','-i',root+'/concat.txt','-c','copy','-movflags','+faststart',movie],{stdio:'inherit'})
if(result.status!==0||!verify(movie,frames))throw Error('Could not join sections')
safelyMove(movie,target)
console.log('Verified',target,frames+' frames')
