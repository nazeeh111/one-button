// User marks are geometry. No remote image data, scripts or animation code
// are embedded in a drawing. The same mark can take three physical forms.
import {clamp,motion} from './domain.js'
import {tint} from './paint.js'

function normalize(points){
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
  const a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys)
  const size=Math.max(b-a,d-c,.005)
  return points.map(([x,y])=>[(2*x-b-a)/size,(2*y-d-c)/size])
}

function jewel(b,c,x,y,r,alpha=1){
  b.glow(x,y,5*r,c.fire,.64*alpha)
  b.group(x,y,0,r,r,()=>{
    b.fill('M 0 -2.25 Q .12 -.16 1.65 0 Q .12 .13 0 2.25 Q -.12 .13 -1.65 0 Q -.12 -.16 0 -2.25',tint(c.moon,alpha))
    b.dot(0,0,.3,'white')
  })
}
function stars(b,c,pts,sec){
  const p=pts.map(([x,y])=>[x*200,y*164])
  const line=b.path(p,false)
  b.line(line,tint(c.dark,.77),9)
  b.line(line,c.fire,3.7)
  b.line(line,c.moon,1.5)
  for(let j=0;j<p.length;j++){
    const [x,y]=p[j],r=Math.max(4,13-p.length*.34)+1.9*Math.sin(sec*2-j)
    b.dot(x,y,r+2,c.dark)
    b.dot(x,y,r,c.rim)
    jewel(b,c,x,y,r)
  }
  const t=(.5-.5*Math.cos(sec*1.17))*(p.length-1)
  const i=Math.min(p.length-2,Math.floor(t))
  const[x,y]=p[i],[u,v]=p[i+1]
  jewel(b,c,x+(u-x)*(t-i),y+(v-y)*(t-i),17)
}

function wings(b,c,pts,sec){
  const {fill,line,group,path,grad,dot,glow}=b
  const angle=sec*5.5,flap=Math.sin(angle)-.11*Math.cos(angle*2)
  const corners=pts.map(([x,y])=>[146+98*x,133*y-6])
  const rim=[[27,-55],...corners,[59,108]]
  glow(0,18,185,c.fire,.24)
  for(const side of [-1,1]){
    group(0,0,.095*side*Math.cos(angle),side*(.71+.27*flap),1,()=>{
      const wing=path([[3,-22],...rim,[5,49]])
      fill(wing,grad(20,-60,166,133,c.rock,c.low,c.top))
      for(let i=0;i<rim.length-1;i++){
        const a=rim[i],z=rim[i+1]
        const tri=path([[6,9],a,z])
        const col=[c.fire,c.rim,c.moon,c.horizon][i%4]
        fill(tri,grad(5,9,...a,tint(c.dark,.83),tint(col,.65),tint(col,.98)))
        line(tri,tint(c.dark,.88),3.3)
        line(path([[10,8],a],false),tint(c.moon,.67),1.4)
        dot(a[0]*.85,a[1]*.85,3.3,c.moon)
      }
      line(wing,c.dark,5)
      line(wing,c.fire,2.4)
      for(const [x,y] of corners)dot(x,y,3.2,c.moon)
      const drift=6*Math.sin(sec*2.55)
      line('M 2 -38 Q 20 -90 44 -91',c.dark,5)
      line('M 2 -38 Q 20 -90 44 -91',c.fire,2.2)
      jewel(b,c,44,-91,5)
      line('M 4 30 Q 25 76 41 '+(126+drift),tint(c.fire,.86),2.5)
      jewel(b,c,41,126+drift,6)
    })
  }
  dot(0,0,13,c.dark,69)
  dot(0,-28,11,c.fire,28)
  dot(0,-49,14,c.dark,14)
  for(let j=0;j<6;j++)dot(0,j*11+2,7-j*.7,j%2?c.rim:c.moon,3)
  for(const x of [-6,6])dot(x,-52,2.5,c.moon)
  jewel(b,c,0,-14,9)
}

