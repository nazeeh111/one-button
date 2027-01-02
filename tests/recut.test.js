import test from 'node:test'
import assert from 'node:assert/strict'
import {rng} from '../src/domain.js'
import {plan,feasible,satisfies,impact,lengths,conflict,hold} from '../recut/timing.js'

const frames=cs=>cs.map(c=>c.to-c.from).reduce((a,b)=>a+b,0)
function checkRule(c,r){
  const {from,to,at}=c,d=to-from
  switch(r.kind){
    case 'skip':return d===0
    case 'hold':return from===r.from&&to===r.to
    case 'keep':return from<=r.from&&to>=r.to
    case 'span':return d>=r.lo&&d<=r.hi
    case 'cut':return at+d===r.at
    case 'pin':return from<=r.frame&&r.frame<to&&at+r.frame-from===r.at
    default:throw Error('Unknown test')
  }
}
// Independent enumeration, including all in/out points, no inference.
function enumerate({spans,rules},i=0,at=0){
  if(i===spans.length)return at>0?[[]]:[]
  const facts=rules.filter(f=>f.i===i)
  let out=[]
  for(let from=0;from<spans[i];from++){
    for(let to=from+(facts.some(r=>r.kind==='skip')&&from===0?0:1);to<=spans[i];to++){
      const c={at,from,to}
      if(facts.every(r=>checkRule(c,r)))for(const suffix of enumerate({spans,rules},i+1,at+to-from))out.push([c,...suffix])
    }
  }
  return out
}
function cost(cs,ref,ideal){
  let changed=0,error=0,movement=0,end=0
  cs.forEach(({at,from,to},i)=>{
    const p=ref?.[i],d=to-from,k=p?p.to-p.from:ideal[i]
    if(p&&(p.from!==from||p.to!==to))changed++
    end+=k;error+=Math.abs(d-k);movement+=Math.abs(at+d-end)
  })
  return (changed*100+error)*1000+movement
}
const extent=ns=>({lo:Math.min(...ns),hi:Math.max(...ns)})
const status=flags=>flags.every(Boolean)?'fixed':flags.some(Boolean)?'optional':'forced'
test('minimum disruption, mandatory changes and impossibility agree with exhaustive source edits',()=>{
  const rand=rng(10642),int=n=>Math.floor(n*rand())
  let legal=0,impossible=0
  for(let run=0;run<1700;run++){
    const n=int(4)+1,spans=Array.from({length:n},()=>int(4)+1)
    const total=spans.reduce((a,b)=>a+b)
    const spec={spans,target:int(total)+1,rules:[]}
    const all=enumerate(spec),ref=all[int(all.length)],witness=all[int(all.length)]
    const compatible=run%2===1
    if(compatible)spec.target=frames(witness)
    for(let left=int(6);left;left--){
      const i=int(n),m=spans[i],c=witness[i],from=compatible?c.from:int(m)
      const to=compatible?c.to:from+1+int(m-from)
      const frame=from+int(to-from)
      const kind=int(6)
      spec.rules.push([
        {kind:'cut',i,at:compatible?c.at+to-from:int(total+1)},
        {kind:'span',i,lo:to-from,hi:to-from+int(m-to+from+1)},
        {kind:'pin',i,frame,at:compatible?c.at+frame-from:int(total)},
        {kind:'keep',i,from,to},{kind:'hold',i,from,to},{kind:'skip',i}
      ][kind])
    }
    const every=enumerate(spec),good=every.filter(cs=>frames(cs)===spec.target)
    const context=JSON.stringify({spec,ref})
    assert.deepEqual(lengths(spec),every.length?extent(every.map(frames)):null,context)
    const r=feasible(spec),report=impact(spec,ref),repair=plan(spec,{reference:ref})
    if(!good.length){
      impossible++
      assert.equal(repair,null,context);assert.equal(r,null);assert.equal(report,null)
      const {core,release}=conflict(spec)
      const ok=idx=>enumerate({...spec,rules:idx.map(i=>spec.rules[i])}).some(cs=>frames(cs)===spec.target)
      assert.ok(!ok(core),context)
      for(let mask=0;mask<(1<<core.length)-1;mask++){
        assert.ok(ok(core.filter((k,i)=>mask&(1<<i))),context)
      }
      const allIdx=spec.rules.map((_,i)=>i)
      assert.deepEqual(release,allIdx.filter(k=>ok(allIdx.filter(i=>i!==k))))
      continue
    }
    legal++
    const ideal=spans.map(m=>int(m+1)),fresh=plan(spec,{ideal})
    for(const [edit,base] of [[repair,ref],[fresh,null]]){
      assert.ok(good.some(v=>JSON.stringify(v)===JSON.stringify(edit)),context)
      assert.ok(satisfies(spec,edit))
      assert.equal(cost(edit,base,ideal),Math.min(...good.map(x=>cost(x,base,ideal))),context)
    }
    for(let i=0;i<n;i++){
      const positions=good.map(cs=>cs[i].at),ds=good.map(cs=>cs[i].to-cs[i].from)
      const {lo:min,hi:max}=extent(ds),{lo:earliest,hi:latest}=extent(positions)
      assert.deepEqual(r.edges[i],{lo:earliest,hi:latest},context)
      assert.deepEqual(report[i],{source:status(good.map(cs=>cs[i].from===ref[i].from&&cs[i].to===ref[i].to)),
        start:status(positions.map(x=>x===ref[i].at)),earliest,latest,min,max},context)
    }
  }
  assert.ok(legal>600&&impossible>500)
})
test('the last six seconds stay intact, a cue lands and a later edit survives a change of mind',()=>{
  const s={spans:[144,96,96,120,120,96,144],target:480,rules:[]}
  const p=plan(s)
  s.rules.push({kind:'hold',i:6,from:0,to:144},{kind:'pin',i:5,frame:80,at:312})
  assert.equal(plan(s),null)
  assert.deepEqual(conflict(s),{core:[1],release:[1],targets:{lo:457,hi:472}})
  s.rules[1].frame=60
  const q=plan(s,{reference:p})
  assert.equal(q[5].at+60-q[5].from,312)
  assert.deepEqual(q[6],{at:336,from:0,to:144})
  assert.equal(q.filter((c,i)=>c.from!==p[i].from||c.to!==p[i].to).length,3)
  const alternate=plan({...s,rules:[...s.rules,hold(4,p[4])]},{reference:p})
  assert.ok(satisfies(s,alternate))
  assert.equal(alternate[4].from,p[4].from)
  assert.equal(alternate[4].to,p[4].to)
  assert.equal(alternate[4].at,241)
})
test('empty reels, unsupported instructions and unsound reuse fail closed',()=>{
  const s={spans:[4,9],target:7,rules:[]}
  assert.throws(()=>plan({...s,spans:[]}))
  assert.throws(()=>plan({...s,target:0}))
  assert.throws(()=>plan({...s,rules:[{kind:'pin',i:0,at:3,frame:4}]}))
  assert.throws(()=>plan({...s,rules:[{kind:'skip',i:0,hidden:true}]}))
  assert.throws(()=>plan({...s,rules:[{kind:'constructor',i:0}]}))
  assert.throws(()=>plan(s,{ideal:[2.5,4]}))
  assert.throws(()=>plan(s,{reference:[{at:0,from:0,to:1}]}))
  assert.throws(()=>plan({...s,spans:Array(96).fill(107999)}))
})

test('a minimum-edit counterfactual need not sacrifice two shots to single frames',async()=>{
  const {CutBook}=await import('../recut/cutbook.js')
  const b=new CutBook(),d=b.saveRange(b.example(),0)
  const raw=b.propose({spec:d.spec,mode:'repair'})
  assert.equal(raw.report.minimum,4)
  assert.equal(raw.report.shortest,1)
  assert.equal(d.report.changed,4)
  assert.equal(d.report.must,1)
  assert.equal(d.report.shortest,24)
  assert.equal(d.report.brief,0)
  assert.deepEqual(d.after.cut.map(c=>c.to-c.from),[144,96,24,24,24,24,144])
  assert.ok(satisfies(d.spec,d.after.cut))
})
