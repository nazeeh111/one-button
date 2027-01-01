import {SwitchScan} from '../src/scan.js'
import {item} from './navigation.js'

// All routes, including recovery and disambiguation, use the displayed
// choice clock. A stalled frame never jumps over unseen opportunities.
// A long silence never authorizes an action. It exposes a slower entry.
export class Conductor{
  constructor(editor,clock=()=>performance.now(),change=()=>{}){
    this.editor=editor
    this.clock=clock
    this.scan=new SwitchScan(editor.prefs)
    this.page=null
    this.layer=''
    this.change=change
    this.recoveries=0
    this.stepFloor=0
    this.serial=0
    this.scan.phase='ready'
  }
  open(page,layer=''){
    // The optional workspace owns this extra row. Do not install it in
    // the editor's logical page, saved history or authored project.
    if(typeof this.editor.io?.switchApps==='function'&&page.items.length<12&&!page.items.some(i=>i.id==='park-now')){
      const switcher=item('switch-apps','Switch apps','Keep this step',()=>{
        this.rest('ready')
        this.editor.io.switchApps()
      })
      page={...page,items:[...page.items,switcher]}
    }
    this.page=page
    this.layer=layer
    this.serial++
    if(this.scan.prefs.step!==this.editor.prefs.step)this.stepFloor=0
    this.scan.prefs=this.editor.prefs
    this.scan.floor=Math.max(this.stepFloor,layer==='recover'?4500:0,this.editor.prefs.read?3400:0)
    const size=page.items.length
    const now=this.clock()
    this.scan.open(size,now,layer==='clarify'||layer==='recover'||!!page.view.review)
    this.change('page')
    // Start counting after the new preview is actually available.
    if(this.scan.running)this.scan.place(0,this.clock())
  }
  rest(reason='rest'){
    this.scan.pause(reason)
    this.change('rest')
  }
  tick(now=this.clock()){
    if(!this.scan.tick(now))return false
    if(!this.scan.running){
      this.recoveries++
      this.change('rest')
    }else{
      this.change('step')
      if(this.scan.running)this.scan.place(this.scan.index,this.clock())
    }
    return true
  }
  returnHere(){
    this.open(this.editor.page)
  }
  recover(){
    const back=()=>this.returnHere()
    const edit=this.editor
    const view={...edit.page.view,home:false}
    const slower=()=>{
      this.stepFloor=Math.min(12000,Math.max(4000,Math.round(Math.max(edit.prefs.step,this.stepFloor)*1.65)))
      back()
    }
    const p=edit.page
    const options=[
      item('resume','Continue here',p.title,back),
      item('slower','Give me more time','Slow this session',slower),
      item('settings','Change access settings','Keep this step',()=>edit.access(()=>edit.show(p.title,p.lead,p.items,p.view),true)),
      item('pause','Stay paused','Press again when ready',()=>this.rest('rest')),
      item('home','Leave this step','Confirm before discarding a draft',()=>edit.confirm('Return to the project?','Unconfirmed choices at this step would be lost.','Leave this step',()=>edit.home(),()=>edit.restore(p)))
    ]
    this.open({...p,title:'Take your time',lead:'Your work is still here. Choose Continue to return.',view,items:options},'recover')
  }
  clarify(a,b){
    const p=this.page
    const option=i=>{
      const row=p.items[i]
      if(row.id==='switch-apps')return item('park-now',row.label,row.hint,row.act,row.view)
      return item(row.id,row.label,row.hint,()=>this.editor.choose(row.id,p.id),row.view)
    }
    this.open({...p,title:'Which did you mean?',lead:'Choose again at a slower pace. Nothing has changed.',items:[
      option(a),option(b),item('neither','Neither','Return to the same step',()=>this.returnHere())
    ],view:{...p.view,home:false}},'clarify')
  }
  select(index,serial=this.serial){
    if(serial!==this.serial)return false
    const r=this.page.items[index]
    if(!r)return false
    if(r.id==='switch-apps'&&typeof this.editor.io?.switchApps==='function'){
      r.act()
      return true
    }
    if(!this.layer)return this.editor.choose(r.id,this.page.id)
    if(this.page.version!==this.editor.archive.version){this.returnHere();return false}
    try{r.act();return true}
    catch(e){this.editor.problem(e);return false}
  }
  direct(index,serial=this.serial){
    if(serial!==this.serial)return false
    this.scan.pause('ready')
    return this.select(index,serial)
  }
  press(now=this.clock(),blocked=false){
    const previous=this.scan.phase
    const s=this.scan.pulse(now,this.page.items.length,{blocked,clarifying:!!this.layer||!!this.page.view.review})
    if(s.type==='start'){
      if(previous==='rest'||previous==='blur')this.recover()
      else{this.change('step');this.scan.place(0,this.clock())}
    }
    if(s.type==='clarify')this.clarify(s.previous,s.index)
    if(s.type==='pick')this.select(s.index)
    return s
  }
}
