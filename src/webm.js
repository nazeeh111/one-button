// Minimal single-track VP8 WebM. Segment offsets are relative to its payload.
// All exported frames have explicit timestamps, independent of rendering speed.
const ascii=v=>new TextEncoder().encode(v)
function concat(...arrays) {
  const out=new Uint8Array(arrays.reduce((n,a)=>n+a.length,0))
  let i=0
  for(const a of arrays){out.set(a,i);i+=a.length}
  return out
}
function uint(n,size=1) {
  while(n>=256**size)size++
  const out=new Uint8Array(size)
  for(let j=size-1;j>=0;j--){out[j]=n%256;n=Math.floor(n/256)}
  return out
}
function float(n){
  const out=new Uint8Array(8)
  new DataView(out.buffer).setFloat64(0,n)
  return out
}
function vint(n) {
  let w=1
  while(n>=2**(7*w)-1)w++
  return uint(n+2**(7*w),w)
}
function element(id,...pieces) {
  const list=pieces.map(item=>typeof item==='string'?ascii(item):typeof item==='number'?uint(item):item)
  const size=list.reduce((n,p)=>n+p.length,0)
  return concat(uint(id),vint(size),...list)
}
export function webm(width,height,fps,frames) {
  if(!frames.length||!frames[0].key)throw Error('The encoder did not produce a keyframe.')
  const e=element
  const header=e(0x1a45dfa3,e(0x4286,1),e(0x42f7,1),e(0x42f2,4),e(0x42f3,8),e(0x4282,'webm'),e(0x4287,2),e(0x4285,2))
  const info=e(0x1549a966,e(0x2ad7b1,1000000),e(0x4d80,'One Button'),e(0x5741,'One Button'),e(0x4489,float(frames.length*1000/fps)))
  const tracks=e(0x1654ae6b,e(0xae,e(0xd7,1),e(0x73c5,1),e(0x83,1),e(0x86,'V_VP8'),e(0x23e383,Math.round(1e9/fps)),e(0xe0,e(0xb0,width),e(0xba,height))))
  const clusters=[],cues=[]
  // Fixed width offsets make the size of the SeekHead independent of the movie.
  const pointers=(a,b,c)=>e(0x114d9b74,...[0x1549a966,0x1654ae6b,0x1c53bb6b].map((id,i)=>e(0x4dbb,e(0x53ab,uint(id)),e(0x53ac,uint([a,b,c][i],6)))))
  const pre=pointers(0,0,0).length
  let offset=pre+info.length+tracks.length
  for(let i=0;i<frames.length;){
    const start=frames[i].time
    const blocks=[]
    cues.push(e(0xbb,e(0xb3,start),e(0xb7,e(0xf7,1),e(0xf1,offset))))
    do {
      const f=frames[i++]
      if(f.time-start>32767||f.time<start)throw Error('Movie timestamp outside the current cluster.')
      blocks.push(e(0xa3,uint(129),uint(f.time-start,2),uint(f.key?128:0),f.bytes))
    }while(i<frames.length&&!frames[i].key)
    const cluster=e(0x1f43b675,e(0xe7,start),...blocks)
    offset+=cluster.length
    clusters.push(cluster)
  }
  const index=e(0x1c53bb6b,...cues)
  return new Blob([header,uint(0x18538067),vint(offset+index.length),pointers(pre,pre+info.length,offset),info,tracks,...clusters,index],{type:'video/webm'})
}
export async function encode(canvas,draw,length,progress,signal) {
  if(typeof VideoEncoder==='undefined'||typeof VideoFrame==='undefined')return null
  const fps=24,n=Math.round(length*fps)
  const config={codec:'vp8',width:canvas.width,height:canvas.height,framerate:fps,bitrate:3900000,latencyMode:'realtime'}
  if(!(await VideoEncoder.isConfigSupported(config)).supported)return null
  const frames=[]
  let failed=null
  const encoder=new VideoEncoder({
    error:err=>{failed=err},
    output:chunk=>{
      const bytes=new Uint8Array(chunk.byteLength)
      chunk.copyTo(bytes)
      frames.push({key:chunk.type==='key',time:Math.round(chunk.timestamp/1000),bytes})
    }
  })
  try{
    encoder.configure(config)
    for(let i=0;i<n;i++){
      if(signal.aborted)return null
      if(failed)throw failed
      draw(i/fps)
      const frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)})
      try{encoder.encode(frame,{keyFrame:i%(fps*2)===0})}finally{frame.close()}
      if(encoder.encodeQueueSize>9||i%4===0){
        progress(i/n)
        do{await new Promise(resolve=>setTimeout(resolve,0))}
        while(!signal.aborted&&!failed&&encoder.encodeQueueSize>9)
      }
    }
    if(signal.aborted)return null
    await encoder.flush()
    if(failed)throw failed
    if(frames.length!==n)throw Error('The encoder skipped a frame. Try the standalone player.')
    return webm(canvas.width,canvas.height,fps,frames)
  }finally{
    if(encoder.state!=='closed')encoder.close()
  }
}
