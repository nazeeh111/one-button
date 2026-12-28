import { rng, mix, clamp } from './domain.js'

// Ink, sky, lower sky, horizon, disc, glints, water, rock, dark, rim.
const palettes = {
  'Blue hour':'081833 103758 347893 f9b574 fff2c0 ffb65c 124962 15354a 071727 77c9d3',
  Ember:'231735 692641 cd5343 ffb657 fff2b4 ff833d 863545 47213a 190f28 ffa77c',
  Glacier:'0e233e 305b80 80b2c3 f0ddc3 fffde1 d5f7fc 226078 193a56 09182c ade8ed',
  Rose:'201939 523369 b95c89 ffa38d fff0c8 ff866d 502e63 332548 161029 f7acb7',
  Jade:'041e2b 0c4a52 2e8d88 ebd68b fffacd ffd66e 116066 0a3f4a 031b26 87e6b9',
  Ink:'0b0c12 292935 70717a ded8c5 ffffee eae0c6 393a43 252636 090b11 c6c6cd',
  Gold:'45253a 9b4642 e58946 ffcf76 fff6d0 ffda82 a34e37 542c37 21132b ffc585',
  Midnight:'030b20 0d193f 25386b 745d92 fff1d8 93deeb 12214f 101d3b 040b1c 619ddd'
}
export const colors = name => {
  const [top,sky,low,horizon,moon,fire,sea,rock,dark,rim]=palettes[name].split(' ').map(s=>'#'+s)
  return {top,sky,low,horizon,moon,fire,sea,rock,dark,rim}
}
export function tint(hex,a) {
  return hex.slice(0,7)+Math.round(clamp(a)*255).toString(16).padStart(2,'0')
}

export function brush(ctx) {
  function fill(path,c) {
    ctx.fillStyle=c
    if (typeof path==='string') ctx.fill(new Path2D(path))
    else ctx.fill(path)
  }
  function line(path,c,w=1) {
    ctx.strokeStyle=c
    ctx.lineWidth=w
    if(typeof path==='string') ctx.stroke(new Path2D(path))
    else ctx.stroke(path)
  }
  function dot(x,y,r,c,h=r,rot=0) {
    if(r<=0||h<=0)return
    ctx.beginPath()
    ctx.ellipse(x,y,r,h,rot,0,Math.PI*2)
    ctx.fillStyle=c
    ctx.fill()
  }
  function box(x,y,w,h,c) {
    ctx.fillStyle=c
    ctx.fillRect(x,y,w,h)
  }
  function grad(x,y,u,v,...stops) {
    const g=ctx.createLinearGradient(x,y,u,v)
    stops.forEach((stop,i)=>typeof stop==='string'?g.addColorStop(i/(stops.length-1),stop):g.addColorStop(...stop))
    return g
  }
  function glow(x,y,r,c,alpha=.65) {
    const g=ctx.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,tint(c,alpha))
    g.addColorStop(.32,tint(c,alpha*.44))
    g.addColorStop(1,tint(c,0))
    box(x-r,y-r,r*2,r*2,g)
  }
  function group(x,y,angle,sx,sy,fn) {
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(angle)
    ctx.scale(sx,sy)
    fn()
    ctx.restore()
  }
  function path(points,close=true) {
    const p=new Path2D()
    points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y))
    if(close)p.closePath()
    return p
  }
  return {ctx,fill,line,box,dot,glow,grad,group,path}
}

