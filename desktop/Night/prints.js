// Night Shift. Two original vector prints cut from the same ink palette.
// Only geometry and the chosen light, lens, sky and moon enter the export.
const palette=[
  ['#092439','#276077','#9bbbbb','#ffdc99','#6095a2','#24556b','#133345','#081f2b','#04151f','#ffb55e'],
  ['#271d30','#78475a','#dd8a64','#ffe1a0','#ad6e65','#704354','#422f43','#281e31','#161629','#ffcb72'],
  ['#092c32','#155354','#78af94','#fae4aa','#549982','#1a6261','#0f4447','#0b3038','#051d22','#ffd878']
]
export const skyNames=['Blue hour','Apricot','Sea glass']
export const moons=['Full moon','Half moon','Crescent']
export const places=['The last train','The crossing']
export const subjects=[['train','cabin'],['ferry','beacon']]
const boxes=[['0 0 1200 675','100 179 880 495','600 36 600 337.5'],['0 0 1200 675','32 211 800 450','600 24 600 337.5']]
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const num=n=>Math.round(n*10)/10
function stream(seed){
  let x=seed
  return ()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296}
}
const p=(color,d,opacity=1)=>'<path fill="'+color+'" opacity="'+opacity+'" d="'+d+'"/>'
const rect=(color,x,y,w,h,rx=0)=>'<rect fill="'+color+'" x="'+num(x)+'" y="'+num(y)+'" width="'+num(w)+'" height="'+num(h)+'" rx="'+rx+'"/>'
const line=(color,d,w=1,opacity=1)=>'<path d="'+d+'" stroke="'+color+'" stroke-width="'+w+'" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="'+opacity+'"/>'
const dot=(color,x,y,r,opacity=1)=>'<circle fill="'+color+'" cx="'+num(x)+'" cy="'+num(y)+'" r="'+num(r)+'" opacity="'+opacity+'"/>'
const at=(x,y,s,shape)=>'<g transform="translate('+num(x)+' '+num(y)+') scale('+s+')">'+shape+'</g>'
const stroke=(x,y,length)=>'M'+num(x)+' '+num(y)+'h'+num(length)
function gradients(name,c){
  return '<defs>'+[['sky',c[0],c[1],c[2]],['water',c[4],c[5],c[6]]].map(([k,a,b,d])=>
    '<linearGradient id="'+name+k+'" x2="0" y2="1"><stop stop-color="'+a+'"/><stop offset=".6" stop-color="'+b+'"/><stop offset="1" stop-color="'+d+'"/></linearGradient>').join('')+'</defs>'
}
function sky(index,state,c,r,name){
  const x=index?349:736,y=index?165:152
  const stars=many(161,i=>{
    const px=r()*1200,py=r()*331
    const size=r()*1.6+.45
    return i%17?dot(c[3],px,py,size,.8):at(px,py,size,p(c[3],'M0 -4 L.65 -.6 3 0 .6 .65 0 4 -.7 .7 -3 0 -.6 -.55Z'))
  })
  const lunar=state.moon===0?dot(c[3],x,y,100):at(x,y,1,p(c[3],'M0 -100 A100 100 0 0 1 0 100 '+(state.moon===1?'L0 -100Z':'A64 100 0 0 0 0 -100Z')))
  const clouds=many(16,i=>{
    const a=r()*1210-150,b=r()*175+114,s=r()*.9+.2
    return at(a,b,s,p(c[2],'M-30 3 Q60 0 79 -3 Q94 -4 109 -8 Q128 -12 147 -4 Q155 0 260 1 L211 4Z',i%2?.23:.38))
  })
  const night=rect('url(#'+name+'sky)',0,0,1200,415)
  const falling=line(c[3],'M133 111l107 -56',1.5,.65)+dot(c[3],133,111,2.2)
  return night+stars+falling+lunar+clouds
}
function ridge(points,color,r,rough=22){
  let d='M0 678'
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[end,last]=points[i]
    const n=Math.max(1,Math.round((end-x)/5))
    for(let j=0;j<n;j++){
      const t=j/n,amp=Math.sin(t*Math.PI)*rough*(.7+.3*Math.sin(j*.8))
      d+='L'+num(x+t*(end-x))+' '+num(y+t*(last-y)+(r()-.45)*amp)
    }
  }
  return p(color,d+'L1200 '+points.at(-1)[1]+'V678Z')
}
function pine(x,y,height,color){
  return at(x,y,num(height)/100,p(color,'M-2 1V-16L-24 -10 -15 -20 -21 -19 -7 -35 -18 -31 -12 -41 -17 -40 -5 -57 -13 -53 -9 -61 -11 -63 -3 -78 -8 -75 0 -101 7 -77 4 -78 12 -62 8 -63 13 -53 6 -56 18 -38 12 -40 20 -29 9 -33 19 -20 15 -21 25 -10 3 -17V1Z'))
}
const forest=(x,end,base,height,color,r)=>many(Math.ceil((end-x)/11),i=>{
  const xx=x+i*11
  return pine(xx,base(xx),height*(.4+.7*r()),color)
})
function peaks(c,r){
  const slope=[[0,173],[60,150],[110,200],[247,88],[284,132],[319,116],[468,251],[535,214],[588,276],[657,253],[727,333],[878,238],[980,314],[1200,220]]
  const top=ridge(slope,c[5],r)
  const face=p(c[4],'M88 228 247 88 206 184 181 196 136 270Z M248 93 344 191 309 175 327 207 272 149 209 244Z M283 136 319 116 361 164 317 126 303 143Z M371 293 535 214 517 242 487 241 450 279Z')
  const snow=p(c[2],'M168 158 247 88 281 128 245 106 254 137 241 115 226 147 220 139 192 162 214 128Z M309 125 319 116 348 143 321 129 315 136Z M487 238 535 214 548 233 527 223 524 233 516 229Z',.92)
  const etch=many(83,()=>line(c[6],'M'+num(230+r()*85)+' '+num(161+r()*83)+'l'+num(-r()*55)+' '+num(18+r()*61),1,.35))
  return top+face+snow+etch
}
function cabin(c,r,light){
  const house=p(c[8],'M884 272V217L932 181 982 214V270Z')+
    p(c[6],'M920 267V208L969 172 1014 208V266Z')+
    p(c[7],'M884 216L921 208V268H884Z')+
    rect(c[8],987,170,9,29)+p(c[8],'M865 219 909 172 970 164 1027 212 1014 212 969 178 921 218Z')+
    p(c[2],'M865 219 909 172 970 164 1027 212 969 172 913 181Z')+
    line(c[4],'M918 213L969 172 1018 211',3)+rect(c[8],967,228,13,34)+
    many(5,i=>line(c[7],stroke(922,217+9*i,90),1,.65))
  const a=light?c[9]:c[5]
  const panes=many(3,i=>at(890+i*12,229,1,rect(a,0,0,7,13)))+
    many(2,j=>at(934+53*j,225,1,rect(a,0,0,18,15)+line(c[7],'M9 0V15M0 7H18',2)))+
    dot(a,968,198,6)
  const smoke=many(9,i=>dot(c[2],993-i*6+Math.sin(i)*6,166-i*5,3+i,.27))
  return (light?p(c[9],'M873 260 963 240 1052 260 938 290Z',.4):'')+smoke+house+panes
}
function viaduct(c,r){
  const base=p(c[7],'M0 465H1200V515H0Z')
  const arches=many(8,i=>{
    const shape=p(c[7],'M-102 0H102V22 Q17 29 18 116L27 265H-27L-18 116Q-17 29 -102 22Z')+
      p(c[8],'M-102 21 Q-17 26 -18 114L-27 264H-8L-6 99Q-6 17 -102 12Z')+
      line(c[5],'M-101 9 Q-2 11 -3 105 Q2 13 104 9',2,.86)+
      many(9,j=>line(c[6],stroke(-19,79+13*j,11+r()*20),2,.86))
    return at(i*170,475,.86,shape)
  })
  return base+arches+rect(c[8],0,457,1200,12)+rect(c[4],0,468,1200,2)+rect(c[6],0,476,1200,4)+
    many(100,i=>rect(c[8],i*12,446,2,12))+line(c[8],'M0 447H1200',3)
}
function train(c,r,light){
  const lit=light?c[9]:c[5]
  const car=rect(c[8],0,0,142,39,4)+rect(c[7],0,3,142,23)+rect(c[5],5,1,132,2)+
    rect(c[5],2,29,137,2)+rect(c[8],-3,-4,148,6,3)+
    many(10,i=>rect(lit,5+13.4*i,7,10,13,1)+rect(c[8],9+13.4*i,7,1,13))+
    many(4,i=>dot(c[8],[17,34,107,124][i],39,8))
  const loco=p(c[8],'M0 29V-9H45V3H101V-6H97V-14H123V-7H119V10H132L137 33 149 43H0Z')+
    rect(c[8],-5,-14,55,6,2)+rect(c[6],47,8,67,9,4)+rect(lit,10,-2,21,19,2)+rect(c[8],20,-3,2,22)+
    many(3,i=>dot(c[8],23+32*i,36,15)+dot(c[6],23+32*i,36,10)+dot(c[8],23+32*i,36,7))+
    line(c[5],'M19 32H88L112 19',3)+dot(light?c[3]:c[5],132,17,5)
  const smoke=p(c[2],'M791 389Q786 368 764 363 Q695 351 680 337 T585 323 Q523 320 475 280 Q539 294 583 283 T690 305 Q737 325 766 328 Q817 336 805 387Z',.26)+
    many(72,i=>{
      const x=800-i*4.45,y=392-Math.sqrt(i)*12+Math.sin(i*.2)*10
      const xx=x+r()*12,yy=y+(r()-.45)*(15+i*.45)
      const size=5+r()*13+i*.29
      return dot(c[2],xx,yy,size,num(.34-i/268))
    })
  const beam=light?p(c[3],'M822 425 1165 379 1155 482Z',.44)+p(c[9],'M214 475 789 475 630 505 302 494Z',.33):''
  return smoke+beam+many(3,i=>at(234+150*i,409,1,car))+at(690,407,1,loco)
}
function valley(c,r,state){
  return ridge([[0,280],[93,180],[253,301],[415,157],[620,277],[786,200],[966,312],[1200,144]],c[4],r)+
    peaks(c,r)+ridge([[0,276],[220,320],[372,238],[666,401],[970,327],[1200,246]],c[6],r)+
    forest(0,1200,x=>410+50*Math.sin(x/237),64,c[6],r)+
    ridge([[0,288],[165,384],[470,533],[638,490],[779,368],[867,268],[1039,249],[1200,183]],c[7],r)+
    forest(1030,1210,x=>274-(x-1030)*.46,120,c[8],r)+
    forest(780,897,x=>407-(x-780)*1.12,83,c[7],r)+
    cabin(c,r,state.b)+p(c[7],'M827 312 891 260 1037 252 1139 177 1120 414Z')+
    line(c[4],'M810 348l73 -85 135 -10 46 -22',3)+
    ridge([[0,470],[236,524],[451,579],[701,569],[956,464],[1200,312]],c[5],r)+
    ridge([[0,404],[97,474],[245,532],[498,579],[613,638],[853,530],[1072,435],[1200,376]],c[6],r)+
    forest(72,477,x=>495+x*.24,80,c[6],r)+forest(870,1210,x=>571-(x-870)*.47,101,c[6],r)+
    viaduct(c,r)+train(c,r,state.a)+
    ridge([[0,407],[150,508],[404,637],[635,711],[904,629],[1200,408]],c[8],r)+
    forest(-8,267,x=>405+x*.68,153,c[8],r)+forest(835,1214,x=>689-(x-835)*.7,120,c[8],r)+
    pine(1102,583,281,c[8])+pine(44,487,334,c[8])
}
function ferry(c,light){
  const lit=light?c[9]:c[5]
  const cabin=rect(c[6],46,-63,241,52)+rect(c[8],42,-64,251,7)+rect(c[7],80,-93,161,30)+
    rect(c[8],73,-98,175,7)+rect(c[8],112,-132,32,39)+rect(c[5],112,-125,32,6)+
    many(6,i=>rect(lit,147+i*15,-86,11,16,1))+many(14,i=>rect(lit,53+i*16,-52,11,17,2))
  const hull=p(c[8],'M-6 -26Q154 -13 342 -43L309 4H31Z')+
    line(c[4],'M0 -26Q152 -12 340 -43',2)+line(c[5],'M39 -3H308',2)+
    many(10,i=>dot(lit,60+i*24,-13-i*.7,2.6))
  const antenna=line(c[8],'M180 -95V-166 M15 -21V-68L180 -148 317 -49V-37 M181 -162l47 14 -47 12',2.5)+
    p(c[9],'M181 -162l45 14 -45 11Z')+dot(c[3],180,-166,3)
  return at(245,497,1,antenna+cabin+hull)
}
function beacon(c,light){
  const lightBox=rect(c[7],873,153,74,24)+rect(c[8],866,151,87,7)+rect(c[7],881,117,57,34)+
    rect(light?c[3]:c[4],886,122,47,25)+line(c[7],'M901 121V147M918 121V148',3)+
    p(c[8],'M869 118 909 88 951 118Z')+rect(c[8],906,69,6,24)+dot(c[3],909,68,3)
  const tower=p(c[2],'M884 172H937L966 365H853Z')+p(c[6],'M913 175H938L966 365H909Z')+
    p(c[7],'M878 210H943L949 250H871Z M864 289H956L961 321H860Z')+
    rect(c[8],887,325,17,38,6)+rect(light?c[9]:c[7],894,188,9,15)+rect(light?c[9]:c[7],888,262,11,19)
  const beam=light?p(c[3],'M908 130 0 9V255Z',.36)+p(c[3],'M930 131 1200 71V163Z',.28):''
  return beam+tower+lightBox+line(c[8],'M871 153V136H948V153 M875 153H948',2.6)
}
function harbor(c,r,state,name){
  const far=ridge([[0,196],[190,270],[354,333],[608,254],[786,328],[1200,197]],c[4],r)+
    ridge([[0,240],[155,301],[261,361],[618,310],[859,345],[1129,247],[1200,185]],c[5],r)
  const coast=ridge([[0,287],[88,315],[205,372],[616,413],[850,353],[1009,334],[1200,263]],c[6],r)
  const town=many(32,i=>at(i*20-20,374+Math.sin(i*.7)*4,.68+r()*.42,
    p(c[6],'M0 12V-11L11 -22 24 -11V15Z')+rect(i%5?c[9]:c[5],7,-6,4,5)))
  const waves=many(283,i=>{
    const x=r()*1200,y=394+r()*279
    return line(i%4?c[2]:c[7],stroke(x,y,3+r()*(y-325)/4),num(.7+(y-385)/226),.18+r()*.34)
  })
  const moon=many(93,()=>{
    const y=r()*295+380,k=1+(y-380)/390
    return line(c[3],stroke(326+(r()-.5)*175*k,y,4+r()*64*k),num(k*2),.56)
  })
  const lamps=state.a?many(40,()=>line(c[9],stroke(307+r()*200,506+r()*95,4+r()*40),3,.74)):''
  const birds=many(10,i=>at(537+i*21,145+Math.cos(i*.58)*17+i*3,.6+r()*.6,line(c[8],'M-12 -5 Q-3 -6 0 3Q5 -4 14 -3',2.6)))
  const island=p(c[7],'M707 431 823 358 961 347 1011 321 1142 343 1200 310V446L957 435Z')+
    p(c[8],'M773 428 916 391 1005 337 1043 368 1200 333V482L978 466Z')+forest(1051,1215,x=>398-(x-1051)*.31,120,c[8],r)
  const quay=p(c[8],'M-4 521 130 547 196 578 258 601 272 641 522 675H-4Z M789 675 948 618 1063 609 1200 568V675Z')+
    many(7,i=>rect(c[8],827+i*62,544-6*i,19,96,3)+rect(c[6],828+i*62,546-6*i,17,4))+
    many(5,i=>line(c[8],'M'+(837+62*i)+' '+(555-6*i)+'q31 27 62 -6',4))
  return far+coast+town+birds+rect('url(#'+name+'water)',0,380,1200,296)+waves+moon+lamps+
    beacon(c,state.b)+island+ferry(c,state.a)+quay+pine(50,592,202,c[8])+pine(128,594,130,c[8])
}
export function describe(index,s){
  const names=subjects[index]
  const frame=s.lens?'Close on the '+names[s.lens-1]:'Wide view'
  const light=s.a&&s.b?'Both lights on':s.a?'Lit '+names[0]:s.b?'Lit '+names[1]:'Lights out'
  return [places[index],frame,light,skyNames[s.sky],moons[s.moon]].join(' · ')
}
export function printArt(index,state,y=0,folio=false){
  const name=index?'tide':'rail',c=palette[state.sky],r=stream(index+8721)
  const position=folio?' x="40" y="'+y+'" width="1200" height="675"':' width="1200" height="675"'
  return '<svg xmlns="http://www.w3.org/2000/svg" role="img"'+position+' viewBox="'+boxes[index][state.lens]+'">'+
    '<title>'+describe(index,state)+'</title>'+gradients(name,c)+sky(index,state,c,r,name)+
    (index?harbor(c,r,state,name):valley(c,r,state))+'</svg>'
}
export function printPair(pair){
  return '<svg xmlns="http://www.w3.org/2000/svg" width="2560" height="2940" viewBox="0 0 1280 1470" role="img">'+
    '<title>Night Shift · The last train and The crossing</title>'+
    rect('#080c0e',0,0,1280,1470)+printArt(0,pair[0],40,true)+printArt(1,pair[1],755,true)+'</svg>'
}
