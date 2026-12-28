import { fields, motion, camera, clamp } from './domain.js'
import { colors } from './paint.js'

// An open, content-independent animation rig. Y is up, the camera looks down -Z.
// Import the GLB in a DCC and parent any object to "One Button Motion".
export function samples(clip,fps=24){
  const times=[],positions=[],lens=[],view=[],rotation=[],scale=[]
  const size=[.38,.64,1,1.44,2.1][fields.size.indexOf(clip.size)]
  const n=clip.seconds*fps
  for(let i=0;i<=n;i++){
    const t=i/n,[u,v]=motion(clip,t),[zoom,pan]=camera(clip,t)
    const [a,b]=motion(clip,Math.min(1,t+1/n)),[x,y]=motion(clip,Math.max(0,t-1/n))
    const bank=clamp((b-y)*3,-.51,.51)
    const turn=clamp((a-x)*4,-.8,.8)
    const sy=Math.sin(turn/2),cy=Math.cos(turn/2),sz=Math.sin(-bank/2),cz=Math.cos(bank/2)
    times.push(i/fps)
    positions.push(16*(u-.5),9*(.5-v),0)
    view.push(-16*pan/zoom,0,12/zoom)
    scale.push(size,size,size)
    rotation.push(sy*sz,sy*cz,cy*sz,cy*cz)
  }
  return {times,positions,view,rotation,scale}
}
export function rig(clip) {
  const tracks=samples(clip)
  const colorset=colors(clip.palette)
  const rgb=hex=>[1,3,5].map(i=>(parseInt(hex.slice(i,i+2),16)/255)**2.2)
  const material=(name,hex)=>({name,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[...rgb(hex),1],metallicFactor:.05,roughnessFactor:.66}})
  const json={
    asset:{version:'2.0',generator:'One Button'},scene:0,
    scenes:[{name:'One Button · movement study',nodes:[0,2,3]}],
    nodes:[
      {name:'One Button Motion',children:[1]},
      {name:'Folded paper · replace me',mesh:0},
      {name:'One Button Camera',camera:0},
      {name:'Key',translation:[2,4,6],extensions:{KHR_lights_punctual:{light:0}}}
    ],
    extensionsUsed:['KHR_lights_punctual'],
    extensions:{KHR_lights_punctual:{lights:[{type:'point',name:'Key',color:rgb(colorset.moon),intensity:[22,48,96,182,280][fields.light.indexOf(clip.light)]}]}},
    cameras:[{name:'Perspective',type:'perspective',perspective:{aspectRatio:16/9,yfov:2*Math.atan(4.5/12),znear:.05,zfar:200}}],
    meshes:[{name:'Paper glider',primitives:[]}],
    materials:[material('Light',colorset.moon),material('Edge',colorset.fire),material('Night',colorset.rim)],
    animations:[{name:'One Button · '+clip.curve,samplers:[],channels:[]}],
    bufferViews:[],accessors:[],buffers:[]
  }
  const parts=[]
  let length=0
  function add(list,width,bounds=false,geometry=false) {
    const a=new Float32Array(list)
    const i=parts.length
    parts.push(new Uint8Array(a.buffer))
    json.bufferViews.push({buffer:0,byteOffset:length,byteLength:a.byteLength,...(geometry?{target:34962}:{})})
    const accessor={bufferView:i,componentType:5126,count:a.length/width,type:width===1?'SCALAR':'VEC'+width}
    if(bounds){
      const cols=Array.from({length:width},(_,k)=>a.filter((v,j)=>j%width===k))
      accessor.min=cols.map(v=>Math.min(...v))
      accessor.max=cols.map(v=>Math.max(...v))
    }
    json.accessors.push(accessor)
    length+=a.byteLength
    return i
  }
  const nose=[1.27,0,0],stern=[-.91,.06,0],fold=[-.73,-.4,.04],tip=[-.14,.03,.13]
  const pieces=[
    [nose,stern,[-1.15,.5,-1],nose,[-1.15,.5,-1],tip],
    [nose,[-1.16,.43,1.18],stern,nose,tip,[-1.16,.43,1.18]],
    [nose,fold,stern,nose,tip,fold]
  ]
  for(const [i,points] of pieces.entries()){
    json.meshes[0].primitives.push({attributes:{POSITION:add(points.flat(),3,true,true)},material:i,mode:4})
  }
  const input=add(tracks.times,1,true)
  for(const [node,path,data,w] of [[0,'translation','positions',3],[0,'rotation','rotation',4],[0,'scale','scale',3],[2,'translation','view',3]]){
    const anim=json.animations[0]
    anim.channels.push({sampler:anim.samplers.length,target:{node,path}})
    anim.samplers.push({input,output:add(tracks[data],w),interpolation:clip.curve==='Steps'?'STEP':'LINEAR'})
  }
  json.buffers=[{byteLength:length}]
  const raw=new TextEncoder().encode(JSON.stringify(json))
  const n=(raw.length+3)&~3
  const out=new Uint8Array(28+n+length), view=new DataView(out.buffer)
  function word(i,v){view.setUint32(i,v,true)}
  word(0,0x46546c67);word(4,2);word(8,out.length)
  word(12,n);word(16,0x4e4f534a)
  out.fill(32,20,20+n)
  out.set(raw,20)
  word(20+n,length);word(24+n,0x004e4942)
  let i=28+n
  for(const p of parts){out.set(p,i);i+=p.length}
  return out
}
