import test from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {Director} from '../recut/cut-menu.js'
import {CutBook} from '../recut/cutbook.js'
import {readSession,localCut} from '../recut/reel.js'
import {duration,plan,satisfies} from '../recut/timing.js'
import {demonstrate,lessons,transfer,exportMoves,importMoves,predict,distinguish} from '../protocol/exchange.js'
import {readings,consequences,byHand,allowance} from '../recut/trades.js'
import {setupKite,openingDraft,transferExample} from '../recut/kite.js'
import {directorFixture} from '../recut/benchmark/fixture.js'
import {rng} from '../src/domain.js'

const session=name=>readSession(readFileSync('demo/recut/'+name+'.onecut.json','utf8'))
function teacher(){
  const b=new CutBook(setupKite())
  const initial=b.current
  b.apply(b.saveRange(openingDraft(b),2))
  b.setExchange(readings(initial,b.current))
  return b
}
const go=(d,...ids)=>{for(const key of ids)d.choose(key,d.serial)}
test('the takeover reconstructs all four approved projects from the switch performance',()=>{
  assert.deepEqual(setupKite(),session('first'))
  const b=teacher()
  assert.deepEqual(b.current,session('keep-the-kite'))
  assert.deepEqual(transferExample(),session('after-the-question'))
  assert.deepEqual(transferExample(true),session('cards'))
  assert.equal(b.exchange.length,150)
  const {viable,reasons,unanimous}=consequences(transferExample(),b.exchange)
  assert.equal(unanimous,false)
  assert.equal(viable.length,27)
  assert.equal(reasons.reduce((n,a)=>n+a.programs.length,0),96)
  const target=viable.find(a=>a.i===2&&a.j===0&&a.amount===8)
  assert.equal(target.programs.length,2)
  b.narrow(target.programs)
  const other=consequences(transferExample(true),b.exchange)
  assert.equal(other.unanimous,true)
  assert.deepEqual(other.viable[0].after,[106,47,72,135])
  b.widen()
  assert.equal(b.exchange.length,150)
  b.narrow(target.programs);b.setExchange(null)
  assert.equal(b.exchange,null);assert.equal(b.canWiden,false)
  assert.throws(()=>b.widen())
})
test('a person can reject the inferred move, see alternatives and decide whether to teach',()=>{
  const d=new Director({kite:true})
  go(d,'longer','spare','apply','teach','back')
  assert.equal(d.book.exchange,null)
  go(d,'teach','keep','wing','back')
  assert.equal(d.book.exchange.length,150)
  assert.equal(d.s.cut.length,7)
  go(d,'wing','apply','choose','value0','value0','preview','refine','back','back')
  assert.equal(d.book.exchange.length,150)
  assert.deepEqual(d.s.cut.map(duration),[65,43,30,54,96])
  go(d,'direct','trade','reuse','choose','value0','value0','preview','apply')
  assert.equal(d.book.exchange.length,150)
  assert.deepEqual(d.s.cut.map(duration),[73,43,22,54,96])
  go(d,'rules','undo','direct','trade','reuse','choose','value0','value0','preview','refine','accept')
  assert.equal(d.book.exchange.length,2)
  go(d,'next-film','cards','apply','choose','preview','apply')
  assert.deepEqual(d.s.cut.map(duration),[106,47,72,135])
  go(d,'direct','trade','explain','widen')
  assert.equal(d.book.exchange.length,150)
  go(d,'forget','delete')
  assert.equal(d.book.exchange,null)
})
test('blocked meanings are never converted to consent and unrelated applications can ask again',()=>{
  const b=teacher()
  const again=importMoves(exportMoves(b.exchange))
  assert.deepEqual(again,b.exchange)
  const uncertain=transfer({values:[9,7,3],limits:[20,30,30]},again)
  assert.ok(uncertain.reasons.length>0&&!uncertain.unanimous)
  assert.equal(uncertain.viable.length+uncertain.reasons.length>0,true)
  const exact=again.find(q=>q[0][0]==='end'&&q[1][0]==='start'&&q[2][0]==='giver')
  const unclocked={values:[48,56,48,48,40],limits:[80,80,80,80,80]}
  assert.deepEqual(predict(unclocked,exact).after,[60,56,36,48,40])
  assert.equal(transfer(unclocked,[exact],()=>false).viable.length,0)
  const clock=[exact[0],exact[1],['clock',1,1]]
  const partial=transfer(unclocked,[exact,clock])
  assert.equal(partial.viable.length,1)
  assert.equal(partial.unanimous,false)
  const first=again.find(q=>q[0][0]==='start'&&q[1][0]==='start'&&q[2][0]==='clock')
  assert.equal(predict({...unclocked,rate:[30,1]},first).amount,30)
  assert.equal(predict({...unclocked,rate:[24000,1001]},first).amount,24)
  assert.throws(()=>lessons([exact,exact]))
  assert.throws(()=>importMoves('{"format":"OneButton/exchange-1","programs":[1]}'))
  assert.throws(()=>importMoves('{"format":"OneButton/exchange-1","programs":[],"code":""}'))
  assert.throws(()=>b.narrow([[['start',2],['end',4],['units',18,1]]]))
  assert.throws(()=>demonstrate(unclocked,[48,56,48,48,40]))
  assert.throws(()=>demonstrate(unclocked,[48,56,48,49,40]))
  assert.throws(()=>predict(unclocked,[['other',1],['end',4],['units',1,1]]))
})
test('the announced manual trade interval is exactly the set of legal transfers, even with absolute cues',()=>{
  const rand=rng(77192)
  for(let run=0;run<80;run++){
    const s=localCut(40,'24',false,4)
    s.spec.target=12+Math.floor(rand()*27)
    s.cut=plan(s.spec)
    const i=Math.floor(rand()*4),c=s.cut[i]
    s.spec.rules.push({kind:'pin',i,at:c.at,frame:c.from})
    for(let u=0;u<4;u++)for(let v=0;v<4;v++){
      const hi=allowance(s,u,v)
      for(let n=1;n<=10;n++){
        let got
        try{got=byHand(s,u,v,n)}catch{}
        assert.equal(!!got,n<=hi)
        if(got)assert.ok(satisfies(s.spec,got))
      }
    }
  }
})
test('an unresolved lesson exposes all its distinct edits with at most three property questions',()=>{
  const b=teacher(),ok=consequences(transferExample(),b.exchange)
  const reached=new Set()
  function visit(possible,depth){
    assert.ok(depth<=3)
    if(possible.length===1){reached.add(possible[0]);return}
    const {groups}=distinguish(possible)
    groups.forEach(g=>visit(g.items,depth+1))
  }
  visit(ok.viable,0)
  assert.deepEqual(reached,new Set(ok.viable))
})
test('the packaged guided edit and the two transfers take only Space, including deliberate forgetting',async()=>{
  const html=readFileSync('docs/recut.html','utf8')
  const f=directorFixture(html,{query:'?kite'})
  const p=f.pick
  assert.equal(f.title(),'One more second')
  p('longer','spare','apply','teach','keep','wing','apply','choose','value0','value0','preview','refine','accept')
  p('next-film','cards','apply','choose','preview','apply','save','edit','confirm')
  await f.ready()
  const s=readSession(await f.files[0].text())
  assert.deepEqual(s.cut.map(duration),[106,47,72,135])
  p('direct','trade','explain','forget','delete')
  assert.ok(!f.rows().some(x=>x.id==='reuse'))
  assert.equal(f.files.length,1)
})
