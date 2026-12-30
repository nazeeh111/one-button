import {strict as assert} from 'node:assert'
import {writeFileSync,readFileSync} from 'node:fs'
import {directInk,replayInk,shape} from './ink-score.js'
import {reconstruct} from '../workshop/reprise.js'
import {compiled,rowsFor} from '../workshop/project.js'
import {packet} from '../workshop/archive.js'
import {svgPrint,textTrack} from '../workshop/output.js'
import {known} from '../workshop/core.js'

const model=JSON.parse(readFileSync('workshop/model.json'))
const {film,print,record}=directInk()
const replay=replayInk(record.edges)
assert.deepEqual(replay.selected,record.choices)
assert.deepEqual(film,replay.film)
assert.deepEqual(print,replay.print)
function point(section){return record.mark.find(m=>m.section===section).edges}
const branch=record.lessons.find(r=>r.values!==r.first).edge-1
const draw=point('Draw'),drawn=point('The question'),learned=point('Learned from the drawing'),transfer=point('A second project')
const drawings=[]
let comparison
const rebuilt=reconstruct(model,record.edges,record.edges.length,(step,editor)=>{
  if(step>=draw&&step<=drawn){
    const v=editor.page.view
    drawings.push({drawing:editor.scene.drawing,x:v.column??-1,y:v.row??-1})
  }
  if(step===branch){
    const q=editor.page.view.decision
    assert.ok(q)
    const rows=editor.page.items.filter(i=>i.id.startsWith('group'))
    const selected=rows.find(r=>r.id===record.choices[step])
    assert.notEqual(selected.id,rows[0].id)
    comparison={beat:q.y,columns:q.columns,first:rows[0].view.rowBits,chosen:selected.view.rowBits}
  }
})
assert.deepEqual(rebuilt.archive.state.projects,[film,print])
assert.deepEqual(rebuilt.outputs,['viewer','svg'])
assert.equal(drawings.at(-1).drawing,shape.join(''))
assert.equal(known(film.scenes[0].stage.pins),6)
assert.equal(rowsFor(film,film.scenes[0]).rows.join(''),shape.join(''))
const shots=compiled(film).scenes
const poster=compiled(print).scenes[0]
assert.deepEqual(shots.map(x=>x.sound),['Paper','Wind','Surf'])
const data={film,print,draw,drawn,learned,branch,transfer,times:record.edges,drawings,comparison,report:record.report}
const files={
  'demo/ink-tide.score.json':JSON.stringify(record,null,2),
  'demo/ink-tide.project.json':packet('project',film),
  'demo/after-the-tide.project.json':packet('project',print),
  'demo/undertide.technique.json':packet('technique',film.rules[1]),
  'demo/ink-tide.vtt':textTrack(film).trimEnd(),
  'demo/after-the-tide.svg':svgPrint(print.scenes[0].stage,poster.rows,'#8adfff'),
  'workshop/ink.json':JSON.stringify(data)
}
for(const [name,value] of Object.entries(files)){
  const content=value+'\n'
  if(process.argv.includes('--write'))writeFileSync(name,content,{flag:'wx'})
  else assert.equal(readFileSync(name,'utf8'),content,name)
}
console.log('Two exact switch-only reproductions.',data.report,data.comparison)
