// Ordered vocabulary. A trained model refers to values by their positions.
export const fields = {
  place: ['Beacon', 'Fjords', 'City', 'Forest', 'Dunes', 'Deep sea', 'Orbit', 'Viaduct'],
  actor: ['Sky whale', 'Sailboat', 'Red kite', 'Birds', 'Balloon', 'Moth', 'Moon jelly', 'None'],
  palette: ['Blue hour', 'Ember', 'Glacier', 'Rose', 'Jade', 'Ink', 'Gold', 'Midnight'],
  weather: ['Stars', 'Rain', 'Snow', 'Fireflies', 'Clear', 'Meteor shower'],
  action: ['Float', 'Cross right', 'Cross left', 'Rise', 'Dive', 'Stay'],
  size: ['Distant', 'Small', 'Medium', 'Large', 'Immense'],
  light: ['Shadow', 'Low', 'Soft', 'Bright', 'Radiant'],
  lens: ['Wide', 'Push in', 'Pull out', 'Pan left', 'Pan right', 'Close'],
  seconds: [1, 2, 3, 4, 5, 6, 8, 10, 12],
  curve: ['Flow', 'Straight', 'Steps', 'Rush', 'Linger'],
  cut: ['Cut', 'Dissolve', 'Fade through black']
}
export const fieldNames = {
  place:'World', actor:'Subject', palette:'Palette', weather:'Atmosphere',
  action:'Movement', size:'Scale', light:'Exposure', lens:'Camera',
  seconds:'Duration', curve:'Rhythm', cut:'Transition', path:'Handmade path', caption:'Caption', ink:'Handmade figure'
}
export const shared = ['palette','action','size','light','lens','seconds','curve','cut','path','ink']
export const modelFields = ['place','actor','palette','weather','action','size','light','lens','seconds','curve','cut']
// The optional figure is separate from the model's fixed vocabulary.
export const figureStyles=['Wings','Star map','Ribbon fish']
export const clipKeys = [...modelFields, 'path', 'caption','ink']
export const maxClips = 60
export const maxPoints = 24
export const maxProjects = 20
export const maxWords = 40
export const maxText = 180
export const copy = value => structuredClone(value)
export const same = (a,b) => JSON.stringify(a) === JSON.stringify(b)
export const clamp = (x, min=0, max=1) => Math.max(min, Math.min(max, x))
export const mix = (a,b,t) => a+(b-a)*t

export function rng(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) | 0
    let z = Math.imul(state ^ (state >>> 15), 1 | state)
    z ^= z + Math.imul(z ^ (z >>> 7), 61 | z)
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296
  }
}

