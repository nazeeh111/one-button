import {Editor} from '../editor.js'
import {Conductor} from '../conductor.js'
import {Archive} from '../archive.js'

// Test driver. The director may read current choices and supply switch edges.
// No shortcut sets an editor state or advances through an invisible choice.
export class SwitchActor {
  constructor(model,archive=new Archive(),outputs={}){
    this.time=0
    this.frames=[]
    this.events=[]
    this.outputs=[]
    this.archive=archive
    const effect=(type,data,done)=>{
      this.outputs.push({type,data})
      if(outputs[type])return outputs[type](data,done)
      done(type==='save'?'Captured test download.':null)
    }
    this.editor=new Editor(archive,model,{
      changed:p=>this.driver.open(p),rest:()=>this.driver.rest(),speech:()=>false,movie:()=>true,
      play:(...p)=>effect('play',...p),save:(...p)=>effect('save',...p),open:(...p)=>effect('open',...p)
    })
    this.driver=new Conductor(this.editor,()=>this.time,stage=>{
      const p=this.driver.page
      this.frames.push({stage,page:p.title,item:p.items[this.driver.scan.index]?.id,t:this.time})
    })
    this.editor.home()
  }
  get page(){return this.driver.page}
  get scan(){return this.driver.scan}
  get current(){return this.page.items[this.scan.index]}
  get question(){return this.page.view.decision}
  get ids(){return this.page.items.map(r=>r.id)}
  get work(){return this.archive.project}
  press(t=this.time){
    this.time=t
    const page=this.page,slot=this.scan.index
    const event=this.driver.press(t)
    this.events.push({t,type:event.type,page:page.title,slot,action:event.type==='pick'?page.items[slot].id:'',size:page.items.length})
    if(this.page.title==='Could not finish')throw Error(this.page.lead)
    return event.type
  }
  waitSlot(){
    if(!this.scan.running)throw Error('Waited while paused')
    this.time=this.scan.until
    if(!this.driver.tick(this.time))throw Error('Opportunity did not change')
  }
  start(){
    if(this.scan.running)return
    if(this.press(Math.max(this.time,this.scan.last+this.scan.prefs.guard))!=='start')throw Error('Could not start')
  }
  pick(id,delay=0){
    this.start()
    if(!this.ids.includes(id))throw Error('No '+id+' on '+this.page.title+' ('+this.ids.join(',')+')')
    while(this.current.id!==id)this.waitSlot()
    const due=(this.scan.start+this.scan.until)/2+delay
    if(due<this.time)throw Error('Input precedes presentation')
    while(this.scan.until<=due)this.waitSlot()
    return this.press(due)
  }
  path(...ids){
    for(const id of ids.flat())if(this.pick(id)!=='pick')throw Error('Expected a choice for '+id)
    return this
  }
  // The target is private to the simulated director.
  teach(hidden){
    while(this.question){
      const {bank,code}=this.question
      const target=typeof hidden==='string'?hidden:hidden[bank]
      if(this.page.view.groups){
        const sequence=this.page.view.groups.map(q=>target[q.code]).join('')
        const matches=this.ids.filter(id=>id.startsWith('group')&&sequence.startsWith(id.slice(5)))
        if(matches.length!==1)throw Error('No unique row')
        this.path(matches[0])
      }else this.path(target[code])
    }
    return this
  }
  report(){
    return {edges:this.events.length,choices:this.events.filter(x=>x.type==='pick').length,
      offers:this.frames.filter(x=>x.stage!=='rest').length,ms:this.time}
  }
}
