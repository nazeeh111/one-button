import {symbols} from '../assets/icons.js'
import {known,range,neighborhood,parts} from './core.js'
import {rowsFor,duration,renderable,seconds} from './project.js'
import {pad,detail} from './navigation.js'
import {visibleRows,clipOf} from './scenes.js'
import {draw} from './art.js'
import {pitch} from './sound.js'

const names={play:'Play',resume:'Play',pause:'Pause',back:'ArrowLeft',projects:'FolderOpen',new:'Plus',direct:'Clapperboard',teach:'Lightbulb',
  timeline:'Film',share:'Download',tools:'SlidersHorizontal',next:'ArrowRight',empty:'SquarePlus',check:'ListChecks',guide:'BookOpen',
  forecast:'Eye',rules:'Combine',memory:'Bookmark',more:'Ellipsis',cancel:'X',confirm:'Check',apply:'Check',undo:'Undo2',redo:'Redo2',add:'Plus',
  grid:'Columns2',look:'Palette',action:'Move',caption:'Captions',sound:'AudioLines',name:'PencilLine',access:'SlidersHorizontal',open:'FolderOpen',
  copy:'GitBranch',mode:'Blend',example:'BookOpen',forget:'Trash2',pin:'Lock',seed:'Sun',release:'LockOpen',size:'Scaling',visit:'ArrowRight',
  transfer:'Route',inspect:'ScanSearch',manage:'Settings2',borrow:'SquarePlus',revise:'PencilLine',save:'Bookmark',recording:'Video',viewer:'MonitorPlay',
  wording:'MessagesSquare',own:'PencilLine',film:'Film',branch:'GitBranch',draw:'PencilLine',learn:'Lightbulb',print:'Image',pick:'Clock',single:'Dot',group:'ListChecks','1':'Sun','0':'Moon',what:'ArrowLeftRight',off:'Moon',finish:'Lightbulb'}
