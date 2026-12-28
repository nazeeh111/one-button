import {patternNames,portableScope} from './patterns.js'
import { menu,option as o,plural,shortening } from './items.js'
import { same,describe,secondsOf,clockText } from './domain.js'
import { applyWord } from './language.js'
import { request,pending } from '../protocol/review.js'
import { scopeLesson,shotId,shotLabel,batch,changeBatch,changes,playback,finalBatch,commitBatch } from '../protocol/timeline.js'

export function batchMenu(e,f){
  const b=e.book,p=b.project,idx=b.s.index
  const all=p.clips.map((_,i)=>shotId(i))
  const item=e.type
  const timeline=p.kind==='film'?'film':'message'
  const operation=(job,task,next)=>e.effect('desk-work',{job,task,next,editorOnly:true})
  const prepare=ids=>operation('Preparing the preview',()=>batch(p,f.word,b.s.locks,ids),value=>e.go('batch',{value}))
  const label=i=>shotLabel(p,i)
  const manual=(word,selected)=>o('positions','Choose exact positions',()=>e.go('positions',{word,selected:[...selected],offset:0}),'ListChecks')
  const go=(id,name,icon,hint='')=>o(id,name,()=>e.go(id,{value:f.value}),icon,hint)
  const show=value=>{e.show('batch',{value})}
  const cancel=o('cancel','Cancel',()=>e.home('Timeline unchanged'),'X')
  switch(f.id){
    case 'scope':{
      const match=all.filter((_,i)=>p.kind==='film'?p.clips[i].actor===b.clip.actor:p.clips[i].palette===b.clip.palette)
      return menu('Where does it belong?','Try “'+f.word.name+'” across this '+timeline+'. You can review every change and undo them together.',[
        portableScope(f.word.scope,p.kind)&&o('saved','Try saved pattern',()=>e.go('scope-lesson',{word:f.word,labels:{},prior:f.word.scope}),'Bookmark',plural(f.word.scope.length,'rule')),
        o('every','Every '+item,()=>prepare(all),'GalleryHorizontalEnd',String(all.length)),
        o('match',p.kind==='film'?'Same subject':'Same palette',()=>prepare(match),'Fish',String(match.length)),
        o('alternate','Every other '+item,()=>prepare(all.filter((_,i)=>(i-idx)%2===0)),'Shuffle'),
        o('scope-lesson','Learn from examples',()=>e.go('scope-lesson',{word:f.word,labels:{}}),'BrainCircuit','Ask me where'),
        manual(f.word,[shotId(idx)])
      ])
    }
    case 'scope-lesson':{
      const {remaining,question:q,selected,names,ids}=scopeLesson(p,idx,f.labels,f.prior)
      if(!q)return menu(remaining?'A pattern fits':'Keep your examples',remaining?
        (names.length===1?names[0]:names.length+' rules agree here')+' · '+plural(selected.length,item)+'. Review or correct the positions.':
        'No pattern explains every answer. Only positions you marked yes are selected.',[
          o('ready','Review selection',()=>prepare(selected),'Check',plural(selected.length,item)),
          ids.length&&!same(ids,f.word.scope)&&o('save-pattern','Remember where',()=>e.go('pin-scope',{word:f.word,ids,selected}),'Bookmark',plural(ids.length,'rule')),
          p.clips.length>1&&o('counterexample','One position is wrong',()=>e.go('counterexample',{word:f.word,selected,labels:f.labels}),'Undo2','Teach a correction'),
          manual(f.word,selected),
          cancel
        ])
      const start=p.clips[q.index],result=applyWord(f.word,start,p.kind,b.s.locks).result
      const answer=flag=>e.go('scope-lesson',{word:f.word,prior:f.prior,labels:{...f.labels,[q.id]:flag}})
      return menu('Use it here too?',label(q.index)+'. '+remaining+' patterns still fit. The original timeline stays in place.',[
        o('yes','Yes, include it',()=>answer(true),'Check'),
        o('no','No, leave it alone',()=>answer(false),'X'),
        o('example','Watch example',()=>e.effect('clip',{clip:result,kind:p.kind}),'Play'),
        o('before',f.before?'Show change':'See original',()=>{f.before=!f.before},'Columns2'),
        o('finish','Use only my examples',()=>prepare(selected),'ListChecks')
      ],{clip:f.before?start:result,caption:f.before?'Original':'Test example'})
    }
    case 'counterexample':{
      return menu('Which one is wrong?','Choose one position to reverse that answer and look for a different pattern. To change the starting position, use exact positions.',[
        ...all.filter(id=>id!==shotId(idx)).map(id=>{
          const i=all.indexOf(id),selected=f.selected.includes(id)
          return o('fix-'+id,label(i),()=>{
            e.go('scope-lesson',{word:f.word,labels:{...f.labels,[id]:!selected}})
          },'Undo2',selected?'Leave it out':'Include it',p.clips[i])
        })
      ])
    }
    case 'pin-scope':{
      const note=f.ids.length>1?'Keep the possibilities together. Ask me again if they lead to different choices.':'This pattern follows the selected position in future projects.'
      return menu('Remember where?',note,[
        o('pin','Save pattern & review',()=>{
          b.change('save pattern',s=>{
            const w=s.words.find(w=>w.name===f.word.name)
            if(!w)throw Error('Save this move before adding a pattern.')
            w.scope=[...f.ids]
          })
          prepare(f.selected)
        },'Bookmark'),
        o('names','Show rules',()=>e.go('pattern-names',{ids:f.ids}),'ListChecks',String(f.ids.length)),
        o('cancel-pin','Keep this project only',()=>prepare(f.selected),'Check')
      ])
    }
    case 'pattern-names':return menu('Rules that agree','No shot contents are stored in a pattern.',f.ids.map(id=>o(id,patternNames[id],()=>e.back(),'Check')))
    case 'positions':{
      const count=f.selected.length
      const entries=all.slice(f.offset,f.offset+4).map((id,k)=>{
        const i=f.offset+k, on=f.selected.includes(id)
        return o('toggle-'+id,label(i),()=>{
          f.selected=on?f.selected.filter(x=>x!==id):[...f.selected,id]
        },on?'Check':'Plus',on?'Included':'Left alone',p.clips[i])
      })
      return menu('Exact positions',plural(count,item)+' selected. Toggle any position to include it or leave it alone.',[
        ...entries,
        all.length>4&&o('more-positions','More positions',()=>{f.offset=f.offset+4>=all.length?0:f.offset+4},'ArrowRight',(Math.floor(f.offset/4)+1)+' of '+Math.ceil(all.length/4)),
        count&&o('ready','Review selection',()=>prepare(f.selected),'CheckCheck'),
        o('clear-set',count?'Clear selection':'Select all',()=>{f.selected=count?[]:[...all]},'Scan')
      ],{all:true})
    }
    case 'batch':{
      const job=f.value, count=changes(job), waiting=pending(job.compared)
      const result=playback(job)
      const first=job.compared.rows.findIndex(r=>r.chosen==='Use')
      const status=waiting.length?plural(waiting.length,'difference')+' to resolve.':
        count?plural(count,item)+' would change · '+clockText(secondsOf(p))+' to '+clockText(secondsOf(result))+'.':
        'This move has no effect here. Check locks or choose another scope.'
      return menu('Across this '+timeline,status,[
        waiting.length?go('batch-resolve','Review differences','Columns2'):count&&o('watch','Watch entire preview',()=>e.effect('batch-play',{project:result}),'Play'),
        count&&!waiting.length&&o('confirm','Review & apply',()=>operation('Checking this edit',()=>finalBatch(job),plan=>e.go('batch-confirm',{plan,value:job})),'Check',plural(count,'change')),
        go('batch-rows','Inspect or skip','ListChecks'),
        manual(job.word,job.compared.rows.filter(row=>row.chosen==='Use').map(r=>r.id)),
        go('batch-agent','Agent proposals','Sparkles'),
        cancel
      ],{clip:first>=0?result.clips[first]:b.clip,caption:first>=0?'Preview · '+item+' '+(first+1):'No changes'})
    }
    case 'batch-confirm':return menu('Apply '+f.value.word.name+'?',plural(changes(f.value),item)+' will change together. One Undo restores them. Review ID '+f.plan.effect.slice(0,10)+'.',[
      o('back-review','Back to preview',()=>e.back(),'ArrowLeft'),
      o('commit','Apply together',()=>operation('Applying reviewed changes',live=>commitBatch(b,f.value,f.plan,live),r=>{
        e.batchReceipt=r
        e.home('Changed '+plural(r.affected.length,item)+' · '+r.effect.slice(0,10))
      }),'CheckCheck')
    ],{noBack:true})
    case 'batch-rows':return menu('Inspect the timeline','Select a position to compare the two versions.',f.value.compared.rows.map((r,i)=>
      o(r.id,label(i),()=>e.go('batch-row',{value:f.value,index:i}),'Film',r.allowed.length===1?'Protected':r.chosen||'Review',p.clips[i])))
    case 'batch-resolve':
    case 'batch-row':{
      const job=f.value
      const i=f.id==='batch-resolve'?job.compared.rows.findIndex(r=>r.chosen===null):f.index
      if(i<0)return menu('Ready','All differences resolved.',[o('done','See result',()=>show(job),'Check')])
      const row=job.compared.rows[i],after=job.clips[i]
      const manual=choice=>{
        const updated=changeBatch(job,row.id,choice)
        if(f.id==='batch-resolve'&&pending(updated.compared).length)e.replace('batch-resolve',{value:updated})
        else show(updated)
      }
      const note=f.id==='batch-resolve'?'The planner suggests skipping this '+item+'.':
        row.allowed.length<2?'Outside your scope, locked or unchanged.':shortening(describe(p.clips[i],after).join(' · '),130)
      return menu(label(i),note,[
        row.allowed.length>1&&o('use','Use move',()=>manual('Use'),'Check'),
        row.allowed.length>1&&o('skip','Keep original',()=>manual('Keep'),'X'),
        o('preview','Play changed '+item,()=>e.effect('clip',{clip:after,kind:p.kind}),'Play'),
        o('before',f.before?'Show change':'See original',()=>{f.before=!f.before},'Columns2')
      ],{clip:f.before?p.clips[i]:after,caption:f.before?'Original':'Preview'})
    }
    case 'batch-agent':return menu('Review a planner','Share only the eligible positions, subjects, worlds and durations. A planner can suggest skipping a position. Opening a proposal resets manual choices.',[
      o('request','Save request',()=>e.effect('desk-download',{title:'Request',file:{name:'Timeline.request.json',blob:new Blob([JSON.stringify(request(f.value.compared.policy),null,2)],{type:'application/json'})}}),'Download'),
      o('read','Open proposal',()=>e.effect('timeline-proposal',{value:f.value}),'FolderOpen','System picker')
    ])
  }
}
