import {Desk,apps,sources} from './controller.js'
import {cells} from './aim.js'
import {drawHarbor,anchors} from './harbor.js'

export function mount(book){
  const id=name=>document.getElementById(name)
  const tasks=id('tasks'),actions=id('actions'),art=id('art'),glass=id('overlay'),area=id('surface')
  const title=id('title'),note=id('note'),trigger=id('trigger'),board=id('board'),pulse=id('pulse')
  const spoken=id('spoken')
  const model=new Desk(book)
  if(typeof globalThis.oneButtonSwitchApps==='function'){
    model.switchApps=globalThis.oneButtonSwitchApps
    model.main()
  }
  let menu=-1,lastLit='',priorBoard='',width=0,height=0,ratio=1,touch=null
  const label=document.createElement('span')
  label.id='progress'
  const now=()=>Math.floor(performance.now())
  const node=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el}
  const btn=(text,fn)=>{
    const b=node('button',text)
    b.type='button';b.addEventListener('click',fn)
    return b
  }
  model.onExit=which=>{
    if(which==='image'){
      const a=document.createElement('a')
      a.href=art.toDataURL('image/png')
      a.download='One-Button-Harbor.png'
      a.click()
      return
    }
    if(model.switchApps){model.stop();model.switchApps();return}
    if(Object.hasOwn(sources,which))location.href=sources[which]
  }
  function switchApp(i){
    if(model.busy)return
    model.scanning=false
    model.switchTo(i)
    render()
  }
  const tabs=apps.map((name,i)=>btn(name,()=>switchApp(i)))
  tasks.replaceChildren(...tabs,label)
  function placement(index){
    if(!model.busy && model.mode!=='review' && model.mode!=='example'){
      model.scanning=false
      model.propose(index)
      render()
    }
  }
  function redraw(){
    const {task,state}=model
    const showPicture=task===0||task===2
    art.hidden=!showPicture
    if(showPicture)drawHarbor(art,state.lights,state.stars,width,height,ratio)
    const buttons=model.labels.map((name,i)=>{
      const el=btn(task===0?'':name,()=>placement(i))
      el.setAttribute('aria-label',name)
      el.dataset.i=i
      el.title=name
      if(task===0){
        const [x,y]=anchors[i]
        el.style.left=x*100+'%';el.style.top=y*100+'%'
        el.setAttribute('aria-pressed',String(state.lights[i]))
      }
      if(task===3)el.setAttribute('aria-pressed',String(state.windows[i]))
      return el
    })
    if(task===1) {
      const calc=state.calc
      const display=node('output',calc.display+' '+calc.op)
      display.setAttribute('aria-label','Calculator display')
      buttons.unshift(display)
    }
    board.replaceChildren(...buttons)
    label.textContent=[
      state.lights.filter(Boolean).length+' of 5 lights on',
      '16 keys',
      state.stars.length+' stars placed',
      state.windows.filter(Boolean).length+' of 64 lights on'
    ][task]
    area.setAttribute('aria-label',apps[task]+'. '+label.textContent)
    priorBoard=[model.revision,task,width,height].join('/')
  }
  function measure(){
    const b=area.getBoundingClientRect()
    const w=Math.round(b.width),h=Math.round(b.height),device=Math.min(3,window.devicePixelRatio||1)
    if(w!==width||h!==height||device!==ratio){
      width=w;height=h;ratio=device
      glass.width=w*ratio;glass.height=h*ratio
      lastLit="?"
      model.geometryChanged(w,h)
    }
  }
  function spot(i){
    if(model.task===0)return [anchors[i][0]*width,anchors[i][1]*height,1]
    const item=board.querySelector('[data-i="'+i+'"]')
    if(!item)return [0,0,0]
    const b=item.getBoundingClientRect(),s=area.getBoundingClientRect()
    const x=b.left-s.left,y=b.top-s.top
    if(model.task===3&&innerWidth<=720)return [x+b.width/2,y+12,.43]
    const scale=Math.min(1,b.width/120,b.height/56)
    return [x+b.width/2-(model.task===3?16:22),y+b.height/2,scale]
  }
  function overlay(){
    const {task,mode,contact}=model
    const c=glass.getContext('2d')
    const gold='#ffbd70',ink='#120f0b',white='#fff9ec'
    c.setTransform(ratio,0,0,ratio,0,0)
    c.clearRect(0,0,width,height)
    function circle(x,y,r,color,weight=0) {
      c.beginPath();c.arc(x,y,r,0,Math.PI*2)
      if(weight){c.strokeStyle=color;c.lineWidth=weight;c.stroke()}
      else{c.fillStyle=color;c.fill()}
    }
    function stroke(x,y,a,b){
      c.beginPath();c.moveTo(x,y);c.lineTo(a,b)
      for(const [color,w] of [[ink,5],[gold,2.5]]){
        c.strokeStyle=color;c.lineWidth=w;c.stroke()
      }
    }
    function cross(x,y){
      stroke(x-18,y,x+18,y)
      stroke(x,y-18,x,y+18)
      circle(x,y,3,ink,1)
    }
    const focused=mode==='example'?model.proposal.index:mode==='result'?model.chosen:model.hot
    if(task!==2){
      for(let i=0;i<model.labels.length;i++){
        const isActive=mode==='contact'
        if(isActive&&!contact.left.includes(i))continue
        if(focused!=null&&focused!==i)continue
        const [x,y,s]=spot(i)
        if(!s)continue
        const ms=isActive?(contact.codes[i][contact.taps.length]-(model.now-model.origin))/contact.scale:1200
        const ratio=Math.min(1,Math.max(0,ms/1200))
        const r=s*(9+15*ratio)
        const thick=Math.max(1.5,2.75*s)
        if(focused===i){
          circle(x,y,s*28,ink,6)
          circle(x,y,s*28,gold,3)
          circle(x,y,s*17,ink,5)
          circle(x,y,s*17,white,2)
        } else{
          circle(x,y,s*9,ink,thick+3)
          circle(x,y,s*9,white,thick)
          circle(x,y,r,ink,thick+3)
          circle(x,y,r,gold,thick)
          if(ms<=0)circle(x,y,7*s,gold)
        }
      }
    }
    if(mode==='grid') {
      const rects=cells(model.box)
      rects.forEach(({x,y,w,h},i)=>{
        const lit=model.lit?.id==='zone-'+i
        c.strokeStyle=lit?gold:white;c.lineWidth=lit?3:1
        if(w>1 && h>1)c.strokeRect(x+1,y+1,w-2,h-2)
        if(lit){c.fillStyle='#ffbd7038';c.fillRect(x,y,w,h)}
        if(Math.min(w,h)>=33) {
          circle(x+16,y+16,12,lit?gold:ink)
          c.textAlign='center';c.textBaseline='middle';c.font='600 14px Inter, system-ui'
          c.fillStyle=lit?ink:white;c.fillText(String(i+1),x+16,y+16)
        }
        if(lit)cross(x+Math.floor(w/2),y+Math.floor(h/2))
      })
      if(!model.lit?.id.startsWith('zone-')){
        const {x,y,w,h}=model.box
        cross(x+Math.floor(w/2),y+Math.floor(h/2))
      }
    }
    if(mode==='aim'){
      const b=model.box
      const v=model.linePosition()
      c.strokeStyle=white;c.lineWidth=2;c.strokeRect(b.x+1,b.y+1,b.w-2,b.h-2)
      if(model.phase<2)stroke(v,b.y,v,b.y+b.h)
      else stroke(b.x,v,b.x+b.w,v)
    }
    if(mode==='review'&&model.point)cross(model.point.x,model.point.y)
  }

  function updateMenu(){
    const version=model.ticket
    title.textContent=model.title
    note.textContent=model.help
    for(let i=0;i<tabs.length;i++){
      if(model.task===i)tabs[i].setAttribute('aria-current','page')
      else tabs[i].removeAttribute('aria-current')
      tabs[i].disabled=model.busy
    }
    actions.dataset.grid=String(model.mode==='grid')
    const n=model.rows.length
    const cols=n===7||n===8?4:n>6?5:Math.max(1,n)
    actions.style.setProperty('--cols',String(cols))
    actions.dataset.odd=String(n>1&&n%2===1)
    actions.replaceChildren(...model.rows.map(row=>{
      const b=btn(row.title,()=>{
        if(model.ticket!==version||model.busy)return
        model.run(row.id,now(),true)
        render()
      })
      b.dataset.choice=row.id
      if(row.hint)b.append(node('small',row.hint))
      return b
    }))
    board.inert=model.busy||model.mode==='review'||model.mode==='example'
    pulse.hidden=!model.busy
    lastLit='?'
    menu=version
  }
  function paintFocus(){
    const current=model.lit?.id??''
    if(current===lastLit)return
    lastLit=current
    Array.from(actions.children).forEach((el,i)=>{
      const on=model.scanning&&i===model.index
      el.classList.toggle('lit',on)
      if(on)el.setAttribute('aria-current','true')
      else el.removeAttribute('aria-current')
    })
    const action=model.busy?(model.sample?'End replay':'Press now'):model.scanning?'Choose':'Start scanning'
    id('action').textContent=action
    const currentNotice=model.lit?model.lit.title+' '+model.lit.hint:model.title+'. '+model.help
    spoken.textContent=currentNotice
    trigger.setAttribute('aria-label',action+(model.lit?' · '+currentNotice:''))
    if(model.lit){
      const b=actions.children[model.index].getBoundingClientRect()
      if(b.bottom>innerHeight||b.top<0)actions.children[model.index].scrollIntoView({block:'nearest'})
    }
    overlay()
  }
  function render(){
    if(area.dataset.task!==String(model.task))area.dataset.task=String(model.task)
    measure()
    if(priorBoard!==[model.revision,model.task,width,height].join('/'))redraw()
    if(menu!==model.ticket){
      updateMenu()
      if(model.busy){
        const b=area.getBoundingClientRect()
        if(b.top<0||b.bottom>innerHeight)area.scrollIntoView({block:'nearest'})
      }
    }
    paintFocus()
    if(model.busy)overlay()
    if(model.scanning){
      const ratio=Math.max(0,1-(model.now-model.since)/model.interval)
      actions.style.setProperty('--remaining',String(ratio))
    }
  }
  function animate(){
    if(model.busy||model.scanning){model.tick(now());render()}
    requestAnimationFrame(animate)
  }
  function tap(){model.pulse(now());render()}
  function up(){model.release()}
  function input(){tap();up()}
  trigger.addEventListener('click',input)
  pulse.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return
    e.preventDefault();touch=e.pointerId
    tap()
  })
  window.addEventListener('pointerup',e=>{if(e.pointerId===touch){up();touch=null}})
  window.addEventListener('pointercancel',e=>{if(e.pointerId===touch){up();touch=null;model.stop();render()}})
  pulse.addEventListener('click',e=>{if(e.detail===0)input()})
  board.addEventListener('click',e=>{
    if(model.task!==2||model.busy||model.mode==='review')return
    const b=area.getBoundingClientRect()
    const x=Math.max(0,Math.min(width-1,Math.floor(e.clientX-b.left)))
    const y=Math.max(0,Math.min(height-1,Math.floor(e.clientY-b.top)))
    model.scanning=false;model.pointReview({x,y},model.geometry);render()
  })
  const switchKey=e=>['Space','Enter','NumpadEnter','Digit1','F13'].includes(e.code)||e.key==='F13'
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return
    if(e.key==='Escape'){up();model.stop();render();return}
    if(!switchKey(e))return
    if(e.key==='Enter'&&e.target.matches?.('a,button')&&e.target.matches(':focus-visible')&&!model.busy)return
    e.preventDefault()
    if(!e.repeat)tap()
  })
  window.addEventListener('keyup',e=>{if(switchKey(e))up()})
  function suspend(){
    up();touch=null
    if(model.busy)model.stop('Practice paused. No selection made.')
    else{model.scanning=false;model.ticket++}
    render()
  }
  window.addEventListener('blur',suspend)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
  new ResizeObserver(()=>render()).observe(area)
  render()
  requestAnimationFrame(animate)
}