const $=id=>document.getElementById(id)
const node=(tag,cls='',str='')=>{
  const element=document.createElement(tag)
  element.className=cls;element.textContent=str;return element
}
export function icon(name,css=''){
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('class',css);svg.setAttribute('aria-hidden','true')
  for(const [type,fields] of symbols[name]||symbols.Circle){
    const shape=document.createElementNS(ns,type)
    for(const [key,val] of Object.entries(fields))shape.setAttribute(key,val)
    svg.append(shape)
  }
  return svg
}
export function clockText(ms){
  const s=Math.floor(ms/1000)
  return Math.floor(s/60)+':'+pad(s%60)
}
function label(g,text,x,y,size,color='#eee',align='center'){
  g.font='500 '+size+'px Inter, system-ui, sans-serif'
  g.fillStyle=color;g.textAlign=align;g.textBaseline='middle'
  g.fillText(text,x,y)
}
function spot(g,x,y,r,color){
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()
}
function plane(g){
  g.fillStyle='#0d121a'
  g.fillRect(0,0,1280,720)
}
function plotPath(g,path,point){
  plane(g)
  const x=i=>112+66*i,y=j=>96+66*j
  for(let i=0;i<17;i++)for(let j=0;j<9;j++){
    spot(g,x(i),y(j),i===8&&j===4?10:5,'#6c7788')
  }
  path.forEach(([i,j],n)=>{
    if(n){
      g.strokeStyle='#ffbd70';g.lineWidth=4;g.beginPath()
      g.moveTo(x(path[n-1][0]),y(path[n-1][1]));g.lineTo(x(i),y(j));g.stroke()
    }
  })
  path.forEach(([i,j],n)=>{
    spot(g,x(i),y(j),24,'#ffbd70');label(g,String(n+1),x(i),y(j),26,'#141414')
  })
  if(point){
    g.strokeStyle='#fff';g.lineWidth=5;g.beginPath();g.arc(x(point[0]),y(point[1]),29,0,Math.PI*2);g.stroke()
  }
}
function plotPattern(g,code){
  plane(g)
  const n=neighborhood(code),bits=parts(code)
  const lamp=(x,y,b)=>{
    spot(g,x,y,61,b?'#ffbd70':'#344158')
    if(b)spot(g,x-10,y-11,25,'#ffe8bd')
    label(g,b?'On':'Off',x,y+87,28)
  }
  label(g,'Two beats ago',164,110,32,'#c9ced8','left')
  lamp(640,110,bits[3])
  label(g,'Last beat',164,330,32,'#c9ced8','left')
  for(let i=0;i<3;i++)lamp(444+196*i,330,bits[i])
  label(g,'Reverse here?',164,561,32,'#fff','left')
  spot(g,640,558,68,'#263143')
  label(g,'?',640,556,60,'#ffbd70')
  label(g,n.edge?'On an edge':'Inside',1062,275,31)
  label(g,n.odd?'Odd beat':'Even beat',1062,338,31)
}
function table(g,r,block,code){
  plane(g)
  const ink={u:'#ffbd70',a:'#8ed8ff',e:'#d4c1ff',d:'#92e2bf',c:'#ff9d9c','?':'#787e8b'}
  for(let i=0;i<64;i++){
    const x=108+(i%8)*92,y=80+Math.floor(i/8)*80
    if(i===code||block===Math.floor(i/8)){
      g.fillStyle=i===code?'#fff':'#384152';g.fillRect(x-41,y-35,82,70)
    }
    const hue=ink[r.origin[i]]
    if(r.law[i]==='?')label(g,'?',x+15,y,30,i===code?'#171717':hue)
    else spot(g,x+15,y,r.law[i]==='1'?21:8,hue)
    label(g,pad(i),x-24,y,19,i===code?'#111':'#d6dae3')
  }
  label(g,known(r.law)+' of 64 answered',862,100,33,'#fff','left')
  for(const [j,[k,text]] of [['u','Direct answer'],['a','Proposed'],['d','Derived'],['c','Combined'],['e','Example'],['?','Open']].entries()){
    const y=204+j*76
    spot(g,884,y,12,ink[k]);label(g,text,924,y,29,'#e2e5eb','left')
  }
}
export class Surface{
  constructor(editor,handlers){
    this.editor=editor;this.handlers=handlers
    this.ctx=$('screen').getContext('2d',{alpha:false})
    this.cards=[]
    this.stripKey=null
    this.active=null
    this.page=null
    $('undo').replaceChildren(icon('Undo2'))
    $('redo').replaceChildren(icon('Redo2'))
    $('access').replaceChildren(icon('SlidersHorizontal'))
    if(!$('export').querySelector('svg'))$('export').prepend(icon('Download'))
  }
  show(page,serial){
    this.page=page
    this.serial=serial
    const e=this.editor,p=e.prefs
    const a=e.archive,view=page.view
    document.body.dataset.large=p.large?'true':'false'
    document.body.dataset.compact=page.items.length>=8?'true':'false'
    $('heading').textContent=page.title
    $('heading').setAttribute('dir','auto')
    $('lead').textContent=page.lead
    $('bounce').hidden=!page.toast
    $('bounce').textContent=page.toast||''
    $('storage').textContent=a.temporary?'Temporary':a.original===null?'On device':'Saved here'
    $('storage').classList.toggle('warn',a.temporary)
    $('storage').title=a.notice
    const home=!!view.home
    $('undo').disabled=!home||!a.past.length
    $('redo').disabled=!home||!a.future.length
    $('access').disabled=!home
    $('export').disabled=!home
    $('mast').classList.toggle('in-step',!home)
    this.cards=[]
    const opt=(r,i)=>{
      const row=node('button','option')
      row.type='button'
      row.dataset.action=r.id
      const marker=node('span','mark')
      marker.setAttribute('aria-hidden','true')
      if(Object.hasOwn(names,r.id))marker.append(icon(names[r.id]))
      else marker.textContent=pad(i+1)
      const text=node('span','words',r.label)
      if(r.hint)text.append(node('small','',r.hint))
      if(r.view?.rowBits){
        const line=node('span','responses')
        line.setAttribute('aria-hidden','true')
        const several=r.view.selected||view.selected||[]
        for(const [i,v] of [...r.view.rowBits].entries())line.append(node('i',(v==='1'?'on':v==='0'?'off':'open')+(several.includes(i)?' chosen':'')))
        text.append(line)
        row.classList.add('reply')
        if(r.view.spoken)row.setAttribute('aria-label',r.view.spoken+(r.hint?'. '+r.hint:''))
      }
      row.append(marker,text,icon('ChevronRight','next'))
      row.addEventListener('click',()=>this.handlers.pick(i,serial))
      const glimpse=()=>{if(!this.handlers.busy()&&serial===this.serial)this.preview(r.view)}
      const revert=()=>{if(!this.handlers.busy()&&serial===this.serial)this.preview()}
      if(r.view){
        row.addEventListener('pointerenter',glimpse)
        row.addEventListener('pointerleave',revert)
        row.addEventListener('focus',glimpse)
        row.addEventListener('blur',revert)
      }
      this.cards.push(row)
      return row
    }
    $('rows').replaceChildren(...page.items.map(opt))
    this.preview()
    this.announce(page.title+'. '+(page.toast||page.lead))
  }
  preview(option){
    const p=this.page
    const view={...p.view,...option}
    const w=view.work||this.editor.work
    const index=view.index??this.editor.index
    const c=view.ghost||w.scenes[index]
    const isReview=!!view.review
    const reading=!!view.draftRows||!!view.texts
    const written=typeof view.writing==='string'
    const empty=!!view.blank||(!c&&!view.rule)
    const mode=view.mode||w.mode
    const behind=!!view.ghost||!!view.future||!!option?.mode
    $('name').textContent=view.blank?'New project':w.name
    $('blank').hidden=!empty
    if(empty)$('blank').replaceChildren(node('b','','An empty canvas'),node('span','','Start with a scene or a technique.'))
    $('flag').hidden=empty||written||reading||(!isReview&&!behind&&!view.edit&&!view.rule&&!view.path&&!view.drawing)
    $('flag').textContent=behind?'Preview':isReview?'Review':view.rule?'Technique':view.drawing?'Drawing':view.path?'Path':'Grid'
    $('writing').hidden=!written
    $('drafts').hidden=!reading
    if(reading){
      $('drafts').replaceChildren()
      const heads=node('div','revision heads')
      heads.append(node('span','','A · Original'),node('span','','B · Proposed'))
      $('drafts').append(heads)
      const choices=view.draftRows||[{original:view.texts[0],alternative:view.texts[1]}]
      for(const [i,pair] of choices.entries()){
        const line=node('div','revision')
        for(const [k,t] of [pair.original,pair.alternative].entries()){
          const unit=node('div','fragment')
          if(view.wordBits?.[i]===String(k))unit.classList.add('chosen')
          if(pair.ordinal)unit.append(node('small','',String(pair.ordinal)))
          const full=node('bdi','',t||'∅')
          unit.append(full)
          line.append(unit)
        }
        $('drafts').append(line)
      }
    }
    if(written){
      $('writing').firstElementChild.textContent=view.writing
      $('writing').scrollTop=$('writing').scrollHeight
    }
    const info=$('info')
    info.replaceChildren()
    const describe=(message,cls='')=>{if(message)info.append(node('p',cls,message))}
    const g=this.ctx
    const secs=(w.scenes.slice(0,index).reduce((sum,one)=>sum+seconds(one),0))*1000
    const total=duration(w)*1000
    const full=renderable(w)
    this.transport(secs,total)
    $('transport').hidden=!view.home&&!view.paused
    $('play').disabled=!view.home||!w.scenes.length
    $('play').dataset.open=String(!full)
    $('play').replaceChildren(icon(full?'Play':'Lightbulb'))
    $('play').setAttribute('aria-label',full?'Play from beginning':'Continue teaching')
    if(view.paused)return
    if(reading)plane(g)
    else if(view.rule)table(g,view.rule,view.block,view.code)
    else if(view.probe&&view.code!==undefined)plotPattern(g,view.code)
    else if(view.path)plotPath(g,view.path,view.point)
    else if(!empty&&!written){
      const clip=clipOf(w,c)
      if(view.future)clip.rows=view.future
      if(view.drawing){
        clip.rows=range(9).map(j=>view.drawing.slice(j*9,j*9+9))
        clip.width=9;clip.height=9
      }
      const row=view.row??-1,column=view.column??-1
      const position=clip.rows.findIndex(r=>r.includes('1'))
      const current=position<0?0:position
      draw(g,clip,(current+.45)*c.tempo,{mode,edit:!!view.edit||!!view.drawing,still:true,row,column,selected:view.selected})
      if(view.edit&&view.compare?.scenes[index]){
        const other=view.compare.scenes[index]
        if(other.stage.width===clip.width&&other.stage.height===clip.height){
          const rows=visibleRows(view.compare,other)
          const cell=Math.min(1110/clip.width,625/clip.height)
          let diff=0
          for(let y=0;y<clip.height;y++)for(let x=0;x<clip.width;x++)if(rows[y][x]!==clip.rows[y][x]){
            spot(g,640+cell*(x+.13-clip.width/2),360+cell*(y+.13-clip.height/2),Math.max(3,.09*cell),'#ff9a74')
            diff++
          }
          describe(diff+' cells differ here. A small corner mark shows each change.')
        }
      }
    }
    if(view.pattern)describe(view.pattern)
    if(view.partial){
      const part=[...view.partial]
      const cut=part.slice(0,160).join('')
      describe(cut+(part.length>160?'…':''),'preview-words')
    }
    if(view.notes)describe(view.notes.map((v,i)=>(i+1)+' · '+pitch(v)).join('    '))
    if(view.summary)describe(view.summary,'small')
    if(view.labels?.length)describe(view.labels.join('    '),'small')
    if(view.groups)describe('Position groups · '+view.groups.map(q=>q.columns.map(i=>i+1).join(', ')).join('   /   '),'small')
    else if(view.decision)describe('Matching positions · '+view.decision.columns.map(i=>i+1).join(', ')+'. Rings are undecided.','small')
    if(this.editor.archive.protected)describe(this.editor.archive.notice)
    const alt=empty?'Empty project':written?view.writing:view.pattern||view.rule?.name||
      (c?detail(c.name,detail(c.caption,c.world)):'')
    $('screen').setAttribute('aria-label',alt||'New text')
    $('screen').setAttribute('aria-hidden',String(reading||written))
    info.hidden=!info.childElementCount
    this.timeline(w,index,mode,view)
  }
  timeline(w,index,mode,view){
    const wrap=$('strip')
    $('sequence').hidden=!w.scenes.length||!!view.blank||!!view.rule||!!view.draftRows||!!view.texts||typeof view.writing==='string'
    if($('sequence').hidden)return
    const total=duration(w)
    $('strip-meta').textContent=w.scenes.length+' scene'+(w.scenes.length===1?'':'s')+' · '+Math.round(total*10)/10+' s'
    const key=JSON.stringify([w,index,mode,!!view.home])
    if(this.stripKey===key)return
    this.stripKey=key
    const tiles=w.scenes.map((c,i)=>{
      const tile=node('button','tile')
      tile.type='button'
      tile.disabled=!view.home
      tile.setAttribute('aria-current',String(i===index))
      const canvas=node('canvas')
      canvas.width=416;canvas.height=234
      canvas.setAttribute('aria-hidden','true')
      const result=rowsFor(w,c),clip=clipOf(w,c)
      const frames=clip.rows.map((r,i)=>({i,n:r.split('1').length-1})).sort((a,b)=>b.n-a.n)
      const t=(frames[0].i+.5)*c.tempo
      draw(canvas.getContext('2d',{alpha:false}),clip,t,{mode,still:true,edit:!result.complete,row:-1})
      const caption=node('div','tile-head')
      caption.append(node('b','',pad(i+1)),node('span','',c.name),node('small','',result.complete?Math.round(seconds(c)*10)/10+'s':'Open'))
      tile.append(canvas,caption)
      tile.addEventListener('click',()=>this.handlers.scene(i))
      return tile
    })
    wrap.replaceChildren(...tiles)
    if(tiles[index])wrap.scrollLeft=Math.max(0,tiles[index].offsetLeft-wrap.offsetLeft-12)
  }
  transport(t,total){
    $('time').textContent=clockText(t)
    $('total').textContent=clockText(total)
    $('elapsed').style.width=(total?Math.min(100,t*100/total):0)+'%'
  }
  announce(text){$('status').textContent=text}
  select(scan){
    this.active?.classList.remove('lit')
    this.active=null
    const running=scan.running
    document.body.dataset.running=String(running)
    $('label').textContent=running?'Select now':scan.phase==='ready'?'Start scanning':'Resume slowly'
    $('tip').textContent=running?'Press to choose the highlighted option. Wait to rest.':
      scan.phase==='ready'?'Press once to start. Press again to choose.':'Paused. Your next press opens recovery choices.'
    if(!running){this.preview();return}
    const row=this.page.items[scan.index]
    const button=this.cards[scan.index]
    button.classList.add('lit')
    this.active=button
    this.preview(row.view)
    button.style.setProperty('--remaining','1')
    const rect=button.getBoundingClientRect()
    if(rect.top<0||rect.bottom>window.innerHeight)button.scrollIntoView({block:'nearest',behavior:'instant'})
    this.announce((row.view?.spoken||row.label)+'. '+row.hint)
  }
  media(kind,film){
    const active=!!kind
    document.body.dataset.playback=String(active)
    $('rows').hidden=active
    $('transport').hidden=false
    $('bounce').hidden=true
    $('press').disabled=false
    $('pause').hidden=!active
    if(!active)return
    $('sequence').hidden=true
    $('info').hidden=true
    $('flag').hidden=true
    $('blank').hidden=true
    $('drafts').hidden=true
    $('writing').hidden=kind!=='speech'
    for(const id of ['access','export','undo','redo','play'])$(id).disabled=true
    const record=kind==='record'
    if(kind==='speech'){
      $('heading').textContent='Speaking'
      $('lead').textContent='Reading the exact words using a local voice.'
      $('label').textContent='Stop speaking'
      $('tip').textContent='One press stops speech.'
      $('pause').textContent='Stop'
      return
    }
    $('heading').textContent=record?'Recording':film.title
    $('lead').textContent=record?'Keep this tab active. One press cancels.':'Playing · press to pause at any time.'
    $('label').textContent=record?'Cancel recording':'Pause'
    $('tip').textContent='Use your switch or the Space key.'
    $('pause').textContent=record?'Cancel':'Pause'
  }
}