function clouds(b,c,rand,orbital) {
  const {dot,fill,line,ctx,path,grad}=b
  // Long striated clouds with a sunward lit edge.
  for(let i=0;i<(orbital?6:23);i++) {
    const x=rand()*1920-160, y=100+Math.pow(rand(),.55)*480
    const len=65+rand()*330, high=len*(.015+rand()*.07)
    const d=rand()*6, fade=.08+rand()*.21
    const points=[]
    for(let j=0;j<=40;j++){
      const t=j/40, h=high*Math.sin(t*Math.PI)*(.6+.18*Math.sin(d+t*14)+rand()*.23)
      points.push([x+t*len,y-h+(1-t)*high*.3])
    }
    points.push([x+len*.8,y+1],[x+len*.3,y+high*.2])
    fill(path(points),grad(x,y,x+len,y,tint(c.fire,0),tint(y>340?c.moon:c.rim,fade),tint(c.horizon,.02)))
    line(path([[x,y+high*.31],[x+len*.55,y+high*.15],[x+len,y]],false),tint(c.moon,.2),1.2)
    for(let j=0;j<9;j++)dot(x+len*rand(),y+(rand()-.2)*high,len*rand()*.4,tint(c.horizon,.085),rand()*1.3+.4,-.025)
  }
}
function disk(b,c,x,y,r,rand,orbital) {
  const {ctx,dot,fill,line,grad,glow,box,group}=b
  glow(x,y,r*2.28,c.fire,.57)
  glow(x,y,r*1.24,c.moon,.6)
  dot(x,y,r,grad(x,y-r,x,y+r,c.moon,[.64,c.moon],c.fire))
  ctx.save()
  ctx.beginPath()
  ctx.arc(x,y,r,0,Math.PI*2)
  ctx.clip()
  for(let i=0;i<270;i++) {
    const u=x+(rand()-.5)*r*2, v=y+(rand()-.5)*r*2
    const s=rand()**3*r*.28
    dot(u,v,s,tint(c.fire,.025+rand()*.047),s*(.47+rand()*.5))
  }
  for(let i=0;i<440;i++) {
    const u=x+(rand()-.5)*r*2, v=y+(rand()-.5)*r*2
    dot(u,v,rand()*r*.15,tint(c.moon,rand()*.3),.3+rand()*1.6)
  }
  if(orbital) {
    for(let i=0;i<10;i++)
      box(x-r,y+(rand()-.5)*r*2,2*r,3+rand()*24,tint(c.horizon,.35))
  }
  ctx.restore()
  for(const k of [1.036,1.06,1.28]) {
    ctx.beginPath()
    ctx.arc(x,y,r*k,0,Math.PI*2)
    ctx.strokeStyle=tint(c.moon,k===1.06?.23:.14)
    ctx.lineWidth=k===1.036?2:.8
    ctx.stroke()
  }
  if(orbital)group(x,y,-.26,1,1,()=>{
    for(let i=0;i<22;i++){
      const w=r*(1.42+rand()*.45)
      line('M-'+w+' 0 A'+w+' '+w*.11+' 0 0 0 '+w+' 0',tint(c.fire,.36),1+rand()*3)
    }
  })
}

