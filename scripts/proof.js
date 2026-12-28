import { intro, makeClip, fields } from '../src/domain.js'
import { surface, createCanvas } from './surfaces.js'
import { writeFileSync } from 'node:fs'
const {draw,save}=surface(1280)
draw.frame(intro().clips[0],.49)
save('work/still.png')
const sheet=createCanvas(1440,1080)
const small=surface(480)
const other=fields.place.map((place,i)=>makeClip({place,actor:fields.actor[(i+3)%8],palette:fields.palette[(i+1)%8]}))
const clips=[...intro().clips,...other,makeClip({actor:'Balloon',place:'Dunes',palette:'Ember'}),makeClip({actor:'Birds',place:'Forest',weather:'Snow'}),makeClip({actor:'Moth',palette:'Gold'})]
for(const [i,clip] of clips.entries()){
  small.draw.frame(clip,.49)
  sheet.getContext('2d').drawImage(small.canvas,(i%3)*480,Math.floor(i/3)*270)
}
writeFileSync('work/scenes.jpg',sheet.toBuffer('image/jpeg',91))
