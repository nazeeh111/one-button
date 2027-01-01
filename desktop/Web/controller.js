import {Contact} from './rings.js'
import {lead,tail,lineAt,decodePairs,smaller,cells} from './aim.js'

// This demo is a host of its own. Its state contains no file or OS handles.
// A timed event can only reach review. A separate human choice applies it.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const range=n=>Array.from({length:n},(_,i)=>i)
const key=(id,title,hint='')=>({id,title,hint})
const home=key('home','Main controls'),rest=key('rest','Rest')
const reject=key('cancel','Go back')
export const apps=['Harbor lights','Calculator','Place a star','64 lights']
export const lights=['Moon','Lighthouse','Boat','Cottage','Buoy']
export const pads=['7','8','9','÷','4','5','6','×','1','2','3','−','C','0','=','+']
export const speeds=[800,1100,1600,2200,3000,4500,6500,9000,12000]
export const sources={
  mac:'https://github.com/nazeeh111/one-button/blob/main/desktop/README.md#get-the-mac-app',
  guide:'https://github.com/nazeeh111/one-button/blob/main/desktop/README.md',
  research:'https://github.com/nazeeh111/one-button/blob/main/desktop/Research/REPORT.md',
  studio:'https://nazeeh111.github.io/one-button/',
  layer:'https://nazeeh111.github.io/one-button/results.html?control',
  write:'https://nazeeh111.github.io/one-button/?write'
}
const grouping=(labels,lo,hi)=>{
  const total=hi-lo,n=Math.min(5,total),m=Math.floor(total/n),r=total%n
  const at=i=>lo+i*m+Math.min(i,r)
  return range(n).map(i=>{
    const first=at(i),last=at(i+1)-1
    if(first===last)return key('item-'+first,labels[first])
    return key('group-'+first+'-'+last,labels[first]+' … '+labels[last],(first+1)+'–'+(last+1))
  })
}
function changeCalculator(c,char) {
  if(char==='C')return {display:'0',held:null,op:'',newEntry:true}
  const out={...c}
  if(/^[0-9]$/.test(char)){
    if(c.newEntry||c.display==='0')out.display=''
    out.display=(out.display+char).slice(0,10)
    out.newEntry=false
  }else{
    const a=c.held,b=Number(c.display)
    if(c.op&&!c.newEntry&&Number.isFinite(b)){
      const value=c.op==='+'?a+b:c.op==='−'?a-b:c.op==='×'?a*b:a/b
      if(!Number.isFinite(value))return {...changeCalculator(null,'C'),display:'Error'}
      out.display=String(Number(value.toPrecision(9)))
    }
    if(out.display==='Error')return changeCalculator(null,'C')
    out.held=char==='='?null:Number(out.display)
    out.op=char==='='?'':char
    out.newEntry=true
  }
  return out
}

