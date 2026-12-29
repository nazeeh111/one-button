import {pairs,answerPair,pairTranscript,verifyPairs} from '../protocol/proofread.js'
import {check} from '../protocol/review.js'
import {scopeModel,shotId,batch} from '../protocol/timeline.js'
import {applyWord} from './language.js'
import {same,copy,describe,subjectName} from './domain.js'
import {bytes} from './desk.js'
import {menu,option as o,plural,shortening} from './items.js'

// Keep the meanings in the host. The question engine only sees positions,
// two possible values and fixed rows. A transcript cannot execute the edit.
export function filmQuestions(e,word,selected=null){
  const b=e.book,p=b.project
  const {preferred,masks}=scopeModel(p,b.s.index,word,b.s.locks)
  const prior=preferred.length===1?preferred[0]:null
  const rows=p.clips.map((before,i)=>{
    const after=applyWord(word,before,p.kind,b.s.locks).result
    const matches=p.kind==='film'?subjectName(before)===subjectName(b.clip):before.palette===b.clip.palette
    const predicted=selected?selected.includes(shotId(i)):prior?prior[i]==='1':matches
    const label=(p.kind==='film'?'Shot ':'Card ')+(i+1)
    return {i,label,before,after,detail:describe(before,after).join(' · '),title:p.kind==='film'?subjectName(before):before.caption||'Empty card',
      initial:same(before,after)?null:Number(predicted)}
  })
  return {rows,kind:p.kind,name:word.name,word:copy(word),state:b.s,
    source:selected?'The earlier selection':prior?'Your saved pattern':p.kind==='film'?'Shots of the same subject':'Cards of the same palette',
    inLanguage:bits=>masks.includes(bits.map(x=>x??0).join(''))}
}

export function fileQuestions(d){
  check(d.ready&&!d.unresolved.length,'Resolve each file difference first.')
  d.exclusions.ensureCurrent()
  const rows=d.rows.map((r,i)=>({i,label:'File '+(i+1),title:r.name,detail:r.path,info:bytes(r.size),initial:r.path?1:null}))
  return {rows,kind:'files',name:'File desk',generation:d.generation,source:'Your current file list'}
}

function active(e,job){
  if(job.kind==='files'){
    check(e.desk.generation===job.generation&&e.desk.ready,'File choices changed. Start again.')
    e.desk.exclusions.ensureCurrent()
  }else check(e.book.s===job.state&&e.book.status!=='conflict','The project changed. Check it again.')
}

