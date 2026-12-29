// Node test of the exact shipped document. jsdom supplies DOM events and Web Storage.
// A real Skia canvas backs every canvas element. It does not measure CSS, device
// input latency, screen reader speech, browser codec availability or switch hardware.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { parseImport } from '../src/book.js'
import { rehearsal } from '../src/replay.js'
import { createCanvas } from './surfaces.js'
import { intro } from '../src/domain.js'
const require=createRequire(import.meta.url)
const {JSDOM, VirtualConsole}=require('jsdom')
const source=readFileSync('docs/index.html','utf8')
const expectations=rehearsal()
const out='work/qa/'
mkdirSync(out,{recursive:true})
const report={runner:'jsdom + Skia. Deterministic key events. No layout or device measurement.',steps:[],downloads:[],errors:[]}

async function app(html=source,query='') {
  const events=new VirtualConsole()
  events.on('jsdomError',error=>{report.errors.push(String(error.message));console.error(error)})
  events.on('error',error=>{report.errors.push(String(error));console.error(error)})
  const dom=new JSDOM(html,{pretendToBeVisual:true,url:'https://studio.test/'+query,runScripts:'outside-only',virtualConsole:events})
  const w=dom.window, d=w.document
  const $=sel=>d.querySelector(sel)
  const frames=new Map()
  const backing=new WeakMap()
  const files=[]
  let count=0, now=10, file=null
  function getCanvas(el){
    if(backing.has(el))return backing.get(el)
    const raster=createCanvas(el.width,el.height)
    const ctx=raster.getContext('2d')
    const original=ctx.drawImage.bind(ctx)
    ctx.drawImage=(source,...args)=>original(backing.get(source)||source,...args)
    backing.set(el,raster)
    return raster
  }
  w.HTMLCanvasElement.prototype.getContext=function(){return getCanvas(this).getContext('2d')}
  w.HTMLCanvasElement.prototype.toBlob=function(callback){callback(new Blob([getCanvas(this).toBuffer('image/png')],{type:'image/png'}))}
  w.HTMLElement.prototype.scrollIntoView=function(){}
  w.URL.createObjectURL=blob=>{file=blob;return 'blob:https://studio.test/temporary'}
  w.URL.revokeObjectURL=()=>{}
  w.HTMLAnchorElement.prototype.click=function(){files.push({name:this.download,blob:file})}
  Object.defineProperty(w,'crypto',{value:globalThis.crypto})
  Object.assign(w,{Blob,File,TextEncoder,TextDecoder,structuredClone,Path2D:globalThis.Path2D})
  w.requestAnimationFrame=callback=>{frames.set(++count,callback);return count}
  w.cancelAnimationFrame=id=>frames.delete(id)
  w.performance.now=()=>now
  Object.defineProperty(d,'fonts',{value:{ready:Promise.resolve()}})
  function advance(ms){
    now+=ms
    const pending=[...frames.values()]
    frames.clear()
    for(const callback of pending)callback(now)
  }
  function event(type,key,code,repeat=false){
    const e=new w.KeyboardEvent(type,{code,key,repeat,bubbles:true,cancelable:true})
    ;(d.activeElement||d.body).dispatchEvent(e)
    return e
  }
  function press(key=' ',code='Space'){
    event('keydown',key,code)
    event('keyup',key,code)
  }
  function action(selector){
    const button=$(selector)
    if(!button)throw Error('Missing control '+selector+' in '+$('#menu-title')?.textContent)
    button.click()
  }
  const click=id=>action('[data-command="'+id+'"]')
  const lit=()=>$('[data-lit=true]')?.dataset.command
  async function choose(id){
    for(let j=0;j<24;j++){
      if(lit()===id){
        const here=$('[data-lit=true]')
        const current={id,menu:$('#menu-title').textContent,label:here.textContent,atMs:now+460}
        advance(460)
        assert.equal(lit(),id)
        press()
        await Promise.resolve()
        return current
      }
      advance(2400)
    }
    throw Error('Could not find '+id+' among '+[...d.querySelectorAll('[data-command]')].map(el=>el.dataset.command).join(',')+' in '+$('#menu-title')?.textContent)
  }
  function snap(id,name){writeFileSync(out+name+'.png',getCanvas($(id)).toBuffer('image/png'))}
  for(const script of d.scripts){
    if(script.type==='application/json')continue
    // Use a classic script element in the same Window realm as the shipped file.
    const {Script}=await import('node:vm')
    new Script(script.textContent,{filename:'bundle-'+(script.id||'studio')+'.js'}).runInContext(dom.getInternalVMContext())
  }
  await new Promise(resolve=>setImmediate(resolve))
  return {w,d,$,action,click,press,advance,event,choose,files,lit,snap,close:()=>w.close()}
}

