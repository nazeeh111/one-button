import {symbols} from '../assets/icons.js'
import {SwitchScan} from '../src/scan.js'
import {download,surface} from '../src/export.js'
import {check} from './timing.js'
import {CutBook} from './cutbook.js'
import {studioCut} from './reel.js'
import {Director} from './cut-menu.js'
import {element,stage} from './stage.js'
import {vault,deliver,decode,videoSource} from './delivery.js'

const icons={example:'Clapperboard',play:'CirclePlay',length:'Clock3',shots:'Film',direct:'AudioLines',rules:'Bookmark',
  save:'Download',reels:'FolderOpen',back:'ArrowLeft',access:'Settings2',home:'House',leave:'PanelsLeftBottom',pause:'Pause',
  preview:'CirclePlay',apply:'Check',compare:'ArrowLeftRight',promises:'Bookmark',before:'Rewind',alternate:'Blend',
  undo:'Undo2',redo:'Redo2',teach:'Lightbulb',use:'AudioLines',manage:'SlidersHorizontal',ask:'Columns2',frame:'ScanSearch',
  exact:'ScanLine',duration:'Timer',history:'Clock',pin:'Target',lock:'ShieldCheck',open:'FolderOpen',load:'Import',player:'MonitorPlay',
  confirm:'Check',learn:'Check',video:'Video',webm:'Film',edit:'PencilLine',otio:'Clapperboard',assembly:'FileJson',captions:'Captions'}
function symbol(id){
  const svg=(tag,attrs)=>{
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag)
    for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value)
    return el
  }
  const icon=svg('svg',{viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.75,
    'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'})
  for(const [tag,attrs] of symbols[icons[id]]??symbols.ChevronRight)icon.append(svg(tag,attrs))
  return icon
}
function speak(phrase){
  try{
    const voice=window.speechSynthesis?.getVoices().find(x=>x.localService&&x.lang.startsWith('en'))
    if(!voice)return
    window.speechSynthesis.cancel()
    const utterance=new SpeechSynthesisUtterance(phrase)
    utterance.voice=voice
    window.speechSynthesis.speak(utterance)
  }catch{}
}
const narration=()=>window.speechSynthesis?.getVoices().some(x=>x.localService&&x.lang.startsWith('en'))
const errorText=err=>err instanceof SyntaxError?'Choose a valid JSON file.':(err?.message??'Could not finish that action.').slice(0,230)
const now=()=>Math.floor(performance.now())
const keys=[' ','Enter','1','F13']
// Protect both sides of an opportunity, including delayed display ticks.
export function edgeWindow(scan,review){
  return Math.max(review?240:0,scan.prefs.boundary)
}
export function dwellFloor(prefs,review){
  const margin=edgeWindow({prefs},review),guard=Math.max(prefs.guard,review?280:0)
  return Math.max(margin,guard)+margin+Math.min(800,prefs.step/2)
}
export function uncertain(scan,t,review){
  const width=edgeWindow(scan,review)
  return scan.running&&width>0&&(t-scan.start<=width||scan.until-t<=width)
}
const accepted='.mp4,.mov,.m4v,video/mp4,video/quicktime'
const scanName=(item)=>item.title+(item.detail?' · '+item.detail:'')

