import {SwitchScan} from '../src/scan.js'

const chapters=[
  ['The target',0],['The wrong answer',8],['Save the jellyfish',16],
  ['The 20-second cut',26],['Teach the rhythm',46],['A different film',52]
]
const prefs=[800,1100,1600,2200,3000,4500,6500,9000,12000]
export function cinema(captions){
  const by=id=>document.getElementById(id)
  const video=by('film'),actions=by('actions'),status=by('status'),line=by('caption')
  const now=()=>Math.floor(performance.now())
  const scan=new SwitchScan({step:1600,guard:280,extra:650,boundary:0,cycles:3})
  let running=false,held=false,tabbing=false,show=true,mute=false,rows=[],buttons=[],version=0,id=0,last=-Infinity
  const clock=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
  video.controls=false
  function picture(){
    const ms=Math.round(video.currentTime*1000)
    const cue=captions.find(c=>c.start<=ms&&c.end>ms)
    line.textContent=show&&cue?cue.text:''
    by('elapsed').textContent=clock(video.currentTime)+' / 1:09'
    by('meter').style.width=(video.currentTime/69*100)+'%'
  }
  function highlight(){
    buttons.forEach((b,i)=>{
      const on=scan.running&&scan.index===i
      if(on){b.setAttribute('aria-current','true');b.scrollIntoView({block:'nearest',behavior:'instant'})}
      else b.removeAttribute('aria-current')
    })
    status.textContent=running?'Press once to pause':scan.running?'Press for '+rows[scan.index][0]:'Press Space to scan, again to choose'
  }
  function loop(){
    id=0
    if(!scan.running||running)return
    if(scan.tick(now()))highlight()
    if(scan.running)id=requestAnimationFrame(loop)
  }
  function pause(){
    scan.pause();cancelAnimationFrame(id);id=0
  }
  function list(items){
    rows=items;version++
    const active=version
    actions.replaceChildren()
    buttons=items.map(([title,run])=>{
      const el=document.createElement('button')
      el.type='button';el.textContent=title
      el.addEventListener('click',e=>{
        if(!e.isTrusted||version!==active||now()-last<280)return
        last=now();pause();run()
      })
      actions.append(el)
      return el
    })
    if(scan.running)scan.open(rows.length,now())
    highlight()
  }
  function idle(){
    if(running)return
    const first=video.currentTime<.1?'Play film':video.ended?'Replay':'Resume'
    list([[first,()=>play(video.ended?0:null)],['Take over the edit',()=>{
      pause()
      location.assign('recut.html?kite')
    }],['Chapters',()=>list([...chapters.map(([s,t])=>[clock(t)+' · '+s,()=>play(t)]),['Back',idle]])],
    [show?'Hide captions':'Show captions',()=>{show=!show;picture();idle()}],
    [mute?'Sound on':'Mute',()=>{mute=!mute;video.muted=mute;idle()}],
    ['Scan pace',()=>{
      const change=n=>{scan.prefs.step=n;idle()}
      list([...prefs.map(n=>[n/1000+' s'+(scan.prefs.step===n?' · Current':''),()=>change(n)]),['Back',idle]])
    }],['Rest',()=>{pause();idle()}]])
  }
  function stop(){
    running=false;pause();video.pause();idle();picture()
  }
  function play(t){
    pause()
    running=true;list([['Pause film',stop]])
    const active=version
    if(t!==null)video.currentTime=t
    video.muted=mute
    video.play().catch(()=>{
      if(active!==version)return
      stop();status.textContent='Unable to play here. You can still take over the edit.'
    })
  }
  function input(){
    const time=now()
    if(document.hidden||time-last<280)return
    last=time
    if(running){stop();return}
    const event=scan.pulse(time,rows.length)
    if(event.type==='pick')rows[event.index][1]()
    else if(event.type==='start'){highlight();id=requestAnimationFrame(loop)}
  }
  document.addEventListener('keydown',e=>{
    if(!e.isTrusted||e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return
    if(e.key==='Tab'){tabbing=true;pause();highlight();return}
    if(e.key==='Escape'){stop();return}
    if(![' ','Enter','1','F13'].includes(e.key))return
    if(tabbing&&e.target.localName==='button'&&[' ','Enter'].includes(e.key))return
    e.preventDefault()
    if(!e.repeat&&!held){held=true;tabbing=false;input()}
  })
  document.addEventListener('keyup',e=>{if([' ','Enter','1','F13'].includes(e.key))held=false})
  video.addEventListener('click',e=>{if(e.isTrusted)input()})
  video.addEventListener('ended',stop)
  video.addEventListener('timeupdate',picture)
  video.addEventListener('pause',()=>{if(running&&video.paused)stop()})
  window.addEventListener('blur',()=>{held=false;stop()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden){held=false;stop()}})
  video.addEventListener('error',()=>{stop();status.textContent='Could not load the movie. Take over the edit to work offline.'})
  picture();idle()
}
