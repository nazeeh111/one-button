import { deskView } from './desk-view.js'
import { keyView } from './key-view.js'
import { symbols } from '../assets/icons.js'
import { makeRenderer } from './render.js'
import { surface } from './export.js'
import { secondsOf, clockText, detail, tell, maxClips } from './domain.js'
import { plural, shortening } from './items.js'
import { preferenceLabel } from './scan.js'

export const $=id=>document.getElementById(id)
const ns='http://www.w3.org/2000/svg'
function el(tag,cls='',label=''){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  if(label!=='')node.textContent=label
  return node
}
function svgEl(tag,attrs){
  const v=document.createElementNS(ns,tag)
  for(const [key,value] of Object.entries(attrs))v.setAttribute(key,value)
  return v
}
function icon(name,size=18){
  const v=svgEl('svg',{'aria-hidden':true,width:size,height:size,viewBox:'0 0 24 24',stroke:'currentColor','stroke-width':1.75,fill:'none','stroke-linejoin':'round','stroke-linecap':'round'})
  for(const [tag,attrs] of symbols[name]||symbols.Circle)v.append(svgEl(tag,attrs))
  return v
}
function button(name,label,run,cls='icon-only'){
  const n=el('button',cls)
  n.type='button'
  n.onclick=run
  if(name)n.append(icon(name))
  if(cls.split(' ').includes('icon-only')){
    n.title=label
    n.setAttribute('aria-label',label)
  }else n.append(el('span','',label))
  return n
}
function mark(node,current) {
  if(current)node.setAttribute('aria-current','true')
  return node
}
function replace(node,...kids){
  node.replaceChildren(...kids.filter(Boolean))
}
export function plot(path){
  const graph=svgEl('svg',{viewBox:'0 0 1600 900',role:'img','aria-label':'Path with '+plural(path.length,'point')+'. Last column '+Number((path.at(-1)[0]+1).toFixed(2))+', row '+Number((path.at(-1)[1]+1).toFixed(2))})
  const xy=([x,y])=>[32+192*x,26+106*y]
  for(let y=0;y<9;y++)for(let x=0;x<9;x++){
    const [cx,cy]=xy([x,y])
    graph.append(svgEl('circle',{cx,cy,r:5,fill:'white',opacity:.7}))
  }
  const points=path.map(q=>xy(q).join(',')).join(' ')
  for(const [stroke,width] of [['#091425',14],['#ffbd70',8]])graph.append(svgEl('polyline',{points,stroke,fill:'none','stroke-width':width,'stroke-linejoin':'round'}))
  for(const [i,q] of path.entries()){
    const [cx,cy]=xy(q)
    graph.append(svgEl('circle',{cx,cy,r:i===path.length-1?23:14,stroke:'#091425','stroke-width':6,fill:i===path.length-1?'white':'#ffbd70'}))
  }
  return graph
}

