import {asRhythm,teachLoop,repeatSelection} from '../protocol/rhythm.js'
import {check} from '../protocol/review.js'
import {batch,shotId} from '../protocol/timeline.js'
import {copy,makeClip,maxWords,maxProjects} from './domain.js'
import {applyWord} from './language.js'
import {menu,option as o,plural,shortening} from './items.js'
import {filmQuestions,fileQuestions} from './pair-menu.js'

// A compact new film for trying a freshly learned pattern in practice mode.
export function afterDark(){
  const shots=[
    ['Forest','Moth','Jade','Fireflies','Rise','Distant','Push in'],
    ['City','Moth','Midnight','Rain','Cross right','Medium','Pan right'],
    ['Viaduct','Red kite','Blue hour','Rain','Rise','Large','Pull out'],
    ['Dunes','Balloon','Rose','Clear','Float','Small','Wide'],
    ['Fjords','Balloon','Ink','Stars','Rise','Large','Push in'],
    ['Orbit','Balloon','Blue hour','Stars','Rise','Distant','Pan left'],
    ['Orbit','Moon jelly','Midnight','Meteor shower','Float','Immense','Pull out'],
    ['Deep sea','Moon jelly','Jade','Fireflies','Dive','Medium','Push in'],
    ['Deep sea','Sky whale','Glacier','Clear','Rise','Distant','Pull out'],
    ['Fjords','Sky whale','Blue hour','Snow','Cross left','Large','Pan left'],
    ['Beacon','Sky whale','Rose','Clear','Rise','Small','Wide'],
    ['Beacon','Moth','Gold','Fireflies','Float','Large','Push in']
  ]
  return {kind:'film',title:'After Dark',clips:shots.map(([place,actor,palette,weather,action,size,lens],i)=>
    makeClip({place,actor,palette,weather,action,size,lens,seconds:i===11?5:3,light:i===11?'Bright':'Low',cut:i%3?'Cut':'Dissolve'}))}
}