function chooseLabel(values,items,file){
  const action=file?'Include':'Change'
  const other=file?'Leave out':'Keep'
  if(values.length===1)return (values[0]?action:other)+' '+items[0].label.toLowerCase()
  const which=values.indexOf(1)
  if(which<0)return file?'Leave both out':'Keep both'
  if(values.every(v=>v))return file?'Include both':'Change both'
  return action+' '+items[which].label.toLowerCase()+' only'
}
function resultText(job,selected){
  const type=job.kind==='film'?'shot':job.kind==='message'?'card':'file'
  const verb=job.kind==='files'?'Include':'Change'
  if(!selected.length)return job.kind==='files'?'Leave everything out.':'Keep every original.'
  if(selected.length<=10)return verb+' '+type+(selected.length===1?'':'s')+' '+selected.map(r=>r.i+1).join(', ')+'.'
  return verb+' '+plural(selected.length,type)+'.'
}
export function pairMenu(e,f){
  if(!['proof-start','proof-page','proof-detail','proof-list'].includes(f.id))return null
  const {job,state:s}=f
  const {rows,kind}=job
  const files=kind==='files'
  const type=files?'file':kind==='film'?'shot':'card'
  const count=rows.filter(r=>r.initial!==null).length
  const fixed=rows.length-count
  const context={desk:files}
  const initial=rows.map(r=>r.initial)
  const exit=()=>files?e.show('desk'):e.home('Timeline unchanged')
  const cancel=o('cancel','Cancel check',exit,'X')
  const start=single=>{
    active(e,job)
    e.go('proof-page',{job,state:pairs(initial,single)})
  }
  const inspect=row=>e.go('proof-detail',{job,state:s,row})
  if(f.id==='proof-start'){
    const heading=files?'Which files belong?':'Where should “'+job.name+'” go?'
    const why=files?'Choose from the files already included. Other files stay out.':job.source+' sets the first suggestion. Choose any combination.'
    const note=why+' Check each '+type+' twice. One wrong answer can be corrected if your choices stay the same.'
    return menu(heading,count?note:files?'All files are already left out.':'Nothing can change here. Check your locks or choose another move.',[
      count>1&&o('pair','Two at a time',()=>start(false),'Columns2','Up to '+(count+1)),
      count>0&&o('single','One at a time',()=>start(true),'ListChecks','Up to '+(count*2+1)),
      !files&&o('manual','Choose exact positions',()=>e.go('positions',{word:job.word,selected:rows.filter(r=>r.initial).map(r=>shotId(r.i)),offset:0}),'ListChecks'),
      cancel
    ],{...context,reading:count?{job,items:rows.filter(r=>r.initial!==null).slice(0,2),intro:true,count,fixed}:null})
  }
  if(f.id==='proof-detail'){
    const r=f.row
    if(files)return menu(r.title,r.detail?'If included · '+r.detail+' · '+r.info:'Already left out · '+r.info,[],{desk:true,selected:e.desk.meta[r.i].id,backLabel:'Return to check'})
    const clip=f.after?r.after:r.before
    return menu(r.label+' · '+r.title,r.detail,[
      o('watch','Play original',()=>e.effect('clip',{clip:r.before,kind}),'Play'),
      o('watch-change','Play with move',()=>e.effect('clip',{clip:r.after,kind}),'Play'),
      o('compare',f.after?'See original':'See change',()=>{f.after=!f.after},'Columns2')
    ],{clip,kind,spot:r.i,caption:f.after?job.name:'Original',backLabel:'Return to check'})
  }
  if(f.id==='proof-list'){
    const visible=f.items||rows.filter(r=>r.initial!==null)
    return menu('Inspect details','Choose a '+type+' to see its details. Your answers stay in place.',visible.map(r=>o('inspect-'+r.i,
      r.label+' · '+shortening(r.title,21),()=>inspect(r),files?'Folder':'Film',
      s.result?(s.result[r.i]?(files?'Include':'Change'):(files?'Leave out':'Keep')):'',r.before)),
    {...context,backLabel:'Return to check',...(files?{filePage:f.page||0}:{})})
  }
  const undo=s.steps.length?'Undo last answer':'Back'
  const props={...context,backLabel:undo}
  const restart=o('restart','Start over',()=>{
    while(e.route.id==='proof-page')e.back()
  },'RefreshCw')
  if(s.impossible)return menu('These answers disagree','More than one answer would need to change. Undo the last one or start again.',[restart,cancel],props)
  if(s.result){
    const proof=pairTranscript(s)
    const values=verifyPairs(initial,s.single,proof)
    const selected=rows.filter(r=>values[r.i]===1)
    const editable=rows.filter(r=>r.initial!==null)
    const selectedIds=selected.map(r=>shotId(r.i))
    const changed=files?selected.length<count:!!selected.length
    const free=!files&&!job.inLanguage(values)
    const teach=()=>{
      active(e,job)
      e.go('rhythm-lesson',{job,example:values.map(v=>v??0).join(''),answers:[]})
    }
    const judgements=values.map(v=>v===1?(files?'Include':'Change'):v===null?'Fixed':files?'Omit':'Keep')
    const note=resultText(job,selected)+' '+(free?'This choice goes beyond the listed patterns. ':'')+
      (files?'Your list is unchanged.':'Your timeline is unchanged.')
    const next=()=>{
      active(e,job)
      if(files){
        e.desk.acceptSelection(job.generation,proof,s.single)
        e.show('desk')
        e.notify('File list updated. No ZIP built.')
      }else{
        const b=e.book
        e.effect('desk-work',{job:'Preparing the preview',editorOnly:true,task:async()=>{
          const value=await batch(b.project,job.word,b.s.locks,selectedIds)
          active(e,job)
          return value
        },next:value=>e.go('batch',{value})})
      }
    }
    const save=()=>e.effect('desk-download',{title:'Pair answers',file:{name:'Selection.pairs.json',blob:new Blob([JSON.stringify(proof,null,2)+'\n'],{type:'application/json'})}})
    const shown=selected.length?selected:editable
    return menu('Check the result',note,[
      changed?o('ready',files?'Use in file list':'Review selection',next,'Check',plural(selected.length,type)):
        o('unchanged',files?'Keep file list':'Keep originals',exit,'Check'),
      !files&&selected.length&&selected.length<rows.length&&o('teach-rhythm','Teach a rhythm',teach,'Spline','New move'),
      o('see-all','Check each '+type,()=>e.go('proof-list',{job,state:s}),'ListChecks'),
      !files&&o('manual','Adjust positions',()=>e.go('positions',{word:job.word,selected:selectedIds,offset:0}),'SlidersHorizontal'),
      o('evidence','Save answer check',save,'FileJson','Positions only'),
      restart,cancel
    ],{...props,all:true,proposed:judgements,spot:shown[0].i,reading:{job,items:shown.slice(0,2),result:true,count:selected.length,fixed,values}})
  }
  const items=s.page.map(i=>rows[i])
  const tie=s.steps.length>=s.schedule.length
  const title=tie?'One more look':files?'Which go in?':'Which should change?'
  const note=tie?'Two answers disagree. Choose the result you want here.':
    files?'Choose for the files shown. Others keep their own answers.':'Choose where to use “'+job.name+'” on this screen.'
  const select=answer=>{
    active(e,job)
    e.go('proof-page',{job,state:answerPair(s,answer)})
  }
  const choices=s.choices.map(answer=>({...o('pick-'+answer.join(''),chooseLabel(answer,items,files),()=>select(answer),
    answer.every(Boolean)?'CheckCheck':answer.some(Boolean)?'Check':'X'),answer}))
  return menu(title,note,[
    ...choices,
    o('details','Inspect details',()=>items.length===1?inspect(items[0]):e.go('proof-list',{job,state:s,items}),'ScanSearch'),
    cancel
  ],{...props,all:true,spot:items[0].i,reading:{job,items,count,fixed,step:s.steps.length+1,length:s.schedule.length,tie}})
}
