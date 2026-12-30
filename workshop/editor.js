import {timelineText} from './credits.js'
import {Compare} from './compare.js'
import {item,goBack,detail} from './navigation.js'
import {copy,limits,newWork,addProject,example,teachingExample,modes,duration,rowsFor,compiled,renderable} from './project.js'
import {readPacket} from './archive.js'
import {preferenceLabel} from '../src/scan.js'
import {hasSound} from './sound.js'

export const fileTypes={
  words:['Your words','A plain text file. It contains only your finished wording.'],
  reading:['Private reading','A JSON record with both full drafts, all your decisions and the final text. Keep it private.'],
  viewer:['Offline player','Anyone can play the finished work in a browser. Includes all performed rows, names, captions, visible art and sound settings.'],
  recording:['Record movie','Capture playback in real time. Includes captions and enabled sound. One press cancels. Keep the window active.'],
  svg:['Print as SVG','An image of this scene’s grid.'],
  captions:['Caption track','WebVTT for the whole film.'],
  wave:['Sound file','An uncompressed WAV with enabled sounds and rests.'],
  midi:['MIDI performance','Your instrument notes and timing. No ambience.'],
  data:['Grid data','CSV with every beat, light and timing.'],
  project:['Editable project','JSON with this project, including all answers and unused drawings.'],
  technique:['Portable technique','JSON with its name, all responses and the source of each.'],
  code:['JavaScript module','A pure function and the entire table. Open situations return null.'],
  library:['Library backup','JSON with all your projects, saved techniques and access settings. Keep it private.'],
  portable:['Editable offline copy','A copy of Workshop with this entire project embedded. Open the HTML file to continue on any device. Local changes require a new copy.'],
  raw:['Original data','The original browser library as read. It may contain private work.']
}
const settings={
  step:['Scan speed',[800,1000,1250,1600,2000,2600,3200,4000,5000,6500,8000,10000,12000]],
  guard:['Ignore quick repeats',[110,180,280,400,550,750]],
  boundary:['Check late presses',[0,220,380]],
  cycles:['Pause after',[2,3,5]]
}
const modeDescriptions=['Animate the lights','Create a graphic print','Investigate a rule','Build a musical instrument']
export class Editor extends Compare{
  home(){
    const w=this.work,c=this.scene,n=w.scenes.length
    const empty=n===0
    const complete=renderable(w)
    const holes=empty?0:w.scenes.filter(s=>!rowsFor(w,s).complete).length
    const note=empty?'A blank project. Add your first scene or start from a saved technique.':
      complete?n+' scene'+(n===1?'':'s')+' · '+Math.round(duration(w)*10)/10+' s · '+w.mode:holes+' unfinished scene'+(holes===1?'':'s')+'. You decide what happens.'
    this.show(empty?'Begin a project':'What next?',note,[
      empty&&item('add','Add a scene','Start with a blank world',()=>this.addScene()),
      complete&&item('play',w.mode==='Movie'?'Play the film':'Play the sequence',hasSound(compiled(w))?'Includes sound · press to pause':'Press again to pause',()=>this.play()),
      !empty&&!complete&&item('finish','Continue teaching','Next unfinished scene',()=>this.unfinished()),
      !empty&&item('direct','Direct a scene',c.name,()=>this.direct()),
      !empty&&item('teach','Teach a technique','Decide how lights behave',()=>this.teach()),
      !empty&&item('timeline','Scenes & timing','Add, move or duplicate',()=>this.timeline()),
      empty&&item('rules','Techniques','Create, combine or borrow',()=>this.rules()),
      item('projects','Projects','New, open, branch or rename',()=>this.projects()),
      item('share','Save a copy','Export, import & share',()=>this.exports()),
      item('tools','Controls & help','Undo, access & saved techniques',()=>this.tools())
    ],{home:true})
  }
  play(){
    if(!renderable(this.work))return this.unfinished()
    this.effect('play',compiled(this.work),()=>this.home())
  }
  unfinished(){
    if(!this.scene)return this.addScene()
    let i=this.index
    for(let j=0;j<this.work.scenes.length;j++){
      const at=(this.index+j)%this.work.scenes.length
      if(!rowsFor(this.work,this.work.scenes[at]).complete){i=at;break}
    }
    if(i===this.index)this.teach()
    else this.edit(s=>{s.scene=i},()=>this.teach())
  }
  projects(){
    const w=this.work,n=this.state.projects.length,back=()=>this.projects()
    const open=()=>this.list('Open a project','Earlier versions remain available.',this.state.projects.map((p,i)=>
      item('project'+i,p.name,detail(p.mode,i===this.state.active?'Open now':p.scenes.length+' scenes'),()=>{
        if(i===this.state.active)this.home()
        else this.edit(s=>{s.active=i;s.scene=0},()=>this.home())
      },{work:p,index:i===this.state.active?this.index:0})),back)
    const duplicate=()=>{
      const next=copy(w),base=[...w.name].slice(0,49).join('')
      next.name=base+' · Cut '+(n+1)
      const scene=this.index
      this.edit(a=>{addProject(a,next);a.scene=scene},()=>this.home(),'A separate version. All earlier edits are intact.')
    }
    const remove=()=>this.confirm('Forget '+w.name+'?','Removes this whole project and clears undo and redo history. Other projects, saved copies and exported files stay intact.',
      'Forget this project',()=>this.edit(s=>{s.projects.splice(s.active,1);s.active=Math.max(0,s.active-1);s.scene=0},()=>this.home(),'Project removed. History cleared.',{forget:true}),back)
    this.show('Projects',n+' of '+limits.projects+' · '+(this.archive.temporary?'Temporary session':'Saved in this browser'),[
      n<limits.projects&&item('new','New project','Start completely empty',()=>this.create()),
      n>1&&item('open','Open a project','Keep your current work',open),
      n<limits.projects&&item('copy','Branch this version','Make an independent copy',duplicate),
      item('name','Rename project',w.name,()=>this.spell('Project name',w.name,60,name=>this.alter(p=>{p.name=name},back,'Renamed. Save a new copy when ready.'),back)),
      item('mode','Change project view',w.mode,()=>this.mode(back)),
      n<limits.projects&&item('example','Learn by doing','A first lesson or a finished short',()=>this.examples()),
      item('memory','Saved techniques',this.state.library.length+' across projects',()=>this.memory()),
      n>1&&item('forget','Forget this project','Clear history too',remove),
      goBack(()=>this.home())
    ])
  }
  create(){
    const start=i=>{
      const w=newWork('Untitled '+(this.state.projects.length+1),modes[i])
      this.edit(a=>addProject(a,w),()=>this.home(),'Your other projects are still in Projects.')
    }
    this.show('Start from nothing','Your previous work stays in Projects.',[
      ...modes.map((m,i)=>item('mode'+i,m,modeDescriptions[i],()=>start(i))),
      goBack(()=>this.projects())
    ],{blank:true})
  }
  examples(){
    const options=[teachingExample(),example(),...(this.io.examples||[]).map(f=>f())]
    this.show('Open an example','You get your own editable copy.',[
      ...options.map((w,i)=>item('example'+i,w.name,i===0?'Start with a single light':w.mode+' · '+w.scenes.length+' scenes',()=>{
        this.edit(s=>addProject(s,w),()=>i===0?this.teach():this.home(),'Opened a new example.')
      },{work:w,index:0})),
      goBack(()=>this.projects())
    ])
  }
  tools(){
    const a=this.archive,back=()=>this.tools()
    this.show('Controls & help','One physical switch is enough for the entire editor.',[
      a.past.length&&item('undo','Undo last edit',a.past.length+' available',()=>{a.undo();this.toast='Undone. Redo is available.';this.home()}),
      a.future.length&&item('redo','Redo',a.future.length+' available',()=>{a.redo();this.toast='Redone.';this.home()}),
      item('access','Access settings','Timing, speech & display',()=>this.access(back)),
      item('wording','Compare two drafts','Mix, revise or reject the wording',()=>this.wording()),
      item('guide','How it works','Learn to teach a technique',()=>this.lessonGuide(back)),
      item('memory','Saved techniques','Inspect, use or forget',()=>this.memory()),
      item('storage','Privacy & storage','This device only',()=>this.privacy()),
      item('rest','Pause scanning','Return with one press',()=>{this.home();this.io.rest?.()}),
      this.scene&&item('rewrite','Rewrite scene text','Teach a change across the timeline',()=>timelineText(this)),
      this.io.studio&&item('studio','Film studio & writing','Leave Workshop',()=>this.confirm('Leave Workshop?',a.temporary?'Temporary work will be lost unless you export a copy.':'This project stays in this browser.','Open studio',this.io.studio,back)),
      goBack(()=>this.home())
    ])
  }
  privacy(){
    const a=this.archive,back=()=>this.privacy()
    const destroy=()=>this.confirm('Erase this library?','All Workshop projects, saved techniques, settings and undo history here will be removed. Files and the main studio are separate.',
      'Review removal',()=>this.confirm('Permanently remove all?',this.state.projects.length+' projects and '+this.state.library.length+' saved techniques. This cannot be undone.',
        'Erase this library',()=>{a.forgetAll();this.toast='Local library reset.';this.home()},back),back)
    this.show('Private by default',a.notice+' No uploads, accounts or telemetry.',[
      item('backup','Back up everything','Includes personal settings',()=>this.exportReview('library',this.state,back)),
      a.protected&&typeof a.original==='string'&&item('raw','Save original data','Keep the existing library',()=>this.exportReview('raw',a.original,back)),
      item('how','What is learned?','Inspect your sources',()=>this.show('You own the examples','The model uses only responses in this lesson and the copies in Saved techniques. It stores no timing history. You can change any answer and remove any copy.',[
        item('memory','Saved techniques','',()=>this.memory()),
        item('rules','This project','',()=>this.rules()),goBack(back)
      ])),
      !a.protected&&item('erase','Erase Workshop data','Remove all local work',destroy),
      goBack(()=>this.tools())
    ])
  }
  access(back,during=false){
    const again=()=>this.access(back,during)
    const choose=k=>{
      const [title,values]=settings[k]
      const note=k==='boundary'?'A press near a new choice asks which of two labels you meant.':k==='guard'?'Ignore a second input arriving this soon.':'Now · '+preferenceLabel(k,this.prefs[k])
      this.list(title,note,values.map(v=>item(k+v,preferenceLabel(k,v),this.prefs[k]===v?'Current setting':'',()=>save(k,v))),again)
    }
    const save=(k,v)=>{
      if(k==='read'&&v&&!this.io.speech?.()){
        this.toast='No local voice available. Online voices stay off.'
        return again()
      }
      this.edit(s=>{s.preferences[k]=v},again,'Access settings updated.')
    }
    const toggle=(key,label)=>item(key,label,this.prefs[key]?'On · turn off':'Off · turn on',()=>save(key,!this.prefs[key]))
    this.show('Access settings','Press Space, Return, 1 or F13 once to start. Press again to choose. After a rest, one press restarts scanning.',[
      ...Object.entries(settings).map(([k,[label]])=>item(k,label,preferenceLabel(k,this.prefs[k]),()=>choose(k))),
      toggle('large','Larger text'),toggle('read','Read choices aloud'),toggle('still','Reduce motion'),
      toggle('assist','Suggest choices first'),
      item('click','Click anywhere',this.prefs.click?'On · turn off':'Use a mouse switch',()=>this.prefs.click?save('click',false):this.confirm('Use any click?', 'Any click will act like a switch press. Turn this off using the same scanner in Access settings.','Use any click',()=>save('click',true),again)),
      goBack(back,during?'Return to lesson':'Back')
    ])
  }
  exports(){
    const back=()=>this.exports(),w=this.work,ready=renderable(w)
    const row=(type,label,hint)=>item(type,label,hint,()=>this.exportReview(type,w,back))
    this.show('Save a copy',this.archive.notice,[
      ready&&row('viewer','Offline player','HTML · Art, sound & captions'),
      ready&&w.mode==='Movie'&&duration(w)<=180&&this.io.movie?.()&&row('recording','Record movie','Real-time playback · up to 3 minutes'),
      !ready&&item('finish','Finish for playback','Resolve the open situations',()=>this.unfinished()),
      row('portable','Editable offline copy','HTML · Project and editor in one file'),
      row('project','Project file','JSON · All project details'),
      ready&&item('other','Art, sound & data','SVG, WAV, MIDI, WebVTT, CSV',()=>this.otherExports()),
      item('tech','Techniques & code','JSON or JavaScript',()=>this.pickRule('Select a technique',i=>this.manageRule(i,false,back),back)),
      item('open','Import a file','Review local Workshop JSON',()=>this.effect('open',null,raw=>raw?this.importText(raw):back())),
      goBack(()=>this.home())
    ])
  }
  otherExports(){
    const back=()=>this.otherExports(),w=this.work,film=compiled(w)
    this.show('Art, sound & data','Each download includes only the chosen format.',[
      ...['svg','captions','wave','midi','data'].filter(k=>{
        if(k==='wave')return hasSound(film)&&duration(w)<=240
        if(k==='midi')return film.scenes.some(s=>s.sound==='Instrument'&&s.notes.some(Boolean))
        return true
      }).map(k=>item(k,fileTypes[k][0],fileTypes[k][1],()=>this.exportReview(k,w,back))),
      goBack(()=>this.exports())
    ])
  }
  exportReview(kind,value,back){
    const [title,note]=fileTypes[kind]
    const exportNow=()=>this.effect('save',{kind,value:copy(value),index:this.index},message=>{
      this.toast=message||'Download requested. Your browser controls where it is saved.'
      back()
    })
    this.confirm(title,note,kind==='recording'?'Start recording':'Request download',exportNow,back)
  }
  importText(text){
    const {kind,value}=readPacket(text),back=()=>this.exports()
    if(kind==='project'){
      this.confirm('Add '+value.name+'?',value.scenes.length+' scenes · '+value.rules.length+' techniques. Existing projects stay in place.',
        'Add local project',()=>this.edit(s=>addProject(s,value),()=>this.home(),'Project imported.'),back,{work:value,index:0})
    }else if(kind==='technique')this.append(value,back)
    else this.confirm('Restore this entire library?',value.projects.length+' projects, '+value.library.length+' techniques. Replaces this library and clears undo history. Current access settings stay in place.',
      'Review replacement',()=>this.confirm('Replace all local projects?', 'Export a backup first if you want your current work. This cannot be undone.',
        'Replace library',()=>this.edit(s=>Object.assign(s,copy(value),{preferences:s.preferences}),()=>this.home(),'Library restored.',{forget:true}),back),back)
  }
}
