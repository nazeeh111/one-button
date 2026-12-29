import {fileQuestions} from './pair-menu.js'
import {same,copy} from './domain.js'
import {option as o,menu,plural,shortening} from './items.js'
import {lanes,ruleLabel,explanations} from '../protocol/files.js'
import {bytes,examplePlanner} from './desk.js'

export function fileMenu(e,f){
  const d=e.desk
  if(!f.id.startsWith('desk'))return null
  const page=(title,note,choices,props={})=>menu(title,note,choices,{desk:true,...props})
  const open=(id,label,icon,hint='',args={})=>o(id,label,()=>e.go(id,args),icon,hint)
  const work=(job,task,data={})=>e.effect('desk-work',{job,task,...data})
  const ready=(msg='')=>{e.show('desk');if(msg)e.notify(msg)}
  const update=(title,task,msg)=>work(title,task,{next:()=>ready(msg)})
  const chooseFiles=()=>e.effect('desk-select')
  const sample=()=>e.effect('desk-sample')
  const packFilm=()=>e.effect('desk-film')
  const get=(title,file)=>e.effect('desk-download',{title,file})
  const json=(name,data)=>({name,blob:new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'})})
  const resetWarning='Changing rules rebuilds the list and clears proposal answers.'
  const makeSet=[
    o('pack','Pack this project',packFilm,'Clapperboard','Film or message'),
    o('choose-files','Choose files',chooseFiles,'FolderOpen','System picker'),
    o('sample','Try six sample files',sample,'PanelsLeftBottom','Practice locally')
  ]
  const risk=d.exclusions.status==='protected'?'Saved exclusions could not be read. Reopen the studio or use Practice.':''
  if(f.id==='desk-busy')return page(f.job,'No files will be changed.',[
    o('stop','Cancel',()=>e.effect('desk-cancel'),'X')
  ],{noBack:true,busy:true})
  if(f.id==='desk-error')return page('No package created',f.note,[o('restart','Back to files',()=>ready(),'ArrowLeft')],{noBack:true})
  if(f.id==='desk-about')return page('What can an agent do?','A planner can suggest one destination per listed file. It cannot approve, edit the contents or send files. Your device builds a separate ZIP after you review. An exported request includes open file names.',[
    o('back-desk','Back to files',()=>ready(),'ArrowLeft')
  ],{noBack:true})
  if(f.id==='desk-start'||!d.ready)return page('File desk',risk||'Prepare a set of files to share. Your originals stay where they are.',[
    ...makeSet,open('desk-about','How review works','CircleHelp')
  ],{starting:true})
  const remaining=d.unresolved.length
  const included=d.included.length
  const back=o('done','Return to list',()=>ready(),'ArrowLeft')
  const seeFiles=open('desk-items','Check each file','ListChecks',plural(d.meta.length,'file'))
  const changeRule=open('desk-rules','Exclusions','Lock',plural(d.pref.rules.length+d.pref.held.length,'rule'))
  const nextReview=()=>work('Checking the plan',()=>d.preview(),{next:effect=>e.go('desk-confirm',{effect})})
  const build=()=>work('Verifying the files',()=>d.build(f.effect),{next:()=>e.show('desk-result')})
  switch(f.id){
    case 'desk':return page('File desk',risk||(remaining?'Your rules and the proposal differ. Review each difference before building.':'A ZIP makes a separate copy. Nothing is sent.'),[
      remaining?open('desk-compare','Resolve differences','Columns2',String(remaining)):
        included&&o('review','Review package',nextReview,'CheckCheck',plural(included,'file')),
      !remaining&&included&&o('proofread','Check what goes in',()=>e.go('proof-start',{job:fileQuestions(d)}),'Columns2','Allow a slip'),
      !remaining&&included&&e.book.s.words.some(w=>w.rhythm)&&o('rhythms','Borrow a rhythm',()=>e.go('rhythm-library',{files:true}),'Spline','Positions only'),
      seeFiles,changeRule,open('desk-agent','Agent proposals','Sparkles'),
      d.undo.length&&o('undo-desk','Undo last change',()=>{d.undoChange();ready('Last file change undone')},'Undo2'),
      d.result&&open('desk-result','Ready to download','Download'),
      open('desk-new','New selection','FolderOpen'),
    ],{all:true})
    case 'desk-new':return page('New selection','Replaces this in-memory review. Saved exclusions stay here.',[
      ...makeSet,o('clear','Clear this selection',()=>{d.clear();ready('File selection cleared')},'Eraser')
    ],{starting:true})
    case 'desk-items':return page('Check each file','Choose a row to inspect the full name or correct its destination.',d.rows.map((row,i)=>
      o('row-'+row.id,row.id+' · '+shortening(row.name,24),()=>e.go('desk-item',{idFile:row.id}),'Folder',row.lane||'Review')
    ),{filePage:f.page||0})
    case 'desk-item':{
      const i=d.meta.findIndex(x=>x.id===f.idFile)
      const item=d.rows[i], allowed=d.comparison.rows[i].allowed
      const locked=allowed.length===1
      const held=d.pref.held.includes(item.id)
      const why=d.current.reasons[i]
      return page(item.name,why||'Destination can change. The contents stay intact.',[
        !locked&&open('desk-lanes','Choose destination','FolderOpen',item.lane||'Review',{idFile:item.id}),
        (!locked||held)&&o('toggle-file',held?'Include again':'Leave this one out',()=>update('Updating exclusions',()=>d.toggleFile(item.id),resetWarning),held?'LockOpen':'Lock'),
        !locked&&open('desk-learn','Exclude similar files','BrainCircuit','From this example',{idFile:item.id}),
        locked&&changeRule,back
      ],{selected:item.id})
    }
    case 'desk-lanes':{
      const r=d.comparison.rows.find(x=>x.id===f.idFile)
      return page('Choose destination',r.label,r.allowed.map(lane=>o('lane-'+lane,lane==='Omit'?'Leave out':lane,()=>{
        d.correct(r.id,lane);ready('Updated '+r.id)
      },lane===r.chosen?'Check':'Folder')),{selected:r.id})
    }
    case 'desk-rules':return page('Exclusions',resetWarning,[
      o('dedupe',d.pref.dedupe?'Keep duplicates':'Skip exact duplicates',()=>update('Comparing files',()=>d.changeRules({...d.pref,dedupe:!d.pref.dedupe}),'Updated duplicate rule'),'Copy'),
      open('desk-items','Start with one file','ListChecks'),
      d.pref.rules.length&&open('desk-filters','Review rules','List',String(d.pref.rules.length)),
      d.pref.held.length&&o('restore','Include single exclusions',()=>update('Checking files',()=>d.changeRules({...d.pref,held:[]}),'Individual exclusions cleared'),'LockOpen'),
      back
    ])
    case 'desk-learn':{
      const item=d.meta.find(x=>x.id===f.idFile)
      const options=explanations(d.meta,item.id)
      return page('Which files stay out?',item.name,options.map((group,i)=>o('rule-'+i,ruleLabel(group.rule),()=>e.go('desk-example',{group}),'ScanSearch',plural(group.covered.length,'file'))),{selected:item.id})
    }
    case 'desk-example': {
      const {rule,covered,witness,counterexample}=f.group
      return page(ruleLabel(rule),resetWarning,[
        o('once','Only this selection',()=>update('Applying rule',()=>d.addRule(rule,false),'Exclusion applied'),'Check'),
        o('always','Save for future selections',()=>e.go('desk-pin',{rule,group:f.group}),'Bookmark','On this device'),
        open('desk-matches','List all matches','ListChecks',plural(covered.length,'file'),{group:f.group})
      ],{example:f.group})
    }
    case 'desk-pin':return page('Save exclusion?',ruleLabel(f.rule)+'. This saves the matching rule on this device. Remove it in Exclusions.',[
      o('no','Cancel',()=>e.back(),'X'),
      o('pin','Save exclusion',()=>update('Saving rule',()=>d.addRule(f.rule,true),d.exclusions.status==='session'?'Saved for this session':'Exclusion saved'),'Bookmark')
    ],{noBack:true,example:f.group})
    case 'desk-matches':return page('Matching files','Choose any name to return.',f.group.covered.map(id=>o('match-'+id,d.meta.find(v=>v.id===id).name,()=>e.back(),'Lock')))
    case 'desk-filters':return page('Rules in use','Select a rule to review removal.',d.pref.rules.map((r,i)=>o('filter-'+i,ruleLabel(r),()=>e.go('desk-release',{rule:r}),'Lock',d.exclusions.rules.some(v=>same(v,r))?'Saved':'This selection')))
    case 'desk-release':return page('Remove exclusion?',ruleLabel(f.rule)+'. You will see a new list before you can build.',[
      o('no','Keep rule',()=>e.back(),'Lock'),
      o('remove','Remove rule',()=>update('Removing rule',()=>d.removeRule(f.rule),'Rule removed'),'LockOpen')
    ],{noBack:true})
    case 'desk-agent':
      if(remaining)return page('Review in progress','Resolve or discard the current proposal before opening another.',[
        open('desk-compare','Resolve differences','Columns2',String(remaining))
      ])
      if(d.unprotectedOmissions.length)return page('Protect omitted names?','To keep omitted names private, lock them before a new request. Earlier routing choices will reset.',[
        o('protect-omissions','Protect omitted names',()=>update('Updating exclusions',()=>d.protectOmissions(),'Omitted names protected'),'Lock',String(d.unprotectedOmissions.length)),
        back
      ])
      return page('Agent proposals','Loading a plan replaces earlier routing choices. All your exclusions remain in force.',[
      o('example','Try a local proposal',()=>{d.loadProposal(examplePlanner(d.localRequest()));ready('Example proposal checked against your rules')},'Sparkles','No network'),
      open('desk-request','Export a request','FileJson','Open names included'),
      o('load-proposal','Open a proposal',()=>e.effect('desk-proposal'),'FolderOpen','JSON file'),
      open('desk-about','How it works','CircleHelp')
    ])
    case 'desk-request':return page('Export file names?','The request includes names of eligible files, choices and a review ID. File contents and excluded names stay out. Share the request only with a planner you trust.',[
      o('cancel','Cancel',()=>e.back(),'X'),
      o('export-request','Download request',()=>get('Request',json('One-Button.request.json',d.localRequest())),'Download')
    ],{noBack:true})
    case 'desk-compare':{
      const r=d.unresolved[0]
      if(!r)return page('No differences left','You can still inspect every file.',[back],{noBack:true})
      const answer=value=>{
        d.correct(r.id,value)
        if(!d.unresolved.length)ready('All differences resolved')
      }
      return page(r.label,plural(remaining,'difference')+' left. Your choice applies to this file only.',[
        o('mine','Keep '+r.expected,()=>answer(r.expected),'ShieldCheck','Local rule'),
        o('accept',r.offered==='Omit'?'Leave out':'Use '+r.offered,()=>answer(r.offered),'Check','Proposal'),
        open('desk-lanes','Choose another','FolderOpen','',{idFile:r.id}),
        o('reject','Discard proposal',()=>update('Checking local rules',()=>d.changeRules(d.pref),'Local choices restored'),'X')
      ],{selected:r.id})
    }
    case 'desk-confirm':{
      if(d.plan?.effect!==f.effect)return page('Selection changed','Check the full result again.',[back],{noBack:true})
      return page('Make this package?',plural(included,'file')+' · '+bytes(d.bytes)+' · '+d.omitted.length+' left out. The ZIP will include a contents list.',[
        o('return','Review again',()=>ready(),'ArrowLeft'),
        o('build','Build verified ZIP',build,'CheckCheck'),
        seeFiles
      ],{noBack:true,proof:f.effect})
    }
    case 'desk-result':{
      if(!d.result)return page('Check the list again','The previous package is no longer active.',[back],{noBack:true})
      const value=d.result
      return page('Package ready',value.name+' · '+bytes(value.blob.size),[
        o('save-zip','Download ZIP',()=>{d.exclusions.ensureCurrent();get('ZIP',value)},'Download'),
        o('save-receipt','Save receipt',()=>{d.exclusions.ensureCurrent();get('Receipt',json(value.name+'.receipt.json',value.receipt))},'FileJson','Includes output names'),
        o('withdraw','Discard built copy',()=>{d.result=null;d.plan=null;ready('Discarded the in-memory ZIP. Downloads stay on your device.')},'Eraser'),
        back
      ],{noBack:true,proof:value.receipt.effect})
    }
  }
}
