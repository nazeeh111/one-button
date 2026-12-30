// Each frame is a deterministic drawing in a 1280 by 720 stage. All views
// consume the same rows. An unresolved light is distinct from an authored off.
const tau=Math.PI*2
const unit=n=>Math.max(0,Math.min(1,n))
const ease=t=>unit(t)*unit(t)*(3-2*unit(t))
const theme={
  Honey:['#ffbd71','#fff1bc'],Ice:['#6fd3f9','#e3faff'],Vermilion:['#ff7858','#ffe4c2'],
  Jade:['#71e5ba','#d9fff0'],Lilac:['#c1a8ff','#f6edff'],Ivory:['#ffeed9','#fffaf1']
}
function random(seed){
  let k=seed
  return ()=>{k=(Math.imul(1664525,k)+1013904223)>>>0;return k/4294967296}
}
function color(c,fill){c.fillStyle=fill;c.fill()}
function dot(c,x,y,r,fill){
  c.beginPath();c.arc(x,y,r,0,tau);color(c,fill)
}
function shape(c,fill,...coordinates){
  c.beginPath();c.moveTo(coordinates[0],coordinates[1])
  for(let i=2;i<coordinates.length;i+=2)c.lineTo(coordinates[i],coordinates[i+1])
  c.closePath();color(c,fill)
}
function stroke(c,ink,w,...coordinates){
  c.beginPath();c.moveTo(coordinates[0],coordinates[1]);c.lineWidth=w;c.strokeStyle=ink
  for(let i=2;i<coordinates.length;i+=2)c.lineTo(coordinates[i],coordinates[i+1])
  c.stroke()
}
function rect(c,x,y,w,h,ink){c.fillStyle=ink;c.fillRect(x,y,w,h)}
function grad(c,top,bottom,...paints){
  const g=c.createLinearGradient(0,top,0,bottom)
  paints.forEach((p,i)=>g.addColorStop(i/(paints.length-1),p));return g
}
function glow(c,x,y,r,col,amount){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,col);g.addColorStop(.4,col+'5a');g.addColorStop(1,col+'00')
  c.save();c.globalAlpha*=amount;rect(c,x-r,y-r,2*r,2*r,g);c.restore()
}
function track(c,points,width,ink){
  c.beginPath();c.lineWidth=width;c.strokeStyle=ink;c.lineCap='round'
  c.moveTo(points[0][0],points[0][1])
  for(let i=1;i<points.length;i++)c.lineTo(points[i][0],points[i][1])
  c.stroke()
}
function glyph(c,bitmap,ink,body){
  for(let i=0;i<81;i++){
    if(bitmap[i]!=='1')continue
    const x=(i%9-4)*6,y=(Math.floor(i/9)-4)*6
    rect(c,x-3.1,y-3.1,6.2,6.2,(i%2===0||y<0)?ink:body)
  }
}
function star(c,x,y,r,ink){
  shape(c,ink,x-r*1.2,y,x-r*.18,y-r*.23,x,y-r*1.5,x+r*.18,y-r*.23,
    x+r*1.2,y,x+r*.18,y+r*.23,x,y+r*1.5,x-r*.18,y+r*.23)
}
function moon(c,x,y,r,lunar){
  glow(c,x,y,r*2.3,lunar,.29)
  dot(c,x,y,r,lunar)
  dot(c,x-.2*r,y-.4*r,.09*r,'#dd907429')
  dot(c,x-.27*r,y-.30*r,.06*r,'#dd90741b')
  dot(c,x+.42*r,y+.4*r,.14*r,'#e9ba9522')
}
function layers(c,seed,stops,baseline){
  const rnd=random(seed)
  for(let level=0;level<stops.length;level++){
    const y=baseline+level*39
    let prev=null
    c.beginPath();c.moveTo(-240,960)
    for(let i=-12;i<=78;i++) {
      const target=y+Math.sin(i*.128+1.73*level)*49+Math.sin(i*.38+level*.828)*13+25*(rnd()-.5)
      if(prev!==null)for(let k=1;k<=5;k++){
        c.lineTo(i*20-20+4*k,prev+(target-prev)*k/5+rnd()*6)
      }
      prev=target
    }
    c.lineTo(1560,900);c.closePath();color(c,stops[level])
  }
}
function trees(c,seed,x,y,scale,flip,ink,tips){
  const rng=random(seed)
  c.save();c.translate(x,y);c.scale(scale*(flip?-1:1),scale)
  function branch(x,y,n,angle,depth){
    const endX=x+Math.cos(angle)*n,endY=y+Math.sin(angle)*n
    const r=n*.046
    const a=angle+Math.PI/2
    const dx=r*Math.cos(a),dy=r*Math.sin(a)
    const mx=(x+endX)*.5-dy*1.25,my=(y+endY)*.5+dx*1.25
    c.beginPath();c.moveTo(x-dx,y-dy);c.quadraticCurveTo(mx-dx,my-dy,endX-dx*.56,endY-dy*.56)
    c.lineTo(endX+dx*.56,endY+dy*.56);c.quadraticCurveTo(mx+dx,my+dy,x+dx,y+dy);c.closePath()
    color(c,ink)
    if(depth>0){
      branch(endX,endY,n*(.67+.1*rng()),angle+.33+rng()*.4,depth-1)
      branch(endX,endY,n*(.68+.11*rng()),angle-.18-rng()*.51,depth-1)
      if(depth>3)branch(mx,my,n*.68,angle+.62+rng()*.41,depth-1)
    }else{
      for(let i=0;i<5;i++){
        const px=endX+(rng()-.5)*66,py=endY+(rng()-.5)*47
        c.save();c.translate(px,py);c.rotate(rng()*Math.PI)
        c.beginPath();c.moveTo(-13,0);c.quadraticCurveTo(-1,-11,14,0);c.quadraticCurveTo(0,10,-13,0)
        color(c,i===1?tips:ink)
        c.restore()
      }
    }
  }
  branch(0,0,166,-1.29,6)
  c.restore()
}
function town(c,seed,ground,tint,light){
  const r=random(seed)
  let x=-180
  while(x<1500){
    const h=30+Math.floor(r()*118),w=27+Math.floor(r()*68)
    rect(c,x,ground-h,w,h+256,tint)
    if(r()<.8)shape(c,tint,x-5,ground-h+3,x+w*.5,ground-h-w*.34,x+w+4,ground-h+3)
    if(r()<.32)rect(c,x+w*.28,ground-h-27,w*.09,36,tint)
    for(let i=0;i<Math.floor(w/13)-1;i++)for(let j=0;j<h/19-1;j++){
      if(r()>.42)rect(c,x+8+i*13,ground-h+12+j*17,4,7,light)
    }
    x+=w+Math.floor(r()*7)
  }
}
function backdrop(c,kind){
  const rand=random(319)
  if(kind==='Blank'){rect(c,-240,-160,1800,1100,'#101010');return}
  if(kind==='Paper'){
    rect(c,-240,-160,1800,1100,'#f5e7d0')
    for(let n=0;n<2300;n++){
      const x=rand()*1800-240,y=rand()*960-120
      stroke(c,'#67361a10',1,x,y,x+rand()*8,y+rand()*2)
    }
    return
  }
  if(kind==='Tide pool'){
    rect(c,-240,-160,1800,1100,grad(c,-60,740,'#519d9b','#164e66','#0b273e','#061928'))
    for(let i=0;i<44;i++){
      const x=rand()*1520-100
      shape(c,'#97eaca0a',x,-100,x+rand()*98,-100,x-87,720,x-176,720)
    }
    for(let i=0;i<95;i++){
      const x=rand()*1580-150,y=rand()*770
      dot(c,x,y,rand()*3,'#b5ffe368')
    }
    layers(c,520,['#153449','#0c2335','#091a2c'],612)
    for(let i=0;i<47;i++){
      const x=rand()*1580-150,y=620+rand()*144,h=30+rand()*164
      c.beginPath();c.moveTo(x-8,y);c.bezierCurveTo(x+40,y-h*.45,x-58,y-h*.7,x+8,y-h)
      c.bezierCurveTo(x-29,y-h*.6,x+35,y-h*.4,x+7,y);color(c,'#081e2f')
    }
    return
  }
  const sky=kind==='Night sky',hills=kind==='Orchard'
  const colors=sky?['#071324','#192641','#625b87','#d59392']:
    hills?['#0d2037','#203e58','#8a6482','#f49e75']:['#0b1b39','#3f567e','#b77e86','#ffcb92']
  rect(c,-230,-160,1790,1100,grad(c,0,560,...colors))
  for(let i=0;i<475;i++){
    const r=rand(),x=rand()*1730-180,y=rand()*520-45
    if(i%32===0)star(c,x,y,2+rand()*2.5,'#fff7dfec')
    else dot(c,x,y,.4+r*r*1.2,'#fff7dfad')
  }
  moon(c,kind==='City'?860:958,sky?228:166,sky?115:72,'#ffedbe')
  for(let i=0;i<26;i++){
    const x=rand()*1590-200,y=255+rand()*225
    c.beginPath();c.ellipse(x,y,72+rand()*186,1+rand()*5,-.03,0,tau)
    color(c,'#ffd8ab17')
  }
  layers(c,52,['#795d79','#464968','#263958'],sky?543:429)
  if(kind==='City'){
    town(c,483,522,'#2c3452','#fcb16899')
    town(c,230,608,'#112138','#fcb168cd')
    town(c,362,760,'#0a1728','#eea66785')
  }else if(hills){
    layers(c,90,['#22344a','#172835','#0a1c27'],560)
    trees(c,13,125,702,1.12,false,'#10202c','#af7771')
    trees(c,577,1320,713,1.02,true,'#0e1d2c','#a56e71')
    trees(c,980,505,621,.46,true,'#1a2a3a','#c78074')
    for(let j=0;j<310;j++){
      const x=rand()*1590-200,y=635+rand()*160
      const h=12+rand()*50
      shape(c,'#081521',x,y,x+rand()*21-24,y-h,x+7,y)
    }
  }else if(kind==='Harbor'){
    rect(c,-230,511,1800,409,grad(c,500,747,'#596789','#203959','#0b1c33'))
    for(let i=0;i<585;i++){
      const x=rand()*1580-130,y=511+rand()*230
      rect(c,x,y,rand()*47+1,1.5,Math.abs(x-946)<rand()*88?'#f2c99685':'#b2c7dc33')
    }
    shape(c,'#122338',-180,379,115,425,223,502,356,544,-180,566)
    shape(c,'#0c1c32',-180,427,176,505,315,552,-180,726)
    shape(c,'#0b1a31',1380,436,1137,513,1081,525,1178,552,1320,590)
    shape(c,'#e7d1b2',162,326,191,326,205,483,146,483)
    shape(c,'#c85c46',157,381,196,381,200,422,154,422)
    rect(c,150,320,53,9,'#0f1b2d');rect(c,158,283,37,37,'#111d31')
    rect(c,166,288,21,27,'#ffcf88')
    shape(c,'#10192c',148,283,176,259,204,283)
    glow(c,176,301,90,'#ffb569',.7)
    shape(c,'#ffe7ad32',176,294,777,244,777,329,176,304)
  }else{
    layers(c,677,['#19283f','#0d1a2a'],642)
  }
}
function creature(c,clip,x,y,size,phase,weight){
  const [shade,light]=theme[clip.color]
  const paper=clip.world==='Paper'
  const base=paper?'#502525':shade,bright=paper?'#bb462d':light
  c.save();c.translate(x,y);c.scale(size,size);c.globalAlpha*=weight
  if(!paper)glow(c,0,0,54,base,.35)
  if(clip.character==='Drawing'){glyph(c,clip.drawing,bright,base)}
  if(clip.character==='Lantern'){
    stroke(c,base,1.3,-4,12,-5,25,-8,34)
    stroke(c,base,1.3,4,12,2,24,8,29)
    c.beginPath();c.ellipse(0,-4,18,21,0,0,tau);color(c,base)
    c.beginPath();c.ellipse(0,-4,11,21,0,0,tau);color(c,bright)
    rect(c,-10,-27,20,4,paper?bright:'#693031');rect(c,-10,15,20,4,paper?bright:'#693031')
    stroke(c,base,1,-5,-26,0,-32,5,-26)
  }
  if(clip.character==='Moth'||clip.character==='Paper bird'){
    const wing=.59+.39*Math.sin(phase*2.55)
    for(const side of [-1,1]){
      c.save();c.scale(side,1)
      if(clip.character==='Moth'){
        c.scale(.38+wing*.74,1)
        c.beginPath();c.moveTo(2,1);c.bezierCurveTo(4,-24,38,-29,34,-14)
        c.bezierCurveTo(32,4,17,7,3,6);color(c,bright)
        c.beginPath();c.moveTo(4,2);c.bezierCurveTo(36,1,22,28,9,20)
        c.bezierCurveTo(5,18,1,10,4,2);color(c,base)
        dot(c,22,-11,4,paper?'#fbdfac':'#7c3f46')
        stroke(c,bright,1.6,1,-11,6,-21,11,-24)
      }else{
        const lift=31*wing
        shape(c,base,0,7,8,-6,41,-lift,23,4)
        shape(c,bright,2,-2,14,-6,41,-lift,10,9)
      }
      c.restore()
    }
    shape(c,bright,0,-17,-4,1,0,19,4,1)
    dot(c,0,-8,4,base)
  }
  if(clip.character==='Jelly'){
    for(let i=0;i<6;i++){
      const sx=i*6-15
      const points=rangeLocal(11).map(k=>[sx+Math.sin(phase+k*.7+i)*4,k*(3+i*.24)-1])
      track(c,points,1.7,i%2===0?base:bright)
    }
    c.beginPath();c.moveTo(-26,4);c.bezierCurveTo(-26,-34,24,-34,26,4)
    c.quadraticCurveTo(2,-6,-26,4);color(c,base)
    stroke(c,bright,2,-18,-7,-13,-15,-7,-17)
  }
  if(clip.character==='Kite'){
    shape(c,bright,0,-32,20,-9,0,24,-20,-9)
    shape(c,base,0,-32,0,24,-20,-9)
    track(c,rangeLocal(17).map(i=>[8*Math.sin(phase+i*.42)-Math.sin(phase)*8,24+i*3]),1.3,bright)
  }
  c.restore()
}
const rangeLocal=n=>Array.from({length:n},(_,i)=>i)
function pathPoint(points,u){
  if(!points.length)return [0,0]
  const k=unit(u)*(points.length-1)
  const first=points[Math.floor(k)],last=points[Math.ceil(k)]
  return first.map((v,j)=>((v+(last[j]-v)*(k%1))/(j?8:16)-.5)*(j?460:660))
}
function caption(c,value,paper){
  if(!value)return
  c.save()
  let lines=[]
  for(let size=32;size>=16;size-=2){
    c.font='500 '+size+'px Inter, sans-serif'
    lines=['']
    for(const ch of value){
      if(c.measureText(lines.at(-1)+ch).width>1030)lines.push('')
      lines[lines.length-1]+=ch
    }
    if(lines.length<=3)break
  }
  const block=lines.length*39+26
  const y=680-block
  const width=Math.max(...lines.map(t=>c.measureText(t).width))+50
  c.fillStyle=paper?'#ffeedcde':'#07121fd9'
  c.beginPath();c.roundRect(640-width/2,y,width,block,16);c.fill()
  c.fillStyle=paper?'#202020':'#fff6e8';c.textAlign='center';c.textBaseline='middle'
  lines.forEach((s,i)=>c.fillText(s.trim(),640,y+33+i*39))
  c.restore()
}
export function diagram(c,clip,{row=-1,column=-1,selected=[],guides=true,poster=false}={}){
  const w=clip.width,h=clip.height
  const cell=Math.min(1110/w,625/h),x0=(1280-cell*w)/2,y0=(720-cell*h)/2
  const [dark,light]=theme[clip.color]
  const ink=poster?'#17202c':'#ffdb9d'
  rect(c,0,0,1280,720,poster?'#f2e4ce':'#0d121a')
  for(let j=0;j<h;j++){
    for(let i=0;i<w;i++){
      const x=x0+(i+.5)*cell,y=y0+(j+.5)*cell
      const value=clip.rows[j]?.[i]??'?'
      const lit=j===row&&(column<0||column===i||selected.includes(i))
      if(guides&&lit)rect(c,x-cell*.5,y-cell*.5,cell,cell,'#f6d09b45')
      if(value==='1'){
        if(poster){
          c.save();c.translate(x,y);c.rotate((j+i)%2?Math.PI/2:0)
          c.fillStyle=ink
          c.beginPath();c.moveTo(-.46*cell,-.46*cell);c.lineTo(.46*cell,-.46*cell)
          c.quadraticCurveTo(.46*cell,.46*cell,-.46*cell,.46*cell);c.fill()
          dot(c,0,0,cell*.14,dark)
          c.restore()
        }else{
          dot(c,x,y,cell*.34,dark)
          dot(c,x-cell*.055,y-cell*.085,cell*.14,light)
        }
      }else if(value==='0')dot(c,x,y,cell*.12,poster?'#998572':'#42536a')
      else{
        c.strokeStyle=lit?'#fff':'#435164';c.lineWidth=2.5
        c.beginPath();c.arc(x,y,cell*.26,0,tau);c.stroke()
        if(lit)stroke(c,ink,2,x-cell*.12,y,x+cell*.12,y)
      }
      if(guides&&lit){
        c.strokeStyle='#fff';c.lineWidth=3
        c.strokeRect(x-cell*.46,y-cell*.46,cell*.92,cell*.92)
      }
    }
  }
}
const worldsCache=new Map()
function base(c,kind){
  let image=worldsCache.get(kind)
  if(!image&&typeof document!=='undefined'){
    image=document.createElement('canvas');image.width=1680;image.height=960
    const d=image.getContext('2d');d.translate(200,120)
    backdrop(d,kind)
    if(worldsCache.size>=4)worldsCache.delete(worldsCache.keys().next().value)
    worldsCache.set(kind,image)
  }
  if(image)c.drawImage(image,-200,-120)
  else backdrop(c,kind)
}
export function draw(c,clip,elapsed,options={}){
  const {mode='Movie',highlight=false,guide=false}=options
  c.save()
  c.setTransform(c.canvas.width/1280,0,0,c.canvas.height/720,0,0)
  const beat=Math.max(0,Math.min(clip.height-.0001,elapsed/clip.tempo))
  const current=Math.floor(beat),u=unit(beat/clip.height),local=beat-current
  if(mode!=='Movie'||options.edit){
    diagram(c,clip,{row:current,guides:!!options.edit||mode!=='Poster',poster:!options.edit&&mode==='Poster',...options})
    c.restore();return
  }
  const t=elapsed/1000
  const scale=clip.camera==='Push in'?1+.21*ease(u):clip.camera==='Pull back'?1.21-.21*ease(u):1
  const slide=clip.camera==='Follow left'?155*(u-.5):clip.camera==='Follow right'?155*(.5-u):0
  c.save();c.translate(640+slide,360);c.scale(scale,scale);c.translate(-640,-360)
  base(c,clip.world)
  if(!options.still&&clip.world!=='Paper'&&clip.world!=='Blank'){
    for(let j=0;j<46;j++){
      const x=(j*137+t*(4+j%4))%1360-39,y=(j*541%633)+Math.sin(t+.09*j)*13
      c.globalAlpha=.24+.24*Math.sin(j+2*t)
      dot(c,x,y,1+j%3,theme[clip.color][1])
    }
    c.globalAlpha=1
  }
  const w=clip.width,[dx,dy]=pathPoint(clip.points,u)
  const max=clip.world==='Paper'?498:542
  const strength=clip.movement==='Still'||options.still?1:ease(local*4)
  for(let j=0;j<w;j++){
    const value=clip.rows[current]?.[j]
    const prior=clip.rows[Math.max(0,current-1)]?.[j]
    const weight=(value==='1'?strength:0)+(prior==='1'?1-strength:0)
    const phase=options.still?j:t*1.8+j*1.26
    const fixed=clip.movement==='Still'
    let x=95+(j+.5)*1090/w,y=302+Math.sin(j*.7)*67
    if(!fixed){
      x+=17*Math.sin(phase*.8)
      y+=26*Math.cos(phase*.84)
    }
    if(clip.movement==='Cascade')y=125+((j*67+u*360)%382)
    if(clip.movement==='Lift')y=464-u*320+Math.sin(j*1.77)*42
    if(clip.movement==='Circle'){x=640+328*Math.cos(tau*(j/w+u));y=312+183*Math.sin(tau*(j/w+u))}
    x=Math.max(54,Math.min(1226,x+dx));y=Math.max(54,Math.min(max,y+dy))
    const size=Math.min(1.36,14/w)*(clip.movement==='Pulse'?1+.27*Math.sin(phase):1)
    if(weight>.001){
      if(!fixed)c.save()
      if(!fixed){c.translate(x,y);c.rotate(.105*Math.sin(phase))}
      creature(c,clip,fixed?x:0,fixed?y:0,size*(.75+.25*weight),fixed?j:phase,weight)
      if(!fixed)c.restore()
    }else if(highlight||value==='?'){
      c.lineWidth=2;c.strokeStyle=value==='?'?'#ffcf8a':'#faf3e595'
      c.beginPath();c.arc(x,y,13,0,tau);c.stroke()
    }
    if(guide&&options.column===j)dot(c,x,y,7,'#fff')
  }
  c.restore()
  caption(c,clip.caption,clip.world==='Paper')
  if(clip.cut!=='Cut'&&!options.edit&&!options.still){
    const fade=1-ease(Math.min(elapsed,clip.height*clip.tempo-elapsed)/Math.min(600,clip.tempo*.6))
    if(fade>0){c.globalAlpha=fade;rect(c,0,0,1280,720,clip.cut==='Fade'?'#eccfb0':'#060712')}
  }
  c.restore()
}
export function filmAt(film,ms){
  let start=0
  for(let j=0;j<film.scenes.length;j++){
    const scene=film.scenes[j],length=scene.tempo*scene.height
    if(ms<start+length||j===film.scenes.length-1)return {scene,elapsed:Math.max(0,Math.min(length-1,ms-start)),index:j}
    start+=length
  }
  return null
}
export function milliseconds(film){return film.scenes.reduce((n,s)=>n+s.height*s.tempo,0)}
