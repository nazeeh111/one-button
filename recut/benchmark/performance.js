// Replay the downloadable application using Space only, with a secret
// direction supplied to the oracle. No project mutations through the SDK.
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {directorFixture} from './fixture.js'
import {readSession,manifest,otio} from '../reel.js'
import {duration,satisfies} from '../timing.js'
import {CutBook} from '../cutbook.js'
import {loadLesson} from '../phrasing.js'

const write=process.argv.includes('--write')
const dir='demo/recut/'
function save(name,data){
  const s=typeof data==='string'?data:JSON.stringify(data,null,2)+'\n'
  if(write&&!existsSync(dir+name)){
    mkdirSync(dir,{recursive:true})
    writeFileSync(dir+name,s,{flag:'wx'})
  }
  assert.equal(readFileSync(dir+name,'utf8'),s)
}
const html=readFileSync('docs/recut.html','utf8')
const f=directorFixture(html),events=[]
const pick=(...a)=>f.pick(...a)
function log(name){events.push({name,...f.stats()})}
function select(number,ids){
  const row=f.rows().find(x=>{
    if(!ids.test(x.id))return false
    const pair=x.title.match(/^(\d+) – (\d+) (?:f|frames)$/)
    return pair?number>=Number(pair[1])&&number<=Number(pair[2]):x.title.endsWith('· '+number+' f')
  })
  assert.ok(row,JSON.stringify({number,menu:f.title(),options:f.rows()}))
  return row.id
}
function enter(n){
  for(let j=0;j<16&&f.rows().some(x=>/^n\d+$/.test(x.id));j++)pick(select(n,/^n\d+$/))
}
async function file(...choices){
  const prev=f.files.length
  pick(...choices)
  await f.ready()
  assert.equal(f.files.length,prev+1)
  return f.files.at(-1).text()
}
async function exportSet(key){
  const raw=await file('save','edit','confirm')
  const s=readSession(raw)
  save(key+'.onecut.json',raw)
  const clips=JSON.parse(await file('save','assembly','confirm'))
  assert.deepEqual(clips,manifest(s))
  save(key+'.assembly.json',clips)
  const timeline=JSON.parse(await file('save','otio','confirm'))
  assert.deepEqual(timeline,otio(s))
  save(key+'.otio',timeline)
  return s
}

assert.equal(f.title(),'Keep the ending')
pick('example','apply')
log('Keep six seconds at the end and pin the kite')
const intent=[72,32,64,24,96,48,144]
pick('direct','ask')
for(let answer=0;f.title()!=='One timing left'&&answer<90;answer++){
  const shot=Number(f.title().split(' ').at(-1))-1
  const choice=select(intent[shot],/^part[012]$/)
  if(!answer){
    pick(choice==='part0'?'part1':'part0','undo')
    log('Withdraw an intentional wrong answer')
  }
  pick(choice)
}
assert.equal(f.title(),'One timing left')
pick('inspect','apply')
log('Direct a private timing')
const firstEdit=await file('save','edit','confirm')
const original=readSession(firstEdit)
assert.deepEqual(original.cut.map(duration),intent)
save('first.onecut.json',firstEdit)

pick('shots','shot0','duration')
enter(96)
log('Lengthen the opening by one second')
pick('compare','delta2','spare','apply')
log('Keep the jellyfish too')
const final=await exportSet('keep-the-kite')
assert.deepEqual(final.cut.map(duration),[96,32,64,24,72,48,144])
assert.ok(satisfies(final.spec,final.cut))
assert.equal(final.cut[5].at+60-final.cut[5].from,312)
assert.equal(final.cut[6].at,336)
assert.deepEqual(final.cut.map((c,i)=>[c.from,c.to].join('/')!==[original.cut[i].from,original.cut[i].to].join('/')?i+1:0).filter(Boolean),[1,5])
// Independently reconstruct the proposal that the film shows as declined.
const initial=new CutBook(original)
const proposal=initial.propose({spec:{...original.spec,rules:[...original.spec.rules,{kind:'span',i:0,lo:96,hi:96}]}})
assert.deepEqual(proposal.after.cut.map(duration),[96,32,40,24,96,48,144])
assert.deepEqual(initial.saveRange(proposal,2).after,final)
assert.equal(f.trace[54].choice,'spare')
log('Export the revised cut')
pick('direct','teach','learn')
log('Learn the approved rhythm')
const relative=await file('manage','file','confirm')
assert.deepEqual(loadLesson(relative),[12,4,8,3,9,6,18])
save('kite.rhythm.json',relative)
pick('reels','wing','apply','length','exact')
enter(288)
pick('apply','direct','use','stretch','apply')
log('Transfer to the question mark')
const wing=await exportSet('after-the-question')
assert.equal(wing.spec.target,288)
assert.equal(wing.cut.length,5)

pick('reels','cards','apply','length','time360','apply','direct','use','stretch','apply')
log('Transfer to message cards')
const cards=await file('save','edit','confirm')
save('cards.onecut.json',cards)
assert.equal(readSession(cards).media.project.kind,'message')
pick('direct','manage','forget','clear','direct')
assert.ok(!f.rows().some(x=>x.id==='manage'))
log('Forget the lesson')
save('choice-frames.json',f.trace.slice(5,16).map(({t,menu,choice},j)=>({
  t,menu,choice,shown:f.labels[j+5].filter(x=>x.id==='undo'||x.id.startsWith('part'))
})))
save('switches.json',{format:'OneButton/Recut-performance-1',input:'Simulated Space edges. No participant.',
  timing:'50 ms display ticks, target 400 ms after highlight. No playback or file delay charged.',
  intent,events,presses:f.trace})
// Replay just the times into a fresh package, without the oracle. Verify
// every resulting file, not only the screen labels.
const g=directorFixture(html)
let clock=0
for(const edge of f.trace){
  g.advance(edge.t-clock);clock=edge.t
  g.pulse()
  await g.ready()
}
assert.deepEqual(g.trace,f.trace)
assert.equal(g.files.length,f.files.length)
for(let i=0;i<f.files.length;i++)assert.equal(await g.files[i].text(),await f.files[i].text())
console.log(events,wing.cut.map(duration),readSession(cards).cut.map(duration),g.files.length+' exact replay files')
