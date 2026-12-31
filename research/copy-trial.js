// This is a copy-task simulation of switch actions, not an observation of people.
import assert from 'node:assert/strict'
import {Editor} from '../src/editor.js'
import {Book} from '../src/book.js'
import {SwitchScan} from '../src/scan.js'
import {startBoard} from '../src/keyboard.js'
import {alphabetRows} from '../src/spelling.js'
import {guesses} from '../src/letters.js'
import {completion} from '../models/completion.js'

const b=new Book()
const {step,extra}=b.prefs
// Compute the reference in a different way from the keyboard.
function reference(c){
  const rank=c.charCodeAt(0)-97
  return c===' '?step/2+extra/2:
    step*(1+Math.floor(rank/6))+extra+step/2+step*(rank%6)+step/2+((rank%6)===0?extra/2:extra)
}

export function trial(target,policy,error){
  const e=new Editor(b)
  let sent=null
  const writer={title:'Compose',content:'',limit:180,upper:false,commit:str=>{sent=str;e.home()}}
  const old=policy==='original'
  if(old)e.go('write',writer)
  const w=old?e.route:startBoard(e,writer,policy==='rows'?'fixed':policy)
  const s=new SwitchScan(b.prefs)
  let time=0,presses=1,lettersMs=0,baseMs=0,peakOver=0,offers=0,accepted=0,covered=0,repair=0,repairTime=0
  let screen=e.view()
  assert.equal(s.pulse(0,screen.items.length).type,'start')
  function choose(id){
    const i=screen.items.findIndex(x=>x.id===id)
    assert.ok(i>=0,'Unavailable command '+id+' on '+screen.title)
    while(s.index!==i){
      time=s.until
      assert.ok(s.tick(time)&&s.running)
    }
    time+=s.span()/2
    const event=s.pulse(time,screen.items.length)
    assert.deepEqual(event,{type:'pick',index:i})
    screen.items[i].run()
    screen=e.view()
    s.open(screen.items.length,time)
    presses++
  }
  function insert(remaining){
    const c=remaining[0]
    const row=alphabetRows.findIndex(r=>r.includes(c))
    if(old){
      const choices=guesses(completion,w.content)
      const index=choices.findIndex(g=>g.append.length>1&&remaining.startsWith(g.append))
      if(screen.items.some(x=>x.id==='predict'))offers++
      if(index>=0){
        choose('predict')
        choose('complete-'+index)
        accepted++
        covered+=choices[index].append.length
        return
      }
      if(c===' '){choose('space');return}
      choose('letters')
      choose('letters-'+row)
      choose('glyph-'+alphabetRows[row].indexOf(c))
    }else{
      const hints=screen.keyboard.hints
      if(hints.length)offers++
      const index=hints.findIndex(v=>remaining.startsWith(v))
      if(index>=0){
        choose('offer-'+index)
        accepted++
        covered+=hints[index].length
      }else if(c===' ')choose('pad-space')
      else{
        choose('row-'+row)
        choose('key-'+alphabetRows[row].indexOf(c))
      }
    }
  }
  let injected=false
  for(;;){
    if(error&&!injected&&w.content.length*2>=target.length){
      const start=time,prior=presses,original=w.content
      insert(target[original.length]==='x'?'q':'x')
      assert.equal(w.content.length,original.length+1)
      choose(old?'delete':'erase')
      assert.equal(w.content,original)
      repair=presses-prior
      repairTime=time-start
      injected=true
    }
    if(w.content===target)break
    const prior=w.content.length,start=time
    insert(target.slice(prior))
    assert.ok(w.content.length>prior&&target.startsWith(w.content))
    lettersMs+=time-start
    for(const c of w.content.slice(prior))baseMs+=reference(c)
    peakOver=Math.max(peakOver,10*lettersMs-11*baseMs)
    if(['limited','joint','order'].includes(policy))assert.ok(peakOver<=20*step,'Budget exceeded')
    if(policy==='rows')assert.equal(lettersMs,baseMs)
  }
  if(error)assert.ok(injected)
  choose('done')
  assert.equal(sent,target)
  return {length:target.length,presses,ms:time,lettersMs,baseMs,peakOver:peakOver/10,offers,accepted,covered,repair,repairTime,exact:1}
}
export {step,extra}
