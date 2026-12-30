// Ink Tide. This script is a simulated director. Once the empty project
// opens, it can only look at offered choices and send a momentary edge.
// Do not put the private design or this policy inside the Workshop model.
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {SwitchActor} from '../workshop/benchmark/switch.js'
import {launch} from '../workshop/mount.js'
import {copy,renderable,rowsFor} from '../workshop/project.js'
import {known,parts} from '../workshop/core.js'
import {prior} from '../workshop/learner.js'

const model=JSON.parse(readFileSync(new URL('../workshop/model.json',import.meta.url)))
export const shape=['001111100','010000010','010000010','000000100','000011000','000010000','000000000','000010000','000010000']
function blank(){return new SwitchActor(model,launch(new URLSearchParams('empty'),null))}
const entries=['abcdef','ghijkl','mnopqr','stuvwx','yz.,?!']
const group=i=>'range'+5*Math.floor((i-1)/5)

export function directInk(){
  const a=blank()
  const mark=[],lessons=[]
  const checkpoint=(section,stage='')=>{mark.push({section,stage,edges:a.events.length,time:a.time,screen:a.page.title})}
  const pick=(...ids)=>a.path(...ids)
  const words=(str,clear=false)=>{
    if(clear)pick('more','clear')
    for(const c of str){
      if(c===' ')pick('space')
      else{
        const row=entries.findIndex(g=>g.includes(c))
        assert.ok(row!==-1)
        pick('letters'+row,'char'+entries[row].indexOf(c))
      }
    }
    pick('done')
  }
  function name(s){pick('name');words(s,true)}
  function caption(s){pick('caption');words(s)}
  function atmosphere(i){pick('sound','sound','v'+i,'back')}
  function selectLight(col){
    pick('grid','seed',group(col),'n'+col,'back','back')
  }
  function labelProject(text){pick('projects');name(text);pick('back')}
  function reply(truth,shared){
    if(!renderable(a.work)){
      if(a.ids.includes('teach'))pick('teach')
      pick('group')
      while(a.question){
        const listed=a.page.view.groups
        const bits=listed.map(q=>truth[q.code]).join('')
        const options=a.ids.filter(k=>k.startsWith('group'))
        const id=options.find(k=>bits.startsWith(k.slice(5)))
        const values=id.slice(5)
        const first=options[0].slice(5)
        const row=a.question.y
        const cases=listed.slice(0,values.length)
        const before=a.page.view.work.rules[a.question.bank].law
        const exact=cases.map(q=>q.code)
        const count=known(before)
        const data={project:a.archive.state.active,shot:a.editor.index,edge:a.events.length+1,row,
          codes:exact,values,first,menu:options.map(t=>t.slice(5)),count,columns:cases.map(q=>q.columns)}
        lessons.push(data)
        pick(id)
      }
      if(shared&&a.ids.includes('all'))pick('all')
      pick('apply')
    }else if(!a.page.view.home)pick('back')
  }
  checkpoint('Empty canvas')
  labelProject('ink tide')
  pick('add','empty')
  name('a mark')
  caption('i drew a question.')
  atmosphere(3)
  pick('look','world','v6','draw')
  checkpoint('Draw')
  // Stroke the connected hook and the final dot with the cursor itself.
  // Start on pixel 3 of row 1. Each movement and toggle is a separate press.
  pick('edit','range0','n1','range0','n3')
  pick('right','toggle','right','toggle','right','toggle','right','toggle')
  pick('right','down','toggle','down','toggle','down','left','toggle')
  pick('down','left','toggle','left','toggle','down','toggle')
  pick('down','down','toggle','down','toggle')
  pick('up','up','up','up','up','up','left','left','left','toggle','up','toggle','back')
  assert.equal(a.editor.scene.drawing,shape.join(''))
  checkpoint('The question',a.editor.scene.drawing)
  pick('pattern','apply')
  assert.equal(rowsFor(a.work,a.editor.scene).rows.join(''),shape.join(''))
  pick('learn','apply')
  const acquired=copy(a.work.rules[1])
  assert.equal(known(a.editor.scene.stage.pins),6)
  assert.equal(rowsFor(a.work,a.editor.scene).rows.join(''),shape.join(''))
  checkpoint('Learned from the drawing',acquired.law)
  pick('manage')
  name('undertide')
  pick('back','back','back')
  assert.ok(a.page.view.home)
  // Private proviso for new situations only. The director wants a ripple
  // in the empty space, governed by parity of both neighbors, memory and
  // the beat. The prior six pinned exceptions never travel by accident.
  const hidden=[...acquired.law].map((bit,i)=>{
    const [left,,right,before,,odd]=parts(i)
    return bit==='?'?String(left^right^before^odd):bit
  }).join('')
  pick('timeline','add','linked','rule1')
  name('the orchard')
  caption('the orchard let it go.')
  atmosphere(2)
  selectLight(1)
  pick('look','world','v2','cast','v1','back','action','camera','v1','cut','v2','back')
  checkpoint('A different sky')
  const lessonStart=copy(a.work)
  reply(hidden,true)
  checkpoint('A different answer',a.work.rules[1].law)
  pick('timeline','add','linked','rule1')
  name('the water')
  caption('the sea kept asking.')
  atmosphere(1)
  for(const col of [4,6,9])selectLight(col)
  pick('grid','size','edge','apply','back','back')
  pick('look','world','v3','cast','v3','color','v1','back','action','move','v2','camera','v4','cut','v2','back')
  checkpoint('Transfer to the sea')
  reply(hidden,true)
  assert.ok(renderable(a.work))
  const film=copy(a.work)
  checkpoint('The completed film',film.rules[1].law)
  pick('share','viewer','confirm','back')
  pick('teach','rules','current','save','keep','confirm')
  assert.equal(a.archive.state.library.length,1)
  assert.equal(a.archive.state.library[0].law,film.rules[1].law)
  checkpoint('A reusable technique')
  pick('saved0','transfer','mode1','confirm')
  const printStart=copy(a.work)
  assert.equal(a.work.mode,'Poster')
  assert.equal(a.work.rules[0].law,film.rules[1].law)
  assert.equal(known(a.editor.scene.stage.pins),0)
  checkpoint('A second project')
  reply(hidden,false)
  labelProject('after the tide')
  pick('share','other','svg','confirm')
  const print=copy(a.work)
  assert.deepEqual(a.archive.state.projects[0],film)
  assert.deepEqual(a.outputs.map(out=>out.data.kind),['viewer','svg'])
  assert.equal(a.events.length,a.report().choices+1)
  checkpoint('A print')
  const unanticipated=lessons.filter(q=>q.values!==q.first).length
  const report={...a.report(),differentFromFirst:unanticipated,
    answered:lessons.reduce((n,q)=>n+q.values.length,0),groups:lessons.length,
    fromDrawing:known(acquired.law),filmKnown:known(film.rules[1].law),posterKnown:known(print.rules[0].law),
    pins:known(film.scenes[0].stage.pins),disagreements:[...print.rules[0].law].filter((v,i)=>v!=='?'&&v!==prior(model)[i]).length}
  const record={format:'one-button.ink/1',author:'Synthetic switch director',clock:a.editor.prefs,
    report,mark,lessons,edges:a.events.map(e=>e.t),choices:a.events.map(e=>e.action)}
  return {film,print,lessonStart,printStart,record}
}

// No private rule, action labels, scene seeds, characters or authoring data
// enter the reproduction. It is possible to recover both works from the
// switch times alone on this ideal display clock and this exact build.
export function replayInk(edges){
  const a=blank()
  for(const t of edges){
    assert.ok(Number.isSafeInteger(t)&&t>=a.time)
    while(a.scan.running&&a.scan.until<=t)a.waitSlot()
    assert.ok(['start','pick'].includes(a.press(t)))
  }
  const [film,print]=a.archive.state.projects
  return {film,print,selected:a.events.map(e=>e.action),outputs:a.outputs}
}