export function makeClip(patch={}) {
  return {
    place:'Beacon', actor:'Sky whale', palette:'Blue hour', weather:'Stars', action:'Float',
    size:'Large', light:'Soft', lens:'Wide', seconds:5, curve:'Flow', cut:'Cut',
    path:[], caption:'', ...patch
  }
}
export function tell(clip, key) {
  if(key==='ink')return clip.ink?clip.ink.style+' · '+clip.ink.points.length+' points':'No figure'
  if (key==='seconds') return clip.seconds+' s'
  if (key==='path') return clip.path.length ? clip.path.length+' points' : 'No path'
  if (key==='caption') return clip.caption || 'No caption'
  return clip[key]
}
export function subjectName(clip){
  return clip.ink?[clip.actor==='None'?'':clip.actor,clip.ink.style].filter(Boolean).join(' + '):clip.actor
}
export function detail(clip, kind='film') {
  if (kind==='message') return clip.caption || 'Empty message'
  return [clip.actor==='None'?(clip.ink?'':'Empty scene'):clip.actor,clip.ink?.style, clip.place, clip.palette, clip.weather, clip.path.length?'Custom path':clip.action, clip.lens, tell(clip,'seconds'),clip.caption].filter(Boolean).join(' · ')
}
export function describe(before,after) {
  return clipKeys.filter(k=>!same(before[k],after[k])).map(k=>fieldNames[k]+' → '+tell(after,k))
}
export function secondsOf(project) {
  return project.clips.reduce((total,shot)=>total+shot.seconds,0)
}
export function clockText(s) {
  return [Math.floor(s/60),Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':')
}
export function atTime(project, seconds) {
  let start=0
  for (let i=0;i<project.clips.length;i++) {
    const clip=project.clips[i]
    if (seconds<start+clip.seconds || i===project.clips.length-1)
      return {i,clip,start,t:clamp((seconds-start)/clip.seconds)}
    start+=clip.seconds
  }
}
export function intro() {
  return {title:'When the Sea Looked Up',kind:'film',clips:[
    makeClip({lens:'Push in',seconds:6}),
    makeClip({place:'Fjords',actor:'Sailboat',weather:'Rain',palette:'Glacier',lens:'Pan right',size:'Small',action:'Cross right',seconds:4}),
    makeClip({place:'Deep sea',actor:'Moon jelly',palette:'Midnight',action:'Rise',weather:'Fireflies',size:'Medium',lens:'Pull out',seconds:4,cut:'Dissolve'}),
    makeClip({place:'Deep sea',actor:'Sky whale',palette:'Jade',action:'Rise',weather:'Clear',size:'Immense',lens:'Wide',seconds:5}),
    makeClip({place:'Orbit',actor:'Sky whale',palette:'Rose',action:'Cross left',weather:'Meteor shower',size:'Large',lens:'Pull out',seconds:5,cut:'Dissolve'}),
    makeClip({place:'Beacon',actor:'Red kite',palette:'Gold',action:'Rise',weather:'Clear',size:'Small',lens:'Pan left',seconds:4}),
    makeClip({place:'Beacon',actor:'Sky whale',palette:'Blue hour',action:'Float',size:'Small',light:'Bright',lens:'Pull out',seconds:6,cut:'Dissolve',path:[[2,3],[4,2],[6,2],[7,1]]})
  ]}
}
export function blank(kind='film',n=1) {
  return {kind,title:(kind==='film'?'Film ':'Message ')+n,clips:[makeClip(kind==='film'?{actor:'None',place:'Fjords',weather:'Clear'}:{size:'Medium',action:'Stay',weather:'Clear',place:'Orbit',actor:'None'})]}
}
export function validValue(k,v) {
  if(k==='path') return Array.isArray(v)&&v.length<=maxPoints&&v.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(n=>Number.isFinite(n)&&n>=0&&n<=8))
  if(k==='ink')return !!v&&Object.keys(v).length===2&&Object.hasOwn(v,'style')&&Object.hasOwn(v,'points')&&
    figureStyles.includes(v.style)&&validValue('path',v.points)&&v.points.length>=2&&
    v.points.some(([x,y])=>Math.abs(x-v.points[0][0])+Math.abs(y-v.points[0][1])>=.01)
  if(k==='caption') return typeof v==='string'&&v.length<=maxText
  return Object.hasOwn(fields,k)&&fields[k].includes(v)
}
export function validClip(c) {
  return !!c && typeof c==='object' && !Array.isArray(c)&&Object.keys(c).every(k=>clipKeys.includes(k)) &&
    clipKeys.every(k=>k==='ink'&&!Object.hasOwn(c,k)||validValue(k,c[k]))
}
export function validProject(p) {
  return !!p && ['film','message'].includes(p.kind) && typeof p.title==='string' && p.title.trim().length>0 && p.title.length<=70 &&
    Array.isArray(p.clips) && p.clips.length>=1 && p.clips.length<=maxClips && p.clips.every(validClip)
}
export function ease(curve,t) {
  t=clamp(t)
  if(curve==='Straight') return t
  if(curve==='Steps') return Math.floor(t*8)/8
  if(curve==='Rush') return 1-(1-t)**3
  if(curve==='Linger') return t**3
  return t*t*(3-2*t)
}
// Shape-preserving interpolation keeps each segment inside its two end points.
export function motion(clip,time) {
  const t=ease(clip.curve,time)
  if(clip.path.length){
    const s=t*(clip.path.length-1), i=Math.min(Math.floor(s),clip.path.length-1)
    const a=clip.path[i], b=clip.path[Math.min(i+1,clip.path.length-1)]
    const u=clip.curve==='Flow'?ease('Flow',s-i):s-i
    return [mix(a[0],b[0],u)/8,mix(a[1],b[1],u)/8]
  }
  switch(clip.action) {
    case 'Cross right':return [mix(.12,.88,t),.46-.045*Math.sin(t*Math.PI)]
    case 'Cross left':return [mix(.88,.12,t),.46-.045*Math.sin(t*Math.PI)]
    case 'Rise':return [.54+.05*Math.sin(t*3),mix(.8,.23,t)]
    case 'Dive':return [.56-.06*Math.sin(t*3),mix(.23,.82,t)]
    case 'Stay':return [.5,.5]
    default:return [.57+.13*t,.415-.04*Math.sin(t*4)]
  }
}
export function camera(clip,time) {
  const t=ease(clip.curve,time)
  switch(clip.lens) {
    case 'Push in': return [1+.22*t,0]
    case 'Pull out': return [1+.32*(1-t),0]
    case 'Pan left':return [1.25,.115*(2*t-1)]
    case 'Pan right':return [1.25,.115*(1-2*t)]
    case 'Close':return [1.55,0]
    default:return [1,0]
  }
}
