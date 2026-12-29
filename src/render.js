import { atTime, clamp, camera, motion, rng, fields } from './domain.js'
import { colors, tint, brush, backdrop, waves, trees } from './paint.js'
import { island, lamp, framing } from './beacon.js'
import { subject } from './actors.js'
import { figure } from './ink.js'

function weather(b,c,clip,sec) {
  const rand=rng(95)
  const {dot,glow,line,path,grad}=b
  const sky=clip.weather
  if(sky==='Clear')return
  if(sky==='Meteor shower'){
    for(let j=0;j<11;j++) {
      const x=((rand()*3080-sec*354)%3080+3080)%3080-420,y=j*107-x*.41
      line('M'+x+' '+y+'l342 -140',grad(x,y,x+342,y-140,c.moon,tint(c.fire,0)),1+rand()*3)
      glow(x,y,24,c.moon)
      dot(x,y,2.6,c.moon)
    }
  }
  const rain=sky==='Rain', snow=sky==='Snow',fly=sky==='Fireflies'
  for(let i=0;i<(rain?490:snow?320:118);i++) {
    const s=rand(), k=rand()*Math.PI*2
    const x=rand()*1910-110, y=rand()*1100
    const v=.5+.5*Math.sin(sec*1.4+k)
    if(rain||snow) {
      const u=(x+2100-sec*(rain?276:32)*(s+.5))%1900-60
      const h=(y+sec*(rain?782:84)*(s+.5))%1050-90
      if(rain)line(path([[u,h],[u+6+s*8,h-20-s*21]],false),tint(c.rim,.18+s*.4),.6+s*1.2)
      else dot(u+33*Math.sin(sec+k),h,s*3+.5,tint(c.moon,.59))
    } else if(fly){
      const a=x+32*Math.sin(sec+k),h=900-(y+sec*18)%1100+27*v
      glow(a,h,9+16*s,c.fire,v*.63)
      dot(a,h,s*3.3+.6,tint(c.moon,.36+v*.6))
    } else if(y<550) {
      dot(x,y,1.6*s+.56,tint(c.moon,v*.9))
      if(i%8===0){
        glow(x,y,15,c.moon,.37*v)
        const d=4+2*v
        line(path([[x-d,y],[x+d,y]],false),tint(c.moon,v),1.35)
        line(path([[x,y-d*1.7],[x,y+d*1.7]],false),tint(c.moon,v),1.35)
      }
    }
  }
}

// A line break is always honoured. Unbroken words can wrap even on a small card.
function letterBlock(ctx,text,width,size) {
  const lines=[]
  ctx.font='600 '+size+'px Inter, sans-serif'
  for(const para of text.split('\n')){
    let row=''
    for(const word of para.split(' ')){
      if(row&&ctx.measureText(row+' '+word).width>width){lines.push(row);row=''}
      if(row)row+=' '
      for(const ch of word){
        if(row&&ctx.measureText(row+ch).width>width){lines.push(row);row=''}
        row+=ch
      }
    }
    lines.push(row)
  }
  return lines
}
function lettering(b,c,clip,t,card) {
  const {ctx,box,group}=b
  const text=clip.caption
  if(!text)return
  const [zoom,pan]=camera(clip,t), [x,y]=motion(clip,t)
  const scale=[.54,.78,1,1.21,1.5][fields.size.indexOf(clip.size)]
  let size=card?Math.round(100*scale*zoom):44
  const width=card?1210:1430
  let lines=letterBlock(ctx,text,width,size)
  while(lines.length*size*1.22>(card?638:300)&&size>23){
    size-=3
    lines=letterBlock(ctx,text,width,size)
  }
  const h=lines.length*size*1.22
  const actualWidth=Math.max(...lines.map(row=>ctx.measureText(row).width))
  const cx=card?800+((x-.5)*1.7+pan)*Math.max(0,715-actualWidth/2):800
  const cy=card?450+(y-.5)*1.9*(390-h/2):828-h/2
  group(cx,cy,0,1,1,()=>{
    if(!card)box(-actualWidth/2-32,-h/2-15,actualWidth+64,h+30,'#050912d9')
    ctx.fillStyle=card?c.moon:'#ffffff'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    lines.forEach((line,i)=>ctx.fillText(line,0,(i-(lines.length-1)*.5)*size*1.22))
  })
}

