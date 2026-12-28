import {writeFileSync} from 'node:fs'
import {createCanvas} from './surfaces.js'
for(const size of [192,512]){
  const canvas=createCanvas(size,size)
  const ctx=canvas.getContext('2d')
  ctx.scale(size/40,size/40)
  ctx.fillStyle='#090909'
  ctx.fillRect(0,0,40,40)
  ctx.translate(20,20)
  ctx.scale(.83,.83)
  ctx.translate(-20,-20)
  ctx.strokeStyle='#fff'
  ctx.lineWidth=3
  ctx.beginPath();ctx.arc(20,20,17,0,Math.PI*2);ctx.stroke()
  ctx.fillStyle='#fff'
  ctx.fill(new Path2D('M16 12.5c0-1.1 1.1-1.6 2-1l10.5 7.2c.9.6.9 2 0 2.6L18 28.5c-.9.6-2 .1-2-1z'))
  ctx.lineCap='round';ctx.lineWidth=3.5;ctx.strokeStyle='#ffbd70'
  ctx.stroke(new Path2D('M5.1 11.8A17 17 0 0 1 18 3.1'))
  writeFileSync('assets/mark-'+size+'.png',canvas.toBuffer('image/png'))
}