function fish(b,c,pts,sec){
  const {fill,path,line,grad,dot,glow}=b
  // Tapered body and paper streamers. The tail follows a travelling wave.
  const wave=(v,offset=0)=>Math.sin(2*Math.PI*v-sec*3.65+offset)*Math.pow(v,1.75)*52
  const rib=(i,side)=>{
    const t=i/24,rad=Math.sin(t*Math.PI)**.7*(73-51*t)+4
    return [158-t*324,wave(t)+side*rad]
  }
  const top=Array.from({length:25},(_,i)=>rib(i,-1))
  const bottom=Array.from({length:25},(_,i)=>rib(i,1))
  const anchor=wave(1)
  for(const side of [-1,1]){
    const edge=pts.map(([x,y])=>[-228+65*x,anchor+side*(58+44*y)+17*Math.sin(sec*3+x)])
    const fin=path([[-120,wave(.86)],...edge,[-154,anchor]])
    fill(fin,grad(-144,anchor,-276,anchor,c.fire,c.horizon,tint(c.rim,.74)))
    line(fin,c.dark,3)
    for(const v of edge)line(path([[-155,anchor],v],false),tint(c.moon,.64),1.45)
  }
  const dorsal=pts.map(([x,y])=>[x*86+2,-66+y*36+5*Math.sin(sec*4+x)])
  const finColor=grad(24,-10,0,-100,c.sea,c.rim,c.fire)
  for(const [i,[x,y]] of dorsal.entries()){
    const [z,w]=dorsal[Math.max(0,i-1)]
    const fin=path([[x*.76-9,-8],[x,y],[z,w],[z*.76+8,-8]])
    fill(fin,finColor)
    line(path([[x*.76,-8],[x,y]],false),tint(c.moon,.78),1.6)
  }
  line(path(dorsal,false),c.dark,3)
  const body=path([...top,...bottom.reverse()])
  fill(body,grad(0,-50,0,54,c.rim,c.rock,c.sea,c.fire,c.moon))
  line(body,c.dark,3)
  line(path(top,false),c.moon,3)
  for(let j=1;j<13;j++){
    const t=j/16
    dot(95-t*260,wave(t+.15),9-j*.35,tint(j%3?c.moon:c.fire,.85),2.7,.16*Math.sin(j))
  }
  for(const side of [-1,1]){
    const offset=side*7+Math.sin(sec*3.7)*14
    fill('M 47 11 Q -6 25 -53 '+(73+offset)+' Q 36 69 47 11',tint(c.fire,.78))
  }
  dot(112,-14,12,c.moon)
  dot(114,-14,8,c.dark)
  dot(117,-17,2.7,'white')
  glow(115,-16,47,c.fire,.26)
  line('M 128 23 Q 155 45 188 16',c.fire,1.7)
  for(let j=0;j<4;j++){
    const u=(sec*.53+j/4)%1
    jewel(b,c,-252-u*78,anchor-96*u+24*Math.cos(u*6),6-3*u,1-u)
  }
}

export function figure(b,c,clip,t,card=false){
  if(!clip.ink)return
  const sec=clip.seconds*t,[u,v]=motion(clip,t)
  const size={Distant:.35,Small:.57,Medium:.8,Large:1,Immense:1.4}[clip.size]
  const companion=!card&&clip.actor!=='None'
  const scale=card?.44:companion?.5*size:size
  const x=card?800+(u-.5)*390:companion?clamp(1600*u+(u>.5?-1:1)*326*size,148,1452):u*1600
  const y=card?143:companion?clamp(v*900-102*size,106,715):v*900
  const draw={'Star map':stars,Wings:wings,'Ribbon fish':fish}[clip.ink.style]
  const facing=!card&&clip.action==='Cross left'?-1:1
  b.group(x,y+6.5*Math.sin(sec*2.3),.055*Math.sin(sec*1.7),scale*facing,scale,()=>{
    draw(b,c,normalize(clip.ink.points),sec)
  })
}
