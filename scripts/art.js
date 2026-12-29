import { writeFileSync } from 'node:fs'
import { surface, createCanvas } from './surfaces.js'
import { intro } from '../src/domain.js'
import { lineFilm } from '../src/line.js'
import { replayFrame, rehearsal } from '../src/replay.js'
const {canvas,draw}=surface(1440)
draw.frame(intro().clips[0],.49)
const cover=createCanvas(1280,640)
const ctx=cover.getContext('2d')
ctx.drawImage(canvas,0,-6,1280,720)
writeFileSync('docs/cover.jpg',cover.toBuffer('image/jpeg',94))
writeFileSync('demo/still.jpg',canvas.toBuffer('image/jpeg',94))
const show=rehearsal()
replayFrame(canvas.getContext('2d'),draw,show,10.8)
writeFileSync('demo/path.jpg',canvas.toBuffer('image/jpeg',91))
const line=lineFilm(),strip=createCanvas(1440,270)
for(let i=0;i<3;i++){
  draw.frame(line.clips[i],.55)
  strip.getContext('2d').drawImage(canvas,i*480,0,480,270)
}
writeFileSync('demo/three-forms.jpg',strip.toBuffer('image/jpeg',95))
