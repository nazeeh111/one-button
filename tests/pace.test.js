import {test} from 'node:test'
import assert from 'node:assert/strict'
import {proposePace} from '../src/pace.js'
import {defaults,settings} from '../src/book.js'
import {SwitchScan} from '../src/scan.js'
const suggest=(times,guard=280)=>proposePace(times,settings.step,guard)
test('reading pace has no deadline, ignores one long rest and respects contact suppression',()=>{
  assert.deepEqual(suggest([1000,900,1200,1000000,1150]),{step:1600,limited:false,slower:2200})
  assert.equal(suggest([500,600,650,450,550],1000).step,1600)
  assert.deepEqual(suggest([23000,12000,14000,16000,11000]),{step:12000,limited:true,slower:null})
  assert.throws(()=>suggest([1,2,3,4]))
  assert.throws(()=>suggest([1,2,3,4,NaN]))
})
test('a temporary pace floor includes a slow review without modifying preferences',()=>{
  const prefs=defaults(),scan=new SwitchScan(prefs)
  scan.floor=6500
  scan.begin(3,0)
  assert.equal(scan.until,7150)
  scan.tick(7150)
  assert.equal(scan.until,13650)
  assert.equal(prefs.step,1600)
  scan.floor=0
  scan.open(4,14000)
  assert.equal(scan.until,16250)
})
