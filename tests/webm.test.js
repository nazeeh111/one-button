// An independent parser for the subset this writer emits. The optional
// FFmpeg roundtrip exercises real VP8. Here we test mux structure portably.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {webm} from '../src/webm.js'
import {captions,forScript,basename} from '../src/export.js'
import {makeClip} from '../src/domain.js'

function elements(bytes,start=0,end=bytes.length) {
  const a=[]
  let at=start
  while(at<end){
    const p=at
    const count=b=>Math.clz32(b)-23
    const idBytes=count(bytes[at])
    assert.ok(idBytes>0&&idBytes<=4)
    let id=0
    for(let j=0;j<idBytes;j++)id=id*256+bytes[at++]
    const sizeBytes=count(bytes[at])
    assert.ok(sizeBytes>0&&sizeBytes<=8)
    let n=bytes[at++]&((1<<(8-sizeBytes))-1)
    for(let j=1;j<sizeBytes;j++)n=n*256+bytes[at++]
    assert.ok(n>=0&&at+n<=end)
    a.push({id,start:p,from:at,to:at+n})
    at+=n
  }
  assert.equal(at,end)
  return a
}
test('a multi-cluster WebM indexes every keyframe and represents exact timestamps',async()=>{
  const frames=Array.from({length:125},(_,i)=>({time:Math.round(1000*i/24),key:i%48===0,bytes:Buffer.alloc(i%7*61+128,i)}))
  const blob=webm(1280,720,24,frames)
  const data=Buffer.from(await blob.arrayBuffer())
  const children=node=>elements(data,node.from,node.to)
  const number=node=>data.readUIntBE(node.from,node.to-node.from)
  const [header,segment]=elements(data)
  assert.equal(header.id,0x1a45dfa3)
  assert.equal(segment.id,0x18538067)
  const inside=children(segment)
  const clusters=inside.filter(e=>e.id===0x1f43b675)
  assert.equal(clusters.length,3)
  const cues=children(inside.at(-1))
  assert.equal(cues.length,clusters.length)
  for(const [i,cue] of cues.entries()){
    const [when,track]=children(cue)
    const [,pointer]=children(track)
    assert.equal(number(pointer)+segment.from,clusters[i].start)
    const [origin,...blocks]=children(clusters[i])
    assert.equal(number(when),number(origin))
    for(const [j,block] of blocks.entries()){
      const f=frames[i*48+j]
      assert.equal(data.readInt16BE(block.from+1)+number(origin),f.time)
      assert.equal(data[block.from+3],f.key?128:0)
      assert.deepEqual(data.subarray(block.from+4,block.to),f.bytes)
    }
  }
  assert.throws(()=>webm(10,10,24,[]))
})
test('captions and portable scripts escape user-controlled text',()=>{
  const c=makeClip({caption:'<script> & <other>'})
  assert.match(captions({kind:'film',clips:[c,c]}),/00:00:05.000 --> 00:00:10.000/)
  assert.doesNotMatch(captions({kind:'film',clips:[c]}),/<script>/i)
  const payload='</script><script>sample</script>'
  assert.ok(!forScript(payload).includes('<'))
  assert.equal(JSON.parse(forScript(payload)),payload)
  assert.equal(basename('../Sample:/Name'),'Sample-Name')
})
