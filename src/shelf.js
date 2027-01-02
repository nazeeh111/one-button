// The workspace opens only the tools listed here. It owns no credentials,
// document state, navigation URL, OS handles, or user-authored payload.
import {ChoiceMenu,row,back} from '../protocol/choice.js'
import {insist} from '../protocol/rewrite.js'
import {preferenceLabel} from './scan.js'

export const programs=Object.freeze({
  words:['Write & speak','Compose a message, fix a phrase or teach a rewrite.','rewrite'],
  workshop:['Workshop','Direct an original film, design a poster or make an instrument.','workshop'],
  tools:['Night Shift','Teach a lighting cue on the railway. Try it in the harbor.','tools'],
  practice:['Computer practice','Try a calculator, moving lines and a harbor full of lights.','desktop'],
  studio:['Film studio','Draw a character, cut a scene and make a finished movie.','index'],
  recut:['Recut','Shorten a film, lock an exact frame and teach your rhythm.','recut'],
  name:['Name the moth','Give a character a name the computer missed.','workshop','name'],
  ink:['Ink Tide','Take over an original film at a moment you choose.','workshop','ink'],
  eleven:['The Eleventh Shot','Who should get the last light of day?','index','premiere']
})
const speeds=[800,1100,1600,2200,3000,4500,6500,9000,12000]
const guards=[120,280,500,750]
export class Shelf extends ChoiceMenu {
  constructor(){
    super(['open','remove','rest'])
    this.step=2;this.guard=1
    this.recent=[]
    this.home()
  }
  get prefs(){return {step:speeds[this.step],guard:guards[this.guard],boundary:0,extra:650,cycles:3}}
  page(title,note,items,key='home'){
    this.items=items.filter(Boolean)
    this.prompt={title,note,key,review:key==='confirm',recent:this.recent.slice(),pace:preferenceLabel('step',this.prefs.step)}
    this.serial++
  }
  start(key){
    insist(Object.hasOwn(programs,key),'Choose an app in this workspace.')
    this.emit({kind:'open',key},ok=>{
      if(ok)this.recent=[key,...this.recent.filter(k=>k!==key)]
      this.home(ok?programs[key][0]+' is here when you need it.':'Could not open that app. Your other apps are still here.')
    })
  }
  program(key){
    const [title,about]=programs[key]
    return row(key,title,this.recent.includes(key)?'Return to your work':about,()=>this.start(key))
  }
  home(note=''){
    const seen=this.recent.length>0
    this.page('My workspace',note||'Nine apps in one tab. Switch apps keeps your place. Export anything you want to keep before closing.',[
      ...['words','workshop','tools','practice','studio','recut'].map(k=>this.program(k)),
      row('stories','Interactive films','Three films you can change',()=>this.films()),
      seen&&row('open','Open apps','Resume or close an app',()=>this.openApps()),
      row('pace','Pace & pause',preferenceLabel('step',this.prefs.step)+' per choice',()=>this.access())
    ])
  }
  films(){
    this.page('Interactive films','Choose a film to open. You decide what happens next.',[
      ...['name','ink','eleven'].map(k=>this.program(k)),back(()=>this.home())
    ],'stories')
  }
  openApps(){
    if(!this.recent.length)return this.home('No apps are open.')
    const entries=this.recent.map(key=>row(key,programs[key][0],'Resume or close',()=>{
      this.page(programs[key][0],'This work is in memory until you close the app or this tab.',[
        row('resume','Resume','Keep working',()=>this.start(key)),
        back(()=>this.openApps()),row('remove','Close this app','Review first',()=>this.confirm(key))
      ],'manage')
    }))
    this.page('Open apps','Choose an app to resume it or review closing it.',[...entries,back(()=>this.home())],'open')
  }
  confirm(key){
    const title=programs[key][0]
    this.page('Close '+title+'?','Unsaved work in this app will be lost. Other apps will stay open.',[
      back(()=>this.openApps(),'Cancel'),row('close','Close '+title,'Discard this session',()=>{
        this.emit({kind:'remove',key},ok=>{
          if(ok)this.recent=this.recent.filter(k=>k!==key)
          this.home(ok?title+' closed.':'Could not confirm that the app closed.')
        })
      })
    ],'confirm')
  }
  access(){
    const timing=()=>this.access()
    this.page('Pace & pause','These settings apply to the workspace menu. Each app has its own switch timing.',[
      row('rest','Pause','Press once to resume',()=>this.emit({kind:'rest'},timing)),
      this.step+1<speeds.length&&row('slower','Go slower',preferenceLabel('step',speeds[this.step+1]),()=>{this.step++;timing()}),
      this.step>0&&row('faster','Go faster',preferenceLabel('step',speeds[this.step-1]),()=>{this.step--;timing()}),
      row('bounce','Ignore rapid repeats',preferenceLabel('guard',this.prefs.guard),()=>{
        this.page('Ignore rapid repeats','Ignore extra presses for how long after a press?',[
          ...guards.map((value,i)=>row('guard'+i,preferenceLabel('guard',value),i===this.guard?'Current':'',()=>{this.guard=i;timing()})),
          back(timing)
        ],'pace')
      }),back(()=>this.home(),'My workspace')
    ],'pace')
  }
}
