import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const read=p=>readFileSync(p,'utf8')
export const pin=lines=>createHash('sha256').update(lines.join('\n')+'\n').digest('hex')
export function sources(){
  const args=process.argv.slice(2).filter(a=>!a.startsWith('--'))
  const standard=read(args[0]||'work/phrases2.txt').replace(/^\uFEFF/,'').trim().split(/\r?\n/).map(r=>r.trim().toLowerCase())
  assert.equal(pin(standard),'4a0fdb068f4e6f3db0c713c51aa7a0dd15c50bc530bf628a95c630341fba7650')
  const english=read(args[1]||'work/unseen.txt').toLowerCase().match(/[a-z]+/g)
  const j=english.findIndex((_,k)=>english.slice(k,k+7).join(' ')==='when on board h m s beagle')
  const prose=Array.from({length:160},(_,i)=>english.slice(j+i*6,j+i*6+6).join(' '))
  assert.equal(pin(prose),'8bb14db9e6492924c49796a44ea08387b6ea5ce16cf995330ab023861d3b2c19')
  const uncommon=read('research/SPELLING.md').split('\x60\x60\x60text\n')[1].split('\n\x60\x60\x60')[0].split('\n')
  const melville=JSON.parse(execFileSync('python3',['-B','words/benchmark/group-data.py',...args.slice(2,3)]))
  return {standard,prose,uncommon,melville}
}
