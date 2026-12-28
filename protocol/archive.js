import {check,utf8} from './review.js'

// Reproducible ZIP32 store-only writer. Inputs are named by the adapter, never
// by a supplied archive. We do not decompress any untrusted data.
const table=Uint32Array.from({length:256},(_,v)=>{
  for(let bit=0;bit<8;bit++)v=(v&1)?(0xedb88320^(v>>>1)):(v>>>1)
  return v
})
export function crc32(bytes){
  let v=0xffffffff
  for(let i=0;i<bytes.length;i++)v=(v>>>8)^table[(v^bytes[i])&255]
  return (v^0xffffffff)>>>0
}
function header(length) {
  const data=new Uint8Array(length),v=new DataView(data.buffer)
  return {data,short:(i,n)=>v.setUint16(i,n,true),long:(i,n)=>v.setUint32(i,n,true)}
}
export function archive(entries) {
  check(entries.length>0&&entries.length<=512,'Export requires 1 to 512 files.')
  const chunks=[],directory=[],seen=new Set()
  let offset=0,centralSize=0
  for(const {path,bytes} of entries){
    check(typeof path==='string'&&path.split('/').every(part=>part&&part!=='.'&&part!=='..'&&!/[:\\\x00-\x1f]/.test(part)),'Unsafe archive name.')
    const key=path.normalize('NFC').toLowerCase()
    check(!seen.has(key),'Repeated archive name.')
    seen.add(key)
    const name=utf8(path),size=bytes.byteLength
    check(name.length<65536&&offset+size<0x7fff0000,'Archive is too large.')
    const crc=crc32(bytes)
    const local=header(30)
    local.long(0,0x04034b50)
    local.short(4,20);local.short(6,0x0800);local.short(12,33)
    local.long(14,crc);local.long(18,size);local.long(22,size);local.short(26,name.length)
    const central=header(46)
    central.long(0,0x02014b50);central.short(4,20);central.short(6,20);central.short(8,0x0800)
    central.short(14,33);central.long(16,crc);central.long(20,size);central.long(24,size)
    central.short(28,name.length);central.long(42,offset)
    chunks.push(local.data,name,bytes)
    directory.push(central.data,name)
    offset+=30+name.length+size
    centralSize+=46+name.length
  }
  const end=header(22)
  end.long(0,0x06054b50);end.short(8,entries.length);end.short(10,entries.length)
  end.long(12,centralSize);end.long(16,offset)
  return new Blob([...chunks,...directory,end.data],{type:'application/zip'})
}
