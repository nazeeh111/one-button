import {bytes} from './desk.js'
import {ruleLabel} from '../protocol/files.js'

function node(tag,cls,text){
  const el=document.createElement(tag)
  if(cls)el.className=cls
  if(text!==undefined)el.textContent=text
  return el
}
function fileRow(a,b,extra=''){
  const row=node('div','file-row')
  row.append(node('span','file-from',a),node('span','file-to',b))
  if(extra)row.append(node('small','file-extra',extra))
  return row
}
function exampleBoard(root,project){
  const art=node('div','folder-shape')
  art.setAttribute('aria-hidden','true')
  const files=node('div','paper-stack')
  for(const [i,name] of ['My cut','Notes','Frames'].entries()){
    const sheet=node('div','paper sheet-'+i)
    sheet.append(node('i'),node('i'),node('i'))
    files.append(sheet)
  }
  art.append(files,node('div','folder-front','One Button'))
  const title=node('h2','file-title','Make a handoff')
  const p=node('p','file-intro','Pack “'+project.title+'” or choose files from this device. See the exact contents before anything leaves the studio.')
  const frame=node('div','empty-desk')
  frame.append(art,title,p)
  if(project.kind==='film'){
    const tags=node('p','file-intro','Project · poster · shot list · captions · 3D motion')
    frame.append(tags)
  }
  root.append(frame)
}
export function deskView(root,view,e) {
  root.replaceChildren()
  const d=e.desk
  if(view.busy){
    const wrap=node('div','empty-desk')
    wrap.append(node('h2','file-title',view.title),node('p','file-intro','Your originals stay in place.'))
    root.append(wrap)
    return
  }
  if(!d.ready||view.starting){
    exampleBoard(root,e.book.project)
    return
  }
  const head=node('div','file-head')
  head.append(node('h2','',d.kind),node('span','',d.meta.length+' selected'))
  root.append(head)
  const summary=node('div','file-stats')
  for(const [name,count] of [['Included',d.included.length],['Left out',d.omitted.length],['To resolve',d.unresolved.length]]){
    const cell=node('div')
    cell.append(node('strong','',count),node('span','',name))
    summary.append(cell)
  }
  root.append(summary)
  const details=node('div','file-list')
  if(view.example){
    const group=view.example
    details.append(node('h3','',ruleLabel(group.rule)))
    details.append(fileRow('Would leave out',group.covered.length+' files'))
    if(group.witness)details.append(fileRow(group.witness,'Also excluded'))
    else details.append(fileRow('No second example','This selection'))
    if(group.counterexample)details.append(fileRow(group.counterexample,'Outside this rule'))
  }else if(view.selected){
    const i=d.meta.findIndex(v=>v.id===view.selected)
    const current=d.rows[i],r=d.comparison.rows[i]
    details.append(node('h3','',current.id+' · '+bytes(current.size)))
    details.append(fileRow('Original',current.name))
    details.append(fileRow('Local rule',r.expected))
    if(r.offered!==r.expected)details.append(fileRow('Agent proposal',r.offered))
    details.append(fileRow('Result',current.path||(current.lane?'Left out':'Your decision')))
  }else{
    const start=(view.filePage||0)*5
    const rows=d.rows
    const picks=view.filePage===undefined?rows.slice(0,6):rows.slice(start,start+(rows.length<=6?6:5))
    details.append(node('h3','',view.proof?'Reviewed contents':'File destinations'))
    for(const row of picks){
      const reason=d.current.reasons[d.meta.findIndex(f=>f.id===row.id)]
      const dest=row.lane==='Omit'?'Left out':row.lane||'Your decision'
      details.append(fileRow(row.name,dest,reason||row.path||''))
    }
    if(picks.length<rows.length)details.append(node('p','file-foot','Showing '+(start+1)+'–'+(start+picks.length)+' of '+rows.length+'. Check each file to see the full list.'))
    if(view.proof)details.append(node('p','file-foot','Review ID · '+view.proof.slice(0,14)))
  }
  root.append(details)
  const sub=node('p','file-foot','Local copy only · Originals unchanged')
  root.append(sub)
}
