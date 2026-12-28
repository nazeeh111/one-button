import { tint } from './paint.js'
import { rng, motion } from './domain.js'

function whale(b,c,t) {
  const {fill,line,grad,dot,group,ctx,glow,path}=b
  const rand=rng(5530)
  const rise=Math.sin(t*1.55)*41, tail=-82+rise
  const spine='M-334 '+tail+' C-269 '+(tail+39)+' -200 6 -86 -50 Q-103 -88 -58 -71 C123 -126 233 -110 316 -54 Q388 -9 354 20 C329 49 182 101 69 84 Q-43 75 -151 10 C-221 -30 -266 '+(tail+91)+' -346 '+(tail+13)+' Z'
  // Far flipper, tail joint and paired flukes flex on different beats.
  group(88,36,Math.sin(t*1.4)*.14,1,1,()=>{
    fill('M-58 -30Q70 23 104 115Q112 147 50 95L-74 7Z',c.rock)
    line('M105 114Q62 27 5 9',c.rim,2)
  })
  group(-326,tail+9,.22+Math.cos(t*1.55)*.21,1,1,()=>{
    fill('M28 9Q-31 27 -117 -19Q-143 -33 -144 -60Q-55 -37 -18 -30Q-59 -91 -26 -144Q-1 -121 2 -87Q15 -51 10 -16Z',grad(-78,-129,0,34,c.rim,[.32,c.rock],c.dark))
    line('M-144 -60Q-55 -37 -18 -30M-27 -143Q-1 -121 2 -87Q15 -51 10 -16',c.rim,2.5)
    for(let i=0;i<9;i++){
      const y=i*4
      line('M-9 2Q-66 '+(y-14)+' -'+(100+i*4)+' '+(y-50),tint(c.rim,.17),1.6)
    }
  })
  fill(spine,grad(0,-115,22,90,c.rim,[.14,c.low],[.35,c.rock],[.63,c.dark],c.sky))
  ctx.save()
  ctx.clip(new Path2D(spine))
  fill(spine,grad(-312,0,-153,0,c.rock,tint(c.rock,0)))
  // Ventral pleats turn toward the jaw. Each is drawn in body coordinates.
  fill('M-149 0Q-40 47 63 50Q89 48 105 28Q207 7 256 20Q322 23 364 -8L401 2L357 137H-150Z',grad(138,21,179,100,c.sky,[.39,c.rim],c.moon))
  for(let i=0;i<16;i++){
    line('M'+(-28+i*8)+' 99 C'+(141+i*8)+' '+(90+i*2)+' '+(261+i*4)+' '+(57+i)+' 366 '+(-6+i*3),tint(c.dark,.56),2)
  }
  line('M-110 -49Q133 -149 243 -83T360 -31',tint(c.rim,.46),7)
  for(let i=0;i<27;i++) {
    const u=rand()*577-230, v=rand()*94-91
    line('M'+u+' '+v+'q'+(rand()*71)+' -21 '+(rand()*151+95)+' -17',tint(c.rim,.13),rand()*3)
  }
  for(let i=0;i<370;i++) {
    const x=rand()*720-359, y=rand()*162-137
    dot(x,y,rand()**3*2.8+.35,tint(i%4?c.moon:c.rim,rand()*.46),.5+rand()*1.2,-.4)
  }
  ctx.restore()
  line('M-335 '+tail+'C-269 '+(tail+39)+' -200 6 -86 -50 Q-103 -88 -58 -71 C123 -126 233 -110 316 -54 Q388 -9 354 20',tint(c.moon,.86),2.8)
  fill('M-350 '+(tail+9)+'q12 -9 20 -8l24 23q-24 -6 -44 -15',c.rock)
  line('M171 23Q194 4 253 17Q330 26 368 -7',c.dark,4)
  line('M166 32Q199 11 242 19Q321 38 365 1',tint(c.moon,.8),1.8)
  for(let j=0;j<17;j++) {
    const x=256+rand()*82
    dot(x,-32-(x-271)*.32+rand()*24,rand()*3+.8,tint(c.rim,.33))
  }
  dot(141,11,17,c.dark,7,-.31)
  line('M118 8Q133 -6 160 5',c.rim,1.6)
  dot(142,10,5.6,c.fire)
  dot(143,10,3.4,c.dark)
  dot(144,8,1.4,c.moon)
  glow(142,10,14,c.fire,.33)
  group(31,37,-.13+.28*Math.sin(t*1.37),1,.84+Math.cos(t*1.37)*.22,()=>{
    fill('M-32 0Q30 -22 40 7C-12 60 -63 125 -194 147Q-218 150 -201 136Q-127 107 -88 47Q-75 22 -32 0',grad(-67,-25,-15,135,c.rock,[.49,c.dark],[.85,c.low],c.moon))
    line('M39 10Q-64 136 -199 147',tint(c.moon,.83),2.8)
    line('M-21 11Q-53 23 -94 76T-186 133',tint(c.rim,.47),2.3)
    for(let j=0;j<55;j++){
      const x=rand()*118
      dot(-22-x,47+x*.61+rand()*14,rand()*2.4+.2,tint(c.rim,.65))
    }
  })
  // A moving trail of light marks the slipstream.
  for(let i=0;i<38;i++){
    const u=(rand()+t*.115)%1
    dot(-102-u*483,37+Math.sin(u*4+t*.9+i*.12)*29-rand()*66,rand()*2.7,tint(c.moon,(1-u)*.87))
  }
}

