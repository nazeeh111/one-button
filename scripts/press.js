// Optional original stills. Render the same shot definitions as the web film.
import {writeFileSync} from 'node:fs'
import {createCanvas,surface} from './surfaces.js'
import {screening} from '../src/short.js'

const pair=createCanvas(1544,432),ctx=pair.getContext('2d')
ctx.fillStyle='#080808'
ctx.fillRect(0,0,pair.width,pair.height)
const shot=surface(1536)
for(const [i,id] of ['whale','moth'].entries()){
  const clip=screening(id).project.clips[10+i]
  shot.draw.frame({...clip,caption:''},.45)
  ctx.drawImage(shot.canvas,i*776,0,768,432)
}
writeFileSync('demo/last-light.jpg',pair.toBuffer('image/jpeg',93))

const cover=surface(1280)
const {canvas,draw}=cover
draw.frame({...screening('whale').project.clips[10],caption:''},.47)
const g=canvas.getContext('2d')
const shade=g.createLinearGradient(0,370,0,720)
shade.addColorStop(0,'#02050a00')
shade.addColorStop(1,'#030610f5')
g.fillStyle=shade
g.fillRect(0,370,1280,350)
g.fillStyle='#fff'
g.font='600 81px Inter, sans-serif'
g.fillText('The Eleventh Shot',70,587)
g.fillStyle='#f9d19f'
g.font='500 31px Inter, sans-serif'
g.fillText('An interactive film by One Button',73,649)
writeFileSync('docs/eleven.jpg',canvas.toBuffer('image/jpeg',93))
