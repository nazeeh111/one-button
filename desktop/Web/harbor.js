// The lighthouse, boat, mountains and every reflection are drawn for this
// instrument. Anchors live in picture coordinates at every aspect ratio.
export const anchors=[[.741,.227],[.167,.295],[.401,.635],[.855,.585],[.621,.808]]

export function drawHarbor(canvas,lights,stars,w,h,pixelRatio=1,whale=true) {
  const c=canvas.getContext('2d')
  const dpr=Math.min(3,pixelRatio)
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  c.scale(dpr,dpr)
  const s=Math.min(w/1180,h/444)
  const horizon=h*.633
  const ink='#081328',near='#0d1e35',copper='#df7459',gold='#ffbf6c',cream='#fff2cb'
  let seed=901
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const rect=(x,y,width,height,fill)=>{c.fillStyle=fill;c.fillRect(x,y,width,height)}
  function disk(x,y,r,fill){
    c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=fill;c.fill()
  }
  function poly(fill,...points){
    c.fillStyle=fill;c.beginPath();c.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    c.closePath();c.fill()
  }
  function line(color,width,...points){
    c.beginPath();c.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  function paint(y0,y1,pairs) {
    const gradient=c.createLinearGradient(0,y0,0,y1)
    for(const [where,color] of pairs)gradient.addColorStop(where,color)
    return gradient
  }
  function light(x,y,r,fill){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,fill);g.addColorStop(1,'rgba(255,173,91,0)')
    rect(x-r,y-r,2*r,2*r,g)
  }
  function reflect(x,top,width,depth,opacity){
    c.save()
    for(let j=0;j<85;j++){
      const n=rand(),y=top+n*depth
      const widthNow=width*(.25+.75*n)
      const left=x+widthNow*(rand()-.5)
      c.globalAlpha=(1-n*.65)*opacity*rand()
      rect(left,y,(rand()-.48)*widthNow,Math.max(.55,s*(1+rand()*1.3)),rand()>.4?gold:cream)
    }
    c.restore()
  }
  const pos=a=>[anchors[a][0]*w,anchors[a][1]*h]
  const [mx,my]=pos(0),[lx,ly]=pos(1),[bx,by]=pos(2),[cx,cy]=pos(3),[ux,uy]=pos(4)
  rect(0,0,w,h,paint(0,horizon,[[0,'#081937'],[.41,'#284b76'],[.68,'#8b788d'],[.9,'#e89b82'],[1,'#ffc57e']]))
  for(let i=0;i<280;i++){
    const x=rand()*w,y=rand()*h*.51,r=Math.max(.36,(rand()**4*1.45+.26)*s)
    c.globalAlpha=(.33+.67*rand())*(1-y/h)
    disk(x,y,r,'#fff5d9')
    if(r>1.2){rect(x-3*r,y-.35,6*r,.7,cream);rect(x-.35,y-3*r,.7,6*r,cream)}
  }
  c.globalAlpha=1
  for(let i=0;i<28;i++){
    const y=(.30+rand()*.3)*h,x=rand()*w
    const dx=w*(.01+rand()*.16)
    const dy=h*rand()*.018
    poly('#ffc5a521',x-dx,y,x-dx*.1,y-dy,x+dx,y-dy*.5,x+dx*.27,y+dy*.22)
  }
  const moonR=Math.min(w*.084,h*.14)
  if(lights[0])light(mx,my,moonR*2.8,'#ffe4a6a6')
  disk(mx,my,moonR,lights[0]?cream:'#98abc8')
  if(!lights[0])disk(mx+moonR*.26,my-moonR*.17,moonR*.82,'#334b6f')
  for(let level=0;level<4;level++){
    const colors=['#82748b','#575b7c','#324667','#192f4c']
    const interval=w/18
    let previous=h*(.47+level*.041)
    for(let i=-1;i<=18;i++){
      const x=interval*i
      const next=h*(.463+level*.043+Math.sin(i*.97+level*4.8)*.052+Math.cos(i*.53-2.2)*.025+(rand()-.5)*.067)
      let px=x,py=previous
      for(let k=1;k<=13;k++){
        const tx=x+interval*k/13,ty=previous+(next-previous)*(k/13)+(rand()-.5)*h*.022
        poly(colors[level],px-1,horizon+4,px-1,py,tx,ty,tx,horizon+4)
        px=tx;py=ty
      }
      previous=next
    }
  }
  // A few far windows give scale to the water.
  for(let j=0;j<88;j++){
    rect(rand()*w,horizon-rand()*h*.036,Math.max(1,s*2.3),Math.max(.7,s),rand()>.34?'#fcba8577':'#ffd598')
  }
  rect(0,horizon,w,h-horizon,paint(horizon,h,[[0,'#5b758e'],[.4,'#25476a'],[1,'#091e37']]))
  for(let j=0;j<780;j++) {
    const x=rand()*w,t=rand(),n=s*(5+43*t)*rand()
    const y=horizon+t*(h-horizon)
    c.globalAlpha=.07+rand()*.26
    poly(rand()>.68?'#aeccd8':'#041d3d',x,y,x+n,y,x+n*.4,y+s*(.9+t*1.9))
  }
  c.globalAlpha=1
  reflect(mx,horizon,w*.09,h-horizon,lights[0]?.8:.18)
  reflect(w*.32,horizon,w*.18,(h-horizon)*.7,.32)
  function fir(x,y,height,tint){
    rect(x-height*.025,y-height,height*.05,height,tint)
    for(let k=0;k<6;k++) {
      const m=height*(.10+k*.03),f=y-height*(1-k*.135)
      poly(tint,x,f-height*.09,x+m,f+height*.26,x,f+height*.19,x-m,f+height*.26)
    }
  }
  const ridge=h*.675
  for(let k=0;k<4;k++){
    const y=ridge+k*h*.038
    const right=w*(.31-k*.033),top=y-h*.118
    poly(['#132c43','#101e37','#0b172e',ink][k],0,h,0,top, .072*w,top-h*.055,
         .208*w-k*9*s,top+.005*h, .242*w,top+.034*h, right,y, .19*w,y+10*s,.16*w,h)
  }
  for(let j=0;j<31;j++){
    const x=rand()*.142*w
    fir(x,h*.58-(1-x/(.142*w))*.065*h, (.036+rand()*.18)*h,rand()>.5?ink:'#102039')
  }
  poly(ink,0,h*.564,.14*w,.564*h,.20*w,.60*h,.236*w,.648*h,.274*w,.672*h,.306*w,.686*h,
       .205*w,.725*h,.146*w,.791*h,0,.886*h)
  for(let i=0;i<12;i++){
    const x=rand()*.218*w,y=h*(.667+rand()*.085)
    poly('#344365',x,y,x+s*18,y-s*7,x+s*57,y-2*s,x+s*10,y+1*s)
  }
  for(let i=0;i<19;i++) {
    const x=rand()*.132*w
    fir(x,h*.61+rand()*.06*h,(.028+rand()*.118)*h,ink)
  }
  // One round lantern room with a railing, gallery and alternating faces.
  if(lights[1]){
    const endX=w*.88
    const beam=c.createLinearGradient(lx,ly,endX,ly)
    beam.addColorStop(0,'#ffedc16e');beam.addColorStop(.55,'#ffeebd3d');beam.addColorStop(1,'#ffeebd00')
    poly(beam,lx,ly-6*s,endX,ly-24*s,endX,ly+81*s,lx,ly+6*s)
    poly(beam,lx,ly,endX,ly-1*s,endX,ly+51*s)
    light(lx,ly,88*s,'#ffcb8380')
  }
  c.save();c.translate(lx,ly)
  const high=.316*h
  poly('#d9d3be',-16*s,19*s,16*s,19*s,26*s,high,-27*s,high)
  poly('#7b818a',-16*s,20*s,-6*s,20*s,-11*s,high,-27*s,high)
  poly(copper,-19*s,high*.43,19*s,high*.43,22*s,high*.65,-22*s,high*.65)
  poly('#9e4d4d',-19*s,high*.43,-7*s,high*.43,-9*s,high*.65,-22*s,high*.65)
  rect(-23*s,15*s,46*s,7*s,ink)
  for(let i=0;i<3;i++){
    rect(5*s,high*(.29+i*.209),5*s,9*s,ink)
    if(lights[1])rect(6*s,high*(.29+i*.209)+s,3*s,7*s,cream)
  }
  rect(-6*s,high-23*s,12*s,23*s,ink)
  c.scale(s,s)
  rect(-27,12,54,5,ink)
  rect(-15,-13,30,26,near)
  rect(-12,-11,24,22,lights[1]?cream:'#6c778e')
  for(let i=-2;i<=2;i++)rect(i*6-1,-11,2,22,'#323446')
  for(let i=-4;i<=4;i++)rect(i*6-1,2,1.7,11,ink)
  rect(-27,1,54,2,ink)
  poly(ink,-22,-12,-16,-16,-13,-21,0,-29,13,-21,16,-16,22,-12)
  line(ink,2,0,-24,0,-44)
  disk(0,-44,2.8,ink)
  if(lights[1]){light(0,0,37,'#ffbd6cde');disk(0,0,5,cream)}
  c.restore()
  // A cottage and its pier.
  for(let i=0;i<22;i++){
    const x=w*(.81+rand()*.23)
    fir(x,cy+h*.086,h*(.04+rand()*.18),near)
  }
  poly(ink,.734*w,h*.687,.785*w,h*.629,.928*w,.585*h,w,.55*h,w,.88*h,.966*w,.828*h,.847*w,.749*h,.863*w,.725*h)
  for(let j=0;j<8;j++){
    rect(cx+(j*19-91)*s,cy+30*s,4*s,34*s,ink)
    rect(cx+(j*19-91)*s,cy+64*s,4*s,7*s,'#09172966')
  }
  rect(cx-99*s,cy+31*s,180*s,7*s,ink)
  if(lights[3])reflect(cx,cy+62*s,84*s,Math.max(24,h*.25),.78)
  c.save();c.translate(cx,cy);c.scale(s,s)
  rect(-37,-12,76,43,'#1d2942')
  rect(11,-10,29,41,'#3e4152')
  rect(23,-38,8,21,ink)
  poly(ink,-47,-10,-25,-30,22,-30,47,-10,31,-10,22,-19,11,-10)
  for(let n=-1;n<=1;n++) {
    const x=16*n
    rect(x-5,-4,10,16,lights[3]?cream:'#677690')
    rect(x-.7,-4,1.4,16,near)
    rect(x-5,2,10,1.5,near)
  }
  if(lights[3])light(0,3,68,'#ffb449a3')
  c.restore()
  // Fishing vessel and a solitary navigation buoy.
  if(lights[2])reflect(bx,by+38*s,90*s,91*s,.86)
  c.save();c.translate(bx,by);c.scale(s,s)
  line(ink,2,-26,12,-26,-63,-34,-63)
  poly(copper,-26,-62,-4,-56,-26,-51)
  line(ink,1,-61,9,-26,-55,49,14)
  rect(-21,-10,49,26,ink)
  rect(-25,-11,57,4,copper)
  rect(-17,-6,40,12,lights[2]?cream:'#748399')
  for(let i=0;i<4;i++)rect(i*11-9,-7,1.8,14,ink)
  poly(ink,-74,7,-42,14,69,9,55,35,-43,35)
  poly('#af5143',-58,21,62,19,60,24,-52,26)
  rect(-53,35,112,2,'#84a6b9')
  if(lights[2])light(0,0,40,'#ffbd6cd4')
  c.restore()
  if(lights[4])reflect(ux,uy+30*s,52*s,70*s,.9)
  c.save();c.translate(ux,uy);c.scale(s,s)
  poly(ink,-3,-5,3,-5,9,19,-9,19)
  poly(copper,-16,18,16,18,11,29,-11,29)
  rect(-18,27,36,4,ink)
  if(lights[4])light(0,0,41,'#ffc574cb')
  disk(0,0,5,lights[4]?cream:copper)
  c.restore()
  // Ink silhouettes reflected at the near edge.
  poly('#061427',0,h*.77,w*.072,h*.813,w*.122,h*.83,w*.19,h*.91,w*.25,h*.918,w*.355,h,0,h)
  poly('#061427',w,h*.816,w*.942,h*.837,w*.906,h*.892,w*.864,h*.907,w*.789,h,w,h)
  for(const [a,y] of [[.36,.24],[.39,.209],[.4,.268],[.46,.126],[.32,.329]]){
    const x=a*w,b=y*h
    c.beginPath();c.moveTo(x-10*s,b-3*s);c.quadraticCurveTo(x-3*s,b-3*s,x,b)
    c.quadraticCurveTo(x+4*s,b-5*s,x+10*s,b-6*s)
    c.lineWidth=Math.max(.85,1.5*s);c.strokeStyle=ink;c.stroke()
  }
  if(whale&&lights.every(Boolean)){
    c.save();c.translate(w*.555,h*.32);c.scale(s,s)
    c.fillStyle=near;c.beginPath()
    c.moveTo(-84,-6);c.bezierCurveTo(-64,-54,28,-10,74,-17)
    c.bezierCurveTo(78,-28,94,-41,113,-36)
    c.bezierCurveTo(105,-29,101,-20,83,-14)
    c.bezierCurveTo(105,-14,110,2,111,11)
    c.bezierCurveTo(85,6,80,-8,72,-9)
    c.bezierCurveTo(45,-6,5,41,-64,20)
    c.bezierCurveTo(-86,14,-90,3,-84,-6);c.fill()
    poly(near,-14,5,23,41,31,38,14,8)
    disk(-54,-1,2,cream)
    line('#fea85e',1.6,-80,10,-62,12,-44,10)
    for(let i=1;i<=16;i++)disk(-42+Math.cos(i)*i,-34-i*1.3,1.6,cream)
    c.restore()
  }
  for(const star of stars){
    const x=star.x*w,y=star.y*h,r=Math.max(3,5*s)
    light(x,y,5*r,'#ffbc6dd9')
    poly(cream,x-r*1.8,y,x-r*.37,y-r*.43,x,y-r*2,x+r*.37,y-r*.43,x+r*1.8,y,x+r*.37,y+r*.43,x,y+r*2,x-r*.37,y+r*.43)
  }
}
