// A real, transactional host for a portable Rewrite session. Film storage
// and rule storage remain separate. A portable or temporary film cannot
// read another tab's techniques.
import {Session,demonstrations} from '../rewrite/session.js'
import {Shelf} from '../rewrite/pad.js'
import {Columns} from '../protocol/columns.js'
import {validText,example} from './project.js'
import {item,goBack} from './navigation.js'

export function creditFilm(){
  const w=example()
  w.name='Credits on a current'
  const names=demonstrations[1].text.split('\n')
  w.scenes.forEach((s,i)=>{s.name=names[i]})
  return w
}
const read=(w,id)=>w.scenes.map(s=>s[id])
function pair(frame){
  if(frame.key==='read')return {writing:frame.emphasis}
  if(frame.key==='writing')return {writing:frame.proposed}
  if(frame.table)return {draftRows:frame.table.map((r,j)=>({ordinal:j+1,original:r.before,alternative:r.after}))}
  return {texts:[frame.original,frame.proposed],spoken:[frame.original,frame.proposed].join('. ')}
}
function attach(e,source,dest,train){
  const leave=()=>timelineText(e)
  const shelf=e.rewriteShelf??=new Shelf(e.archive.temporary?null:e.archive.store)
  const title=dest==='name'?'scene names':'captions'
  const version=e.archive.version
  let cells
  try{cells=new Columns(read(e.work,source),read(e.work,dest),version)}
  catch(err){return e.show('Check the '+(source==='name'?'names':'captions'),err.message,[goBack(leave)])}
  const start=(lesson,input)=>{
    const s=new Session(lesson?demonstrations[0].text:cells.source,
      {exports:false,library:shelf.recipes,mode:e.prefs.assist?'time':'first',step:e.prefs.step})
    if(input)s.begin(input)
    if(lesson)for(const action of ['sample','credit','test'])s.choose(action,s.serial)
    const present=f=>{
      const exit=()=>present(s.resume(f.serial,false))
      const view=pair(f),fx=f.effect
      if(!fx){
        const name=lesson?'Practice · '+f.title:f.title
        const rows=f.items.map(v=>{
          const transfer=lesson&&v.id==='review'
          return item(v.id,transfer?'Try on the scenes':v.title,transfer?'Move only the rules':v.detail,()=>present(s.choose(v.id,f.serial)),
            v.glimpse!==undefined&&!f.table?{texts:[f.original,v.draft??v.glimpse]}:null)
        })
        return e.show(name,f.note,rows,{...view,review:f.review})
      }
      if(fx.kind==='close')return leave()
      if(fx.kind==='remember'||fx.kind==='forget'){
        if(shelf.protected)return e.show('Saved rewrites protected','No technique will be changed.',[goBack(exit)])
        const forget=fx.kind==='forget'
        const where=shelf.store?'in the Rewrite library in this browser':'in this temporary tab'
        return e.confirm(forget?'Forget this rewrite?':'Save this rewrite?',
          forget?'Remove rewrite '+fx.number+' '+where+'. This cannot be undone.':
            'Keep only field rules and punctuation '+where+'. No names, captions or one-off exceptions.',
          forget?'Forget':'Save rewrite',()=>{
            try{shelf.update(fx.library)}catch(err){return e.show('Check saved rewrites',err.message,[goBack(exit)])}
            present(s.resume(f.serial,true))
          },exit,view)
      }
      if(fx.kind!=='review')return leave()
      if(lesson)return e.confirm('Try this on the film?',
        'Use just the field rules on your scene names. The practice credits and individual exceptions stay here. Check real captions before replacing.',
        'Try on the scenes',()=>start(false,s.lesson.rule),exit,view)
      let review
      try{review=cells.prepare(f,t=>validText(t,dest==='name'?48:160,dest==='caption'))}
      catch(err){return e.show('Check the '+title,err.message,[goBack(exit)],view)}
      const cancel=()=>{cells.cancel();exit()}
      const approve=()=>{
        const values=cells.take(review,e.archive.version,read(e.work,source),read(e.work,dest))
        e.alter(w=>{w.scenes.forEach((shot,i)=>{shot[dest]=values[i]})},()=>e.home(),'Updated '+review.changes+' '+title+'. Undo is available.')
      }
      const check=()=>e.show('Replace '+title+'?',review.changes+' of '+review.rows.length+' scenes change. Check the current '+title+' on the left. Undo restores the whole edit.',[
        item('cancel','Cancel','Keep working on the rules',cancel),
        item('inspect','Read each change','Check full text',()=>inspect(0)),
        item('apply','Replace '+title,'One timeline edit',approve)
      ],{draftRows:review.rows,review:true})
      const inspect=i=>{
        const r=review.rows[i],next=()=>inspect(i+1)
        const show=(value,tag,offset=0)=>{
          const chars=[...value],end=Math.min(chars.length,offset+28)
          e.show(tag+' · Scene '+(i+1),'Spaces appear as ␣. '+(chars.length?(offset+1)+'–'+end+' of '+chars.length:'Empty'),[
            end<chars.length&&item('next','Next part','',()=>show(value,tag,end)),
            offset>0&&item('prev','Previous part','',()=>show(value,tag,Math.max(0,offset-28))),
            goBack(()=>inspect(i))
          ],{writing:chars.slice(offset,end).join('').replaceAll(' ','␣')||'∅'})
        }
        e.show('Scene '+(i+1)+' of '+review.rows.length,r.original===r.alternative?'No change.':'Check original and proposal.',[
          item('before','Read original','',()=>show(r.original,'Original')),
          item('after','Read proposal','',()=>show(r.alternative,'Proposed')),
          i+1<review.rows.length&&item('next','Next scene','',next),
          i&&item('prev','Previous scene','',()=>inspect(i-1)),
          goBack(check,'Return to review')
        ],{draftRows:[r]})
      }
      return check()
    }
    return present(s.state)
  }
  start(train)
}
export function timelineText(e){
  const connect=(source,dest,example=false)=>{
    if(e.archive.temporary||e.rewriteShelf)return attach(e,source,dest,example)
    return e.confirm('Open the Rewrite library?','Use this browser’s saved field rules alongside the selected scenes. No project or rule changes without a separate review.',
      'Open Rewrite',()=>attach(e,source,dest,example),()=>timelineText(e))
  }
  return e.show('Rewrite scene text','Teach on the credits, then try your technique on the scene names. Only changed lines can replace captions.',[
    item('try','Try the credits','Teach on four invented names',()=>connect('name','caption',true)),
    item('caption','Names to captions','Use a rule across the timeline',()=>connect('name','caption')),
    item('names','Rewrite scene names','Keep captions unchanged',()=>connect('name','name')),
    e.work.scenes.some(s=>s.caption.trim())&&item('edit','Rewrite captions','Keep scene names unchanged',()=>connect('caption','caption')),
    e.rewriteShelf?.store&&item('disconnect','Close Rewrite library','Forget the connection to saved rewrites',()=>{e.rewriteShelf=null;timelineText(e)}),
    goBack(()=>e.home())
  ])
}
