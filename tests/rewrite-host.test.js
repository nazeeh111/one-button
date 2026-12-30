import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {readFileSync} from 'node:fs'
import {Pad,Shelf,storageKey} from '../rewrite/pad.js'
import {Station,linesOf} from '../rewrite/station.js'
import {preview} from '../rewrite/app.js'
import {Conductor} from '../workshop/conductor.js'
import {Session,collection,demonstrations} from '../rewrite/session.js'
import {SelectionGate,ordinaryTextArea} from '../protocol/selection.js'
import {parseLine,recipe,demonstrate,resolve,Rewrite} from '../protocol/rewrite.js'
import {probeFor,probeLines} from '../protocol/probes.js'

const before=demonstrations[0].text
const after='Park, M. — 007\nLane, T. — 011\nReed, J. — 042\nLake, A. — 052'
const scene='Mist, R. — 02\nSun, W. — 14\nTide, T. — 03\nStar, F. — 21'
const single=recipe([{form:'raw',via:['w0']}])
function storage(raw=null){
  const store={raw,read:0,written:0,
    getItem(key){assert.equal(key,storageKey);this.read++;return this.raw},
    setItem(key,value){assert.equal(key,storageKey);this.written++;this.raw=value}}
  return store
}
class Actor {
  constructor(store=null){
    this.t=0
    this.presses=0
    this.outputs=[]
    this.pad=new Pad(demonstrations[0],new Shelf(store))
    this.editor=new Station(this.pad,{changed:v=>this.drive.open(v),pause:()=>this.drive.rest(),save:(data,file,type)=>this.outputs.push({data,file,type})})
    this.drive=new Conductor(this.editor,()=>this.t)
    this.editor.home()
  }
  get page(){return this.drive.page}
  get scan(){return this.drive.scan}
  get current(){return this.pad.current.text}
  edge(){
    this.presses++
    return this.drive.press(this.t)
  }
  wait(){
    this.t=this.scan.until
    assert.equal(this.drive.tick(this.t),true)
  }
  wake(){
    if(!this.scan.running){
      this.t+=1500
      const old=this.current
      assert.equal(this.edge().type,'start')
      assert.equal(this.current,old)
    }
    return this
  }
  path(path){
    for(const key of path.split(' ')){
      this.wake()
      const i=this.page.items.findIndex(o=>o.id===key)
      assert.ok(i>=0,key+' in '+this.page.title+' '+this.page.items.map(v=>v.id))
      for(let j=0;this.scan.index!==i&&j<this.page.items.length;j++)this.wait()
      assert.ok(this.scan.running);assert.equal(this.scan.index,i)
      this.t=this.scan.start+this.scan.span()/2
      assert.equal(this.edge().type,'pick')
    }
    return this
  }
  quiet(){
    for(let j=0;j<100&&this.scan.running;j++)this.wait()
    assert.ok(!this.scan.running)
    return this
  }
}
test('a continuous one-switch route teaches, saves, applies, reuses, undoes and forgets on the actual scan clock',()=>{
  const store=storage(),a=new Actor(store)
  assert.equal(a.current,before)
  a.path('credits reply1 reply0 reply1 remember cancel')
  assert.equal(store.written,0)
  a.path('remember confirm review before next previous back cancel')
  assert.equal(store.written,1)
  assert.doesNotMatch(store.raw,/Mina|042|Ana|Park|Lane/)
  assert.equal(a.current,before)
  a.path('review replace')
  assert.equal(a.current,after)
  a.path('examples demo1 library saved0 use review replace')
  assert.equal(a.current,scene)
  a.path('undo')
  assert.equal(a.current,demonstrations[1].text)
  a.path('redo output download cancel')
  assert.equal(a.outputs.length,0)
  a.path('download confirm')
  assert.equal(a.outputs[0].data,scene)
  a.path('library saved0 export confirm forget confirm exit')
  assert.equal(store.raw,collection([]))
  assert.equal(a.outputs[1].type,'application/json')
  assert.doesNotMatch(a.outputs[1].data,/River|Mina|042/)
  assert.deepEqual(new Shelf(store).recipes,[])
  a.path('output clear confirm')
  assert.equal(a.pad.past.length+a.pad.future.length,0)
  assert.equal(a.current,before)
})
test('no reply, stale input, tab loss, a slow recovery and a late press cannot grant a replacement',()=>{
  const a=new Actor()
  a.wake()
  const first=a.drive.serial
  assert.equal(a.edge().type,'ignored')
  a.wait();a.t+=20
  assert.equal(a.edge().type,'clarify')
  a.path('neither credits reply1 reply0 reply1 review')
  assert.ok(!a.drive.select(0,first))
  assert.equal(a.page.items[0].id,'cancel')
  a.quiet().wake()
  assert.equal(a.current,before)
  assert.equal(a.drive.layer,'recover')
  a.path('slower')
  assert.ok(a.scan.span(1)>=4000)
  assert.equal(a.page.items[0].id,'cancel')
  a.drive.rest('blur')
  a.wake().path('resume cancel review')
  a.pad.set({name:'Changed elsewhere',text:'Another line'})
  a.path('replace')
  assert.equal(a.current,'Another line')
  assert.equal(a.pad.version,1)
})
test('the pad can start empty of authored text and spell, change, rearrange, and protect individual lines',()=>{
  const a=new Actor()
  a.path('write new letters0 char0 letters0 char1 done write add letters4 char0 done')
  assert.equal(a.current,'ab\ny')
  a.path('write line line1 up')
  assert.equal(a.current,'y\nab')
  a.path('write line line0 spell letters4 char1 done')
  assert.equal(a.current,'yz\nab')
  a.path('teach build field field0 upper test lines line1 protect review replace')
  assert.equal(a.current,'YZ\nab')
  assert.deepEqual(linesOf('a\r\n\r\nb\r'),[{value:'a',ending:'\r\n'},{value:'',ending:'\r\n'},{value:'b',ending:'\r'}])
})
test('file and paste are optional. Accept only declared text, review every incoming recipe and show the exact result',()=>{
  const a=new Actor()
  const sample='café 1 / zéro\r\n🏮 Light 590\r\n'
  a.editor.receive(sample)
  assert.equal(a.current,before)
  a.path('confirm')
  assert.equal(a.current,sample)
  assert.throws(()=>a.editor.receive('secret\u202e'))
  assert.throws(()=>a.editor.receive('{"script":"run"}',true))
  a.editor.receive(JSON.stringify(single),true)
  a.path('try review')
  const displayed=preview(a.pad,a.page,null)
  assert.equal(displayed.split,true)
  assert.deepEqual(displayed.rows.map(v=>v.after),['zéro','Light'])
  a.path('replace')
  assert.equal(a.current,'zéro\r\nLight\r\n')
  assert.deepEqual(a.pad.shelf.recipes,[])
})
test('malformed libraries, concurrent edits, unavailable storage and failed readback are protected',()=>{
  const raw=collection([single])
  for(const bad of ['{"format":"future"}',JSON.stringify({...JSON.parse(raw),newData:123}),'not json']){
    const st=storage(bad),shelf=new Shelf(st)
    assert.equal(shelf.protected,true)
    assert.throws(()=>shelf.update(raw));assert.equal(st.written,0);assert.equal(st.raw,bad)
  }
  const st=storage(raw),shelf=new Shelf(st)
  assert.equal(st.written,0)
  st.raw=collection([])
  assert.throws(()=>shelf.update(raw));assert.equal(st.written,0)
  const broken=storage()
  broken.setItem=()=>{}
  const loser=new Shelf(broken)
  assert.throws(()=>loser.update(raw))
  assert.equal(loser.protected,true)
  const blocked=new Shelf({getItem(){throw Error('denied')}})
  assert.ok(blocked.protected)
  const local=new Shelf()
  local.update(raw)
  assert.deepEqual(local.recipes,[single])
  assert.throws(()=>local.update('{"recipes":[]}'))
})
test('a selection receipt requires the exact target, revision, range, source and the issued approval. No retry after uncertainty',()=>{
  const original={target:{},revision:1,start:2,text:'café',editable:true,protected:false}
  let active=original,writes=0,gate,review
  const port={read:()=>active,replace:(old,value)=>{
    writes++;assert.equal(old.text,original.text);assert.equal(value,'changed')
    assert.equal(gate.approve(review),'refused');assert.equal(gate.read(),null)
    throw Error('interrupted after dispatch')
  }}
  gate=new SelectionGate(port)
  for(const delta of [{revision:2},{target:{}},{start:0},{text:'cafe\u0301'},{protected:true},{editable:false}]){
    active=original
    assert.equal(gate.read(),original.text)
    review=gate.prepare('changed')
    active={...active,...delta}
    assert.equal(gate.approve(review),'refused')
    assert.equal(writes,0)
  }
  active=original
  gate.read()
  const canceled=gate.prepare('changed')
  gate.cancel()
  assert.equal(gate.approve(canceled),'refused')
  review=gate.prepare('changed')
  assert.equal(gate.approve({...review}),'refused')
  assert.equal(gate.approve(review),'uncertain')
  assert.equal(gate.approve(review),'refused')
  assert.equal(writes,1)
})
test('explicit editor registration restricts range writes and disconnects. Standard input events invalidate even if wording returns',()=>{
  class Editor extends EventTarget{
    localName='textarea';isConnected=true;value='Use a diagram here';selectionStart=4;selectionEnd=13
    maxLength=-1;ownerDocument={defaultView:{Event}}
    getAttribute(k){return k==='data-one-button'?'plain-text':null}
    matches(){return false}
    closest(){return null}
    setRangeText(value,i,j,mode){
      assert.equal(mode,'select')
      this.value=this.value.slice(0,i)+value+this.value.slice(j)
      this.selectionStart=i;this.selectionEnd=i+value.length
    }
  }
  const el=new Editor()
  assert.throws(()=>ordinaryTextArea({localName:'input'}))
  const {gate,disconnect}=ordinaryTextArea(el)
  assert.equal(gate.read(),'a diagram')
  let review=gate.prepare('a film')
  el.dispatchEvent(new Event('input'))
  assert.equal(gate.approve(review),'refused')
  gate.read();review=gate.prepare('a film')
  assert.equal(gate.approve(review),'confirmed')
  assert.equal(el.value,'Use a film here')
  el.form={};assert.equal(gate.read(),null)
  el.form=null;el.readOnly=true;assert.equal(gate.read(),null)
  el.readOnly=false;assert.equal(gate.read(),'a film')
  disconnect()
  assert.equal(gate.read(),null)
})
test('a public What if never leaks a source line, can be skipped, undone or completed without changing any active record',()=>{
  const a=new Actor()
  a.path('credits reply1 reply0 reply1 probe')
  const f=a.page.view.frame
  assert.equal(f.key,'probe')
  assert.ok(probeLines().some(o=>o.value===f.original))
  assert.ok(!f.original.includes('Mina'))
  assert.equal(preview(a.pad,a.page,null).rows.length,1)
  a.path('skip')
  const beforeTest=a.page.view.frame.table
  a.path('probe answer0 undo')
  assert.equal(a.page.view.frame.remaining,f.remaining)
  for(let i=0;i<20&&a.page.view.frame.key==='probe';i++)a.path('answer0')
  assert.equal(a.page.view.frame.key,'ready')
  assert.deepEqual(a.page.view.frame.table,beforeTest)
  a.path('undo')
  assert.ok(a.page.view.frame.remaining>1)
})
test('teach a different meaning for a familiar field, preserve the other answers and roll back just that decision',()=>{
  const a=new Actor(storage(collection([single])))
  a.path('library saved0 use meaning part0 teach line0 token0 teach')
  while(a.page.view.frame.key==='ask')a.path('reply0')
  assert.equal(a.page.view.frame.table[0].after,'Mina')
  assert.deepEqual(a.pad.shelf.recipes,[single])
  a.path('tools new new library saved0 use')
  assert.equal(a.page.view.frame.table[0].after,'Park')
  const r=new Rewrite(before,single)
  r.teachAgain(0,0,0,0)
  assert.throws(()=>r.teachAgain(0,0,1,0))
  r.undo()
  assert.deepEqual(r.rule,single)
})
test('the public editor and bridge ship offline and never open a network data service or ask to read the clipboard',()=>{
  const html=readFileSync('docs/rewrite.html','utf8')
  const data=html.match(/<script>([\s\S]+?)<\/script>/)[1]
  new Script(data)
  assert.doesNotMatch(data,/navigator\.clipboard|fetch\(|XMLHttpRequest|WebSocket|eval\(|new Function\(/)
  const a=demonstrate(parseLine('B / C 03'),1)
  const show=probeFor(a)
  assert.ok(show.options.every(o=>o.via.every(q=>resolve(parseLine(show.example),q,a.form)===o.value)))
  assert.ok(!probeFor({form:'initial',via:['N0','N1']}))
  assert.doesNotMatch(html,/%%[A-Z]+%%/)
})
test('hovering over one answer projects its effect across other lines without filling an unknown or granting a write',()=>{
  const a=new Actor()
  a.path('credits')
  const original=a.editor.session.lesson
  const stable=JSON.stringify(original.preview())
  const [ana,reed]=a.page.items
  assert.equal(ana.label,'Ana')
  assert.equal(reed.label,'Reed')
  const f1=preview(a.pad,a.page,ana),f2=preview(a.pad,a.page,reed)
  assert.ok(f1.forecast&&f2.forecast)
  assert.deepEqual(f1.rows[3].parts[0],'Dawn')
  assert.deepEqual(f2.rows[3].parts[0],'Lake')
  assert.equal(f1.right,'Ana, …. — …')
  assert.equal(f2.right,'Reed, …. — …')
  assert.equal(f1.rows[2].parts[2],undefined)
  assert.equal(JSON.stringify(original.preview()),stable)
  assert.equal(original.count,100)
  assert.equal(a.pad.version,0)
  a.path('reply1 reply0')
  const v=original.previewAnswer(1,original.generation)
  assert.equal(v.allowed,false)
  assert.equal(v.hypothetical,true)
  assert.equal(v.after,after)
  assert.throws(()=>original.output(original.generation))
  assert.equal(a.current,before)
})
test('a mouse switch can be activated, slowed and disabled by the scanning choices',()=>{
  const a=new Actor()
  a.path('access click cancel click confirm')
  assert.equal(a.editor.prefs.click,true)
  a.path('click back')
  assert.equal(a.editor.prefs.click,false)
  assert.ok(a.page.view.home)
})