function cliffs(b,c,rand,high,offset,depth) {
  const {fill,path,line,grad}=b
  let v=0
  const ridge=[]
  const floor=663
  for(let i=-20;i<1660;i+=7) {
    v=v*.72+rand()-.5
    const distance=Math.abs(i-991)/960
    const wave=(Math.sin(i*.012+offset)*.29+Math.sin(i*.037+offset)*.12+v*.19)
    ridge.push([i,floor-(.16+distance**1.4+wave)*high])
  }
  const color=depth===0?c.low:depth===1?c.sky:c.rock
  fill(path([...ridge,[1680,710],[-40,710]]),grad(0,floor-high,0,690,tint(color,.93),tint(color,.4)))
  for(let j=1;j<ridge.length;j++) {
    const [x,y]=ridge[j], [u,v]=ridge[j-1]
    if((x<990&&v<y)||(x>=990&&v>y)) {
      const dir=x>990?-1:1
      fill(path([[x,y],[u,v],[x+dir*rand()*47,y+(floor-y)*rand()*.78]]),tint(c.horizon,rand()*.18))
    }
  }
  line(path(ridge,false),tint(c.horizon,.25),1.4)
}
function stars(b,c,rand,deep) {
  const {dot,line,glow}=b
  for(let i=0;i<(deep?1600:690);i++){
    const x=rand()*1600, y=rand()*(deep?910:495)
    const s=.28+rand()**6*1.7
    const a=rand()*.75*(deep?1:1-y/560)
    dot(x,y,s,tint(i%6?c.moon:c.rim,a))
    if(s>1.89&&i%4===0) {
      glow(x,y,18,c.moon,a*.6)
      line('M'+(x-4)+' '+y+'h8m-4 -6v12',tint(c.moon,.8),1.2)
    }
  }
}
function pine(b,x,y,h,w,color,rand) {
  const pts=[[x,y-h]]
  for(const side of [1,-1]){
    for(let j=0;j<22;j++) {
      const t=(side===1?j+1:22-j)/22
      pts.push([x+side*w*(.09+.91*t)*(j%2?.93+rand()*.26:.35+rand()*.33),y-h+t*h*.98+(rand()-.5)*h*.06])
    }
    if(side===1)pts.push([x,y])
  }
  b.fill(b.path(pts),color)
  b.box(x-h*.009,y-h,h*.018,h*1.12,color)
}
function skyline(b,c,rand) {
  const {fill,box,grad,line,dot,glow}=b
  for(let d=0;d<3;d++){
    let x=-60
    while(x<1650){
      const w=18+rand()*65, h=(55+rand()*285)*(Math.abs(x-910)/1160+.19)*(1-d*.19)
      const y=662-h
      const ink=[c.low,c.sky,c.rock][d]
      box(x,y,w,h+4,ink)
      box(x+w*.83,y,w*.17,h+4,tint(c.fire,.18))
      box(x+5,y-8,w*.52,9,ink)
      if(rand()<.4) {
        const tall=20+rand()*100
        line('M'+(x+w/2)+' '+y+'v-'+tall,ink,2)
        dot(x+w/2,y-tall,2,c.fire)
      }
      for(let a=x+6;a<x+w*.83;a+=8)
        for(let v=y+9;v<649;v+=11)
          if(rand()<.34)box(a,v,rand()*3+1,5,tint(rand()>.18?c.moon:c.rim,rand()*.86))
      x+=w+rand()*12
    }
  }
  for(const x of [145,1410]) {
    line('M'+x+' 650v-270',c.rock,8)
    line('M'+x+' 385l-21 165h42z',c.rock,3)
    for(let i=0;i<6;i++) box(x-12+i,400+i*16,24-i*2,3,c.fire)
    glow(x,380,19,c.fire)
  }
}
function woods(b,c,rand) {
  for(let d=0;d<4;d++){
    const color=[c.low,c.sky,c.rock,c.dark][d]
    for(let i=0;i<53;i++){
      const x=rand()*1700-50
      const h=(.11+(Math.abs(x-915)/850)**2)*(.24+rand()*.86)*(525-60*d)
      pine(b,x,665,h,h*(.12+rand()*.1),tint(color,.87),rand)
    }
  }
}
function viaduct(b,c) {
  const {box,fill,line,group,dot}=b
  box(-2,499,1604,24,c.rock)
  box(-2,496,1604,3,c.fire)
  for(let x=-5;x<1670;x+=170)group(x,518,0,1,1,()=>{
    fill('M0 0H170V171H155V99C155 -9 15 -9 15 99V171H0Z',c.rock)
    line('M158 148V97C158 -10 12 -10 12 97V148',tint(c.horizon,.5),3)
    box(2,14,7,156,tint(c.sky,.8))
    box(0,-54,3,40,c.dark)
    dot(1,-54,3,c.fire)
  })
  line('M-2 470H1602',c.dark,1.8)
}
function sand(b,c,rand) {
  const {fill,path,line,grad}=b
  for(let j=0;j<6;j++){
    const p=[]
    for(let x=-10;x<=1620;x+=10) {
      const y=543+j*63+53*Math.sin(x*.0047+j*4.2)+22*Math.sin(x*.009+j*3.6)
      p.push([x,y])
    }
    fill(path([...p,[1650,950],[-20,950]]),grad(0,535+j*63,0,700+j*63,j<3?c.horizon:c.sky,j<3?c.sky:c.dark))
    line(path(p,false),tint(c.moon,.58),3)
    for(let k=0;k<190;k++){
      const [x,y]=p[Math.floor(rand()*p.length)]
      b.dot(x,y+rand()*96,rand()*9,tint(c.moon,.16),.8,-.1)
    }
  }
}
function oceanFloor(b,c,rand) {
  const {fill,grad,box,glow,path,line,dot}=b
  box(-20,-20,1640,950,grad(0,0,0,900,c.rim,[.14,c.low],[.55,c.sky],c.dark))
  glow(765,-60,620,c.moon,.7)
  for(let i=0;i<30;i++){
    const x=rand()*1700
    fill(path([[x,0],[x+rand()*104,0],[x+(x-800)*.58+125,875],[x+(x-800)*.58,870]]),
      grad(0,0,0,770,tint(c.moon,rand()*.2),tint(c.moon,0)))
  }
  for(let i=0;i<170;i++)dot(rand()*1600,rand()*55,rand()*100,tint(c.moon,.2),rand()*4)
  for(let d=0;d<3;d++){
    const pts=[]
    for(let x=-30;x<=1680;x+=20)pts.push([x,821+d*73-340*(Math.abs(x-790)/850)**2-55*Math.sin(x*.008+d*6.8)-rand()*31])
    const ink=[c.sky,c.rock,c.dark][d]
    fill(path([...pts,[1680,960],[-80,960]]),ink)
    for(let n=0;n<70;n++){
      const [x,y]=pts[Math.floor(rand()*pts.length)]
      const h=35+rand()*150
      line('M'+x+' '+(y+18)+'q-24 -45 1 -76t-6 -'+h,tint(ink,.9),2+rand()*10)
    }
  }
}
export function backdrop(b,clip) {
  const c=colors(clip.palette), rand=rng(8851)
  const {box,grad,glow}=b
  const world=clip.place
  if(world==='Deep sea') { oceanFloor(b,c,rand);return }
  const orbital=world==='Orbit'
  box(-20,-20,1640,960,grad(0,0,0,orbital?980:668,c.top,[.32,c.sky],[.68,c.low],orbital?c.top:c.horizon))
  stars(b,c,rand,orbital)
  if(orbital) {
    for(let i=0;i<28;i++){
      const x=rand()*1750
      glow(x,920-x*.55+rand()*155-65,45+rand()*175,i%2?c.rim:c.fire,.08)
    }
    disk(b,c,1070,420,281,rand,true)
    return
  }
  const x=world==='Beacon'?1008:world==='Dunes'?735:world==='Forest'?825:900
  const y=world==='Beacon'?351:world==='Dunes'?431:391
  const radius=world==='Beacon'?238:world==='City'?190:world==='Forest'?156:207
  disk(b,c,x,y,radius,rand,false)
  clouds(b,c,rand,false)
  if(world==='Dunes') {sand(b,c,rand); return}
  cliffs(b,c,rand,world==='Fjords'?400:205,3.7,0)
  cliffs(b,c,rand,world==='Fjords'?322:170,1.6,1)
  if(world==='City')skyline(b,c,rand)
  if(world==='Forest')woods(b,c,rand)
  if(world==='Viaduct')viaduct(b,c)
  if(world==='Beacon'||world==='Fjords')cliffs(b,c,rand,world==='Fjords'?210:98,5,2)
  const horizon=652
  box(-20,horizon,1640,300,grad(0,horizon,0,918,c.low,[.25,c.sea],c.dark))
  glow(x,horizon,390,c.horizon,.36)
  for(let i=0;i<1650;i++){
    const u=rand()*1610,v=rand()**1.7
    const lit=Math.max(0,1-Math.abs(u-x)/(110+v*285))
    b.dot(u,horizon+v*256,rand()*(18+v*50),lit>rand()?tint(c.fire,rand()*.73):tint(i%2?c.dark:c.rim,rand()*.29),.48+rand()*v*2.3)
  }
  box(0,horizon,1600,2,tint(c.moon,.58))
}

