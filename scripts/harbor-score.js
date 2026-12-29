// The Wrong Light. A recorded software experiment, with no captured screen
// or participant. All durations for contact rounds come from the actual input.
import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {Desk} from '../desktop/Web/controller.js'
import {anchors} from '../desktop/Web/harbor.js'
const book=JSON.parse(readFileSync(new URL('../desktop/Web/rings.json',import.meta.url)))

export function performanceScore(){
  const desk=new Desk(book)
  desk.state.lights=[true,false,true,true,true]
  const initial=desk.state.lights.slice()
  const timeline=[]
  let time=0
  function part(length,kind,title,detail,extra={}){
    const segment={start:time,end:time+length,kind,title,detail,lights:desk.state.lights.slice(),...extra}
    timeline.push(segment);time+=length
  }
  function pass(timing,title,detail){
    const c=desk.contact,k=c.taps.length
    const due=c.codes.map((times,i)=>c.left.includes(i)?times[k]:-1)
    part(timing,'contact',title,detail,{round:k+1,due,press:timing})
    while(desk.now<time)desk.tick(Math.min(desk.now+20,time))
    desk.pulse(time);desk.release()
  }
  part(3600,'opening','One light is missing.','The keeper has one switch and five places to choose from.',{mark:1})
  part(3700,'instruction','Watch the lighthouse.','Press when its gold ring meets the white circle.',{mark:1})
  desk.run('quick',time,true)
  pass(1890,'The first press','Right after the rings meet.')
  pass(2110,'The second press','This one arrives early.')
  pass(1450,'The third press','The computer has a guess.')
  assert.equal(desk.mode,'review')
  assert.equal(desk.proposal.index,4)
  assert.equal(desk.effects,0)
  part(3800,'wrong','“Turn off the buoy?”','The wrong light. Nothing has changed.',{mark:4})
  part(3100,'correct','No. Keep the three presses.','The switch reopens the other possibilities.',{mark:1,press:3100})
  desk.run('recover',time,true)
  const corrections=[]
  while(desk.mode==='contact'){
    const c=desk.contact
    const timing=c.codes[1][c.taps.length]+730
    corrections.push(timing)
    pass(timing,'Watch the same light.','The timing has changed. The earlier choices still count.')
  }
  assert.equal(desk.proposal.index,1)
  assert.equal(desk.effects,0)
  part(4000,'confirm','“Turn on the lighthouse?”','The choice is yours. Press to confirm.',{mark:1,press:4000})
  desk.run('commit',time,true)
  assert.equal(desk.effects,1)
  assert.ok(desk.state.lights.every(Boolean))
  part(5100,'arrival','The light comes home.','One deliberate change. No instruction to type or say.')
  part(4000,'end','One Button','Try the harbor at nazeeh111.github.io/one-button/desktop.html')
  const frames=Math.ceil(time*24/1000)
  timeline.at(-1).end=Math.round(frames*1000/24)
  return {title:'The Wrong Light',source:'Scripted switch input. No participant recording.',fps:24,frames,
    original:initial,anchors,corrections,effects:desk.effects,timeline}
}

export function captions(score){
  function clock(ms){
    return new Date(ms).toISOString().slice(11,23)
  }
  return 'WEBVTT\n\n'+score.timeline.map(s=>clock(s.start)+' --> '+clock(s.end)+'\n'+
    (s.kind==='opening'?'[Scripted switch demonstration] ':'')+s.title+'\n'+s.detail+'\n').join('\n')
}
