import {rates,fps} from './reel.js'
import {limits,check} from './timing.js'

// Inspect a local, flattened, non-fragmented QuickTime / MP4 file. Read
// headers and the movie index only. Never follow a URL or data reference.
const unsupported='Use a flattened constant-rate MP4 or MOV with one video track.'
const cap=32*1024*1024
function need(ok){check(ok,unsupported)}
function header(v,start,end){
  need(start+8<=end&&start+8<=v.byteLength)
  let size=v.getUint32(start),p=start+8
  const type=String.fromCharCode(...new Uint8Array(v.buffer,v.byteOffset+start+4,4))
  if(size===1){
    need(p+8<=end&&p+8<=v.byteLength)
    size=Number(v.getBigUint64(p));p+=8
  }else if(!size)size=end-start
  need(Number.isSafeInteger(size)&&p<=start+size&&start+size<=end)
  return {type,p,end:start+size}
}
function boxes(v,box){
  const list=[]
  for(let pos=box.p;pos<box.end;){
    const b=header(v,pos,box.end)
    list.push(b);pos=b.end
    need(list.length<=4096)
  }
  return list
}
function one(v,b,type,optional=false){
  const matches=boxes(v,b).filter(x=>x.type===type)
  if(optional&&!matches.length)return null
  need(matches.length===1)
  return matches[0]
}
function field(v,b,off){
  need(b.p+off+4<=b.end)
  return v.getUint32(b.p+off)
}
function times(v,b,signed,consume){
  const n=field(v,b,4)
  need(n>0&&n<=limits.frames&&b.end-b.p>=8+n*8)
  let j=0
  for(let k=0;k<n;k++){
    const runs=field(v,b,8+k*8),u=field(v,b,12+k*8)
    need(runs>0&&runs<=limits.frames-j)
    const value=signed?u|0:u
    for(let i=0;i<runs;i++)consume(j++,value)
  }
  return j
}
export async function inspect(file){
  need(Number.isSafeInteger(file.size)&&file.size>16)
  let v=null,total=0
  for(let offset=0;offset<file.size;){
    need(++total<=1024)
    const h=header(new DataView(await file.slice(offset,offset+16).arrayBuffer()),0,file.size-offset)
    need(h.type!=='moof')
    if(h.type==='moov'){
      need(!v&&h.end<=cap)
      v=new DataView(await file.slice(offset+h.p,offset+h.end).arrayBuffer())
    }
    offset+=h.end
  }
  need(v)
  const root={p:0,end:v.byteLength}
  need(!one(v,root,'mvex',true))
  let result=null,sound=0
  for(const track of boxes(v,root).filter(x=>x.type==='trak')){
    const mdia=one(v,track,'mdia'),hdlr=one(v,mdia,'hdlr')
    const kind=field(v,hdlr,8)
    if(kind===0x736f756e){sound++;continue}
    if(kind!==0x76696465)continue
    need(!result)
    const mdhd=one(v,mdia,'mdhd'),version=field(v,mdhd,0)>>>24
    need(version<=1)
    const scale=field(v,mdhd,version?20:12)
    need(scale>0)
    const st=one(v,one(v,mdia,'minf'),'stbl'),stts=one(v,st,'stts')
    const ctts=one(v,st,'ctts',true)
    const stamps=[]
    let end=0
    const frames=times(v,stts,false,(i,d)=>{
      need(d>0);stamps.push(end);end+=d
    })
    if(ctts){
      const v1=field(v,ctts,0)>>>24
      need(v1<=1)
      const size=times(v,ctts,v1===1,(i,d)=>{stamps[i]+=d})
      need(frames===size)
    }
    stamps.sort((a,b)=>a-b)
    const rate=rates.find(rate=>Math.abs(frames*scale/fps({rate})-end)<.51)
    need(rate)
    const tick=scale/fps({rate})
    check(stamps.every((t,i)=>Math.abs(t-stamps[0]-i*tick)<.501),
      'Use a constant-rate export. The frame intervals vary.')
    const edits=one(v,track,'edts',true)
    if(edits){
      const elst=one(v,edits,'elst')
      const long=field(v,elst,0)>>>24
      need(long<=1&&field(v,elst,4)===1)
      const start=long?field(v,elst,16)*4294967296+field(v,elst,20):field(v,elst,12)
      need(start===stamps[0]&&field(v,elst,long?24:16)===65536)
    }else need(stamps[0]===0)
    result={frames,rate}
  }
  need(result&&sound<=1)
  return {...result,sound:sound===1}
}