function cardArt(b,c,clip,t) {
  const {box,grad,dot,glow,ctx}=b
  box(0,0,1600,900,grad(0,0,1600,900,c.dark,c.top,c.rock))
  const [u,v]=motion(clip,t)
  glow(1600*u,900*v,850,c.low,.32)
  for(let i=0;i<13;i++){
    ctx.beginPath()
    ctx.ellipse(1600*u,900*v,480+i*69,270+i*45,-.31,0,Math.PI*2)
    ctx.strokeStyle=tint(c.rim,.13)
    ctx.lineWidth=2.3
    ctx.stroke()
  }
  dot(799,774,6.4,c.fire)
  box(719,773,62,2,c.fire)
  box(817,773,62,2,c.fire)
}

// Each renderer has a bounded cache. Only still layers are cached.
// render(clip,t,kind) draws exactly the same instant on a seek or sequential play.
export function makeRenderer(canvas, createSurface, cacheLimit=3) {
  const ctx=canvas.getContext('2d',{alpha:false})
  const b=brush(ctx), layers=new Map()
  function layer(id,draw,scale) {
    const w=Math.ceil(canvas.width*scale)
    const h=Math.ceil(w*9/16)
    const key=id+'-'+w
    let tile=layers.get(key)
    if(!tile){
      tile=createSurface(w,h)
      const p=tile.getContext('2d')
      p.scale(w/1600,h/900)
      draw(brush(p))
      if(layers.size>=cacheLimit) layers.delete(layers.keys().next().value)
      layers.set(key,tile)
    }
    ctx.drawImage(tile,0,0,1600,900)
  }
  function frame(clip,t,kind='film',opacity=1) {
    const c=colors(clip.palette), card=kind==='message'
    const sec=t*clip.seconds
    const [zoom,pan]=camera(clip,t)
    ctx.save()
    ctx.scale(canvas.width/1600,canvas.height/900)
    ctx.lineJoin='round'
    ctx.lineCap='round'
    const id=clip.place+clip.palette
    if(card){cardArt(b,c,clip,t);figure(b,c,clip,t,true)}
    else {
      const quality=clip.lens==='Wide'?1:1.3
      b.group(800+pan*1600,450,0,zoom,zoom,()=>{
        ctx.translate(-800,-450)
        layer('sky'+id,p=>backdrop(p,clip),quality)
        waves(b,c,sec,clip)
        if(clip.place==='Beacon')lamp(b,c,sec,true)
        subject(b,c,clip,t)
        figure(b,c,clip,t)
        if(clip.place==='Beacon'){
          layer('shore'+id,p=>island(p,c),quality)
          lamp(b,c,sec)
          framing(b,c)
        }
        if(clip.place==='Forest')layer('trees'+id,p=>trees(p,c),quality)
        weather(b,c,clip,sec)
      })
    }
    const light=fields.light.indexOf(clip.light)-2
    if(light<0)b.box(0,0,1600,900,tint('#020612',-light*.26))
    if(light>0) {
      ctx.globalCompositeOperation='screen'
      b.box(0,0,1600,900,tint(c.horizon,light*(card?.065:.12)))
      ctx.globalCompositeOperation='source-over'
    }
    const vignette=ctx.createRadialGradient(820,410,360,820,410,975)
    vignette.addColorStop(0,'#00000000')
    vignette.addColorStop(1,'#03081761')
    b.box(0,0,1600,900,vignette)
    lettering(b,c,clip,t,card)
    if(opacity<1)b.box(0,0,1600,900,tint('#000000',1-opacity))
    ctx.restore()
  }
  let previous=null, previousKey=null
  function film(project,seconds) {
    const {clip,i,start,t}=atTime(project,seconds)
    const into=seconds-start
    const f=clamp(into/Math.min(.86,clip.seconds*.5))
    if(i===0||clip.cut==='Cut'||f>=1)frame(clip,t,project.kind)
    else {
      const prior=project.clips[i-1]
      if(clip.cut==='Fade through black'){
        if(f<.5) frame(prior,1,project.kind,1-2*f)
        else frame(clip,t,project.kind,2*f-1)
      }else{
        const key=JSON.stringify([prior,project.kind,canvas.width])
        if(previousKey!==key) {
          previous=createSurface(canvas.width,canvas.height)
          frame(prior,1,project.kind)
          previous.getContext('2d').drawImage(canvas,0,0)
          previousKey=key
        }
        frame(clip,t,project.kind)
        ctx.save()
        ctx.globalAlpha=1-f
        ctx.drawImage(previous,0,0)
        ctx.restore()
      }
    }
    return i
  }
  return {frame,film,clear:()=>{layers.clear();previous=null;previousKey=null}}
}
