// Ink Tide is presented in 52 seconds. The uninterrupted scenes and their
// sound design come from the performed project. The intertitles compress
// selection time. Every illustrated decision comes from the bundled trace.
import {draw,filmAt} from './art.js'
import {compiled} from './project.js'
import {requireThat} from './core.js'

export const beats=[0,4600,10200,14600,20675,26100,32850,39600,47000,52000]
export const titles=['Ink Tide','A question mark','Learn the pattern','a mark','Disagreement','the orchard','the water','A different medium','After the tide']
export function documentary(ink){
  const film=compiled(ink.film)
  const map={3:0,5:1,6:2}
  const scenes=titles.map((name,i)=>{
    const ms=beats[i+1]-beats[i]
    if(map[i]!==undefined){
      const clip=film.scenes[map[i]]
      requireThat(clip.height*clip.tempo===ms,'Refresh the cut')
      return clip
    }
    return {name,caption:name,sound:'Silent',volume:0,tempo:ms,height:1}
  })
  return {title:'Ink Tide · Making of',mode:'Movie',scenes,poster:compiled(ink.print).scenes[0],ink}
}
export function captionsInk(){
  const lines=[
    'Ink Tide. An original switch performance using 444 simulated presses.',
    'A question mark is drawn with a switch. Every choice can be replayed.',
    'Treat the drawing as nine beats. Learn 23 responses and pin six exceptions.',
    '[Soft taps] i drew a question.',
    'The model suggests light. At press 258 the simulated director chooses darkness instead.',
    '[Wind] the orchard let it go.',
    '[Waves] the sea kept asking.',
    'A new print reuses the 45 known responses from the film. Four new answers finish it.',
    'After the Tide. Take over at any press in One Button Workshop.'
  ]
  const ts=ms=>new Date(ms).toISOString().slice(11,23)
  return 'WEBVTT\n\n'+lines.map((s,i)=>ts(beats[i])+' --> '+ts(beats[i+1])+'\n'+s).join('\n\n')+'\n'
}
const night='#0c1727',inkColor='#1a2632',paper='#f3e6cf',gold='#ffbe73',clay='#a04129',ivory='#fff6e6',slate='#b3c2d4'
const limit=v=>Math.max(0,Math.min(1,v))
const ease=v=>{const z=limit(v);return z*z*(3-2*z)}
function box(g,x,y,w,h,color){
  g.fillStyle=color;g.fillRect(x,y,w,h)
}
function dot(g,x,y,r,color){
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()
}
function ring(g,x,y,r,w,color){
  g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke()
}
function text(g,str,x,y,sz,fill,weight=500,align='left'){
  g.fillStyle=fill;g.textAlign=align;g.textBaseline='alphabetic'
  g.font=weight+' '+sz+'px Inter, sans-serif';g.fillText(str,x,y)
}
function stamp(g,x,y,size,tone,accent,odd){
  g.save();g.translate(x,y);if(odd)g.rotate(Math.PI/2)
  g.fillStyle=tone;g.beginPath();g.moveTo(-size,-size);g.lineTo(size,-size)
  g.quadraticCurveTo(size,size,-size,size);g.fill()
  dot(g,0,0,size*.31,accent)
  g.restore()
}
function press(g,x,y,pale=false){
  const ink=pale?inkColor:ivory
  ring(g,x,y,21,3,ink)
  g.beginPath();g.moveTo(x-6,y-10);g.lineTo(x+9,y);g.lineTo(x-6,y+10);g.closePath();g.fillStyle=ink;g.fill()
}
function ornament(g,position,kind='night'){
  const top=kind==='night'?gold:clay
  const rest=kind==='night'?'#354258':'#c9bba6'
  for(let j=0;j<9;j++)box(g,82+j*37,630,29,5,j<=position?top:rest)
}
function mark(g,story,u,teach){
  const a=story.ink
  const progress=teach?1:limit((u-.05)/.8)
  const n=Math.floor(progress*(a.drawings.length-1))
  const d=a.drawings[n],side=57,x0=704,y0=103
  const step=teach?Math.floor(ease(u*1.35)*9):-1
  const held=a.film.scenes[0].stage.pins
  const field=teach?night:paper,solid=teach?ivory:inkColor,accent=teach?gold:clay
  box(g,0,0,1280,720,field)
  text(g,teach?'02    /    LEARN':'01    /    DRAW',81,121,23,accent,650)
  text(g,teach?'Read it':'Start with',78,269,76,solid,590)
  text(g,teach?'as time.':'a question.',78,354,76,solid,590)
  text(g,teach?'23 learned responses.':'One pixel at a time.',82,473,32,solid)
  text(g,teach?'Six pins break the rule.':'One switch.',82,519,32,solid)
  if(teach&&step<9)box(g,x0-15,y0+side*step-6,side*9+30,side+12,'#22334b')
  for(let y=0;y<9;y++)for(let x=0;x<9;x++){
    const i=y*9+x,lit=d.drawing[i]==='1',xx=x0+(x+.5)*side,yy=y0+(y+.5)*side
    const pin=teach&&y>0&&held[i-9]!=='?'&&y<=step
    if(lit)stamp(g,xx,yy,22,pin?accent:solid,field,(x+y)%2)
    else dot(g,xx,yy,4,teach?'#495970':'#b9aa94')
    if(pin)ring(g,xx,yy,26,3,gold)
    if(!teach&&x===d.x&&y===d.y)ring(g,xx,yy,28,4,accent)
  }
  if(!teach)text(g,'PRESS   '+(a.draw+n)+'   /   '+a.report.edges,82,642,22,clay,610)
  else ornament(g,2)
}
function opposite(g,story,u){
  const a=story.ink,b=a.comparison
  box(g,0,0,1280,720,night)
  text(g,'03    /    PRESS '+(a.branch+1),81,114,23,gold,650)
  text(g,'Leave the middle dark.',78,226,73,ivory,580)
  const t=ease((u-.25)*2.7)
  for(const [j,bits] of [b.first,b.chosen].entries()){
    const y=355+j*143
    box(g,76,y-57,1127,112,j?'#18293d':'#121f31')
    text(g,j?'Chosen':'Suggested',108,y+10,30,j?gold:slate,560)
    for(let k=0;k<bits.length;k++){
      const x=408+k*89
      const highlight=b.columns.includes(k)
      const shade=highlight?gold:'#f3dfb9'
      if(bits[k]==='1')stamp(g,x,y,24,shade,night,k%2)
      else dot(g,x,y,6,highlight?gold:'#657389')
      if(highlight)ring(g,x,y,34,3,j?gold:slate)
    }
  }
  g.save();g.globalAlpha=t;press(g,1153,498);g.restore()
  text(g,'Simulated director  /  The original drawing stays intact.',80,638,26,slate)
}
function mosaic(g,story,u,end=false){
  const poster=story.poster
  const size=end?36:37
  const originX=end?691:679,originY=end?72:67
  box(g,0,0,1280,720,end?night:paper)
  const ink=end?ivory:inkColor,accent=end?gold:clay
  for(let j=0;j<poster.rows.length;j++)for(let i=0;i<poster.width;i++){
    const progress=end?1:ease((u*1.45-(j*poster.width+i)/217)*7)
    if(!progress)continue
    const x=originX+(i+.5)*size,y=originY+(j+.5)*size
    if(poster.rows[j][i]==='1')stamp(g,x,y,progress*size*.45,ink,end?night:'#72babc',(i+j)%2)
    else dot(g,x,y,3*progress,end?'#2c435e':'#d1c2aa')
  }
  if(!end){
    text(g,'04    /    TRANSFER',81,120,23,accent,650)
    text(g,'Keep the rule.',78,266,71,ink,570)
    text(g,'Make a print.',78,349,71,ink,570)
    text(g,'45 responses carried over.',82,465,31,ink)
    text(g,'Four new answers.',82,511,31,ink)
    ornament(g,7,'paper')
  }else{
    press(g,105,116)
    text(g,'One Button',148,126,32,ivory,590)
    text(g,'After the Tide',78,295,75,ivory,590)
    text(g,'Take over at any press.',81,404,38,ivory,500)
    text(g,'Replay the switch score in Workshop.',82,466,27,slate)
    text(g,'444 SIMULATED PRESSES',82,632,23,gold,650)
  }
}
export function showInk(g,story,t){
  const scene=filmAt(story,t),j=scene.index
  const u=limit(scene.elapsed/(beats[j+1]-beats[j]))
  if([3,5,6].includes(j))draw(g,scene.scene,scene.elapsed)
  else{
    g.save();g.setTransform(g.canvas.width/1280,0,0,g.canvas.height/720,0,0)
    if(j===0){
      const start=story.scenes[5]
      // The opening title has its own one-moth composition. The three
      // scored scenes below run in full with the director's original rows.
      const rows=start.rows.map(()=>'000001000')
      draw(g,{...start,rows,caption:'',cut:'Cut'},540+t*.65)
      const dim=g.createLinearGradient(0,0,1160,0)
      dim.addColorStop(0,'#071427bb');dim.addColorStop(.64,'#07142770');dim.addColorStop(1,'#07142718')
      box(g,0,0,1280,720,dim)
      const offset=10*(1-ease(u*2.4))
      text(g,'ONE BUTTON    /    A SWITCH PERFORMANCE',83,174,24,gold,650)
      text(g,'Ink Tide',73,394+offset,157,ivory,570)
      text(g,'From one mark to a moving world.',82,478+offset,40,ivory)
      text(g,'444 simulated presses  ·  Timing compressed',83,633,26,ivory,500)
    }else if(j===1||j===2)mark(g,story,u,j===2)
    else if(j===4)opposite(g,story,u)
    else mosaic(g,story,u,j===8)
    g.restore()
  }
  return scene
}
