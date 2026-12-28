// Validate the browser's container writer independently of browser codec support.
// Use FFmpeg to supply known VP8 packets in IVF, then verify the decoded result.
import {readFileSync,writeFileSync} from 'node:fs'
import {webm} from '../src/webm.js'
import assert from 'node:assert/strict'
const input=readFileSync(process.argv[2])
assert.equal(input.toString('ascii',0,4),'DKIF')
assert.equal(input.toString('ascii',8,12),'VP80')
const width=input.readUInt16LE(12),height=input.readUInt16LE(14)
const rate=input.readUInt32LE(16)/input.readUInt32LE(20)
const frames=[]
for(let p=32;p<input.length;){
  const size=input.readUInt32LE(p),time=Number(input.readBigUInt64LE(p+4))
  assert.ok(size>0&&p+12+size<=input.length)
  const bytes=input.subarray(p+12,p+12+size)
  frames.push({bytes,time:Math.round(time*1000/rate),key:!(bytes[0]&1)})
  p+=size+12
}
const output=webm(width,height,rate,frames)
writeFileSync(process.argv[3],new Uint8Array(await output.arrayBuffer()),{flag:'wx'})
console.log('Wrote',frames.length,'VP8 frames at',rate,'fps')
