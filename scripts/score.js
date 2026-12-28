import { writeFileSync } from 'node:fs'
import { rehearsal } from '../src/replay.js'
import { packProject, packWord } from '../src/book.js'
const show=rehearsal()
const stamp=n=>new Date(Math.round(n*1000)).toISOString().slice(11,23)
let vtt='WEBVTT\n\n'
for(const row of show.frames){
  vtt+=stamp(row.start)+' --> '+stamp(row.start+row.duration)+'\n'+row.story+'\n'+row.menu+' / '+row.choice+'\n\n'
}
writeFileSync('demo/replay.vtt',vtt.trimEnd()+'\n')
writeFileSync('demo/undertow.move.json',packWord(show.word)+'\n')
writeFileSync('demo/dedication.onebutton.json',packProject(show.message)+'\n')
writeFileSync('demo/switch-score.json',JSON.stringify({
  source:'Scripted targets, simulated switch input. Times use default scanning pace, with no extra thinking time.',
  presses:[{timeMs:0,id:'start'},...show.frames.map(({timeMs,id,menu,choice,index})=>({timeMs,id,menu,choice,index}))],
  editedTimeSeconds:Math.round(show.duration*100)/100
},null,2)+'\n')