export class View {
  constructor(editor,scan,control) {
    this.editor=editor
    this.scan=scan
    this.control=control
    this.art=makeRenderer($('stage'),surface)
    this.pictures=new Map()
    this.targets=[]
    this.lastFrame=''
    this.projectKey=''
    this.navKey=''
    this.active=null
    $('mobile-nav').append(icon('Menu',22))
    $('deck-home').append(icon('X'))
    $('deck-home').onclick=()=>control('home')
    $('mobile-nav').onclick=()=>control('studio')
    $('title').onclick=()=>control('project-tools')
    $('pulse').onclick=()=>control('pulse')
    $('rest').onclick=()=>control('rest')
    $('timing').onclick=()=>control('settings')
    $('leave').onclick=()=>control('stop')
    $('picture').onclick=()=>control('watch')
    this.small=surface(272,153)
    this.preview=makeRenderer(this.small,surface,2)
  }
  image(shot,kind='film') {
    const key=kind+JSON.stringify(shot)
    const canvas=surface(272,153)
    let cached=this.pictures.get(key)
    if(!cached){
      this.preview.frame(shot,.49,kind)
      cached=surface(272,153)
      cached.getContext('2d').drawImage(this.small,0,0)
      if(this.pictures.size>=48)this.pictures.delete(this.pictures.keys().next().value)
      this.pictures.set(key,cached)
    }
    canvas.setAttribute('aria-hidden','true')
    canvas.getContext('2d').drawImage(cached,0,0)
    return canvas
  }
  head(){
    const {book:b,route}=this.editor, p=b.project, control=this.control
    replace($('title'),el('span','',p.title),icon('ChevronDown',16))
    $('title').disabled=!!this.v.desk
    if(this.v.desk)replace($('title'),el('span','','File desk'))
    const status={ready:'On this device',saved:'Saved locally',temporary:'Session only',conflict:'Newer copy found',protected:'Save protected'}[b.status]
    replace($('saved'),icon(b.status==='saved'?'Check':'Laptop',16),el('span','',status))
    const warnings={
      temporary:'This session could not be saved. Export a copy before closing.',
      conflict:'Another tab has a newer save. Export this project, then reopen the studio.',
      protected:'The existing save could not be read. It has not been changed. Export your work before closing.'
    }
    if(b.trial){warnings.temporary='Practice session. Everything here resets when you close the page.'}
    $('warning').hidden=!warnings[b.status]
    $('warning').textContent=warnings[b.status]||''
    const undo=button('Undo2','Undo',()=>control('undo'),'icon-only undo')
    const redo=button('Redo2','Redo',()=>control('redo'),'icon-only redo')
    undo.disabled=!b.canUndo
    redo.disabled=!b.canRedo
    const exportButton=button('Download','Export',()=>control('export'),'outline')
    exportButton.setAttribute('aria-label','Export')
    replace($('toolbar'),undo,redo,exportButton)
    if(this.v.desk)replace($('saved'),icon('Laptop',16),el('span','','Session only'))
    const key=JSON.stringify([b.s.active,b.s.projects.map(p=>[p.title,p.clips[0]]),route.id,b.s.words.length])
    if(key===this.navKey)return
    this.navKey=key
    const current=this.v.desk?'desk':['projects','words','settings','help'].includes(route.id)?route.id:p.kind
    const nav=(id,name,label)=>mark(button(name,label,()=>control(id),'nav-link'),current===id)
    replace($('links'),nav('film','Clapperboard','Film studio'),nav('message','MessageSquare','Messages'),
      nav('pad','Type','Keyboard'),nav('words','Spline','My moves'),nav('desk','Folder','File desk'),nav('workshop','Lightbulb','Workshop'),nav('projects','FolderOpen','Projects'))
    const list=b.s.projects.map((p,i)=>[p,i]).reverse()
    const recents=list.slice(0,4).map(([p,i])=>{
      const n=mark(button('',p.title,()=>control('visit',i),'recent-item'),i===b.s.active)
      n.prepend(this.image(p.clips[0],p.kind))
      return n
    })
    replace($('recent'),el('h2','','Projects on device'),...recents,button('Plus','New project',()=>control('projects'),'nav-link'))
    replace($('support'),nav('demo','MonitorPlay','Watch demo'),nav('settings','Settings2','Switch setup'),nav('help','CircleHelp','How to use'))
  }
  rhythm({job,unit,values,example,future,question,end,illustration,returnBy,starts,demo}){
    const panel=$('proof-panel')
    const heading=el('div','proof-summary')
    const files=job.kind==='files'
    heading.append(el('h2','',files?'File order':job.name),el('span','',files?'Positions only':'Preview only'))
    const grid=el('div','rhythm-strips')
    const draw=(label,pattern,offset=0,focus=-1)=>{
      const width=focus===-1?24:Math.max(24,end-focus+1)
      const margin=focus===-1?0:Math.floor((width-(end-focus+1))/2)
      const start=Math.max(0,Math.min(pattern.length-width,focus-offset-margin)),display=pattern.slice(start,start+width)
      const title=el('h3','',label)
      if(display.length!==pattern.length)title.append(el('small','','Showing '+(start+1+offset)+'–'+(start+display.length+offset)+' of '+pattern.length))
      const strip=el('div','beat-strip')
      strip.style.setProperty('--beats',Math.min(display.length,12))
      for(const [j,bit] of Array.from(display).entries()){
        const i=j+offset+start
        const box=el('div','beat')
        box.dataset.bit=String(bit)
        const word=String(bit)==='1'?(files?'Include':'Change'):String(bit)==='0'?(files?'Leave out':'Keep'):bit===null?'Fixed':'Undecided'
        box.setAttribute('role','img')
        box.setAttribute('aria-label','Position '+(i+1)+' · '+word)
        if(focus!==-1&&i>=focus&&i<=end)box.setAttribute('aria-current','step')
        box.append(el('strong','',String(i+1)),el('span','',String(bit)==='1'?'✓':bit==='?'?'?':bit===null?'×':'–'))
        strip.append(box)
      }
      grid.append(title,strip)
    }
    if(example)draw(demo?'Opening example':'Your selection',example)
    if(returnBy){
      const returns=el('div','proof-options return-options')
      for(const before of [true,false]){
        const values=starts.filter(n=>(n<=returnBy)===before)
        const line=el('div','')
        line.append(el('h3','',before?'By position '+returnBy:'Later'),el('p','',values.join(', ')))
        returns.append(line)
      }
      grid.append(el('h3','','Possible starting positions'),returns)
    }
    if(future)draw('What happens next?',future,example.length,question)
    if(unit){
      draw('One full repeat',unit)
      if(values)draw(files?'Proposed file list':'Proposed timeline',values)
      else if(!example)draw('The next 12 positions',unit.repeat(Math.ceil(12/unit.length)).slice(0,12))
    }
    const legend=el('p','beat-key',files?'✓ Include     – Leave out     × Fixed':'✓ Change     – Keep'+(future?'     ? Undecided':values?'     × Fixed':''))
    replace(panel,heading)
    if(illustration){
      const story=el('div','proof-options illustration')
      for(const [j,clip] of illustration.entries()){
        const cell=el('div','')
        cell.append(this.image(clip,job.kind),el('span','',j?'Change '+(question+1):'Keep '+(question+1)))
        story.append(cell)
      }
      panel.append(story)
    }else if(!files&&job.rows&&job.rows.length>=2){
      const gallery=el('div','beat-gallery')
      const bits=values||Array.from(example,Number)
      const first=bits.findIndex(v=>v===1)
      const offset=Math.max(0,Math.min(first-1,job.rows.length-3))
      for(const r of job.rows.slice(offset,offset+3)){
        const tile=el('div','')
        const on=bits[r.i]===1
        tile.append(this.image(on?r.after:r.before,job.kind),el('span','',r.label+(on?' · Change':' · Keep')))
        gallery.append(tile)
      }
      panel.append(gallery)
    }
    panel.append(grid,legend)
  }
  reading({job,items,intro,result,count,fixed,step,length,tie,values}){
    const panel=$('proof-panel'),isFile=job.kind==='files'
    const title=isFile?'File':job.kind==='film'?'Shot':'Card'
    const info=el('div','proof-summary')
    const positions=plural(count,title.toLowerCase())
    const group=result?positions+(isFile?' included':' to change'):intro?positions+' to check':tie?'Final check':'Question '+step+' of '+length
    info.append(el('h2','',group))
    const caption=result&&count>items.length?'Showing '+items.length+' of '+count:
      fixed?fixed+' left out of check':result?'Ready for review':intro?'Preview only':'Check the choices below'
    info.append(el('span','',caption))
    const list=el('div','proof-rows'+(isFile?' proof-files':''))
    if(!isFile){
      const headers=el('div','proof-headers')
      headers.append(el('span','','Original'),el('span','',job.name))
      list.append(headers)
    }
    for(const r of items){
      const row=el('section','proof-row')
      const sub=el('h3','proof-label')
      sub.append(el('strong','',r.label))
      const name=el('span','',r.title)
      name.title=r.title
      sub.append(name)
      row.append(sub)
      if(isFile){
        row.append(el('p','proof-path',r.info+' · '+r.detail))
      }
      if(isFile){
        const index=values?.[r.i]
        const label=index===1?'Include':index===0?'Leave out':''
        if(!intro)row.append(el('span','file-verdict',label))
        list.append(row)
        continue
      }
      const options=el('div','proof-options')
      for(let j=0;j<2;j++){
        const label=j?job.name:'Original'
        const face=el('div','proof-face')
        face.setAttribute('role','img')
        const clip=j?r.after:r.before
        face.setAttribute('aria-label',r.label+' · '+label+' · '+detail(clip,job.kind))
        face.append(this.image(clip,job.kind))
        if(values&&values[r.i]===j)face.dataset.chosen='true'
        options.append(face)
      }
      row.append(options)
      if(!isFile){
        const changes=el('p','proof-changes',r.detail)
        changes.title=r.detail
        row.append(changes)
      }
      list.append(row)
    }
    replace(panel,info,list)
  }
  monitor(v) {
    const b=this.editor.book,c=v.clip||b.clip,kind=v.kind||b.kind,control=this.control
    const frame=kind+JSON.stringify(c)
    if(this.lastFrame!==frame){
      this.art.frame(c,.49,kind)
      this.lastFrame=frame
    }
    $('stage').setAttribute('aria-label',detail(c,kind))
    $('preview-tag').hidden=!v.caption
    $('preview-tag').textContent=v.caption||''
    const overlay=$('overlay')
    const empty=kind==='message'&&!c.caption
    overlay.hidden=!v.path&&v.draft===undefined&&!empty
    if(!overlay.hidden) {
      replace(overlay,v.path?plot(v.path):el('p','',v.draft!==undefined?v.draft+'▏':'Choose a phrase or write your own'))
    }
    const current=v.spot??b.s.index
    const project=b.project
    const seconds=project.clips.slice(0,current).reduce((n,c)=>n+c.seconds,0)
    const time=el('span','time')
    time.append(el('b','',clockText(seconds)),' / '+clockText(secondsOf(project)))
    const progress=el('div','progress')
    progress.setAttribute('aria-hidden','true')
    for(const [i,shot] of project.clips.entries()){
      const node=el('span',i<current?'past':i===current?'here':'')
      node.style.flex=String(shot.seconds)
      progress.append(node)
    }
    const earlier=button('SkipBack','Previous '+this.editor.type,()=>control('visit-shot',current-1))
    const later=button('SkipForward','Next '+this.editor.type,()=>control('visit-shot',current+1))
    earlier.disabled=current===0
    later.disabled=current===project.clips.length-1
    const name=kind==='message'?'Play all cards':'Play film from start'
    replace($('transport'),button('Play',v.clip?'Play preview':name,()=>control('watch'),'icon-only play'),earlier,later,time,progress,
      button('Maximize2','Show this frame',()=>control('show')))
    const words=[c.place,c.actor==='None'?'':c.actor,c.ink?.style,c.lens,tell(c,'seconds')].filter(Boolean).join(' · ')
    const desc=el('span','desc',kind==='message'?c.caption||'Empty message':words)
    desc.title=detail(c,kind)
    const tag=kind==='message'?'Card ':'Shot '
    replace($('shot-summary'),el('strong','',tag+String(current+1).padStart(2,'0')),desc,button(b.s.locks.length?'Lock':'LockOpen',b.s.locks.length?plural(b.s.locks.length,'lock'):'Protect',()=>control('locks'),'lock-btn'))
  }
  timeline(){
    const b=this.editor.book,p=b.project,control=this.control
    const {proposed,spot}=this.v
    const key=JSON.stringify([p,b.s.index,proposed,spot])
    if(key===this.projectKey)return
    this.projectKey=key
    const rail=$('clips')
    const left=rail.scrollLeft
    const active=spot??b.s.index
    const asCards=p.kind==='message'
    $('timeline-label').textContent=asCards?'Cards':'Timeline'
    $('film-count').textContent=plural(p.clips.length,this.editor.type)+' · '+clockText(secondsOf(p))
    const tools=[]
    if(p.clips.length>1)tools.push(button('ArrowLeftRight','Arrange',()=>control('arrange'),'plain arrange'))
    if(p.clips.length<maxClips)tools.push(button('Plus',asCards?'Add card':'Add shot',()=>control('add'),'plain'))
    replace($('reel-tools'),...tools)
    const shots=p.clips.map((shot,i)=>{
      const n=mark(el('button','shot'),i===active)
      const cap=asCards?shot.caption||'Empty':shot.place
      n.type='button'
      n.title=detail(shot,p.kind)
      if(proposed){
        n.dataset.proposed=proposed[i]
        n.title+='. '+proposed[i]
      }
      n.setAttribute('aria-label',(i+1)+' · '+n.title)
      const name=el('span','line')
      name.append(el('span','label',cap),el('span','duration',tell(shot,'seconds')))
      n.append(this.image(shot,p.kind),el('span','index',String(i+1).padStart(2,'0')),name)
      if(proposed)n.append(el('span','decision',proposed[i]))
      n.onclick=()=>control('visit-shot',i)
      return n
    })
    replace(rail,...shots)
    rail.scrollLeft=left
    const a=shots[active].getBoundingClientRect(),r=rail.getBoundingClientRect()
    if(a.left<r.left||a.right>r.right)rail.scrollLeft+=a.left-r.left-(r.width-a.width)/2
  }
  render() {
    const e=this.editor,b=e.book,v=e.view()
    this.v=v
    this.scan.floor=v.floor||0
    document.body.classList.toggle('large',b.prefs.large)
    document.body.classList.toggle('still',b.prefs.still)
    document.body.classList.toggle('in-desk',!!v.desk)
    const pad=e.stack.find(entry=>entry.id==='board')?.w
    const typing=!!pad
    document.body.classList.toggle('writing',typing)
    $('key-panel').hidden=!typing
    if(!typing)$('key-panel').replaceChildren()
    this.head()
    const reviewing=!!(v.reading||v.rhythm)
    document.body.classList.toggle('proofing',reviewing)
    $('proof-panel').hidden=!reviewing
    if(!reviewing)$('proof-panel').replaceChildren()
    $('desk-panel').hidden=!v.desk||reviewing
    if(reviewing){
      $('desk-panel').replaceChildren()
      if(v.rhythm)this.rhythm(v.rhythm)
      else this.reading(v.reading)
      if(!v.desk)this.timeline()
    }else if(v.desk)deskView($('desk-panel'),v,e)
    else if(!typing){
      $('desk-panel').replaceChildren()
      this.monitor(v)
      this.timeline()
    }
    $('menu-title').textContent=v.title
    $('explain').textContent=e.flash||v.note
    $('deck-home').hidden=typing||e.route.id==='home'
    const controls=v.items.map((a,i)=>{
      if(a.id==='rest')return $('rest')
      const n=el('button','choice')
      n.type='button'
      n.dataset.command=a.id
      const hint=a.hint
      const label=el('span','text',a.label)
      if(a.thumb){
        n.append(this.image(a.thumb,a.id.startsWith('open-')?b.s.projects[Number(a.id.slice(5))].kind:b.kind))
        n.classList.add('with-image')
      }else n.append(icon(a.icon,19))
      n.append(label)
      if(hint){
        if(a.thumb||hint.length>19)label.append(el('small','',hint))
        else n.append(el('span','hint',hint))
      }
      if(['back','cancel'].includes(a.id))n.classList.add('minor')
      if(!hint&&!n.classList.contains('minor')) {
        const right=icon('ChevronRight',16)
        right.classList.add('end')
        n.append(right)
      }
      n.onclick=()=>this.control('choose',i)
      return n
    })
    this.targets=controls
    $('choices').classList.toggle('has-images',v.items.some(a=>a.thumb))
    $('choices').classList.toggle('has-hints',v.items.some(a=>a.hint))
    const onPad=typing?keyView($('key-panel'),v.keyboard||{text:pad.content,limit:pad.limit,rows:null},controls):new Set()
    replace($('choices'),...controls.slice(0,-1).filter(n=>!onPad.has(n)))
    this.switchDisplay()
  }
  switchDisplay(){
    const sc=this.scan,prefs=this.editor.book.prefs
    const idx=sc.running?sc.index:-1
    if(this.active)this.active.removeAttribute('data-lit')
    const target=this.targets[idx]
    this.active=target
    if(target)target.dataset.lit='true'
    if(this.v.reading){
      const answer=this.v.items[idx]?.answer
      if(!this.v.reading.result)$('proof-panel').querySelectorAll('.file-verdict').forEach((node,i)=>{
        node.textContent=answer?(answer[i]?'Include':'Leave out'):''
      })
      $('proof-panel').querySelectorAll('.proof-options').forEach((row,i)=>{
        for(let j=0;j<row.children.length;j++)row.children[j].toggleAttribute('data-offer',answer?.[i]===j)
      })
    }
    const nextChoice=$('next-choice')
    if(nextChoice){
      const upcoming=sc.running&&idx+1<this.v.items.length?this.v.items[idx+1]:null
      nextChoice.textContent=upcoming?'Next · '+upcoming.label:'Draft only'
    }
    const pulse=$('pulse')
    pulse.classList.toggle('scanning',sc.running)
    const verb=sc.running?'Select choice':sc.phase==='rest'?'Resume scanning':'Start scanning'
    const key=el('kbd','',prefs.click?'Click':'Space')
    replace(pulse,key,el('span','',verb))
    replace($('timing'),icon('Timer',16),el('span','',preferenceLabel('step',Math.max(sc.floor,prefs.step,this.v.clarifying?2200:0))+' per choice'))
    replace($('rest'),icon(sc.running?'Pause':'Settings2',16),el('span','',sc.running?'Pause scanning':'Switch setup'))
    if(target){
      const box=target.getBoundingClientRect()
      if(box.top<5||box.bottom>window.innerHeight-5)target.scrollIntoView({block:'nearest',inline:'nearest'})
      $('live').textContent=this.v.items[idx].label+' · '+(idx+1)+' of '+this.targets.length
    }else $('live').textContent=(sc.phase==='rest'?'Paused. ':'')+this.v.title+'. '+(this.editor.flash||this.v.note)
  }
}