export function waves(b,c,t,clip) {
  const {dot,path,line,fill,box,group,glow}=b
  const rand=rng(5255)
  if(['Deep sea','Dunes','Orbit'].includes(clip.place))return
  const center=clip.place==='Beacon'?1008:clip.place==='Forest'?825:900
  for(let i=0;i<315;i++){
    const s=rand(), y=s*s*237
    const a=rand()*6.28+t*(1.2+rand()*3), k=.5+.5*Math.sin(a)
    const x=center+(rand()-.5)*(175+y*1.9)+Math.sin(a)*9
    dot(x,654+y+s*4*k,1+rand()*(8+y*.07)*k,tint(i%2?c.moon:c.fire,.2+k*.65),.72+rand()*(s+1)*1.3)
  }
  for(let j=0;j<5;j++){
    const pts=[]
    const y=742+j*38
    for(let i=0;i<=1640;i+=10)pts.push([i,y+(5+j*2)*Math.sin(i*.013+j*1.6+t*1.2)+2*Math.cos(i*.025-t*2)])
    line(path(pts,false),tint(c.rim,.11),1.8)
    for(let k=0;k<31;k++){
      const start=Math.floor(rand()*155)
      line(path(pts.slice(start,start+Math.floor(rand()*8)+3),false),tint(c.rim,rand()*.33),rand()*2.6+.7)
    }
  }
  if(clip.place==='Viaduct'){
    group((t*.075%1)*2210-520,495,0,1,1,()=>{
      box(0,-23,430,23,c.dark)
      fill('M429 -23Q460 -20 473 0H429Z',c.dark)
      for(let i=0;i<25;i++)box(i*17+6,-18,10,9,c.moon)
      glow(464,-4,37,c.fire);dot(464,-4,3,c.moon)
    })
  }
}
export function trees(b,c) {
  const rand=rng(3425)
  for(let j=0;j<16;j++) {
    const x=j<9?rand()*355:1600-rand()*246
    const h=220+rand()*710
    pine(b,x,892,h,h*.16,c.dark,rand)
  }
  b.fill('M0 715L300 828L631 897L1070 893L1403 812L1630 725V930H0Z',c.dark)
}
