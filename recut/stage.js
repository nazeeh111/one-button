import {makeRenderer} from '../src/render.js'
import {surface} from '../src/export.js'
import {duration,fit,sum} from './timing.js'
import {fps,position,time,title,label,sourceAt} from './reel.js'
import {atShot,shotOf} from './cutbook.js'

export const element=(tag,cls='',text='')=>{
  const el=document.createElement(tag)
  if(cls)el.className=cls
  if(text)el.textContent=text
  return el
}
const index=i=>String(i+1).padStart(2,'0')
const percent=x=>(100*x)+'%'
const shortTime=(frames,media)=>frames<fps(media)?frames+' f':Math.round(frames*10/fps(media))/10+' s'
const hint=n=>n===null?'Exact range search':n.toLocaleString('en-US')+' possible '+(n===1n?'timing':'timings')
function stamp(frame,rate){
  const fps=Math.round(rate)
  return [Math.floor(frame/(fps*60)),Math.floor(frame/fps)%60,frame%fps].map(n=>String(n).padStart(2,'0')).join(':')
}

export function stage(root,book,warning){
  const by=id=>root.getElementById(id)
  const screen=by('picture'),media=by('footage'),strip=by('strip'),marker=by('marker')
  const renderer=makeRenderer(screen,surface),small=surface(208,117),pen=makeRenderer(small,surface,2)
  const cache=new Map()
  let active=null,url=null,latest=null,snapshot=null,shown=null,motion=0,live=false,focus=-1,thumbJob=0
  let loading=null,stopVideo=null
  const context=screen.getContext('2d')
  function clearMedia(){
    if(url){
      media.pause();media.removeAttribute('src');media.load()
      if(loading){loading.removeAttribute('src');loading.load();loading=null}
      URL.revokeObjectURL(url);url=null
    }
  }
  function source(s){
    if(active===s.media)return
    active=s.media
    clearMedia();cache.clear();renderer.clear();pen.clear();thumbJob++;latest=null
    screen.hidden=active.type==='video';media.hidden=!screen.hidden
    if(screen.hidden){
      const file=book.fileFor(s)
      if(!file){warning('Choose the source movie again.');return}
      url=URL.createObjectURL(file)
      media.muted=true;media.src=url;media.preload='auto'
      media.onerror=()=>{if(url)warning('This browser cannot preview the selected movie.')}
    }
  }
  function show(s,f,playing=false){
    source(s)
    const i=shotOf(s,f)
    if(i<0)return
    const local=f-sourceAt(s.spec.spans,i),c=s.cut[i]
    const dest=local<c.from||local>=c.to?null:c.at+local-c.from
    const desc=label(s,i),rate=fps(s.media)
    if(latest!==f){
      if(s.media.type==='studio')renderer.film(s.media.project,f/24)
      else if(!playing&&url){
        try{media.currentTime=(f+.4)/rate}catch{}
      }
      latest=f
    }
    if(focus!==i){
      focus=i
      for(const e of strip.children)e.classList.toggle('active',Number(e.dataset.index)===i)
    }
    by('frame-label').textContent=index(i)+' · '+desc+' · f'+local
    by('frame-label').title='Source frame '+f+' · Shot '+(i+1)
    by('clock').textContent=(dest===null?'Outside cut':Number.isInteger(rate)?stamp(dest,rate):time(dest,s.media))+
      ' / '+(Number.isInteger(rate)?stamp(s.spec.target,rate):time(s.spec.target,s.media))
    const alt=desc+' · shot '+(i+1)+' · source frame '+local
    screen.setAttribute('aria-label',alt);media.setAttribute('aria-label',alt)
    marker.hidden=dest===null
    if(dest!==null)marker.style.left=percent(dest/s.spec.target)
  }
  function remember(key,c){
    cache.set(key,c)
    while(cache.size>56)cache.delete(cache.keys().next().value)
  }
  function thumb(project,f){
    if(cache.has(f))return cache.get(f)
    pen.film(project,f/24)
    const a=surface(208,117)
    a.getContext('2d').drawImage(small,0,0)
    remember(f,a)
    return a
  }
  const paintThumb=(dest,pic)=>dest.getContext('2d').drawImage(pic,0,0,dest.width,dest.height)
  function scheduleThumbs(s,jobs){
    const job=++thumbJob,rate=fps(s.media)
    if(!jobs.length)return
    const more=()=>{
      if(job!==thumbJob||live||!jobs.length)return
      const [c,f]=jobs.shift()
      if(cache.has(f))paintThumb(c,cache.get(f))
      else if(s.media.type==='studio')paintThumb(c,thumb(s.media.project,f))
      else if(url){
        if(!loading){
          loading=element('video');loading.muted=true;loading.preload='auto'
          loading.src=url
        }
        const seek=()=>{
          if(job!==thumbJob||!loading||live)return
          loading.onseeked=()=>{
            if(job!==thumbJob||!loading||live)return
            try{
              const a=surface(208,117)
              const v=loading,r=Math.min(a.width/v.videoWidth,a.height/v.videoHeight)
              const w=v.videoWidth*r,h=v.videoHeight*r
              a.getContext('2d').drawImage(v,(a.width-w)/2,(a.height-h)/2,w,h)
              paintThumb(c,a);remember(f,a)
            }catch{}
            requestAnimationFrame(more)
          }
          loading.currentTime=(f+.4)/rate
        }
        if(loading.readyState>=1)seek()
        else loading.onloadedmetadata=seek
        return
      }
      requestAnimationFrame(more)
    }
    requestAnimationFrame(more)
  }
  function ribbon(s,view,extra){
    const jobs=extra.slice(),n=s.cut.length,mid=view.focus??shotOf(s,view.source??0)
    const start=fit(mid-4,0,Math.max(0,n-9)),end=Math.min(n,start+9)
    strip.replaceChildren()
    focus=-1
    for(let i=start;i<end;i++){
      const c=s.cut[i],f=atShot(s,i),div=element('div','tile')
      const e=surface(208,117)
      jobs.push([e,f])
      e.setAttribute('aria-hidden','true')
      div.dataset.index=String(i)
      const flag=s.spec.rules.some(r=>r.i===i)
      div.classList.toggle('cut-out',duration(c)===0)
      div.append(e,element('span','index',index(i)),element('span','timing',duration(c)?shortTime(duration(c),s.media):'—'))
      if(flag)div.append(element('span','flag','◆'))
      div.setAttribute('aria-label',label(s,i)+' · '+duration(c)+' frames'+(flag?' · promised':''))
      strip.append(div)
    }
    by('strip-title').textContent=n>9?'Shots '+(start+1)+'–'+end+' of '+n:'Shot lengths'
    by('pins').textContent=s.spec.rules.length?'◆  '+s.spec.rules.length+' '+(s.spec.rules.length===1?'promise':'promises'):
      s.media.type==='video'?'Approximate preview':n+' '+(n===1?'shot':'shots')
    scheduleThumbs(s,jobs)
  }
  function bars(s,view){
    const r=by('timeline')
    const a=view.d?.report
    r.replaceChildren()
    for(let i=0;i<s.cut.length;i++){
      const c=s.cut[i],d=duration(c)
      if(!d)continue
      const v=element('div','slot')
      v.style.width=percent(d/s.spec.target)
      if(a?.changes[i]?.changed)v.classList.add('changed')
      if(i===view.focus)v.classList.add('current')
      v.title=label(s,i)+' · '+d+' frames'
      r.append(v)
    }
    for(const rule of s.spec.rules){
      if(rule.kind!=='pin'&&rule.kind!=='cut')continue
      const p=element('span','pin')
      p.style.left=percent(rule.at/s.spec.target);r.append(p)
    }
    r.append(marker)
    by('count').textContent=view.q?hint(view.q.remaining):
      a?(a.changed+' edited · '+(s.cut.length-a.changed)+' intact'):
        (s.spec.target+' frames · '+s.media.rate+' fps')
    by('summary').textContent=view.d?'Preview':view.q?'Example':'Current cut'
    by('duration').textContent=time(s.spec.target,s.media)
    by('source-length').textContent=time(sum(s.spec.spans),s.media)+' source'
    by('film-name').textContent=title(s)
  }
  function update(view,extra=[]){
    const s=view.s
    snapshot=view;shown=s;source(s)
    bars(s,view);ribbon(s,view,extra)
    show(s,view.source??atShot(s,view.focus??s.cut.findIndex(c=>duration(c)>0)))
    const chart=by('weights')
    chart.replaceChildren();chart.hidden=!view.beats
    if(view.beats){
      const max=Math.max(...view.beats)
      for(const n of view.beats){
        const bar=element('div','beat'),block=element('b')
        block.style.height=(4+Math.round(54*n/max))+'px'
        bar.append(block,element('span','',String(n)))
        chart.append(bar)
      }
      chart.setAttribute('aria-label','Relative beat weights '+view.beats.join(', '))
    }
  }
  function hover(item){
    if(!snapshot||live)return
    const s=item?.example??snapshot.s
    if(s!==shown){
      const view={...snapshot,d:item?.suggestion??snapshot.d}
      bars(s,view);ribbon(s,view,[])
      shown=s
    }
    const f=item?.source??snapshot.source??atShot(s,snapshot.focus??s.cut.findIndex(c=>duration(c)>0))
    show(s,f)
  }
  function stop(){
    live=false;thumbJob++
    cancelAnimationFrame(motion);motion=0
    media.pause();media.muted=true
    if(stopVideo)stopVideo()
    stopVideo=null;latest=null
  }
  function play({s,at,until},done){
    stop()
    live=true
    source(s)
    bars(s,{})
    const rate=fps(s.media),begin=performance.now()
    const finish=(ok=true)=>{
      if(!live)return
      stop();done(ok)
    }
    if(s.media.type==='studio'){
      const next=now=>{
        if(!live)return
        const f=at+Math.max(0,Math.floor((now-begin)*rate/1000))
        if(f>=until){finish();return}
        show(s,position(s,f).source,true)
        motion=requestAnimationFrame(next)
      }
      next(begin)
      return
    }
    // Browser seeking is a rehearsal. Authoritative ranges are in the
    // assembly. The offline conformer verifies every presentation time.
    let current=at
    const error=()=>finish(false)
    const advance=()=>{
      if(!live)return
      if(current>=until){finish();return}
      const {i,source:f}=position(s,current),clip=s.cut[i],next=Math.min(until,clip.at+duration(clip))
      media.currentTime=f/rate
      media.muted=!s.media.sound
      media.play().catch(error)
      const step=()=>{
        if(!live)return
        if(!media.seeking&&media.readyState>=2){
          const offset=Math.max(0,Math.floor(media.currentTime*rate)-f)
          if(media.ended||current+offset>=next){
            current=next;advance();return
          }
          show(s,f+offset,true)
        }
        motion=requestAnimationFrame(step)
      }
      motion=requestAnimationFrame(step)
    }
    media.addEventListener('error',error)
    stopVideo=()=>media.removeEventListener('error',error)
    advance()
  }
  function clear(){stop();clearMedia();renderer.clear();pen.clear();cache.clear();active=null;snapshot=null;context.clearRect(0,0,screen.width,screen.height)}
  return {update,hover,play,stop,clear}
}