export function proposeRhythm(e,word,rhythm){
  const job=word?filmQuestions(e,word):fileQuestions(e.desk)
  const active=job.rows.map(r=>r.initial!==null)
  const chosen=repeatSelection(rhythm,active)
  const values=chosen.map((on,i)=>active[i]?Number(on):null)
  return {job,rhythm,values}
}
function description(unit){
  const positions=Array.from(unit,(v,i)=>v==='1'?i+1:null).filter(Boolean)
  return (positions.length===1?'Position ':'Positions ')+positions.join(', ')+' in each group of '+unit.length
}
function nameFor(job,unit){
  return shortening(job.name,23)+' · '+unit.length+' steps'
}
function current(e,job){
  if(job.kind==='files'){
    check(e.desk.generation===job.generation&&e.desk.ready,'File choices changed. Check again.')
    e.desk.exclusions.ensureCurrent()
  }else check(e.book.s===job.state&&e.book.status!=='conflict','The project changed. Check again.')
}
export function rhythmMenu(e,f){
  if(!f.id.startsWith('rhythm-'))return null
  const b=e.book,{job,example}=f
  const files=job?.kind==='files'||f.files
  const item=files?'file':e.type
  const context={desk:!!files}
  const cancel=o('cancel','Cancel',()=>files?e.show('desk'):e.home('Timeline unchanged'),'X')
  const use=(word,unit)=>e.go('rhythm-use',proposeRhythm(e,word,unit))
  const review=(unit,observed)=>e.go('rhythm-confirm',{job,example:observed,unit})
  switch(f.id){
    case 'rhythm-lesson':{
      const {answers}=f
      const {options,next,choice,future}=teachLoop(example,answers,f.single)
      const backLabel=answers.length?'Undo last answer':f.demo?'Back to studio':'Back to selection'
      const fixed=job.rows.filter(r=>r.initial===null).length
      if(choice)return menu('A '+choice.length+'-step rhythm',description(choice)+'.'+(fixed?' Fixed positions count as rests.':''),[
        o('review-loop','Review new move',()=>review(choice,example),'Check'),
        o('no-loop','Keep this choice once',()=>{while(e.route.id==='rhythm-lesson')e.back()},'ArrowLeft')
      ],{backLabel,rhythm:{example,unit:choice,job}})
      const answer=on=>{
        const following=[...answers,{query:next,value:on}]
        const result=teachLoop(example,following,f.single)
        if(result.choice)review(result.choice,example)
        else e.go('rhythm-lesson',{job,example,answers:following,single:f.single})
      }
      const individual=o('one-at-a-time','Ask about one at a time',()=>{f.single=true},'ListChecks')
      const whole=o('literal','Repeat the original strip',()=>review(asRhythm(example),example),'RefreshCw')
      const once=f.demo?o('start-selection','Choose my own shots',()=>e.replace('proof-start',{job}),'ListChecks'):o('no-loop','Keep this choice once',()=>{while(e.route.id==='rhythm-lesson')e.back()},'ArrowLeft')
      if(next.returnBy){
        const cutoff=item+' '+next.returnBy
        return menu('When should it return?','Should the whole pattern start again by '+cutoff+'? The next repeat can overlap this example.',[
          o('accent','By '+cutoff,()=>answer(true),'Check'),
          o('rest-beat','Later than '+cutoff,()=>answer(false),'ArrowRight'),
          individual,whole,once
        ],{backLabel,rhythm:{job,example,returnBy:next.returnBy,starts:options.map(w=>w.length+1)}})
      }
      const before=job.kind==='film'?afterDark().clips[next.i%12]:makeClip({actor:'None',caption:'A future card'})
      const span=next.end>next.i
      const after=applyWord(job.word,before,job.kind,b.s.locks).result
      const illustration=!span&&JSON.stringify(before)!==JSON.stringify(after)?[before,after]:null
      const focus=span?item+'s '+(next.i+1)+'–'+(next.end+1):item+' '+(next.i+1)
      const question=span?(next.accent?'Should any of these use the move?':'Should any of these stay unchanged?'):
        'In a longer project, would “'+job.name+'” go here?'
      const yes=span?(next.accent?'Yes, at least one change':'Yes, at least one rest'):'Yes, change '+focus
      const no=span?(next.accent?'No, keep them all':'No, change them all'):'No, keep '+focus
      const intro=f.demo?'The demo lights shots 2, 4 and 7. Two rhythms fit. ':plural(options.length,'rhythm')+' fit. '
      return menu('Imagine '+focus,intro+question+(fixed?' Fixed positions count as rests.':''),[
        o('accent',yes,()=>answer(true),'Check'),
        o('rest-beat',no,()=>answer(false),'X'),
        span&&individual,whole,once
      ],{backLabel,rhythm:{example,future,question:next.i,end:next.end,job,illustration,demo:f.demo}})
    }
    case 'rhythm-confirm':{
      const {unit}=f,room=b.s.words.length<maxWords
      const name=nameFor(job,unit)
      const keep=()=>{
        current(e,job)
        const word=b.storeWord(name,job.word.ops,undefined,unit)
        e.show('rhythm-saved',{word,index:b.s.words.length-1})
      }
      const fixed=job.rows.some(r=>r.initial===null)
      const message=room?'Save a new move and keep the original.':'The move library is full. Export this move to keep it.'
      return menu('Keep a '+unit.length+'-step rhythm?',message+' '+description(unit)+'.'+(fixed?' Fixed positions count as rests.':''),[
        room&&o('save-rhythm','Save a new move',keep,'Bookmark'),
        o('export','Save move file',()=>e.effect('word',{word:{name,ops:copy(job.word.ops),rhythm:unit}}),'Download'),
        o('return-check','Return to the selection',()=>{while(e.route.id.startsWith('rhythm-'))e.back()},'ArrowLeft')
      ],{rhythm:{example,unit,job},backLabel:'Back'})
    }
    case 'rhythm-saved':{
      const w=f.word
      const preview=()=>{
        b.addProject(afterDark())
        e.show('word',{index:f.index})
        use(w,w.rhythm)
      }
      const note=b.status==='saved'?'The original stays available. Use this copy here or open another project.':'This copy is in this session. Choose Save move file to keep it.'
      return menu(b.status==='saved'?'Rhythm saved':'Your new rhythm',note,[
        o('use-here','Preview on this project',()=>use(w,w.rhythm),'Play'),
        b.trial&&b.s.projects.length<maxProjects&&o('longer','Try on 12 new shots',preview,'Clapperboard','After Dark'),
        o('move-file','Save move file',()=>e.effect('word',{word:w}),'Download'),
        o('visit','Open the new move',()=>e.show('word',{index:f.index}),'Spline'),
        o('home','Return to studio',()=>e.home(),'House')
      ],{noBack:true,rhythm:{unit:w.rhythm,job:{kind:b.kind,name:w.name,word:w}}})
    }
    case 'rhythm-library':{
      const choices=b.s.words.filter(w=>w.rhythm)
      return menu('Borrow a rhythm',files?'Borrow only the positions. Every file keeps its existing folder. Excluded files stay out.':'Use the positions of a saved rhythm with “'+f.word.name+'”. The original stays available.',
        choices.map((w,i)=>o('rhythm-'+i,w.name,()=>use(f.word,w.rhythm),'Spline',w.rhythm.length+' steps')),context)
    }
    case 'rhythm-use':{
      const {values,rhythm}=f
      const selected=job.rows.filter(r=>values[r.i]===1)
      const ids=selected.map(r=>shotId(r.i))
      const count=selected.length, available=values.filter(v=>v!==null).length
      const result=values.map(x=>x===null?'Fixed':x===1?(files?'Include':'Change'):(files?'Omit':'Keep'))
      const submit=()=>{
        current(e,job)
        if(files){
          e.desk.selectRhythm(job.generation,rhythm)
          e.show('desk')
          e.notify('File list updated. No ZIP built.')
          return
        }
        e.effect('desk-work',{job:'Preparing the preview',editorOnly:true,task:async()=>{
          const edit=await batch(b.project,job.word,b.s.locks,ids)
          current(e,job)
          return edit
        },next:value=>e.go('batch',{value})})
      }
      const summary=files?'Keep '+count+' of '+available+' included files. The rest stay out.':
        'Change '+count+' of '+job.rows.length+' '+item+(job.rows.length===1?'':'s')+'. Protected and unchanged positions stay as they are.'
      const adjust=()=>e.go('positions',{word:job.word,selected:ids,offset:0})
      const verify=()=>e.go('proof-start',{job:filmQuestions(e,job.word,ids)})
      return menu(rhythm.length+'-step rhythm',summary+' Count from position 1, including fixed items.',[
        (files?count<available:count>0)&&o('review-rhythm',files?'Use in file list':'Review selection',submit,'Check',plural(count,item)),
        o('show-items','Check each '+item,()=>e.go('rhythm-rows',{job,values}),'ListChecks'),
        !files&&o('adjust','Adjust positions',adjust,'SlidersHorizontal'),
        !files&&o('proofread','Check in pairs',verify,'Columns2'),
        cancel
      ],{...context,proposed:result,rhythm:{unit:rhythm,values,job}})
    }
    case 'rhythm-rows':{
      return menu('Check the list','Choose a '+item+' to see details. The original stays unchanged.',job.rows.map(r=>{
        const value=f.values[r.i]
        return o('row-'+r.i,r.label+' · '+shortening(r.title,24),()=>e.go('proof-detail',{job,row:r}),files?'Folder':'Film',
          value===null?'Fixed':value?(files?'Include':'Change'):files?'Leave out':'Keep',r.before)
      }),{...context,...(files?{filePage:f.page||0}:{})})
    }
  }
}