async function keyboardCheck(){
  const pad=await app(source,'?write')
  const {w,d,$,press,choose,close}=pad
  const text=()=>$('.key-draft p').textContent
  const visible=()=>[...d.querySelectorAll('.key-grid .key-row')].map(row=>row.textContent)
  assert.deepEqual(visible(),['abcdef','ghijkl','mnopqr','stuvwx','yz.,?!'])
  assert.equal(w.localStorage.length,0)
  const count=d.querySelectorAll('#key-panel [data-order]').length
  assert.ok(count>=6&&count<=8)
  press()
  for(const id of ['row-4','key-1','row-0','key-0','erase','row-1','key-2','row-1','key-0','row-4','key-5'])await choose(id)
  assert.equal(text(),'zig!')
  assert.deepEqual(visible(),['abcdef','ghijkl','mnopqr','stuvwx','yz.,?!'])
  await choose('board-tools');await choose('mode');await choose('style-fixed')
  assert.equal(d.querySelectorAll('#key-panel [data-order]').length,0)
  assert.equal(text(),'zig!')
  await choose('done')
  assert.equal(w.localStorage.length,0)
  await choose('show')
  assert.equal($('#cinema').hidden,false)
  assert.equal($('#movie').getAttribute('aria-label'),'zig!')
  pad.advance(500);press()
  await choose('edit')
  await choose('exit')
  await choose('cancel')
  assert.equal(text(),'zig!')
  assert.equal(w.localStorage.length,0)
  await choose('done');await choose('card')
  const data=JSON.parse(w.localStorage.getItem('onebutton.studio.v1'))
  assert.equal(data.state.projects.at(-1).clips[0].caption,'zig!')
  assert.equal(data.state.phrases.length,0)
  report.keyboard='Guided grid, correction, fixed order, full-screen display, cancellation and explicit card save.'
  close()
  assert.deepEqual(report.errors,[])
  console.log('Switch keyboard passed guided and fixed-order input, error repair, exact output and save boundaries.')
}
await keyboardCheck()
if(!process.argv.includes('--keyboard'))try{
  const screen=await app()
  const {w,$,action,press,advance,event,choose,lit,snap}=screen
  assert.equal($('#title').textContent,intro().title)
  assert.equal(w.document.querySelectorAll('.shot').length,7)
  assert.equal($('#film-count').textContent,'7 shots · 00:34')
  assert.equal($('#choices .choice').textContent,'Explore ideas')
  snap('#stage','home')
  const first=event('keydown',' ','Space')
  assert.ok(first.defaultPrevented)
  advance(450)
  event('keydown',' ','Space',true)
  assert.equal(lit(),'explore')
  assert.equal($('#menu-title').textContent,'Director’s chair')
  event('keyup',' ','Space')
  for(const row of expectations.frames){
    const current=await choose(row.id)
    assert.equal(current.menu,row.menu)
    assert.ok(current.label.includes(row.choice))
    report.steps.push(current)
    if(row.id==='hold')assert.ok($('#overlay svg'))
    if(row.id==='name-0')assert.match($('#explain').textContent,/Undertow/)
    if(row.id==='undo')assert.match($('#explain').textContent,/Undid Undertow/)
  }
  report.replayPulses=report.steps.length+1
  assert.equal(report.replayPulses,31)
  assert.equal($('#stage').getAttribute('aria-label'),'I made this for you.')
  snap('#stage','message')
  const exportCurrent=async id=>{
    for(const target of ['studio','export',id])await choose(target)
    await new Promise(resolve=>setImmediate(resolve))
    await choose('save')
    const f=screen.files.at(-1)
    assert.ok(f.blob.size>0)
    report.downloads.push({name:f.name,bytes:f.blob.size})
    return f
  }
  const doc=await exportCurrent('project')
  assert.deepEqual(parseImport(await doc.blob.text()).project,expectations.message)
  const html=await (await exportCurrent('player')).blob.text()
  assert.ok(!html.includes('I changed my mind.'))
  const player=await app(html)
  assert.equal(player.$('h1').textContent,expectations.message.title)
  assert.equal(player.$('canvas').getAttribute('aria-label'),'I made this for you.')
  player.press()
  assert.equal(player.$('button').textContent,'Pause')
  player.advance(2700)
  player.press()
  assert.equal(player.$('button').textContent,'Resume')
  player.close()
  const track=await exportCurrent('rig')
  const magic=new DataView(await track.blob.arrayBuffer()).getUint32(0,true)
  assert.equal(magic,0x46546c67)
  await choose('present')
  await choose('show')
  assert.equal($('#cinema').hidden,false)
  advance(500)
  press()
  assert.equal($('#cinema').hidden,true)
  w.dispatchEvent(new w.Event('blur'))
  assert.equal(lit(),undefined)
  advance(5000)
  press()
  assert.equal(lit(),'show')
  advance(40)
  press()
  assert.equal($('#cinema').hidden,true)
  screen.close()

  const pace=await app(source,'?pace')
  assert.equal(pace.$('#pace-label').textContent,'Find your pace')
  pace.press()
  assert.equal(pace.$('#pace-label').textContent,'Explore ideas')
  pace.advance(80)
  pace.press()
  assert.equal(pace.$('#pace-label').textContent,'Explore ideas')
  for(const ms of [1900,2000,100000,1900,2000]){
    pace.advance(ms)
    pace.press()
    assert.equal(pace.w.localStorage.length,0)
  }
  assert.equal(pace.$('#menu-title').textContent,'Try 3 s per choice?')
  pace.advance(2000)
  pace.press()
  assert.equal(pace.lit(),'use')
  pace.advance(2350)
  assert.equal(pace.lit(),'use')
  pace.press()
  const adopted=JSON.parse(pace.w.localStorage.getItem('onebutton.studio.v1'))
  assert.equal(adopted.prefs.step,3000)
  assert.equal(pace.w.localStorage.length,1)
  assert.ok(!JSON.stringify(adopted).includes('100000'))
  pace.close()
  const pause=await app(source,'?pace')
  pause.press()
  pause.w.dispatchEvent(new pause.w.Event('blur'))
  assert.equal(pause.$('#cinema').hidden,true)
  assert.equal(pause.w.localStorage.length,0)
  pause.close()
  const study=await app(source,'?trial&check')
  assert.equal(study.$('#menu-title').textContent,'Check my intention')
  assert.equal(study.w.localStorage.length,0)
  study.close()
  const demo=await app(source,'?trial&demo')
  assert.equal(demo.$('#menu-title').textContent,'From whale to words')
  demo.press()
  await demo.choose('watch')
  assert.equal(demo.$('#cinema').hidden,false)
  demo.advance(500)
  demo.press()
  await demo.choose('try')
  assert.equal(demo.$('#menu-title').textContent,'Undertow')
  assert.ok(demo.$('.undo').disabled)
  demo.close()
  report.pace='No timed navigation, no changes on blur, explicit adoption after a long rest'
  const line=await app(source,'?trial&line')
  assert.equal(line.$('#title').textContent,'A Question Takes Wing')
  line.press()
  for(const id of ['pencil','up','right','up','right','finish','across'])await line.choose(id)
  const waitForLine=async()=>{
    for(let i=0;i<1000&&line.$('[data-command=stop]');i++)await new Promise(r=>setTimeout(r,5))
    assert.ok(!line.$('[data-command=stop]'))
  }
  await waitForLine()
  assert.equal(line.d.querySelectorAll('.shot[data-proposed="Change"]').length,5)
  await line.choose('confirm')
  await waitForLine()
  await line.choose('commit')
  await waitForLine()
  assert.match(line.$('#explain').textContent,/Changed 5 shots/)
  line.snap('#stage','new-stroke')
  for(const id of ['studio','export','project'])await line.choose(id)
  await new Promise(resolve=>setImmediate(resolve))
  await line.choose('save')
  const remade=parseImport(await line.files[0].blob.text()).project
  assert.deepEqual(remade.clips.map(c=>c.ink.style),['Star map','Ribbon fish','Wings','Wings','Star map'])
  for(const c of remade.clips)assert.deepEqual(c.ink.points,[[4,4],[4,3],[5,3],[5,2],[6,2]])
  assert.equal(line.w.localStorage.length,0)
  report.figures='Redrew five figures through the scanner, reviewed and applied, and reparsed the exported project.'
  for(const id of ['studio','projects','backup','prepare'])await line.choose(id)
  await new Promise(resolve=>setImmediate(resolve))
  await line.choose('save')
  const backup=line.files.at(-1)
  assert.equal(backup.name,'Private-One-Button.library.json')
  assert.equal(parseImport(await backup.blob.text()).library.projects.length,2)
  line.close()
  const receiver=await app()
  const picker=receiver.$('#file')
  Object.defineProperty(picker,'files',{value:[new File([backup.blob],backup.name)]})
  await picker.onchange()
  assert.equal(receiver.$('#menu-title').textContent,'Add to this library?')
  assert.equal(receiver.w.localStorage.length,0)
  receiver.press()
  await receiver.choose('merge')
  const savedStudio=()=>JSON.parse(receiver.w.localStorage.getItem('onebutton.studio.v1')).state
  assert.deepEqual(savedStudio().projects[1],remade)
  await receiver.choose('undo')
  assert.equal(savedStudio().projects.length,1)
  receiver.close()
  report.backup='Restored through the application file handler and scan approval. An Undo returned to the original library.'
  const clicker=await app(source,'?switch=click')
  clicker.action('#stage')
  assert.equal(clicker.lit(),'explore')
  clicker.advance(500)
  clicker.action('#stage')
  assert.equal(clicker.$('#menu-title').textContent,'Explore ideas')
  clicker.advance(500)
  clicker.action('#stage')
  assert.equal(clicker.$('#menu-title').textContent,'Another take')
  clicker.advance(500)
  clicker.action('#stage')
  assert.equal(clicker.$('#preview-tag').textContent,'Preview')
  clicker.snap('#stage','idea')
  await clicker.choose('back')
  assert.ok(clicker.$('.undo').disabled)
  clicker.close()
  const original=await app(readFileSync('docs/film.html','utf8'))
  original.press('Enter','Enter')
  for(const time of [0,6200,10800,16000,20000,25800,29000,34200]){
    original.advance(time-(original.time||0))
    original.time=time
  }
  assert.equal(original.$('button').textContent,'Replay')
  original.close()
  const desk=await app(source,'?desk')
  const settled=async()=>{
    for(let n=0;n<800&&desk.$('[data-command=stop]');n++)await new Promise(resolve=>setTimeout(resolve,5))
    assert.equal(desk.$('[data-command=stop]'),null)
    assert.notEqual(desk.$('#menu-title').textContent,'No package created',desk.$('#explain').textContent)
  }
  desk.press()
  await desk.choose('sample')
  await settled()
  await desk.choose('desk-agent')
  await desk.choose('example')
  assert.equal(desk.$('[data-command=review]'),null)
  await desk.choose('desk-compare')
  for(const entry of ['mine','accept','accept'])await desk.choose(entry)
  await desk.choose('review')
  await settled()
  await desk.choose('build')
  await settled()
  await desk.choose('save-zip')
  await desk.choose('save-receipt')
  assert.equal(desk.files.length,2)
  const receipt=JSON.parse(await desk.files[1].blob.text())
  assert.equal(receipt.files.length,4)
  assert.ok(receipt.files.every(f=>!f.path.includes('draft')))
  writeFileSync(out+'desk.zip',new Uint8Array(await desk.files[0].blob.arrayBuffer()))
  writeFileSync(out+'desk.receipt.json',JSON.stringify(receipt))
  await desk.choose('done')
  await desk.choose('desk-new')
  await desk.choose('pack')
  await settled()
  await desk.choose('review')
  await settled()
  await desk.choose('build')
  await settled()
  await desk.choose('save-zip')
  await desk.choose('save-receipt')
  const media=JSON.parse(await desk.files[3].blob.text())
  assert.equal(media.files.length,5)
  assert.ok(media.files.some(f=>f.path.endsWith('.glb')))
  writeFileSync(out+'project.zip',new Uint8Array(await desk.files[2].blob.arrayBuffer()))
  writeFileSync(out+'project.receipt.json',JSON.stringify(media))
  report.filmFiles=media.files.map(f=>f.path)
  await desk.choose('done')
  await desk.choose('back')
  for(const id of ['words','draw','up','right','down','right','finish','gesture','save','name-0','quick','scope','match']){
    await desk.choose(id)
  }
  await settled()
  assert.equal(desk.$('#menu-title').textContent,'Across this film')
  assert.match(desk.$('#explain').textContent,/4 shots would change/)
  await desk.choose('confirm')
  await settled()
  await desk.choose('commit')
  await settled()
  assert.match(desk.$('#explain').textContent,/Changed 4 shots/)
  await desk.choose('undo')
  assert.match(desk.$('#explain').textContent,/Undid Undertow/)
  report.batch='A drawn bend was transferred to all four matching shots in one transaction, then undone.'

  for(const id of ['quick','scope','check-scope','one-slip'])await desk.choose(id)
  const expected=intro().clips.map(c=>c.actor==='Sky whale')
  let answers=0
  while(desk.$('[data-command=yes]')){
    const index=Number(desk.$('#menu-title').textContent.match(/[0-9]+/)[0])-1
    assert.ok(desk.$('#shot-summary strong').textContent.endsWith(String(index+1)))
    await desk.choose(expected[index]!==(answers++===0)?'yes':'no')
    assert.ok(answers<42)
  }
  assert.equal(desk.$('#menu-title').textContent,'Check the result')
  assert.deepEqual([...desk.d.querySelectorAll('.shot')].map(b=>b.dataset.proposed==='Change'),expected)
  await desk.choose('evidence')
  const answerCheck=await desk.files.at(-1).blob.text()
  writeFileSync(out+'studio.witness.json',answerCheck)
  assert.equal(JSON.parse(answerCheck).selected,expected.map(Number).join(''))
  await desk.choose('ready')
  await settled()
  await desk.choose('confirm')
  await settled()
  await desk.choose('commit')
  await settled()
  assert.match(desk.$('#explain').textContent,/Changed 4 shots/)
  await desk.choose('undo')
  report.witness={answers,flip:1,selected:JSON.parse(answerCheck).selected}
  desk.close()
  report.standalone=true
  assert.deepEqual(report.errors,[])
  console.log('Built document passed',report.replayPulses,'simulated key pulses, click input, held key, focus loss, independent player and',report.downloads.length,'file exports.')
}finally {
  writeFileSync(out+'dom-report.json',JSON.stringify(report,null,2)+'\n')
}
