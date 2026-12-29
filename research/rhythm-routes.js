// Scripted use of the production menu, switch scanner and transaction host.
// No elapsed render, reading, decision or motor time is included here.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Book} from '../src/book.js'
import {Editor} from '../src/editor.js'
import {afterDark} from '../src/rhythm-menu.js'
import {filmQuestions} from '../src/pair-menu.js'
import {SwitchScan} from '../src/scan.js'
import {copy} from '../src/domain.js'

const operations=[{key:'palette',how:'set',value:'Ember'},{key:'light',how:'set',value:'Radiant'}]
function create(b){
  const pending=[]
  const editor=new Editor(b,(kind,args)=>{assert.equal(kind,'desk-work');pending.push(args)})
  const scanner=new SwitchScan(b.prefs)
  const trace=[]
  let ms=0
  function wake(){
    assert.equal(scanner.pulse(0,editor.view().items.length).type,'start')
    trace.push({id:'wake',ms})
  }
  async function press(id){
    const page=editor.view(),k=page.items.findIndex(r=>r.id===id)
    assert(k!==-1,'Cannot reach '+id+' on '+editor.route.id)
    scanner.open(page.items.length,ms)
    while(scanner.index!==k)assert(scanner.tick(scanner.until))
    ms=scanner.start+scanner.span()/2
    const event=scanner.pulse(ms,page.items.length)
    assert.deepEqual(event,{type:'pick',index:k})
    trace.push({menu:editor.route.id,id,k,ms})
    page.items[event.index].run()
    if(pending.length){
      const operation=pending.shift()
      operation.next(await operation.task(()=>true))
    }
  }
  return {editor,press,trace,wake}
}
const lessons=[]
for(const unit of ['01010','0101001']){
  const b=new Book()
  const w=b.storeWord('First light',operations,['actor'])
  const {editor:e,press,trace,wake}=create(b)
  e.show('proof-start',{job:filmQuestions(e,w)})
  wake()
  await press('pair')
  while(e.route.state.page.length){
    await press('pick-'+e.route.state.page.map(i=>'0101001'[i]).join(''))
  }
  const from=trace.length,previous=trace.at(-1).ms
  await press('teach-rhythm')
  assert.equal(e.view().title,'Imagine shot 11')
  await press(unit.length===5?'rest-beat':'accent')
  await press('save-rhythm')
  const learned=b.s.words.at(-1)
  assert.equal(learned.rhythm,unit)
  lessons.push({unit,learned,presses:trace.length-from,ms:trace.at(-1).ms-previous,trace:trace.slice(from)})
}
const results=[]
for(const {unit,learned} of lessons)for(const n of [12,24,48]){
  for(const method of ['manual','pairs','repeat','recheck']){
    const b=new Book()
    const p=afterDark()
    p.clips=Array.from({length:n},(_,i)=>copy(p.clips[i%12]))
    b.addProject(p)
    b.storeWord(learned.name,learned.ops,learned.scope,learned.rhythm)
    const original=copy(b.project)
    const expected=Array.from({length:n},(_,i)=>unit[i%unit.length])
    const {editor:e,press,trace,wake}=create(b)
    e.show('word',{index:0})
    wake()
    if(method==='repeat'||method==='recheck')await press('repeat-rhythm')
    else await press('scope')
    if(method==='manual'){
      await press('positions')
      for(let i=0;i<n;i++){
        if(i&&i%4===0)await press('more-positions')
        if((i===0)!==(expected[i]==='1'))await press('toggle-S'+String(i+1).padStart(3,'0'))
      }
      await press('ready')
    }else if(method==='repeat')await press('review-rhythm')
    else{
      if(method==='pairs')await press('check-scope')
      await press('proofread');await press('pair')
      while(e.route.state.page.length)await press('pick-'+e.route.state.page.map(i=>expected[i]).join(''))
      await press('ready')
    }
    assert.equal(e.route.id,'batch')
    assert.deepEqual(b.project,original)
    await press('confirm')
    assert.deepEqual(b.project,original)
    await press('commit')
    assert.equal(e.route.id,'home')
    const final=copy(original)
    for(const [i,clip] of final.clips.entries())if(expected[i]==='1'){
      clip.palette='Ember';clip.light='Radiant'
    }
    assert.deepEqual(b.project,final)
    results.push({method,n,unit,goal:expected.join(''),presses:trace.length,ms:trace.at(-1).ms,trace})
    b.undo()
    assert.deepEqual(b.project,original)
  }
}
console.table(lessons.map(({unit,ms,presses})=>({unit,presses,ms})))
console.table(results.map(({n,method,unit,presses,ms})=>({n,method,unit,presses,ms})))
const text=JSON.stringify({lessons,results},null,2)+'\n',path='research/results/rhythm-routes.json'
if(process.argv.includes('--check'))assert(readFileSync(path,'utf8')===text,'Route data changed')
else writeFileSync(path,text)
