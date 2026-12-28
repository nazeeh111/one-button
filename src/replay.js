import { Book } from './book.js'
import { Editor } from './editor.js'
import { SwitchScan } from './scan.js'
import { copy, clamp, detail } from './domain.js'
import { brush } from './paint.js'

// Directions for a reproducible rehearsal. The actor has only wait and press.
// Editor commands are targets, never setters. Each goes through the scanner.
export const score=[
  ['words','Teach a movement'],
  ['draw','Begin at the centre'],
  ['left','Left'],['up','Up'],['hold','Wait here'],['right','Return'],
  ['right','Pass the centre'],['down','Dip'],['right','Further out'],['up','Lift'],
  ['finish','Watch the line'],['keep','Let the whale follow it'],
  ['words','Give it meaning'],['teach','Learn my changes'],['save','One path becomes one move'],['name-0','Call it Undertow'],
  ['timeline','Find a different shot'],['jump','Choose a shot'],['clip-1','Try it on the boat'],
  ['quick','Undertow'],['apply','One move, another subject'],['undo','No. Put the boat back.'],
  ['studio','Change the medium'],['message','Make a message'],['phrases','Choose the words'],
  ['group-2','Directing'],['phrase-1','I made this for you.'],['add','Keep those exact words'],
  ['quick','Undertow'],['apply','The words remember the whale.']
]
export function rehearsal(){
  const b=new Book(), editor=new Editor(b), scan=new SwitchScan(b.prefs)
  let now=0, elapsed=0
  const frames=[]
  scan.pulse(now,editor.view().items.length)
  for(const [id,story] of score){
    const before=editor.view(), target=before.items.findIndex(x=>x.id===id)
    if(target<0)throw Error('Missing target '+id+' in '+editor.route.id)
    while(scan.index!==target){
      now=scan.until
      scan.tick(now)
    }
    now+=scan.span()*.5
    const pulse=scan.pulse(now,before.items.length)
    if(pulse.type!=='pick'||before.items[pulse.index].id!==id)throw Error('Invalid button event')
    const chosen=before.items[pulse.index], press=frames.length+2
    const was=editor.route.id
    chosen.run()
    const after=editor.view()
    const shot=copy(after.clip||b.clip)
    const hold=['keep','apply','name-0','undo','add'].includes(id)
    const duration=hold?3.7:was==='draw'?1.2:1.65
    frames.push({start:elapsed,duration,press,id,story,menu:before.title,choice:chosen.label,
      timeMs:now,index:target,path:copy(after.path||null),clip:shot,kind:b.kind,hold})
    elapsed+=duration
    scan.open(after.items.length,now)
  }
  return {frames,duration:elapsed,presses:frames.length+1,scanTimeMs:now,film:b.s.projects[0],message:b.project,word:b.s.words[0]}
}
export function replayFrame(ctx,renderer,show,second) {
  const a=show.frames.find(row=>second<row.start+row.duration)||show.frames.at(-1)
  const t=clamp((second-a.start)/a.duration)
  renderer.frame(a.clip,a.hold?t:.49,a.kind)
  ctx.save()
  ctx.scale(ctx.canvas.width/1600,ctx.canvas.height/900)
  const {box,dot,line,path,grad}=brush(ctx)
  if(a.path){
    const pts=a.path.map(([x,y])=>[x*190+40,y*97+57])
    line(path(pts,false),'#00182a',12)
    line(path(pts,false),'#ffbd70',6)
    for(const [x,y] of pts){dot(x,y,13,'#0a1421');dot(x,y,9,'#fff')}
  }
  box(0,0,1600,136,grad(0,0,0,136,'#07090be5','#07090b00'))
  box(0,621,1600,279,grad(0,621,0,858,'#06070b00','#06070bfc'))
  ctx.fillStyle='white'
  ctx.font='500 25px Inter, sans-serif'
  ctx.fillText('One Button    /    Simulated switch replay',56,62)
  ctx.textAlign='right'
  ctx.fillText('Press '+a.press+' of '+show.presses,1544,62)
  ctx.textAlign='left'
  ctx.font='600 54px Inter, sans-serif'
  ctx.fillText(a.story,56,766,1450)
  ctx.font='500 29px Inter, sans-serif'
  ctx.fillStyle='#ffe1bc'
  ctx.fillText(a.menu+'    /    '+a.choice,101,831,1390)
  dot(70,820,14,'#ffbd70')
  dot(70,820,10,'#141519')
  dot(70,820,9*(1-t)**2,'#ffbd70')
  box(0,894,1600*clamp(second/show.duration),6,'#ffbd70')
  ctx.restore()
  return a
}
