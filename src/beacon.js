import { rng } from './domain.js'
import { tint } from './paint.js'

export function island(b,c) {
  const {fill,line,box,dot,group,grad,path,glow}=b
  const rand=rng(316)
  const coast=[[0,506],[98,540],[184,548],[264,541],[320,536],[344,550],[422,553],[452,572],[485,578],[508,598],[509,631],[552,658],[565,701],[606,719],[608,740],[621,751],[665,771],[730,808],[755,836],[800,867],[908,897],[950,940],[-20,946],[-20,488]]
  fill(path(coast),grad(0,556,410,855,c.rock,c.dark))
  for(let i=0;i<coast.length-3;i++){
    const [x,y]=coast[i],[u,v]=coast[i+1]
    const col=i<8?tint(c.fire,.38):tint(c.rim,.29)
    fill(path([[x,y],[u,v],[u-20-rand()*40,v+55+rand()*110]]),col)
    fill(path([[x,y],[x-rand()*50,y+100],[u-12,v+60],[u,v+12]]),tint(c.dark,.67))
    for(let j=0;j<16;j++){
      const x1=x+rand()*(u-x), yy=y+rand()*42
      line('M'+x1+' '+yy+'l-'+(10+rand()*40)+' '+(30+rand()*160),tint(c.dark,.54),rand()*7)
    }
  }
  for(let i=0;i<240;i++){
    const x=rand()*479, y=520+.13*x+rand()*15
    line('M'+x+' '+y+'l-'+rand()*9+' -'+rand()*21,tint(c.dark,.9),1+rand()*1.7)
  }
  fill('M-5 475Q31 514 80 508T213 538Q241 541 301 523L360 530L382 549L445 549L497 572L495 589L394 573L318 591L109 558L-20 568Z',c.dark)
  fill('M-4 640L88 615L129 635L235 664L318 769L392 803L578 923H-4Z',c.dark)
  for(let i=0;i<93;i++){
    const x=rand()*469,y=567+rand()*270
    dot(x,y,rand()*10,tint(c.dark,.4),rand()*13)
  }

  // Keeper's quarters and the lamp room.
  group(263,534,0,1,1,()=>{
    fill('M-114 5V-50H-12V6Z',c.rock)
    fill('M-45 0V-52L-18 -81L9 -51V0Z',c.horizon)
    fill('M-125 -47L-95 -82H-16L-44 -47Z',c.dark)
    fill('M-46 -47L-17 -82L13 -47H4L-17 -71L-38 -47Z',c.dark)
    box(-98,-96,10,30,c.dark)
    for(let i=0;i<3;i++) {
      box(-100+i*21,-32,10,15,c.fire)
      box(-96+i*21,-33,2,17,c.dark)
      glow(-95+i*21,-24,21,c.fire,.36)
    }
    box(-27,-38,11,40,c.rock)
    // Tapered tower, warm rim, dark seaward stripes.
    fill('M-8 5L6 -163H51L67 5Z',grad(-7,0,66,0,c.rock,[.47,c.low],[.74,c.moon],c.fire))
    fill('M-4 -38L1 -83H59L63 -38Z',grad(-4,0,63,0,c.dark,[.56,'#8c3434'],'#eb612e'))
    fill('M3 -116L6 -153H52L56 -116Z',grad(4,0,56,0,c.dark,[.56,'#963332'],'#fa6333'))
    for(let i=0;i<3;i++) {
      box(20,-135+i*48,6,14,c.dark)
      box(22,-134+i*48,3,11,c.moon)
    }
    fill('M-5 -165H62L51 -151H5Z',c.dark)
    box(-7,-169,70,6,c.dark)
    for(let i=0;i<9;i++)box(i*8-5,-184,2,15,c.dark)
    box(-7,-186,70,2.5,c.dark)
    box(7,-211,43,43,c.dark)
    box(11,-206,35,32,c.fire)
    for(let i=0;i<3;i++)box(i*14+13,-210,2,42,c.rock)
    fill('M-1 -209L8 -216Q28 -244 49 -216L59 -209Z',c.dark)
    line('M28 -220V-258M26 -230L20 -222M28 -238L40 -232',c.dark,2.7)
    dot(28,-259,3,c.fire)
    for(let i=0;i<11;i++)box(68+i*10,-8+i*2,7,3,c.fire)
  })
  // A small wind-bent tree and the jetty.
  for(let i=0;i<9;i++){
    const x=rand()*125, y=479+rand()*47
    line('M'+x+' 528l-12 -56',c.dark,5)
    for(let j=0;j<11;j++)dot(x-rand()*23,y-rand()*46,7+rand()*14,c.dark,10,-.8)
  }
  line('M357 538Q404 569 469 551M147 515Q105 555 46 511',tint(c.moon,.7),1.1)
  for(let j=0;j<7;j++)box(360+j*17,535+Math.sin(j*.6)*13,4,30,c.dark)
  for(let j=0;j<12;j++){
    const x=1100+rand()*520,y=835+rand()*96,s=rand()*92
    fill(path([[x-s,y],[x-s*.2,y-s*.48],[x+s*.6,y-s*.33],[x+s,y],[x+s,y+24],[x-s,y+4]]),tint(c.dark,.91))
  }
}

export function lamp(b,c,t,beam=false) {
  const {group,glow,fill,dot,line,grad}=b
  if(beam){
    group(292,343,-.06+Math.sin(t*.52)*.11,1,1,()=>{
    fill('M0 0L980 -85L980 88Z',grad(0,0,930,0,tint(c.moon,.42),tint(c.moon,0)))
  })
    return
  }
  glow(292,343,78,c.fire,.86)
  glow(292,343,36,c.moon,.99)
  dot(292,343,11,c.moon)
  group(475,568,0,.93,.93,()=>{
    line('M-3 -21L-6 0M4 -21L7 1',c.dark,4)
    fill('M-6 -37Q4 -43 9 -32L13 -10H-14Z','#f18d25')
    dot(1,-43,7.6,c.dark)
    fill('M-6 -42Q-4 -57 6 -49L9 -43Z','#f44d2e')
    const d=6*Math.sin(t*4)
    fill('M3 -37Q-13 '+(-41+d)+' -23 -33T-51 '+(-37-d)+'Q-32 '+(-23-d)+' -24 -28T2 -32Z','#f34627')
  })
}

export function framing(b,c) {
  const rand=rng(771)
  const {fill,line,dot,path}=b
  for(const side of [0,1]) {
    for(let i=0;i<10;i++){
      const x=side?1600-rand()*211:rand()*260
      const h=rand()*147
      for(let j=0;j<6;j++){
        const v=h*rand()+39
        const z=rand()*45-20
        line('M'+x+' 924q'+z+' -72 '+(z*1.5)+' -'+v,c.dark,1+rand()*3)
        dot(x+z*1.5,924-v,2+rand()*3,c.dark,rand()*13+4,z*.011)
      }
    }
  }
}
