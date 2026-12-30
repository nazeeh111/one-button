import { intro, copy, clockText, secondsOf, maxProjects, maxWords, same } from './domain.js'
import { option as o, menu, plural, shortening } from './items.js'
import { settings, defaults, resetSelection, additions } from './book.js'
import { preferenceLabel } from './scan.js'
import { applyWord } from './language.js'
import { lineFilm } from './line.js'

export const settingNames={
  boundary:'Check late presses',step:'Time per choice',guard:'Ignore repeats',extra:'Extra first time',cycles:'Rest after',
  read:'Read choices aloud',large:'Larger labels',still:'Reduce motion',
  click:'Click anywhere',learn:'Learn preferences',cues:'Tick on each choice',
  personal:'Quick move',linear:'Fixed edit order'
}
const guidance={
  boundary:'Just after a highlight moves, ask which of two options you meant. Adds a slower choice each time this happens.',
  step:'How long each choice stays lit. Returning here is always possible.',
  guard:'Ignore extra pulses arriving soon after a press. Held keys never repeat.',
  extra:'Give the first item more time whenever a new menu opens.',
  cycles:'No press ever means yes. Pause automatically after a few rounds.',
  read:'Use a local device voice if one is available. A slower pace gives each label time to finish.',
  large:'Make choice labels larger. The selected choice stays in view.',
  still:'Hide the moving scan timer. Film and motion previews only play on request.',
  click:'Turn every primary click into a switch press, including clicks on controls. Press Tab or Escape for direct control.',
  learn:'Use kept visual edits and explicit dislikes to adapt ideas. Turning this off preserves prior examples. You can still teach moves.',
  cues:'A short, quiet click marks each change of choice.',
  personal:'Put a suggested move at the front of your choices. It still needs your confirmation.',
  linear:'Keep property values in a fixed order instead of ranking them. The phrase board and alphabet never move.'
}
export const lessons=[
  ['Start scanning','Press Space, Enter or your switch to begin. Press again when the choice you want has a white frame. No double press or hold is needed. A mouse or finger can also choose directly.'],
  ['Choose your pace','Open More, then Switch setup. Choose a pace or try Practice. You can pause at the end of a list. A press after a rest only restarts scanning. After losing focus, resume with one press.'],
  ['Make a film','Explore ideas suggests different takes and new shots. Direct shot changes one detail. Protect details keeps your choices in place. Preview the change before you keep it. You can undo during this session.'],
  ['Teach a move','Open My moves and start a lesson. Change one or more details on the same shot. Return to My moves and choose Learn my changes. Show how it should work on a different example, or save exact values.'],
  ['Draw a path','In My moves choose Draw a path. The dot begins in the centre. Choose directions or repeat a point to linger. Try the path, then use it or save a move. A custom path overrides simple movement.'],
  ['Make a message','Choose More, then Messages. Pick a phrase or spell your own words. Preview a move on the card. Only Show or speak can speak a message as an output. Spoken scanning can read labels including phrases if enabled.'],
  ['Scan a keyboard','Choose Write my own, then Open keyboard. Choose a row and then a letter. A shortcut appends its exact letters. Use Writing options to turn off shortcuts or allow suggestions from your saved phrases in this draft.'],
  ['Keep your work','A local save belongs to this browser and device. Undo and redo last until reload. Export an editable project and each move you want to keep. The file picker and download prompts belong to your device.'],
  ['Borrow a bend','Draw a path that dips or turns. Choose Try this path, then Borrow the bend. Save the gesture. The next shot keeps its route endpoints while the gesture adds a bend in its direction of travel.'],
  ['Where a move applies','Choose a saved move, then Across the project and Learn from examples. Answer for the other positions, correct a mistake, or set exact positions yourself. Remember where keeps possible patterns for another project.'],
  ['Draw a figure','In Direct shot, choose Motion & camera and Draw a figure. Trace a line and bring it to life as wings, a star map or a fish. Save it as a move to put it on a message.'],
  ['Choose freely','In Across the project, open Check my intention and Any combination. Pick two at a time or check individually. Each editable position appears twice. The check can recover from one wrong answer if your choices stay the same. You still review and decide.'],
  ['Teach a rhythm','After an Any combination check, choose Teach a rhythm. Imagine a future position and choose what happens. The repeated selection and your move become a new copy. Use its positions on other shots, cards or files.'],
  ['Check a pattern','In Across the project, choose Check my intention. Show which positions to change. Allow one wrong answer can repeat a question. It works only for listed patterns. For free choices, use exact positions.'],
  ['Make a handoff','Open File desk from More. Try the sample files. An agent proposal can offer changes. You can reject each one. Rules exclude files before a request is made. Check each file before you build and download a separate ZIP.'],
  ['Give the film away','Export a film as a standalone player or video. The player includes only this project and its art. No project list, predictions, other messages or preferences travel with it.']
]
export function studioMenu(e,f){
  const b=e.book,s=b.s,p=b.project
  const open=(id,label,icon,hint='',data={})=>o(id,label,()=>e.go(id,data),icon,hint)
  const pref=k=>o('pref-'+k,settingNames[k],()=>e.go('pref',{key:k}),'SlidersHorizontal',preferenceLabel(k,b.prefs[k]))
  const add=kind=>{b.create(kind);e.home()}
  const room=s.projects.length<maxProjects
  switch(f.id) {
    case 'workshop':return menu('Creative Workshop','Invent a rule by choosing what happens, then try it in a film, a print or an instrument. Your studio and Workshop have separate libraries.',[
      o('stay','Stay here',()=>e.home(),'ArrowLeft'),
      o('switch','Open Workshop',()=>e.effect('workshop'),'Lightbulb','New tab or local page')
    ],{noBack:true})
    case 'rewrite':return menu('Rewrite','Teach a text operation from one example. Rewrite opens separately and sees only the text you give it.',[
      o('stay','Stay here',()=>e.home(),'ArrowLeft'),
      o('switch','Open Rewrite',()=>e.effect('rewrite'),'PencilLine','New tab or local page')
    ],{noBack:true})
    case 'projects':return menu('Projects',plural(s.projects.length,'project')+' here. Open a project or create a separate copy.',[
      open('library-projects','Open project','FolderOpen'),
      room&&o('new-film','New film',()=>add('film'),'Film'),
      room&&o('new-message','New message',()=>add('message'),'MessageSquare'),
      open('project-tools','Manage this project','Settings2'),
      open('workshop','Creative Workshop','Lightbulb','Invent a technique'),
      o('import','Open file',()=>e.effect('import'),'Upload','System file picker'),
      open('backup','Back up library','Download','Private file'),
      room&&o('starter','New starter film',()=>{b.addProject(intro());e.home('Started a fresh copy')},'Clapperboard'),
      room&&o('line-film','A Question Takes Wing',()=>{b.addProject(lineFilm());e.show('line')},'PencilLine','Remix'),
      open('rewrite','Rewrite text','PencilLine','Teach a text operation')
    ],{all:true})
    case 'line':return menu('A Question Takes Wing','One line becomes a star map, a fish and a pair of wings. Draw a new line and choose Redraw every figure to change all five shots.',[
      o('play','Watch the film',()=>e.play(),'Play','22 s'),
      o('pencil','Draw a new line',()=>e.go('draw',{path:[[4,4]],asInk:true}),'PencilLine'),
      o('original-line','Edit this line',()=>e.go('draw',{path:copy(b.clip.ink.points),asInk:true}),'Route'),
      o('home','Open the studio',()=>e.home(),'House')
    ],{noBack:true})
    case 'library-projects':return menu('Open project','Your moves are available across all projects.',s.projects.map((project,i)=>
      o('open-'+i,shortening(project.title,32),()=>{b.visit(i);e.home()},project.kind==='message'?'MessageSquare':'Film',clockText(secondsOf(project)),project.clips[0])))
    case 'project-tools':return menu(p.title,plural(p.clips.length,e.type)+' · '+clockText(secondsOf(p)),[
      o('rename','Rename project',()=>e.write('Project name',p.title,70,str=>{
        if(!str.trim()){e.notify('Enter a name first');return}
        b.change('project name',z=>{z.projects[z.active].title=str.trim()})
        e.home('Name saved')
      }),'PencilLine'),
      room&&o('fork','Make a copy',()=>{b.addProject({...copy(p),title:p.title.slice(0,63)+' copy'});e.home('Working in a copy')},'Copy'),
      open('export','Export','Download'),
      s.projects.length>1&&o('delete','Remove project',()=>e.confirm('Remove '+p.title+'?','Undo is available until you reload. Your other projects and moves stay here.','Remove project',()=>{
        b.change('remove project',z=>{z.projects.splice(z.active,1);resetSelection(z,0);z.locks=[]})
        e.home('Project removed')
      },'Trash2'),'Trash2')
    ])
    case 'backup':return menu('Back up this library?',plural(s.projects.length,'project')+', '+plural(s.words.length,'move')+' and '+plural(s.phrases.length,'saved phrase')+'. Includes private messages in readable text. Keep this file private.',[
      o('cancel','Cancel',()=>e.back(),'ArrowLeft'),
      o('prepare','Prepare private file',()=>e.effect('library'),'Download','All projects')
    ],{noBack:true})
    case 'library-inventory':{
      const d=f.delta
      return menu('Items to add','Only these items will be added. No settings will change.',[
        ...d.projects.map((project,i)=>o('item-p'+i,project.title,()=>e.back(),'Film',project.kind==='film'?'Film':'Message')),
        ...d.words.map((w,i)=>o('item-w'+i,w.name,()=>e.back(),'Spline','Move')),
        ...d.phrases.map((v,i)=>o('item-s'+i,v,()=>e.back(),'MessageSquare','Phrase'))
      ])
    }
    case 'importing': {
      if(f.packet.library){
        const lib=f.packet.library
        let d
        try{d=additions(s,lib)}catch(error){return menu('Library unchanged',error.message,[],{backLabel:'Cancel import'})}
        const count=d.projects.length+d.words.length+d.phrases.length
        return menu('Add to this library?',count?
          plural(d.projects.length,'project')+', '+plural(d.words.length,'move')+' and '+plural(d.phrases.length,'saved phrase')+'. Existing items stay. A duplicate move name gets a number.':
          'These items are already here. Nothing to add.',[
          count&&o('inventory','Review additions',()=>e.go('library-inventory',{delta:d}),'ListChecks',String(count)),
          count&&o('merge','Add items',()=>{
            const current=additions(b.s,lib)
            if(!same(current,d))throw Error('Library changed. Review again.')
            b.merge(lib)
            e.home('Added '+plural(count,'item')+'. Your original project is still open.')
          },'CheckCheck','Undo available')
        ],{backLabel:count?'Cancel import':'Back'})
      }
      const project=f.packet.project, word=f.packet.word
      const allowed=project?room:s.words.length<maxWords
      return menu(project?'Open project?':'Open move?',allowed?'Adds a new copy. Existing work will stay here.':'No space left. Export and remove an item first.',[
        allowed&&o('open',project?project.title:word.name,()=>{
          if(project)b.addProject(project)
          else b.storeWord(word.name,word.ops,word.scope,word.rhythm)
          e.home('Opened a copy')
        },'Check')
      ],{clip:project?.clips[0]||b.clip,kind:project?.kind||p.kind,caption:'Import preview',backLabel:'Cancel import'})
    }
    case 'export':return menu('Export','Choose a local download. This studio does not publish your work.',[
      o('video','Video',()=>e.effect('video'),'Video','Browser recording'),
      o('player','Standalone player',()=>e.effect('player'),'MonitorPlay','Offline HTML'),
      o('project','Editable project',()=>e.effect('project'),'FileJson','JSON'),
      o('still','Still image',()=>e.effect('still'),'Image','PNG · 1920 × 1080'),
      o('rig','3D motion track',()=>e.effect('rig'),'Box','Blender · GLB'),
      o('captions','Captions',()=>e.effect('captions'),'Captions','WebVTT'),
      e.batchReceipt&&o('change-receipt','Last batch receipt',()=>e.effect('desk-download',{title:'Receipt',file:{name:'Timeline.receipt.json',blob:new Blob([JSON.stringify(e.batchReceipt,null,2)],{type:'application/json'})}}),'FileJson','Historical')
    ],{all:true})
    case 'file-ready':return menu('Ready to save',f.file.name,[
      o('save','Download now',()=>e.effect('save',f.file),'Download'),
      o('finish','Done',()=>e.home(),'Check')
    ])
    case 'settings':return menu('Switch setup','Choose your own pace or try the five untimed labels.',[
      o('pace','Find my pace',()=>e.effect('pace'),'Timer','Five labels'),pref('step'),open('timing','Timing & rest','Timer'),open('display','Voice & display','Volume2'),
      pref('click'),open('learning','Learning & privacy','BrainCircuit'),
      open('practice','Practice','Target','Nothing is edited',{round:0,good:0})
    ],{all:true})
    case 'pace-result':{
      const use=step=>{
        b.configure('step',step)
        e.home('Now '+preferenceLabel('step',step)+' per choice. Try Practice in Switch setup.')
      }
      const note=f.limited?'You took longer than 12 s, our slowest setting.':'This is a starting point, based on your five readings.'
      return menu('Try '+preferenceLabel('step',f.step)+' per choice?',note+' Press to start scanning. The timing samples are discarded.',[
        o('use','Use '+preferenceLabel('step',f.step),()=>use(f.step),'Check','Per choice'),
        f.slower&&o('slower','Give me more time',()=>use(f.slower),'Timer',preferenceLabel('step',f.slower)),
        o('again','Try five labels again',()=>e.effect('pace'),'RefreshCw'),
        o('keep','Keep current pace',()=>e.home('Pace unchanged'),'ArrowLeft',preferenceLabel('step',b.prefs.step))
      ],{noBack:true,floor:Math.max(2200,f.step)})
    }
    case 'demonstration':{
      const {word}=f
      const {result}=applyWord(word,b.clip,p.kind,b.s.locks)
      return menu('From whale to words','See a movement drawn, named, undone and used in a message. A simulated switch makes 31 presses. Playback is shortened.',[
        o('watch','Play the demonstration',()=>e.effect('demo'),'MonitorPlay','58 s'),
        o('try','Try Undertow here',()=>e.offers(result,'Undertow'),'Spline','Preview'),
        s.words.length<maxWords&&o('add-word','Add move to library',()=>{
          const saved=b.storeWord(word.name,word.ops)
          e.home('Added '+saved.name+' to My moves')
        },'BookOpen','Undertow'),
        o('film','Play this project',()=>e.play(),'Play',clockText(secondsOf(p))),
        o('return','Open the studio',()=>e.home(),'House')
      ],{noBack:true})
    }
    case 'timing':return menu('Timing & rest','Set a pace that feels comfortable.',[
      pref('step'),pref('extra'),pref('guard'),pref('cycles'),pref('boundary'),
      o('reset','Reset switch timing',()=>{for(const k of ['step','guard','extra','cycles','boundary'])b.configure(k,defaults()[k]);e.back()},'RefreshCw')
    ])
    case 'display':return menu('Voice & display','You can use a local voice, an audible tick or the visual highlight.',[
      pref('read'),pref('cues'),pref('large'),pref('still')
    ])
    case 'learning':return menu('Learning & privacy','No sign-in or cloud model. Other people using this browser can see your projects.',[
      pref('learn'),pref('personal'),pref('linear'),
      o('forget','Clear preferences',()=>e.confirm('Forget past preferences?','This also clears lesson examples and all undo history. Saved moves, phrases and projects stay.','Clear preferences',()=>{
        b.resetLearning();e.home('Preferences cleared')
      },'Eraser'),'Eraser')
    ])
    case 'pref':{
      const key=f.key
      const values=[...settings[key]]
      if(typeof values[0]==='number')values.sort((a,z)=>a-z)
      return menu(settingNames[key],guidance[key],values.map(v=>o('choose-'+v,preferenceLabel(key,v),()=>{
        b.configure(key,v)
        e.back()
        if(key==='click'&&!v)e.effect('direct')
        if(key==='read'&&v)e.effect('voice-check')
      },b.prefs[key]===v?'Check':'Circle',b.prefs[key]===v?'Current':'')))
    }
    case 'practice':{
      const labels=['Whale','Moon','Boat']
      const target=[1,0,2,1,2,0][f.round%6]
      return menu('Choose '+labels[target],f.round?f.good+' of '+f.round+' matched. You can stop at any time.':'Try selecting the named word. Your work is safe.',[
        ...labels.map((v,i)=>o('target-'+i,v,()=>{f.good+=Number(target===i);f.round++},['Fish','Moon','Sailboat'][i])),
        pref('step'),
        o('pace','Find my pace',()=>e.effect('pace'),'Timer','Five labels')
      ])
    }
    case 'help':return menu('How to use','All studio actions are in the scanning list.',[
      open('practice','Practice scanning','Target','',{round:0,good:0}),
      o('watch','Watch the demonstration',()=>e.effect('demo'),'MonitorPlay'),
      ...lessons.map(([title,note],i)=>o('guide-'+i,title,()=>e.go('guide',{i}),'BookOpen'))
    ])
    case 'guide':{
      const [title,note]=lessons[f.i]
      return menu(title,note,[
        o('next-guide','Next topic',()=>{f.i=(f.i+1)%lessons.length},'ArrowRight'),
        o('home','Return to studio',()=>e.home(),'House')
      ])
    }
    case 'error':return menu('Could not finish',f.note,[o('home','Back to studio',()=>e.home(),'House')])
  }
}
