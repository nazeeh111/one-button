import { fields, fieldNames, tell, copy, same, describe, maxClips, clipKeys, shared, secondsOf, clockText, intro, detail, makeClip } from './domain.js'
import { resetSelection, cleanProject } from './book.js'
import { orderedValues, imagine, defy, wordChoice } from './ideas.js'
import { option as o, menu, plural, icons, shortening } from './items.js'
import {rhythmMenu} from './rhythm-menu.js'
import {pairMenu} from './pair-menu.js'
import { Desk } from './desk.js'
import { batchMenu } from './batch-menu.js'
import { fileMenu } from './file-menu.js'
import { moveMenu } from './moves.js'
import { textMenu, typeText } from './writer.js'
import { studioMenu } from './studio.js'
import {keyboardMenu,leaveBoard,startBoard} from './keyboard.js'

export class Editor {
  constructor(book,onEffect=()=>{}){
    this.book=book
    this.desk=new Desk(book.storage)
    this.effect=onEffect
    this.stack=[{id:'home'}]
    this.round=0
    this.flash=''
  }
  get route(){return this.stack.at(-1)}
  get type(){return this.book.kind==='film'?'shot':'card'}
  go(id,data={}){
    this.stack.push({id,...data})
  }
  replace(id,data={}){
    this.stack.pop()
    this.go(id,data)
  }
  back(){
    if(this.route.id==='board'){leaveBoard(this);return}
    if(this.stack.length>1)this.stack.pop()
    else this.home()
  }
  home(note=''){
    this.stack=[{id:'home'}]
    this.flash=note
  }
  show(id,data={}){
    this.home()
    if(id!=='home')this.go(id,data)
  }
  notify(msg){this.flash=msg}
  confirm(title,note,label,yes,icon='Check'){
    this.go('confirm',{title,note,label,yes,icon})
  }
  write(title,text,limit,commit){
    this.go('write',{title,content:text,limit,commit,upper:false})
  }
  offers(clip,label,props={}){
    this.go('preview',{clip,label,...props})
  }
  shortcut() {
    const b=this.book
    return b.prefs.personal?wordChoice(b.s.words,b.prefs.learn?b.s.usage:[],b.clip,b.kind,b.s.locks):null
  }
  select(index){
    this.book.visit(this.book.s.active,index)
    this.home()
  }
  undo(redo=false){
    const label=this.book.undo(redo)
    this.home(label?(redo?'Restored ':'Undid ')+label:'Nothing to undo')
  }
  play(all=true){
    this.effect(all?'play':'clip',{clip:this.book.clip,kind:this.book.kind})
  }
  openMessage(){
    const b=this.book
    const found=b.s.projects.findIndex(p=>p.kind==='message')
    if(found<0)b.create('message')
    else b.visit(found)
    this.home()
  }
  clarify(current,previous,index){
    const choices=[current.items[previous],current.items[index]]
    this.go('clarify',{choices,reading:current.reading,rhythm:current.rhythm,desk:current.desk,clip:current.clip,kind:current.kind,draft:current.draft,path:current.path})
  }
  run(id){
    const v=this.view()
    const target=v.items.find(item=>item.id===id)
    if(!target)throw Error('Unknown option '+id+' in '+this.route.id+': '+v.items.map(x=>x.id))
    this.flash=''
    target.run()
  }
  view(){
    const route=this.route
    const page=this.raw()
    const items=page.items.filter(Boolean)
    if(items.length>6&&!page.all){
      const n=Math.ceil(items.length/5)
      const ix=(route.page||0)%n
      page.items=items.slice(ix*5,ix*5+5)
      page.items.push(o('next','More choices',()=>{route.page=(ix+1)%n},'ArrowRight',(ix+1)+' of '+n))
    } else page.items=items
    if(route.id!=='home'&&!page.noBack)page.items.push(o('back',page.backLabel||'Back',()=>this.back(),'ArrowLeft'))
    if(this.switchApps)page.items.push(o('switch-apps','Switch apps',this.switchApps,'PanelsLeftBottom'))
    page.items.push(o('rest','Pause scanning',()=>this.effect('rest'),'Pause'))
    return page
  }
  raw() {
    const b=this.book, s=b.s, p=b.project, c=b.clip, f=this.route
    const message=p.kind==='message'
    const go=(id,label,icon,hint='',data={})=>o(id,label,()=>this.go(id,data),icon,hint)
    const editField=k=>o('field-'+k,fieldNames[k],()=>{
      if(s.locks.includes(k))this.go('locks')
      else if(k==='path')this.go('draw',{path:c.path.length?copy(c.path):[[4,4]]})
      else if(k==='caption')this.write('Caption',c.caption,180,str=>{b.edit({...c,caption:str},'caption');this.home('Caption saved')})
      else this.go('values',{key:k})
    },s.locks.includes(k)?'Lock':icons[k],s.locks.includes(k)?'Locked':shortening(tell(c,k),16))
    const word=this.shortcut()
    const quick=word&&o('quick',word.word.name,()=>this.go('word',{index:word.i}),'WandSparkles','My move')
    const undo=b.canUndo&&o('undo','Undo',()=>this.undo(),'Undo2',shortening(b.undoList.at(-1).label,19))
    const redo=b.canRedo&&o('redo','Redo',()=>this.undo(true),'Redo2',shortening(b.redoList.at(-1).label,19))
    switch(f.id){
      case 'clarify':return menu('Which one?', 'The highlight just moved. Choose either item or cancel.',[
        ...f.choices.map((entry,i)=>o(i?'current':'previous',entry.label,()=>{
          this.back()
          entry.run()
        },entry.icon,i?'Current':'Previous',entry.thumb)),
        o('cancel','Cancel',()=>this.back(),'X')
      ],{noBack:true,desk:f.desk,reading:f.reading,rhythm:f.rhythm,clip:f.clip,kind:f.kind,draft:f.draft,path:f.path,clarifying:true})
      case 'edit-busy':return menu(f.job,'You can stop before this finishes.',[o('stop','Cancel',()=>this.effect('desk-cancel'),'X')],{noBack:true})
      case 'home': {
        const choices=message?[
          go('phrases','Choose a phrase','MessagesSquare'),
          o('compose','Write my own',()=>s.locks.includes('caption')?this.go('locks'):this.write('My message',c.caption,180,str=>{
            b.edit({...c,caption:str},'message');this.home('Message saved')
          }),'PencilLine'),
          c.caption&&go('present','Show or speak','Speech'),
          go('words','My moves','Spline'),
          go('edit','Design card','Palette'),
          go('timeline','Cards','PanelsLeftBottom')
        ]:[
          go('explore','Explore ideas','Sparkles'),
          go('edit','Direct shot','SlidersHorizontal'),
          go('timeline','Edit timeline','Clapperboard'),
          go('words','My moves','Spline'),
          o('play','Play film',()=>this.play(),'Play',clockText(secondsOf(p)))
        ]
        return menu(message?'My message':'Director’s chair',this.flash||(message?'Choose what to say, then how to say it.':'Choose an idea or change the shot yourself.'),
          [quick,...choices,undo,go('studio','More','Ellipsis')],{all:true})
      }
      case 'studio':return menu('Studio','Your work stays in this browser.',[
        undo,redo,go('projects','Projects','FolderOpen'),
        message?o('to-film','Film studio',()=>{const i=s.projects.findIndex(a=>a.kind==='film');if(i>=0)b.visit(i);else b.create('film');this.home()},'Film')
          :o('message','Messages',()=>this.openMessage(),'MessageSquare'),
        o('recut','Recut',()=>this.effect('recut'),'Clapperboard','Edit a copy'),
        go('export','Export','Download'),go('desk','File desk','FolderOpen'),go('settings','Switch setup','Settings2'),go('help','How to use','CircleHelp'),
        o('pad','Write a message',()=>startBoard(this),'Type','Keyboard')
      ],{all:true})
      case 'explore':return menu('Explore ideas','Try a different direction. Your timeline stays intact until you keep one.',[
        go('ideas','Reimagine this shot','Sparkles','Preview first',{batch:0,append:false}),
        p.clips.length<maxClips&&go('ideas-add','Imagine the next shot','ListPlus','Insert after this one',{batch:0,append:true}),
        o('defy','Defy the model',()=>this.offers(defy(c,s.locks,b.memory,s.seed+this.round++),'Against the odds',{idea:true}),'Shuffle','Unlikely choices'),
        go('locks','Protect details','Lock',plural(s.locks.length,'lock')),
        go('edit','Start with one detail','SlidersHorizontal')
      ])
      case 'ideas':
      case 'ideas-add':{
        const options=imagine(c,s.locks,b.memory,s.seed+f.batch*7919+Number(f.append),f.append)
        return menu(f.append?'What happens next?':'Another take',options.length?'Every image is an editable possibility.':'Release a lock to see more ideas.',[
          ...options.map(({clip,intent})=>o(intent,intent,()=>this.offers(clip,intent,{idea:true,append:f.append}),'Sparkles',[clip.actor,clip.place].join(' · '),clip)),
          options.length&&o('again','More ideas',()=>{f.batch++},'RefreshCw'),
          go('locks','Protect details','Lock',plural(s.locks.length,'lock'))
        ])
      }
      case 'preview':{
        const {clip,label,append=false,word=null}=f
        const differences=describe(c,clip)
        const ok=append||!!differences.length
        return menu(label,ok?(f.note||'Preview only. Your original is still on the timeline.'):'This choice would change nothing. Check protected details.',[
          ok&&o('keep',append?'Insert after this '+this.type:'Keep changes',()=>{
            if(b.edit(clip,label,{append,word}))this.home(append?'Inserted after '+this.type+' '+(s.index+1):'Kept '+label)
            else this.home('No changes')
          },'Check'),
          o('preview-play','Watch preview',()=>this.effect('clip',{clip,kind:p.kind}),'Play'),
          o('original',f.original?'Show preview':'Compare original',()=>{f.original=!f.original},'Columns2'),
          o('inspect','What changes?',()=>this.go('inspect',{differences}),'ListChecks',plural(differences.length,'change')),
          f.idea&&b.prefs.learn&&ok&&o('avoid','Less like this',()=>{
            b.avoid(clip);this.back();this.notify('Preference updated')
          },'ThumbsDown','Teach preference')
        ],{clip:f.original?c:clip,caption:f.original?'Original':'Preview',backLabel:'Discard preview'})
      }
      case 'inspect':return menu('What changes?',f.differences.length?'Each line shows a new value.':'Identical to this '+this.type+'.',
        f.differences.map((d,i)=>o('detail-'+i,shortening(d,48),()=>this.back(),'Check')))
      case 'edit':return menu(message?'Design card':'Direct shot','Select one property. You can preview each change.',[
        go('look',message?'Colour & scale':'Scene & colour','Palette'),
        go('movement','Motion & camera','Move'),
        go('time','Timing & cuts','Timer'),
        !message&&editField('caption'),
        go('locks','Protect details','Lock',plural(s.locks.length,'lock')),
        go('words','Teach a move','Spline')
      ])
      case 'look':return menu('Look','Change one thing at a time.',(message?['palette','size','light']:['place','actor','palette','weather','light','size']).map(editField))
      case 'movement':return menu('Motion & camera',c.path.length?'Your path takes priority over simple movement.':'Draw your own path or choose a camera move.',[
        editField('path'),editField('action'),editField('lens'),editField('size'),editField('curve'),
        c.path.length&&!s.locks.includes('path')&&o('remove-path','Remove path',()=>this.offers({...c,path:[]},'Remove path'),'Eraser'),
        o('ink',c.ink?'Handmade figure':'Draw a figure',()=>s.locks.includes('ink')?this.go('locks'):c.ink?this.go('ink',{path:copy(c.ink.points)}):this.go('draw',{path:[[4,4]],asInk:true}),s.locks.includes('ink')?'Lock':'PencilLine',s.locks.includes('ink')?'Locked':c.ink?.style||'Your own shape')
      ],{all:true})
      case 'time':return menu('Timing & cuts','A transition leads into this shot from the one before.', ['seconds','curve','cut'].map(editField))
      case 'values':{
        const k=f.key
        const values=fields[k].filter(v=>v!==c[k])
        const ordered=message||b.prefs.linear?values:orderedValues(c,k,b.memory)
        const locked=k==='action'&&c.path.length&&s.locks.includes('path')
        if(locked)return menu('Path locked','Release the path lock to replace it with a simple movement.',[go('locks','Check locks','Lock')])
        const controls=ordered.map(v=>{
          const candidate={...c,[k]:v}
          if(k==='action')candidate.path=[]
          return o('set-'+v,tell(candidate,k),()=>this.offers(candidate,tell(candidate,k),{note:k==='action'&&c.path.length?'This movement replaces your path.':null}),icons[k],'',
            ['place','actor','palette','weather','size','light'].includes(k)?candidate:null)
        })
        return menu(fieldNames[k],'Now set to '+tell(c,k)+(k==='actor'?' · Choose None for an empty scene.':''),controls)
      }
      case 'locks':{
        const keys=(message?[...shared,'caption']:clipKeys)
        return menu('Protect details','Locked details survive suggestions, moves and edits until you release them.',[
          ...keys.map(k=>o('lock-'+k,fieldNames[k],()=>{
            b.change('protection',next=>{next.locks=next.locks.includes(k)?next.locks.filter(v=>v!==k):[...next.locks,k]})
          },s.locks.includes(k)?'Lock':'LockOpen',s.locks.includes(k)?'Locked':'Free')),
          s.locks.length&&o('release','Release all',()=>{b.change('release locks',z=>{z.locks=[]});this.back()},'LockOpen')
        ])
      }
      case 'timeline':{
        const max=p.clips.length
        return menu(message?'Cards':'Timeline',(message?'Card ':'Shot ')+(s.index+1)+' of '+max+' · '+clockText(secondsOf(p)),[
          max>1&&go('jump','Choose '+this.type,'GalleryHorizontalEnd'),
          !message&&max<maxClips&&go('ideas-add','Add a shot','ListPlus','Explore ideas',{batch:0,append:true}),
          max<maxClips&&o('blank','Add empty '+this.type,()=>{b.edit(makeClip({actor:'None',place:message?'Orbit':'Fjords',action:'Stay',size:'Medium'}),'blank '+this.type,{append:true,train:false});this.home()},'Plus'),
          max<maxClips&&o('copy','Duplicate',()=>{b.edit(c,'duplicate',{append:true});this.home('Copy added')},'Copy'),
          max>1&&go('arrange','Move or remove','ArrowLeftRight'),
          o('play-one','Play this '+this.type,()=>this.play(false),'Play')
        ])
      }
      case 'jump':return menu('Go to '+this.type,'Choose a frame to work on.',p.clips.map((v,i)=>o('clip-'+i,(i+1)+' · '+(message?shortening(v.caption||'Empty card',20):v.place),()=>this.select(i),'Film',tell(v,'seconds'),v)))
      case 'arrange':{
        const move=shift=>{
          b.change('reorder',z=>{
            const a=z.projects[z.active].clips
            const [item]=a.splice(z.index,1)
            z.index+=shift
            a.splice(z.index,0,item)
          })
          this.home('Moved to position '+(b.s.index+1))
        }
        return menu('Arrange','Move or remove '+this.type+' '+(s.index+1)+'.',[
          s.index>0&&o('left','One earlier',()=>move(-1),'ArrowLeft'),
          s.index<p.clips.length-1&&o('right','One later',()=>move(1),'ArrowRight'),
          o('remove','Remove '+this.type,()=>this.confirm('Remove '+this.type+' '+(s.index+1)+'?','You can undo this during this session.','Remove '+this.type,()=>{
            b.change('remove '+this.type,z=>{
              const clips=z.projects[z.active].clips
              clips.splice(z.index,1);resetSelection(z,z.active,Math.min(z.index,clips.length-1))
            })
            this.home()
          },'Trash2'),'Trash2')
        ])
      }
      case 'confirm':return menu(f.title,f.note,[o('cancel','Cancel',()=>this.back(),'X'),o('confirm',f.label,f.yes,f.icon)],{noBack:true})
      default: {
        const page=keyboardMenu(this,f)||rhythmMenu(this,f)||pairMenu(this,f)||batchMenu(this,f)||fileMenu(this,f)||moveMenu(this,f)||textMenu(this,f)||studioMenu(this,f)
        if(!page)throw Error('Unknown page '+f.id)
        return page
      }
    }
  }
}
