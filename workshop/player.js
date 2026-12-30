import {filmAt,milliseconds,draw} from './art.js'
import {hasSound,Voice} from './sound.js'

export function paintFilm(c,film,t){
  const part=filmAt(film,t)
  if(part)draw(c,part.scene,part.elapsed,{mode:film.mode})
  return part
}
export function viewer(film){
  const canvas=document.querySelector('canvas')
  const ctx=canvas.getContext('2d',{alpha:false})
  const button=document.querySelector('button')
  const label=document.querySelector('output')
  const track=document.querySelector('progress')
  const voice=new Voice(),total=milliseconds(film)
  let start=0,elapsed=0,live=false,previous=-1000,epoch=0
  const words=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')
  const render=()=>{
    const part=paintFilm(ctx,film,elapsed)
    track.value=elapsed/total
    const now=words(elapsed)+' / '+words(total)
    if(label.textContent!==now)label.textContent=now
    const alt=film.title+' · '+part.scene.name+' · '+(part.scene.caption||part.scene.world)
    if(canvas.getAttribute('aria-label')!==alt)canvas.setAttribute('aria-label',alt)
  }
  function pause(){
    epoch++;live=false;voice.stop()
    button.textContent=elapsed>=total?'Play again':'Play'
  }
  function tick(id){
    if(!live||id!==epoch)return
    elapsed=Math.min(total,performance.now()-start)
    render()
    if(elapsed>=total)pause()
    else requestAnimationFrame(()=>tick(id))
  }
  async function press(){
    const now=performance.now()
    if(now-previous<280)return
    previous=now
    if(live){pause();return}
    if(elapsed>=total)elapsed=0
    live=true;button.textContent='Pause'
    const id=++epoch
    if(hasSound(film))try{
      await voice.unlock()
      if(id!==epoch)return
      voice.start(film,elapsed)
    }catch{
      document.querySelector('p').textContent='Audio unavailable. Playing the visual track.'
    }
    if(id!==epoch)return
    start=performance.now()-elapsed;tick(id)
  }
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'){pause();return}
    if(![' ','Enter','1','F13'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey)return
    e.preventDefault()
    if(!e.repeat)press()
  })
  window.addEventListener('blur',pause)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  button.addEventListener('click',press)
  canvas.addEventListener('click',press)
  document.querySelector('h1').textContent=film.title
  render()
  document.fonts.ready.then(()=>render())
}
