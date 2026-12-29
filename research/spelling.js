// This is a copy-task simulation of switch actions, not an observation of people.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {Editor} from '../src/editor.js'
import {Book} from '../src/book.js'
import {SwitchScan} from '../src/scan.js'
import {startBoard} from '../src/keyboard.js'
import {alphabetRows} from '../src/spelling.js'
import {guesses} from '../src/letters.js'
import {completion} from '../models/completion.js'

const follow=process.argv.includes('--order')
const paths=process.argv.slice(2).filter(a=>!a.startsWith('--'))
const source=paths[0]||'work/phrases2.txt'
const phrases=readFileSync(source,'utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/).map(l=>l.trim().toLowerCase())
const pin=createHash('sha256').update(phrases.join('\n')+'\n').digest('hex')
assert.equal(pin,'4a0fdb068f4e6f3db0c713c51aa7a0dd15c50bc530bf628a95c630341fba7650')
const uncommon=readFileSync('research/SPELLING.md','utf8').split('\x60\x60\x60text\n')[1].split('\n\x60\x60\x60')[0].split('\n')
assert.equal(phrases.length,500)
assert.equal(uncommon.length,20)
const policies=follow?['original','rows','limited','ranked','order','joint']:['original','rows','always','limited','ranked']
const sets=[['standard',phrases],['uncommon',uncommon]]
let prosePin=''
if(follow){
  const words=readFileSync(paths[1]||'work/unseen.txt','utf8').toLowerCase().match(/[a-z]+/g)
  const at=words.findIndex((word,i)=>word==='when'&&words.slice(i,i+7).join(' ')==='when on board h m s beagle')
  assert.ok(at>=0)
  const prose=Array.from({length:160},(_,i)=>words.slice(at+i*6,at+i*6+6).join(' '))
  prosePin=createHash('sha256').update(prose.join('\n')+'\n').digest('hex')
  assert.equal(prosePin,'8bb14db9e6492924c49796a44ea08387b6ea5ce16cf995330ab023861d3b2c19')
  sets.push(['prose',prose])
}
const b=new Book()
const {step,extra}=b.prefs
// Compute the reference in a different way from the keyboard.
function reference(c){
  const rank=c.charCodeAt(0)-97
  return c===' '?step/2+extra/2:
    step*(1+Math.floor(rank/6))+extra+step/2+step*(rank%6)+step/2+((rank%6)===0?extra/2:extra)
}

function trial(target,policy,error){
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

function summary(rows){
  const total=key=>rows.reduce((n,r)=>n+r[key],0)
  return {n:rows.length,exact:total('exact'),length:total('length'),presses:total('presses'),ms:total('ms'),
    lettersMs:total('lettersMs'),offers:total('offers'),accepted:total('accepted'),covered:total('covered'),
    repair:total('repair'),repairTime:total('repairTime'),largestExcess:Math.max(...rows.map(r=>r.peakOver)),
    recognition:[500,1000,2000].map(extra=>total('ms')+extra*total('offers'))}
}
const rows=[],results=[]
for(const [set,data] of sets)for(const error of [0,1]){
  for(const policy of policies){
    const arm=data.map((target,line)=>({set,line:line+1,error,policy,...trial(target,policy,error)}))
    rows.push(...arm)
    const outcome=summary(arm)
    results.push({set,error,policy,...outcome})
    console.log(set,error,policy,outcome.presses,outcome.ms,outcome.exact)
  }
}
const comparisons=[]
for(const [set] of sets)for(const error of [0,1]){
  const candidates=rows.filter(r=>r.set===set&&r.error===error)
  const focus=follow?'joint':'limited'
  const limited=candidates.filter(r=>r.policy===focus)
  for(const against of policies.filter(p=>p!==focus)){
    const others=candidates.filter(r=>r.policy===against)
    const diffs=limited.map((r,i)=>r.ms-others[i].ms).sort((a,b)=>a-b),half=diffs.length/2
    comparisons.push({set,error,against,slower:diffs.filter(n=>n>0).length,tied:diffs.filter(n=>n===0).length,
      median:(diffs[half]+diffs[half-1])/2,worst:diffs.at(-1),best:diffs[0]})
  }
}
const body={source:'https://www.yorku.ca/mack/phrases2.txt',pin,step,extra,results,comparisons}
if(follow){
  body.prosePin=prosePin
  for(const r of results)r.orderSensitivity=[500,1000,2000].map(penalty=>r.ms+
    (['ranked','joint','order'].includes(r.policy)?(r.presses-r.n)*penalty:0))
}
for(const [key,content] of [['spelling.json',JSON.stringify(body,null,2)],
  ['spelling.csv',[Object.keys(rows[0]).join(','),...rows.map(r=>Object.values(r).join(','))].join('\n')]]){
  const path='research/results/'+(follow?key.replace('spelling','order'):key)
  if(process.argv.includes('--check'))assert.ok(readFileSync(path,'utf8')===content+'\n','Mismatch '+path)
  else writeFileSync(path,content+'\n')
}