function boat(b,c,t) {
  const {fill,line,group,box,glow,dot,grad}=b
  group(0,0,.033*Math.sin(t*2),1,1,()=>{
    fill('M-250 -53Q-37 -28 233 -69L174 -7Q115 19 -153 6Z',c.dark)
    line('M-247 -53Q-37 -28 232 -69',c.moon,6)
    box(-23,-407,6,371,c.dark)
    line('M-250 -51L-19 -390L237 -69M-100 -51L-18 -359L69 -48',c.dark,2.4)
    fill('M-9 -382Q130 -300 208 -96Q96 -67 -10 -81Z',grad(-9,0,194,0,c.horizon,c.moon,c.fire))
    fill('M-35 -344Q-121 -197 -220 -78L-35 -84Z','#d84a32')
    for(let i=0;i<5;i++)line('M-7 '+(-319+i*45)+'l'+(59+i*26)+' 7',tint(c.rock,.36),2)
    fill('M-16 -405Q-57 '+(-431+Math.sin(t*4)*8)+' -107 -402L-16 -383Z','#ed4731')
    dot(-19,-404,6,c.moon)
    glow(-19,-404,76,c.fire)
    for(let i=0;i<6;i++)dot(i*48-117,-26,5,c.fire)
  })
  for(let j=0;j<7;j++)dot(-100-((t*80+j*50)%400),12+6*Math.sin(j*2+t),38,tint(c.moon,.52),1.8)
}
function birds(b,c,t) {
  const rand=rng(93)
  for(let i=0;i<21;i++){
    const x=rand()*710-351, y=rand()*160-80+Math.abs(x)*.31
    const v=Math.cos(t*3.3+i*.44)
    const s=rand()*.69+.26
    b.group(x,y,i*.02-.21,s,s,()=>{
      b.fill('M0 4Q-12 '+(-19*v)+' -38 '+(-13*v)+'Q-10 '+(-30*v-2)+' 0 -3Q16 '+(-32*v-3)+' 40 '+(-17*v)+'Q17 '+(-20*v)+' 0 4Z',c.dark)
    })
  }
}
function kite(b,c,t) {
  const {fill,line,group,grad,path}=b
  group(0,0,-.3+.19*Math.sin(t*1.3),1,1,()=>{
    const pts=[]
    for(let i=0;i<80;i++)pts.push([-i*2.5+Math.sin(i*.13-t*4)*i*.68,165+i*4])
    line(path(pts,false),c.moon,3)
    for(let j=8;j<80;j+=12){
      const [x,y]=pts[j]
      group(x,y,.23*Math.cos(t*2+j),1,1,()=>fill('M-20 -9L20 9V-9L-20 9Z','#f3472e'))
    }
    fill('M0 -132L119 -19L0 177L-119 -19Z',grad(-118,0,119,0,'#ff992f','#fe4022','#921936'))
    fill('M-119 -19L0 177V-19ZM0 -19V-132L119 -19Z',tint(c.moon,.44))
    line('M0 -132V177M-119 -19Q0 -32 119 -19',c.dark,2)
    line('M0 -132L119 -19L0 177L-119 -19Z',c.moon,2.5)
    line('M0 0Q-172 350 -980 510',tint(c.moon,.91),1.6)
  })
}
function balloon(b,c,t) {
  const {fill,line,box,grad,glow,group}=b
  group(0,0,.049*Math.cos(t*1.2),1,1,()=>{
    fill('M-36 119C-52 52 -175 -17 -169 -126C-158 -334 158 -334 169 -126C175 -17 52 52 36 119Z',grad(-169,0,169,0,c.rock,'#dc4633',c.fire))
    for(const d of [-1,1])group(0,0,0,d,1,()=>{
      fill('M14 112C26 -2 111 -133 20 -280C196 -226 98 -26 25 117Z',tint(c.moon,.8))
      line('M35 115L28 172M13 115L17 172',c.dark,2)
    })
    box(-36,109,72,13,c.dark)
    box(-31,167,62,37,c.rock)
    box(-35,161,70,11,c.dark)
    glow(0,98,98,c.fire,.9)
  })
}
function moth(b,c,t) {
  const {fill,line,group,dot,glow,grad}=b
  glow(0,0,440,c.fire,.38)
  for(const d of [-1,1])group(0,0,0,d*(.72+.28*Math.cos(t*4.2)),1,()=>{
    fill('M-1 14Q205 -99 214 87Q208 152 144 121Q111 107 123 204Q45 154 -2 41Z',grad(0,-6,211,126,c.fire,c.horizon,c.rock))
    fill('M-3 -12Q126 -164 304 -145Q269 -77 283 -21Q201 75 0 17Z',grad(0,-92,270,-41,c.fire,c.moon,c.rim))
    for(let j=0;j<7;j++)line('M0 0Q167 '+(-12-j*22)+' '+(245+j*8)+' '+(6-j*25),tint(c.dark,.4),2)
    dot(177,-58,43,c.rock,28,-.47)
    dot(177,-58,29,c.fire,22,-.47)
    dot(177,-58,19,c.dark,15,-.47)
    dot(185,-62,7,c.moon)
    line('M0 -25Q12 -77 82 -112',c.dark,4)
  })
  dot(0,12,18,c.rock,69)
  dot(0,-38,20,c.dark)
}
function jelly(b,c,t) {
  const {fill,line,dot,glow,grad,group,path}=b
  const rand=rng(4561)
  glow(0,0,344,c.rim,.54)
  const pulse=Math.cos(t*2.35)
  for(let j=0;j<29;j++){
    const root=rand()*287-144, length=rand()*313+89
    const pts=[]
    for(let i=0;i<=40;i++){
      const u=i/40
      pts.push([root*(1+u*.38)+u*42*Math.sin(t*2-u*7+j*.35),length*u-9])
    }
    line(path(pts,false),grad(0,0,0,length,tint(c.moon,.8),tint(c.rim,0)),1+rand()**4*11)
  }
  group(0,0,0,1+pulse*.11,1-pulse*.08,()=>{
    const shell='M-195 9C-194 -246 194 -246 195 9Q145 -19 100 8Q43 -21 0 9Q-57 -21 -99 10Q-140 -14 -195 9Z'
    fill(shell,grad(0,-176,0,5,c.moon,tint(c.rim,.37),tint(c.fire,.78)))
    line(shell,tint(c.moon,.9),3.4)
    for(let j=-3;j<=3;j++)line('M0 -181Q'+(j*50)+' -151 '+j*49+' -3',tint(c.moon,.55),2.3)
    dot(0,-48,60,tint(c.moon,.59),35)
    glow(0,-48,115,c.fire)
  })
}

const actors={'Sky whale':whale,Sailboat:boat,'Red kite':kite,Birds:birds,Balloon:balloon,Moth:moth,'Moon jelly':jelly}
export function subject(b,c,clip,t) {
  const draw=actors[clip.actor]
  if(!draw)return
  let [u,v]=motion(clip,t)
  const sec=t*clip.seconds
  let angle=clip.actor==='Sky whale'?-.079+.034*Math.cos(sec):0
  if(!clip.path.length){
    if(clip.actor==='Sailboat')v=.83+.004*Math.sin(sec*2)
    if(clip.action==='Dive')angle+=.28
    if(clip.action==='Rise')angle-=.32
    if(clip.actor==='Red kite')v-=.058
    if(clip.actor==='Moon jelly')v-=.078
  }
  const scale={Distant:.24,Small:.46,Medium:.72,Large:1,Immense:1.52}[clip.size]
  const dir=clip.action==='Cross left'?-1:1
  b.group(u*1600,v*900,angle*dir,scale*dir,scale,()=>draw(b,c,sec))
}