export function mountCut(root=document,options={}){
  const by=id=>root.getElementById(id)
  const desk=by('cutdesk'),rail=by('choices').parentElement
  const nested=root!==document,workspace=typeof globalThis.oneButtonSwitchApps==='function'
  const exit=options.leave??(workspace?()=>globalThis.oneButtonSwitchApps():null)
  let saved=null
  const kite=!nested&&!workspace&&new URLSearchParams(globalThis.location?.search??'').has('kite')
  if(!nested&&!workspace&&!kite&&navigator.locks)try{saved=vault(window.localStorage,navigator.locks)}catch{}
  const director=new Director({kite,book:options.book,prefs:options.prefs,leave:exit?nested?'Back to Studio':'Switch apps':'',
    encode:!!(globalThis.VideoEncoder&&globalThis.VideoFrame),voice:!!narration(),saveHere:!!saved,hasSave:saved?.exists})
  const book=director.book
  if(options.incoming)director.open(options.incoming,'Current Studio project')
  const scan=new SwitchScan(director.prefs)
  const lifetime=new AbortController()
  const listen=(el,name,f,capture=false)=>el.addEventListener(name,f,{capture,signal:lifetime.signal})
  const warn=message=>{by('note').textContent=message;by('when').textContent=message}
  const image=stage(root,book,warn)
  let held=false,raf=0,action=null,disposed=false,buttons=[],gate=-1,tabbing=false
  function silence(){
    if(director.prefs.read)window.speechSynthesis?.cancel()
  }
  function highlight(){
    const active=scan.running
    desk.classList.toggle('scanning',active)
    buttons.forEach((el,i)=>{
      if(active&&scan.index===i)el.setAttribute('aria-current','true')
      else el.removeAttribute('aria-current')
    })
    const click=director.prefs.click
    by('help').textContent=active?'Press again to choose':click?'Click anywhere to scan':'Press Space to scan, again to choose'
    by('guide').querySelector('kbd').textContent=click?'Click':'Space'
    if(active){
      const item=director.items[scan.index],b=buttons[scan.index]
      by('when').textContent='Press for '+item.title
      if(director.prefs.read)speak(scanName(item))
      image.hover(item)
      b.style.setProperty('--left','1')
      b.scrollIntoView({behavior:'instant',block:'nearest',inline:'nearest'})
    }else{
      by('when').textContent=(scan.phase==='rest'?'Paused. Press once to scan.':'Press once to scan. Waiting pauses the scan.')+
        ' · '+Math.max(scan.floor,director.prefs.step,director.prompt.review?2200:0)/1000+' s'
      image.hover(null)
    }
  }
  function advance(){
    raf=0
    if(!scan.running||action||disposed)return
    const t=now()
    if(scan.tick(t))highlight()
    if(scan.running){
      buttons[scan.index].style.setProperty('--left',String(1-scan.progress(t)))
      raf=requestAnimationFrame(advance)
    }
  }
  function schedule(){if(!raf&&scan.running&&!disposed&&!action)raf=requestAnimationFrame(advance)}
  function pause(reason='rest'){
    silence();scan.pause(reason)
    cancelAnimationFrame(raf);raf=0
  }
  function draw(focus=false){
    if(disposed)return
    const state=director.state
    const {items,view}=director
    by('question').textContent=state.title
    by('note').textContent=state.note
    by('choices').replaceChildren();by('utilities').replaceChildren()
    const extra=[]
    buttons=items.map((item,i)=>{
      const main=i<state.main,b=element('button')
      b.type='button';b.dataset.choice=item.id
      b.setAttribute('aria-label',scanName(item))
      if(['example','apply','confirm','learn'].includes(item.id))b.classList.add('suggest')
      if(view.grid&&Number.isInteger(item.source)&&extra.length<8){
        const c=surface(144,81)
        c.setAttribute('aria-hidden','true')
        b.append(c);extra.push([c,item.source])
      }else b.append(symbol(item.id))
      b.append(element('strong','',item.title))
      if(main&&item.detail)b.append(element('small','',item.detail))
      const hover=()=>{if(!scan.running&&!action&&!disposed&&state.serial===director.serial)image.hover(item)}
      b.addEventListener('focus',hover);b.addEventListener('pointerenter',hover)
      b.addEventListener('click',e=>{
        if(!e.isTrusted||action||disposed||now()<gate||state.serial!==director.serial)return
        pause('ready')
        choose(item.id,state.serial)
      })
      by(main?'choices':'utilities').append(b)
      return b
    })
    image.update(view,extra)
    scan.floor=dwellFloor(director.prefs,state.review)
    if(scan.running)scan.open(items.length,now(),state.review)
    highlight();schedule()
    if(focus&&tabbing)by('question').focus({preventScroll:true})
    if(focus&&!scan.running)by('question').scrollIntoView({block:'nearest',behavior:'instant'})
  }
  function finish(run,ok,message='',data=null){
    if(action!==run||disposed)return
    action=null;run.abort.abort()
    image.stop()
    by('busy').hidden=true;rail.classList.remove('engaged')
    const input=by('local-file')
    input.onchange=null;input.oncancel=null;input.value=''
    silence()
    gate=now()+Math.min(director.prefs.guard,350)
    try{
      if(data)director.receive(run.serial,data)
      else director.resume(run.serial,ok)
    }catch(e){director.home(errorText(e))}
    if(message)director.notice(message)
    draw(true)
  }
  function cancel(){
    if(!action||!action.cancelable)return
    finish(action,false)
  }
  function chooseFile(run,type,prior=null){
    const input=by('local-file')
    input.value=''
    input.accept=type==='video'?accepted:type==='subtitles'?'.vtt,.srt,text/vtt':'.json,application/json'
    input.oncancel=()=>finish(run,false)
    input.onchange=async()=>{
      if(action!==run)return
      const file=input.files[0]
      if(!file){finish(run,false);return}
      try{
        let data
        if(type==='video')data=await videoSource(file,prior)
        else{
          check(file.size<=1000000,'Choose a file smaller than 1 MB.')
          data=decode(type,await file.text(),book.current)
          if(type==='project'&&data.s.media.type==='video'){
            if(action!==run)return
            by('busy-note').textContent='This edit needs the original movie. Select it and check the picture before accepting. Matching length and rate cannot identify a film.'
            by('stop').textContent='Choose movie'
            run.relink=data.s
            return
          }
        }
        finish(run,true,'',data)
      }catch(e){finish(run,false,errorText(e))}
    }
    input.click()
  }
  function busyChoice(){
    if(!action||now()<gate)return
    if(action.relink){
      const prior=action.relink
      action.relink=null
      by('stop').textContent='Cancel'
      chooseFile(action,'video',prior);return
    }
    cancel()
  }
  async function host(effect){
    const id=director.serial,kind=effect.kind
    pause()
    if(kind==='pause'||kind==='leave'){
      director.resume(id,true)
      if(kind==='leave'){exit();return}
      draw();return
    }
    const run={kind,serial:id,abort:new AbortController(),cancelable:!['store','clear'].includes(kind)}
    action=run
    by('busy').hidden=false;rail.classList.add('engaged')
    const busy=by('busy-note'),stop=by('stop')
    stop.hidden=!run.cancelable
    busy.textContent=kind==='open'?'Choose a local file. Your current cut will stay in place.':'Preparing…'
    stop.textContent='Cancel'
    gate=now()+director.prefs.guard
    if(run.cancelable)stop.scrollIntoView({block:'nearest',behavior:'instant'})
    try{
      if(kind==='play'){
        busy.textContent=effect.s.media.type==='video'?'Playing a browser preview. Edits use approximate seeks.':'Playing · Press once to return'
        stop.textContent='Stop playback'
        image.play(effect,ok=>finish(run,ok));return
      }
      if(kind==='open'){
        if(effect.type==='saved')finish(run,true,'',{s:saved.read()})
        else chooseFile(run,effect.type)
        return
      }
      if(kind==='store'||kind==='clear'){
        await saved.write(kind==='store'?book.current:null)
        finish(run,true);return
      }
      if(kind==='download'){
        const assets=effect.type==='player'?{engine:document.getElementById('engine').textContent,
          face:document.getElementById('face').textContent,licenses:JSON.parse(document.getElementById('licenses').textContent)}:null
        const file=await deliver(effect,book,assets,n=>{if(action===run)busy.textContent='Rendering movie · '+Math.floor(100*n)+'%'},run.abort.signal)
        if(!file||action!==run||disposed||run.abort.signal.aborted)return
        download(file)
        finish(run,true);return
      }
      throw Error('Unavailable action.')
    }catch(e){finish(run,false,errorText(e))}
  }
  function choose(id,version){
    if(disposed||action||version!==director.serial)return
    try{
      silence()
      const state=director.choose(id,version)
      if(state.effect)host(state.effect)
      else draw(true)
    }catch(err){
      pause()
      director.home(errorText(err));draw(true)
    }
  }
  function switchInput(){
    const t=now()
    if(disposed||document.hidden||t<gate)return
    tabbing=false
    if(action){busyChoice();return}
    const review=director.prompt.review
    if(review&&t-scan.last<Math.max(director.prefs.guard,280))return
    const near=uncertain(scan,t,review)
    const pulse=scan.pulse(t,director.items.length,{clarifying:review})
    if(pulse.type==='ignored')return
    if(near||pulse.type==='clarify'){
      pause()
      scan.floor=Math.max(3000,director.prefs.step+650,scan.floor)
      highlight()
      const msg='Close to a change. Nothing selected. Press to scan this menu more slowly.'
      by('help').textContent='Paused · Press to try again'
      by('note').textContent=msg
      by('when').textContent=msg
      if(director.prefs.read)speak(msg)
      return
    }
    if(pulse.type==='start'){
      by('note').textContent=director.prompt.note
      highlight();schedule()
    }
    if(pulse.type==='pick')choose(director.items[pulse.index].id,director.serial)
  }
  listen(document,'keydown',e=>{
    if(!e.isTrusted||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||disposed)return
    if(e.key==='Escape'){
      e.preventDefault()
      if(action)cancel()
      else{pause();highlight()}
      return
    }
    if(e.key==='Tab'){tabbing=true;pause();if(!action)highlight();return}
    if(!keys.includes(e.key))return
    if(tabbing&&!scan.running&&root.activeElement?.localName==='button'&&['Enter',' '].includes(e.key))return
    e.preventDefault()
    if(e.repeat||held)return
    held=true;switchInput()
  },true)
  listen(document,'keyup',e=>{if(keys.includes(e.key))held=false},true)
  listen(root,'click',e=>{
    if(!e.isTrusted||e.target===by('local-file')||e.target.closest?.('a'))return
    if(director.prefs.click&&!tabbing){
      e.preventDefault();e.stopImmediatePropagation();switchInput()
    }else if(!e.target.closest?.('button'))switchInput()
  },true)
  listen(by('stop'),'click',e=>{if(e.isTrusted)busyChoice()})
  function rest(){
    held=false;pause()
    if(action?.kind==='play')cancel()
    else if(!action)highlight()
  }
  listen(window,'blur',rest)
  listen(document,'visibilitychange',()=>{if(document.hidden)rest()})
  listen(window,'pagehide',rest)
  listen(by('choices'),'pointerleave',()=>{if(!scan.running&&!action)image.hover(null)})
  listen(window,'pointerdown',()=>{tabbing=false},true)
  if(nested)gate=now()+director.prefs.guard
  desk.focus({preventScroll:true})
  draw()
  return ()=>{
    disposed=true
    pause();action?.abort.abort();action=null
    image.clear();lifetime.abort()
  }
}

// Recut can run inside Studio. The source is a frozen snapshot. Closing
// this view never writes through to the director's original project.
export function inStudio(project,book,prefs,leave){
  const slate=document.createElement('dialog')
  slate.setAttribute('aria-label','Recut')
  slate.style.cssText='width:100%;max-width:none;height:100%;max-height:none;background:#101115;color:white;border:0;margin:0;padding:0;overflow:auto;position:fixed;inset:0'
  const host=document.createElement('div'),root=host.attachShadow({mode:'open'})
  root.append(document.getElementById('cut-template').content.cloneNode(true))
  slate.append(host);document.body.append(slate)
  const current=studioCut(project)
  if(!book)book=new CutBook(current)
  const incoming=JSON.stringify(current.media)===JSON.stringify(book.current.media)?null:current
  let close=()=>{}
  const quit=()=>{close();slate.close();slate.remove();leave(book)}
  slate.addEventListener('cancel',e=>e.preventDefault())
  try{
    slate.showModal()
    close=mountCut(root,{book,prefs,leave:quit,incoming})
  }catch(err){slate.remove();throw err}
}