export class Desk {
  constructor(book,task=0) {
    this.book=book
    this.speed=1600
    this.scale=1
    this.now=0
    this.lastPress=-1e5
    this.down=false
    this.scanning=false
    this.revision=0
    this.ticket=0
    this.effects=0
    this.geometry={x:0,y:0,w:1200,h:456}
    this.history=[]
    this.state={lights:Array(5).fill(false),calc:changeCalculator(null,'C'),stars:[],windows:Array(64).fill(false)}
    this.switchTo(task)
  }
  get labels(){
    return this.task===0?lights:this.task===1?pads:this.task===3?
      range(64).map(i=>'ABCDEFGH'[i>>3]+(1+i%8)):[]
  }
  get lit(){return this.scanning?this.rows[this.index]:undefined}
  get busy(){return this.mode==='contact'||this.mode==='aim'}
  get interval(){return this.speed+(this.index===0?650:0)}
  get hot(){
    if(this.mode==='review')return this.proposal.index
    if(this.lit?.id.startsWith('item-'))return Number(this.lit.id.slice(5))
    return null
  }
  get scaleText(){return this.scale===1?'Standard':this.scale===2?'Slower':'Slowest'}
  geometryChanged(w,h) {
    const a=Math.max(1,Math.round(w)),b=Math.max(1,Math.round(h))
    if(this.geometry.w===a&&this.geometry.h===b)return
    this.geometry={x:0,y:0,w:a,h:b}
    this.revision++
    if(this.busy||this.mode==='review'||this.box||this.mode==='repair')this.stop('The view changed. Choose again.')
  }
  switchTo(task){
    if(!Number.isInteger(task)||task<0||task>=apps.length)throw Error('Unknown task')
    this.task=task
    this.revision++
    this.main()
  }
  screen(mode,title,help,rows=[],args={}){
    Object.assign(this,{mode,title,help,rows,box:null,point:null,proposal:null,sample:false,
      contact:null,phase:0,aimTaps:[],chosen:null,notice:'',frame:this.now,origin:this.now},args)
    this.index=0;this.turns=0;this.since=this.now
    this.scanning=this.scanning&&rows.length>0
    this.ticket++
  }
  main(note=''){
    const t=this.task
    const intro=[
      'Pick a light. Watch its gold ring and press when it meets the white circle.',
      'Pick a key. Try 7 + 5 using just the switch.',
      'Pick a spot in the sky. Press each time a line crosses it, or narrow the grid.',
      'Watch one window through each round. Switch it on or off to draw a pattern.'
    ]
    const opening=t===2?[key('lines','Follow the line','4 passes'),key('grid','Use the grid','No moving lines')]:
      [key('quick','Start rings',this.labels.length<=8?'3 presses':'Up to 4 presses'),
       key('safe','Allow one slip','Up to 8 presses'),key('list','Scan choices','One by one')]
    if(t===0)opening.push(key('show','Watch a correction','Simulated taps'))
    const rows=[...opening,key('apps','Switch task'),key('options','More')]
    if(this.history.some(m=>m.task===t))rows.push(key('undo','Undo last change'))
    if(this.switchApps)rows.push(key('switch-apps','Switch apps','Keep this practice'))
    this.screen('home',apps[t],note||intro[t],rows)
  }
  stop(message='Resting. Press once to resume.'){
    this.scanning=false
    this.main(message)
  }
  appMenu(){
    this.screen('apps','Switch task','Try the same switch on a new surface.',[
      ...apps.map((name,i)=>key('task-'+i,name,i===this.task?'Current':'')),
      key('write','Write a message','Opens the studio'),home])
  }
  options(){
    this.screen('options','More controls','Choose a pace, return to the studio or get the Mac app.',[
      key('pace','Scan speed',(this.speed/1000).toFixed(1)+' s'),
      key('scale','Ring speed',this.scaleText),
      key('links','App and research'),
      ...([0,2].includes(this.task)?[key('image','Save picture','PNG · no controls')]:[]),
      rest,home])
  }
  list(lo=0,hi=this.labels.length){
    this.screen('list','Scan choices','Choose a group or an item to review.',[
      ...grouping(this.labels,lo,hi),...(lo||hi<this.labels.length?[key('list','All choices')]:[]),home,rest])
  }
  enterRings(protect,demo=false){
    const contact=new Contact(this.book,this.labels.length,{protect,scale:demo?1:this.scale})
    this.round(contact,demo)
  }
  round(contact,sample=false,notice=''){
    const label=sample?'Replay · lighthouse':'Ring '+(contact.taps.length+1)+' of up to '+contact.budget
    this.screen('contact',label,sample?'The second tap lands early. Watch which light the app proposes. Press to end the replay.':
      contact.restarted?'Keep watching your spot. The timing can change now.':'Press as the gold ring closes on your spot. Wait to stop.',[],{contact,sample,notice})
  }
  acceptContact(ms){
    const {contact,sample}=this
    const result=contact.press(ms)
    if(result.kind==='more'){this.round(contact,sample);return}
    this.scanning=!sample
    if(result.kind==='review'){this.propose(result.index,contact,sample);return}
    if(result.kind==='none'&&!contact.protect){
      this.screen('repair','No close match','Keep these presses and allow one timing slip, or open the full list.',[
        key('recover','Reuse presses',String(contact.taps.length)+' recorded'),key('list','All choices'),home],{contact})
      return
    }
    this.stop('No match this time. Try slower rings or scan the choices.')
  }
  repair(){
    const c=this.contact
    if(!c||c.protect)return
    const answer=c.reconsider(this.proposal?.index??null)
    if(answer.kind==='more'){this.round(c);return}
    if(answer.kind==='review'){this.propose(answer.index,c);return}
    this.stop('No other close match. You can choose from the full list.')
  }
  propose(index,contact=null,sample=false){
    if(!this.labels[index])return
    const t=this.task,on=t===0?this.state.lights[index]:this.state.windows[index]
    const label=this.labels[index]
    const action=t===1?'Press '+(label==='C'?'Clear':label):(on?'Turn off ':'Turn on ')+label
    const proposal={index,task:t,revision:this.revision}
    if(sample){
      this.screen('example','Replay · proposed '+label,'We were aiming for Lighthouse. The early press changed the guess. No light has changed.',[
        key('recover-demo','Reuse three taps','Continue replay'),home],{proposal,contact,sample:true})
      return
    }
    const help=contact?'Based on '+contact.taps.length+' presses. Check the marked control.':'Check the marked control.'
    this.screen('review',action+'?',help,[reject,key('commit',action),...(contact&&!contact.protect?
      [key('recover','Wrong ring','Reuse '+contact.taps.length+' presses')]:[]),key('list','All choices'),rest],{proposal,contact})
  }
  demoRepair(){
    const c=this.contact
    let answer=c.reconsider(this.proposal.index)
    while(answer.kind==='more')answer=c.press(c.codes[1][c.taps.length]+730)
    if(answer.kind!=='review'||answer.index!==1)throw Error('Replay failed')
    this.scanning=false
    this.screen('result','Lighthouse recovered','Three original taps plus '+(c.taps.length-3)+' more identified Lighthouse. The replay sent no action.',[
      key('try','Try it myself'),key('show','Watch again'),home],{chosen:1})
  }
  commit(){
    if(this.mode!=='review')return
    const p=this.proposal
    if(p.revision!==this.revision || p.task!==this.task){this.stop('The task changed. Choose again.');return}
    const prev=this.state
    const i=p.index
    if(this.task===0||this.task===3){
      const name=this.task===0?'lights':'windows'
      this.state={...prev,[name]:prev[name].map((v,j)=>i===j?!v:v)}
    }else if(this.task===1)this.state={...prev,calc:changeCalculator(prev.calc,pads[i])}
    else if(this.task===2){
      const star={x:p.point.x/this.geometry.w,y:p.point.y/this.geometry.h}
      this.state={...prev,stars:prev.stars.concat(star).slice(-200)}
    }
    const field=['lights','calc','stars','windows'][this.task]
    this.history=this.history.concat({task:this.task,field,before:prev[field]}).slice(-100)
    this.effects++;this.revision++
    const lightCount=this.state.lights.filter(Boolean).length
    let message
    if(this.task===0)message=lightCount===5?'All five lights are on. Look for the whale.':
      'The '+lights[i].toLowerCase()+' is '+(this.state.lights[i]?'on.':'off.')
    if(this.task===1)message='Calculator shows '+this.state.calc.display+
      (this.state.calc.op?' '+this.state.calc.op:'')+'.'
    if(this.task===2)message='Star placed. Add another or save the picture under More.'
    if(this.task===3)message=this.labels[i]+' is '+(this.state.windows[i]?'on.':'off.')
    this.main(message)
  }
  undo(){
    const i=this.history.findLastIndex(h=>h.task===this.task)
    if(i<0)return
    const change=this.history.splice(i,1)[0]
    this.state={...this.state,[change.field]:change.before}
    this.revision++
    this.main('Last change undone.')
  }
  startLine(box=this.geometry,taps=[]){
    const phase=taps.length
    this.screen('aim','Pass '+(phase+1)+' of 4 · '+['Right','Left','Down','Up'][phase],
      'Press when the line reaches your spot. Wait to stop.',[],{box,aimTaps:taps,phase,
        duration:clamp(3*this.speed,3600,24000)})
  }
  linePosition(){return lineAt(this.box,this.duration,this.phase,this.now-this.origin-lead,true)}
  pointReview(point,box){
    this.screen('review','Place the star here?','Check the cross. You can narrow the area and aim again.',[
      reject,key('commit','Place star'),key('closer','Aim closer'),key('fine','Grid near mark'),home,rest],
      {box,point,proposal:{task:this.task,revision:this.revision,point}})
  }
  grid(box=this.geometry){
    const parts=cells(box)
    if(!parts.length){this.pointReview({x:box.x,y:box.y},box);return}
    this.screen('grid','Choose a region','Pick a number to narrow the area. Use center to check your spot.',[
      ...parts.map((_,i)=>key('zone-'+i,String(i+1))),key('center','Use center'),key('grid','Full grid'),home],{box})
  }
  run(id,now,direct=false){
    this.now=now
    if(direct)this.scanning=false
    if(!this.rows.some(r=>r.id===id))return
    if(id==='home'||id==='cancel'||id==='try'){this.main();return}
    if(id==='apps'){this.appMenu();return}
    if(id==='options'){this.options();return}
    if(id==='rest'){this.stop();return}
    if(id==='switch-apps'&&this.switchApps){this.stop();this.switchApps();return}
    if(id==='undo'){this.undo();return}
    if(id==='links'){
      this.screen('links','Open a page','These links leave this temporary practice. Your work here is not saved.',[
        key('mac','Get the Mac app'),key('guide','Mac guide'),key('layer','Try page controls'),key('research','Research'),key('studio','Film studio'),home])
      return
    }
    if(Object.hasOwn(sources,id)||id==='image'){
      this.scanning=false
      this.onExit?.(id)
      return
    }
    if(id==='recover-demo'){this.demoRepair();return}
    if(id==='show'){if(this.task!==0)this.switchTo(0);this.enterRings(false,true);return}
    if(id==='recover'){this.repair();return}
    if(id==='quick'||id==='safe'){this.enterRings(id==='safe');return}
    if(id==='list'){this.list();return}
    if(id==='pace'){
      this.screen('pace','Time per choice','Each first choice gets an extra 0.65 seconds.',[
        ...speeds.map(n=>key('speed-'+n,(n/1000).toFixed(1)+' seconds',this.speed===n?'Current':'')),key('options','Back')])
      return
    }
    if(id==='scale'){this.scale=this.scale%3+1;this.options();return}
    if(id==='lines'){this.startLine();return}
    if(id==='grid'){this.grid();return}
    if(id==='center'){
      const {x,y,w,h}=this.box
      this.pointReview({x:x+Math.floor(w/2),y:y+Math.floor(h/2)},this.box)
      return
    }
    if(id==='closer'){this.startLine(smaller(this.box,this.point));return}
    if(id==='fine'){this.grid(smaller(this.box,this.point));return}
    if(id==='commit'){this.commit();return}
    const [verb,a,b]=id.split('-')
    if(verb==='group')this.list(Number(a),Number(b)+1)
    if(verb==='item')this.propose(Number(a))
    if(verb==='task')this.switchTo(Number(a))
    if(verb==='zone')this.grid(cells(this.box)[Number(a)])
    if(verb==='speed'){this.speed=Number(a);this.options()}
  }
  release(){this.down=false}
  pulse(now){
    if(this.down)return
    this.down=true
    if(now-this.lastPress<280)return
    this.lastPress=now;this.now=now
    if(this.mode==='contact'&&this.sample){this.stop('Replay stopped.');return}
    if(this.busy){
      if(now-this.frame>300||now<this.origin){this.stop('Timing interrupted. Nothing selected.');return}
      if(this.mode==='contact'){this.acceptContact(Math.round(now-this.origin));return}
      const elapsed=Math.round(now-this.origin-lead)
      if(elapsed>this.duration+tail){this.stop('The line passed. Try again.');return}
      const taps=this.aimTaps.concat(elapsed)
      if(taps.length<4){this.startLine(this.box,taps);return}
      const point=decodePairs(this.box,this.duration,taps)
      if(!point){this.stop('No position estimated.');return}
      this.scanning=true;this.pointReview(point,this.box)
      return
    }
    if(!this.scanning){
      this.index=0;this.turns=0;this.since=now;this.scanning=true;this.ticket++;return
    }
    const row=this.lit
    if(row)this.run(row.id,now)
  }
  tick(now){
    this.now=now
    if(this.busy){
      if(now-this.frame>300){this.stop('The view paused. Try again when ready.');return}
      this.frame=now
      const t=now-this.origin
      if(this.sample){
        const next=[1890,2110,1450][this.contact.taps.length]
        if(t>=next)this.acceptContact(next)
      }else if(t>(this.mode==='contact'?this.contact.limit:this.duration+lead+tail)){
        this.stop('The round ended. Nothing was selected.')
      }
      return
    }
    if(!this.scanning||now<this.since+this.interval)return
    this.index=(this.index+1)%this.rows.length
    this.since=now
    if(this.index===0 && ++this.turns===3)this.scanning=false
  }
}
