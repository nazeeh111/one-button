import {intro,secondsOf,subjectName,atTime,makeClip} from '../src/domain.js'
import {cleanProject} from '../src/book.js'
import {lineFilm} from '../src/line.js'
import {integer,check,shape,sum,limits,satisfies,plan,duration,validCut} from './timing.js'

export const rates=['24','25','30','24000/1001','30000/1001','60000/1001','48','50','60']
export function fps(media){
  check(rates.includes(media.rate),'Choose an available frame rate.')
  const [n,d=1]=media.rate.split('/').map(Number)
  return n/d
}
export function time(frames,media){
  // This is elapsed time, not SMPTE drop-frame timecode.
  const ms=Math.round(frames*1000/fps(media))
  const s=(ms%60000)/1000
  const part=Number.isInteger(s)?String(s):s.toFixed(3).replace(/0+$/,'')
  return ms>=60000?Math.floor(ms/60000)+':'+(s<10?'0':'')+part:part+' s'
}
export const units=(frames,media)=>time(frames,media)+' · '+frames+' f'
export const whole=cut=>sum(cut.map(duration))
export function sourceAt(spans,i){return sum(spans.slice(0,i))}
export function position(s,f){
  check(integer(f,0,s.spec.target-1),'That frame is outside this cut.')
  const i=s.cut.findIndex(c=>c.at+duration(c)>f)
  const c=s.cut[i]
  return {i,source:sourceAt(s.spec.spans,i)+c.from+f-c.at}
}
export function label(s,i){
  const {media,spec}=s
  if(media.type==='video')return 'Scene '+(i+1)
  const t=(sourceAt(spec.spans,i)+Math.floor(spec.spans[i]/2))/24
  const {clip}=atTime(media.project,t)
  if(media.project.kind==='message')return 'Card '+(i+1)
  const actor=subjectName(clip)
  return actor==='None'?clip.place:actor
}
export const title=s=>s.media.type==='video'?'Local footage':s.media.project.title
export function freshCut(media,spans){
  const spec={spans,target:sum(spans),rules:[]}
  return validateSession({media,spec,cut:plan(spec)})
}
export function studioCut(raw=intro()){
  const project=cleanProject(raw)
  return freshCut({type:'studio',rate:'24',project},project.clips.map(c=>c.seconds*24))
}
export function secondCut(){return studioCut(lineFilm())}
export function cardCut(){
  const lines=['I have an idea.','Give me a moment.','I’ll show you.','Stay with me.']
  return studioCut({kind:'message',title:'Give me a moment',clips:lines.map((caption,i)=>
    makeClip({caption,seconds:6,place:'Orbit',actor:'None',action:'Stay',palette:['Blue hour','Ember','Glacier','Jade'][i]}))})
}
export function parts(frames,count){
  check(integer(count,1,Math.min(frames,limits.shots)),'Choose fewer scenes.')
  return Array.from({length:count},(_,i)=>Math.floor(frames*(i+1)/count)-Math.floor(frames*i/count))
}
export function localCut(frames,rate,sound,partsCount=1){
  return freshCut({type:'video',rate,sound,frames},parts(frames,partsCount))
}
export function validateSession(data){
  check(shape(data,['spec','cut','media']),'Choose a cut with its source and timing.')
  const {media,spec,cut}=data
  check(media&&typeof media==='object')
  fps(media)
  check(satisfies(spec,cut),'The cut conflicts with its promises.')
  if(media.type==='studio'){
    check(shape(media,['type','rate','project'])&&media.rate==='24','Check this Studio source.')
    const project=cleanProject(media.project)
    check(secondsOf(project)*24===sum(spec.spans),'Wrong Studio source length.')
    return {media:{type:'studio',rate:'24',project},spec:structuredClone(spec),cut:structuredClone(cut)}
  }
  check(shape(media,['type','rate','sound','frames'])&&media.type==='video'&&typeof media.sound==='boolean'&&
    media.frames===sum(spec.spans),'Check the source frame count.')
  return structuredClone({media,spec,cut})
}
export function saveSession(s){
  return JSON.stringify({format:'OneButton/cut-1',edit:validateSession(s)})+'\n'
}
export function readSession(raw){
  check(typeof raw==='string'&&raw.length<1000000,'Choose an edit smaller than 1 MB.')
  const data=JSON.parse(raw)
  check(shape(data,['format','edit'])&&data.format==='OneButton/cut-1','Choose a Recut file.')
  return validateSession(data.edit)
}

export function splitSource(s,i,point){
  // Cutting the original material does not trim a single frame. Splitting
  // an approved edit would change the meaning of its rules, so the caller
  // must explicitly start a new version from the original first.
  const {spans,rules,target}=s.spec
  check(rules.length===0&&target===sum(spans),'Split the full source before trimming.')
  check(integer(point,1,spans[i]-1),'Choose a boundary inside the shot.')
  return freshCut(s.media,[...spans.slice(0,i),point,spans[i]-point,...spans.slice(i+1)])
}
export function framesForExport(s){
  const {spec,cut}=s
  validCut(spec.spans,cut)
  return cut.map((c,i)=>{
    const t=sourceAt(spec.spans,i)
    return {start:t+c.from,end:t+c.to,at:c.at}
  }).filter(c=>c.end>c.start)
}
export function manifest(input){
  const s=validateSession(input)
  return {format:'OneButton/assembly-1',frames:sum(s.spec.spans),rate:s.media.rate,
    output:s.spec.target,audio:s.media.type==='video'&&s.media.sound,clips:framesForExport(s)}
}

// OTIO 0.18, Clip.2. Only a fixed relative media name, never an imported
// URL or local path. Relink both tracks to the same flattened source.
export function otio(input){
  const s=validateSession(input),a=manifest(s),rate=fps(s.media)
  const instant=value=>({OTIO_SCHEMA:'RationalTime.1',value,rate})
  const range=(at,count)=>({OTIO_SCHEMA:'TimeRange.1',start_time:instant(at),duration:instant(count)})
  const node=(type,name)=>({OTIO_SCHEMA:type,metadata:{},name,source_range:null,effects:[],markers:[],enabled:true,color:null})
  const track=kind=>({...node('Track.1',kind==='Video'?'Picture':'Sound'),kind,
    children:a.clips.map((c,index)=>({...node('Clip.2','Shot '+(index+1)),source_range:range(c.start,c.end-c.start),
      media_references:{DEFAULT_MEDIA:{OTIO_SCHEMA:'ExternalReference.1',metadata:{},name:'',
        available_range:range(0,a.frames),available_image_bounds:null,target_url:'source.mp4'}},
      active_media_reference_key:'DEFAULT_MEDIA'}))})
  const tracks={...node('Stack.1','tracks'),children:[track('Video'),...(a.audio?[track('Audio')]:[])]}
  return {OTIO_SCHEMA:'Timeline.1',metadata:{},name:'Recut',global_start_time:instant(0),tracks}
}
