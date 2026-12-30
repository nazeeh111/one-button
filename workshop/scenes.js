import {Lessons} from './lessons.js'
import {item,goBack,detail,light,pad,dots} from './navigation.js'
import {range,known,replaceChar,stage,cellEdit,gridFor} from './core.js'
import {useMessages} from '../words/host.js'
import {copy,limits,rule,shot,rowsFor,compiled,worlds,characters,colors,tempos,movements,cameras,takes,effects,instruments,pinsFromDrawing,emptyDrawing,iconDrawing,resizeScene,seconds,modes} from './project.js'
import {pitch} from './sound.js'

const toggle=x=>x==='1'?'0':'1'
const length=c=>Math.round(seconds(c)*100)/100+' s'
export function visibleRows(w,c){
  const s=c.stage
  const rows=rowsFor(w,c).rows.slice()
  // Pins below a partially determined row are still visible and editable.
  while(rows.length<s.height){
    const start=(rows.length-1)*s.width
    rows.push(s.pins.slice(start,start+s.width))
  }
  return rows
}
export function clipOf(w,c){
  return {...c,width:c.stage.width,height:c.stage.height,rows:visibleRows(w,c)}
}
export class Scenes extends Lessons{
  updateScene(fn,done,note=''){
    this.alter((w,i)=>{fn(w.scenes[i],w,i)},done,note)
  }
  pickField(title,key,options,back,display=x=>String(x),hint=()=>'',view={},extra=null){
    const current=this.scene[key]
    this.list(title,'Now · '+display(current),options.map((value,j)=>{
      const candidate={...this.scene,[key]:value}
      if(extra)extra(candidate)
      return item('v'+j,display(value),value===current?'Current choice':hint(value),()=>{
        this.updateScene(c=>{c[key]=value;if(extra)extra(c)},back,title+' · '+display(value))
      },{ghost:candidate})
    }),back,view,7)
  }
  timeline(){
    const back=()=>this.timeline()
    const n=this.work.scenes.length
    if(!n)return this.addScene()
    const c=this.scene
    const entries=this.work.scenes.map((s,i)=>item('scene'+i,pad(i+1)+'   '+s.name,detail(length(s),rowsFor(this.work,s).complete?'Ready':'Still open'),()=>{
      if(this.index===i)return this.direct()
      this.edit(a=>{a.scene=i},()=>this.direct())
    },{index:i}))
    this.show('Scenes',n+' of '+limits.scenes+' · '+c.name,[
      item('direct','Direct this scene','Picture, movement, timing & sound',()=>this.direct()),
      n>1&&item('pick','Go to a scene','Choose from the timeline',()=>this.list('Select a scene','Numbered in playback order.',entries,back)),
      n<limits.scenes&&item('add','Add a scene','Place it after this one',()=>this.addScene()),
      n<limits.scenes&&item('copy','Duplicate scene','Link to the same techniques',()=>{
        this.alter((w,i,a)=>{w.scenes.splice(i+1,0,copy(c));a.scene++},back,'Copied scene.')
      }),
      n>1&&item('move','Move this scene','Choose its new place',()=>this.number('Move to position','All other scenes keep their relative order.',1,n,j=>this.alter((w,i,a)=>{
        w.scenes.splice(j-1,0,w.scenes.splice(i,1)[0]);a.scene=j-1
      },back,'Scene moved.'),back)),
      item('remove','Remove scene','Keep the techniques',()=>this.confirm('Remove '+c.name+'?','Undo can bring it back.','Remove scene',()=>{
        this.alter((w,i,a)=>{w.scenes.splice(i,1);a.scene=Math.max(0,Math.min(i,w.scenes.length-1))},()=>this.home(),'Removed scene.')
      },back)),goBack(()=>this.home())
    ])
  }
  addScene(){
    const n=this.work.scenes.length
    const back=()=>this.home()
    if(n===limits.scenes)return this.show('Twelve scenes in use','Choose a scene to edit.',[goBack(back)])
    const add=(kind,bank=0)=>{
      const fresh=kind==='new'
      const c=shot('Scene '+(n+1),stage(9,10),fresh?this.work.rules.length:bank)
      if(kind==='spark')c.stage.seed='000010000'
      if(kind==='blank')c.stage.pins='0'.repeat(c.stage.pins.length)
      if(kind==='blank')c.stage.seed='0'.repeat(c.stage.width)
      if(this.work.mode==='Instrument')c.sound='Instrument'
      this.alter((w,i,a)=>{
        if(fresh)w.rules.push(rule('Technique '+(w.rules.length+1)))
        const at=n?i+1:0
        w.scenes.splice(at,0,c);a.scene=at
      },()=>kind==='blank'?this.grid():this.direct(),'New scene. Set the first row or choose a technique.')
    }
    this.show('Add a scene','Begin with nine positions and ten beats. Resize whenever you like.',[
      item('empty','Empty scene','No lights yet · first technique',()=>add('empty')),
      item('spark','One light','Start from the center',()=>add('spark')),
      item('blank','Draw every cell','A dark grid of pinned cells',()=>add('blank')),
      this.work.rules.length>1&&item('linked','Use a project technique','Start with one light',()=>this.pickRule('Which technique?',i=>add('spark',i),()=>this.addScene())),
      n>0&&this.work.rules.length<limits.rules&&item('separate','Independent scene','New technique with no links',()=>add('new')),
      goBack(back)
    ])
  }
  direct(){
    if(!this.scene)return this.addScene()
    const c=this.scene
    const back=()=>this.direct()
    const caption=t=>this.updateScene(s=>{s.caption=t},back,'Caption saved.')
    this.show(c.name,this.index+1+' of '+this.work.scenes.length+' · '+length(c)+' · '+this.work.mode,[
      item('grid','Edit lights','First row, individual cells & size',()=>this.grid(),{edit:true}),
      item('teach','Teach a technique','Decide how lights behave',()=>this.teach(),{edit:true}),
      item('look','Picture & character',c.world+' · '+c.character,()=>this.look()),
      item('action','Motion & timing',c.movement+' · '+c.tempo+' ms',()=>this.motion()),
      item('caption','Write a caption',c.caption||'Up to 160 characters',()=>this.spell('Write a caption',c.caption,160,caption,back,true)),
      item('wording','Compare two drafts','Choose your own wording',()=>this.wording()),
      item('sound','Sound & notes',c.sound,()=>this.sound()),
      item('name','Name this scene','',()=>this.spell('Scene name',c.name,48,t=>this.updateScene(s=>{s.name=t},back),back)),
      goBack(()=>this.home(),'Back to project'),
      item('words','My words','Use or teach a personal caption',()=>useMessages(this,{
        store:this.archive.temporary?null:this.archive.store,source:c.caption,limit:160,destination:'this scene’s caption',close:back,
        apply:(value,version,leave)=>{
          if(this.archive.version!==version)return this.home()
          this.confirm('Replace this caption?','A is the current caption. Undo restores it.','Use this caption',()=>caption(value),leave,{texts:[c.caption,value]})
        }
      }))
    ])
  }
  look(){
    const back=()=>this.look()
    const c=this.scene
    const pick=(title,key,options)=>this.pickField(title,key,options,back)
    this.show('Picture & character',this.work.mode==='Movie'?'Choose a world, a cast and a color.':'Your film settings are kept across views.',[
      item('world','World',c.world,()=>pick('World','world',worlds)),
      item('cast','Character',c.character,()=>pick('Character','character',characters)),
      item('color','Light color',c.color,()=>pick('Light color','color',colors)),
      item('draw','Draw a character','Nine rows of nine pixels',()=>this.drawing()),
      item('mode','Project view',this.work.mode,()=>this.mode(back)),
      goBack(()=>this.direct())
    ])
  }
  mode(back){
    const notes=['Bring each row to life','Lay out the pattern in ink','See every decision','Map lights to sound']
    this.show('Project view','Keep the same scenes and all your settings.',[
      ...modes.map((mode,i)=>item('mode'+i,mode,notes[i],()=>this.alter(w=>{w.mode=mode},back,'Viewing as '+mode),{mode})),
      goBack(back)
    ])
  }
  drawing(){
    const c=this.scene,back=()=>this.drawing()
    const view={drawing:c.drawing}
    const fill=drawing=>this.updateScene(s=>{s.character='Drawing';s.drawing=drawing},back,'Using your drawing.')
    const intoGrid=()=>{
      const w=copy(this.work)
      w.scenes[this.index]=pinsFromDrawing(c,c.drawing)
      this.review(w,'Turn the drawing into a grid?',back,()=>this.grid(),'Replace this scene’s lights and size with the drawing. All 72 later cells will be pinned.',this.index,{edit:true})
    }
    const row=y=>this.number('Row '+(y+1),'Choose a pixel to switch it on or off.',1,9,x=>{
      const i=y*9+x-1
      this.updateScene(s=>{s.drawing=replaceChar(s.drawing,i,toggle(s.drawing[i]));s.character='Drawing'},()=>this.drawRow(y,x-1))
    },back,{...view,row:y},x=>x+' · '+light(c.drawing[y*9+x-1]),x=>({column:x-1}))
    this.show('Your character','Draw the shape of one performer. It can also become a pattern or a technique.',[
      item('edit','Choose a pixel','Row, then column',()=>this.number('Choose a row','Start at the top.',1,9,y=>row(y-1),back,view,y=>'Row '+y,y=>({row:y-1}))),
      item('use','Perform this drawing','Keep the scene and switch character',()=>this.updateScene(s=>{s.character='Drawing'},()=>this.look())),
      item('pattern','Use as a grid','Turn these pixels into a scene',intoGrid),
      item('example','Try an example','A winged character',()=>fill(iconDrawing)),
      item('clear','Clear the drawing','Undo available',()=>fill(emptyDrawing)),
      goBack(()=>this.look())
    ],view)
  }
  drawRow(y,x){
    const c=this.scene
    const jump=(a,b)=>this.drawRow((a+9)%9,(b+9)%9)
    const i=y*9+x
    this.show('Pixel '+(x+1)+' · Row '+(y+1),'Move as far as you like. The cursor wraps around.',[
      item('toggle',c.drawing[i]==='1'?'Turn off':'Turn on','Stay here',()=>this.updateScene(s=>{s.drawing=replaceChar(s.drawing,i,toggle(s.drawing[i]))},()=>jump(y,x))),
      item('ink','Draw & move right','Fill this pixel',()=>this.updateScene(s=>{s.drawing=replaceChar(s.drawing,i,'1')},()=>jump(y,x+1))),
      item('right','Right','',()=>jump(y,x+1)),item('left','Left','',()=>jump(y,x-1)),
      item('down','Down','',()=>jump(y+1,x)),item('up','Up','',()=>jump(y-1,x)),
      goBack(()=>this.drawing(),'Finish drawing')
    ],{drawing:c.drawing,row:y,column:x})
  }
  motion(){
    const back=()=>this.motion(),c=this.scene
    this.show('Motion & timing','A beat lasts '+c.tempo+' ms. Scene length · '+length(c),[
      item('move','Movement',c.movement,()=>this.pickField('Movement','movement',movements,back)),
      item('path','Draw a path',c.points.length+' positions',()=>this.path()),
      item('camera','Camera',c.camera,()=>this.pickField('Camera','camera',cameras,back)),
      item('tempo','Beat length',c.tempo+' ms',()=>this.pickField('Beat length','tempo',tempos,back,v=>v+' ms',v=>length({...c,tempo:v}))),
      item('time','Number of beats',String(c.stage.height),()=>this.size('height',back)),
      item('cut','Transition',c.cut,()=>this.pickField('Transition','cut',takes,back)),
      goBack(()=>this.direct())
    ])
  }
  path(){
    const c=this.scene,n=c.points.length,back=()=>this.path()
    const view={path:c.points}
    const pick=i=>{
      const x=a=>this.number('Vertical offset','From top to bottom. 4 is centered.',0,8,b=>{
        this.updateScene(s=>{s.points[i]=[a,b]},back,'Path updated.')
      },back,{path:c.points,point:[a,4]},v=>String(v),v=>({point:[a,v]}))
      this.number('Horizontal offset','From left to right. 8 is centered.',0,16,x,back,view,v=>String(v),v=>({point:[v,4]}))
    }
    this.show('Choreograph a path','All performers follow these offsets in order. '+n+' of '+limits.marks+' positions.',[
      n<limits.marks&&item('add','Add a position','Choose horizontal and vertical offset',()=>pick(n)),
      n&&item('change','Change a position','',()=>this.number('Choose position','In order from the start.',1,n,i=>pick(i-1),back,view,i=>i+' · '+c.points[i-1].join(', '))),
      n&&item('pop','Remove last','',()=>this.updateScene(s=>s.points.pop(),back)),
      n>1&&item('reverse','Reverse path','',()=>this.updateScene(s=>s.points.reverse(),back)),
      n&&item('clear','Remove path','Undo available',()=>this.updateScene(s=>{s.points=[]},back)),
      goBack(()=>this.motion())
    ],view)
  }
  grid(){
    const c=this.scene,s=c.stage,back=()=>this.grid()
    const result=rowsFor(this.work,c),view={edit:true}
    const pins=known(s.pins)
    const image=()=>{
      const next=copy(this.work)
      const a=next.scenes[this.index].stage
      a.pins=gridFor(result,a).slice(a.width)
      this.review(next,'Freeze this grid?',back,back,'Every cell after the starting row becomes a pin. You can then edit each cell independently.',this.index,view)
    }
    this.show('Edit lights',s.width+' positions · '+s.height+' beats · '+pins+' pins',[
      item('seed','Starting picture','Set the lights on beat zero',()=>this.row(0),{row:0}),
      item('pin','Pin a cell','Override the technique at one position',()=>this.number('Which beat?','Pinned choices take priority, even after a revision.',1,s.height-1,y=>this.row(y),back,view,y=>'Beat '+y,y=>({row:y}))),
      item('teach','Teach from here','Add or check answers',()=>this.teach()),
      item('size','Size & edges',s.wrap?'Wrap around':'Dark outside',()=>this.dimensions()),
      result.complete&&pins<s.pins.length&&item('freeze','Freeze the pattern','Make every cell independent',image),
      result.complete&&this.work.rules.length<limits.rules&&item('learn','Learn from the grid','Find a technique with the fewest pins',()=>this.fromGrid()),
      pins&&item('release','Release all pins','Use the assigned techniques',()=>{
        const next=copy(this.work)
        next.scenes[this.index].stage.pins='?'.repeat(s.pins.length)
        this.review(next,'Release '+pins+' pins?',back,back,'The first row stays put. New situations may need answers.',this.index,view)
      }),
      goBack(()=>this.direct())
    ],view)
  }
  dimensions(){
    const s=this.scene.stage,back=()=>this.dimensions()
    this.show('Size & edges',s.width+' positions · '+s.height+' beats',[
      item('width','Number of positions','1 to 16',()=>this.size('width',back)),
      item('height','Number of beats','2 to 24',()=>this.size('height',back)),
      item('edge',s.wrap?'Dark outside':'Wrap around',s.wrap?'Separate the two ends':'Join left and right edges',()=>{
        const w=copy(this.work)
        w.scenes[this.index].stage.wrap=!s.wrap
        this.review(w,'Change the edges?',back,back,'The neighbors of the first and last positions will change.',this.index,{edit:true})
      }),goBack(()=>this.grid())
    ],{edit:true})
  }
  size(axis,back){
    const width=axis==='width',s=this.scene.stage
    const sized=v=>resizeScene(this.scene,width?v:s.width,width?s.height:v)
    this.number(width?'Positions':'Beats','Currently '+s[axis],width?1:2,width?16:24,v=>{
      const w=copy(this.work)
      w.scenes[this.index]=sized(v)
      this.review(w,'Change size?',back,back,v<s[axis]?'Cells, notes and assignments beyond the new edge are cropped. Undo can restore them.':'Earlier choices stay in place. New cells may need an answer.',this.index,{edit:true})
    },back,{edit:true},v=>String(v),v=>({ghost:sized(v)}))
  }
  row(y){
    const c=this.scene,s=c.stage,row=visibleRows(this.work,c)[y]
    const back=()=>this.grid()
    const describe=i=>i+' · '+light(row[i-1])
    this.number(y?'Pin on beat '+y:'Start with a light',y?'Choose the position to override.':'Choose a position to switch it on or off.',1,s.width,i=>{
      const x=i-1
      if(y===0)this.updateScene(a=>{a.stage=cellEdit(a.stage,x,0,toggle(a.stage.seed[x]))},()=>this.cell(x,y))
      else this.cell(x,y)
    },back,{edit:true,row:y},describe,i=>({column:i-1}))
  }
  cell(x,y){
    const c=this.scene,s=c.stage,current=visibleRows(this.work,c)[y][x],index=(y-1)*s.width+x
    const view={edit:true,row:y,column:x}
    const pin=y!==0&&s.pins[index]!=='?'
    const move=(dx,dy=0)=>this.cell((x+dx+s.width)%s.width,(y+dy+s.height)%s.height)
    const put=(value,advance=false)=>this.updateScene(a=>{a.stage=cellEdit(a.stage,x,y,value)},()=>move(advance?1:0))
    const fact=rowsFor(this.work,c).facts[y*s.width+x]
    const meaning=!y?'Starting picture':pin?'Pinned here':fact?'Technique '+(fact.bank+1)+' · Answer '+fact.code:'Earlier beats still open'
    this.show('Beat '+y+' · Position '+(x+1),light(current)+' · '+meaning,[
      item('toggle',current==='1'?(y?'Pin off':'Turn off'):(y?'Pin on':'Turn on'),'Stay here',()=>put(toggle(current))),
      y&&current==='?'&&item('off','Pin off','',()=>put('0')),
      pin&&item('release','Release this pin','Follow the technique',()=>put('?')),
      item('line','Light & move right','The cursor wraps',()=>put('1',true)),
      item('right','Right','',()=>move(1)),
      item('left','Left','',()=>move(-1)),
      item('down','Next beat','',()=>move(0,1)),
      item('up','Previous beat','',()=>move(0,-1)),
      item('row','Another position','',()=>this.row(y)),
      goBack(()=>this.grid(),'Finish editing')
    ],view)
  }
  sound(){
    const c=this.scene,back=()=>this.sound(),instrument=c.sound==='Instrument'
    const play=()=>{
      const next=copy(this.work);next.scenes=[copy(c)]
      this.effect('play',compiled(next),back)
    }
    this.show('Sound & notes',c.sound+' · '+c.volume+'% · Silent until you play or record.',[
      item('sound','Sound design',c.sound,()=>this.pickField('Sound','sound',effects,back)),
      item('keys','Assign a pitch','Every column starts silent',()=>this.notes()),
      item('voice','Instrument',c.instrument,()=>this.pickField('Instrument','instrument',instruments,back)),
      item('gain','Level',c.volume+'%',()=>this.number('Level','Choose a percentage up to 70.',0,14,n=>this.updateScene(s=>{s.volume=n*5},back),back,{},n=>n*5+'%')),
      rowsFor(this.work,c).complete&&item('listen','Play this scene','Includes enabled sound',play),
      goBack(()=>this.direct())
    ],{edit:instrument,notes:instrument?c.notes:null})
  }
  notes(){
    const c=this.scene,back=()=>this.notes(),view={notes:c.notes,edit:true}
    const assign=(column,n)=>this.updateScene(s=>{s.notes[column]=n;s.sound='Instrument'},back,'Column '+(column+1)+' · '+pitch(n))
    const choose=i=>{
      const j=i-1
      const values=[]
      for(let a=36;a<=84;a+=12){
        const b=Math.min(84,a+11)
        values.push(item('octave'+a,a===b?pitch(a):pitch(a)+' to '+pitch(b),'',()=>this.number('Pitch','Column '+i,a,b,n=>assign(j,n),()=>choose(i),{...view,column:j},pitch)))
      }
      this.show('Column '+i,'A lit cell plays this pitch. Choosing a pitch enables the instrument.',[
        ...values,item('none','Rest','Silence this column',()=>assign(j,0)),goBack(back)
      ],{...view,column:j})
    }
    this.number('Map a column','Choose the position that should play a note.',1,c.stage.width,choose,()=>this.sound(),view,i=>i+' · '+pitch(c.notes[i-1]),i=>({column:i-1}))
  }
}
