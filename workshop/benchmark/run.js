// Keep the target table in the parent, never in the app process. The protocol
// and tests make accidental leakage detectable. This is not a security sandbox.
import {readFileSync,writeFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'
import {strict as assert} from 'node:assert'
import {stage,range,emptyLaw,known,replaceChar,cert} from '../core.js'
import {rng} from '../../src/domain.js'

const planner=spawn(process.execPath,[fileURLToPath(new URL('./planner.js',import.meta.url))],{stdio:['pipe','pipe','inherit'],env:{}})
const done=once(planner,'exit')
const pipe=createInterface({input:planner.stdout,crlfDelay:Infinity})[Symbol.asyncIterator]()
let requests=0
async function ask(msg){
  requests++
  planner.stdin.write(JSON.stringify(msg)+'\n')
  const output=await pipe.next()
  assert.ok(!output.done)
  return JSON.parse(output.value)
}
const dr=rng(4401927)
const pick=n=>Math.floor(dr()*n)
const bit=()=>String(pick(2))
const string=n=>range(n).map(bit).join('')
const complement=table=>[...table].map(x=>x==='1'?'0':'1').join('')
const distance=(a,b)=>[...a].reduce((s,x,i)=>s+Number(x!==b[i]),0)

// This oracle calculates the desired grid without calling interpret().
function desired(s,rule){
  const w=s.width
  let prior='0'.repeat(w),line=s.seed,out=s.seed
  const used=new Set()
  for(let t=1;t<s.height;t++){
    const padded=(s.wrap?line.at(-1):'0')+line+(s.wrap?line[0]:'0')
    let row=''
    for(let c=0;c<w;c++){
      const local=padded.slice(c,c+3)
      const code=parseInt(String(t%2)+Number(c===0||c===w-1)+prior[c]+local[2]+local[1]+local[0],2)
      const pin=s.pins[(t-1)*w+c]
      if(pin==='?')used.add(code)
      row+=pin==='?'?rule[code]:pin
    }
    out+=row
    prior=line
    line=row
  }
  return {grid:out,used}
}
function expand(bits,triple=[0,1,2]){
  return range(64).map(i=>bits[triple.reduce((v,j,k)=>v+(((i>>j)&1)<<k),0)]).join('')
}
function locked(s){
  return {...s,pins:[...s.pins].map(()=>dr()<.15?bit():'?').join('')}
}
function build(family,prior){
  const w=6+pick(10),h=8+pick(13)
  let a=stage(w,h)
  a.wrap=dr()<.5;a.seed=string(w)
  let b=stage(w+1,h+3)
  b.seed=string(w+1);b.wrap=!a.wrap
  let table
  if(family==='arbitrary')table=string(64)
  else if(family==='contrary')table=complement(prior)
  else if(family==='features'){
    const available=[0,1,2,3,4,5],features=[]
    for(let i=0;i<3;i++)features.push(available.splice(pick(available.length),1)[0])
    table=expand(string(8),features)
  }else table=expand(string(8))
  if(family==='pins'){a=locked(a);b=locked(b)}
  const other=family==='changed'?[...table].map((v,i)=>(i&2)?complement(v):v).join(''):table
  return {a,b,table,other}
}

async function attempt(s,table,evidence){
  let reply=await ask({op:'begin',stage:s,evidence})
  const auto=reply.auto
  let path='',modelMs=0,plainMs=0,wrongFirst=0
  const seen=new Set()
  while(reply.kind==='ask'){
    const code=reply.context,v=table[code]
    assert.equal(evidence[code],'?')
    assert.ok(!seen.has(code))
    seen.add(code)
    assert.ok(['0','1'].includes(reply.first))
    modelMs+=v===reply.first?1125:3050
    plainMs+=v==='0'?1125:3050
    wrongFirst+=Number(v!==reply.first)
    path+=code.toString(16).padStart(2,'0')+v
    reply=await ask({op:'reply',value:v})
  }
  assert.equal(reply.kind,'finish')
  assert.equal(known(reply.knowledge)-known(evidence),seen.size)
  return {grid:reply.grid,law:reply.knowledge,auto,questions:seen.size,path,modelMs,plainMs,wrongFirst}
}
function scanCost(values) {
  return [...values].reduce((s,x)=>s+(x==='0'?1125:3050),0)
}
function record(family,pair,part,s,table,result,goal){
  const editable=[...s.pins].flatMap((v,i)=>v==='?'?[goal.grid[i+s.width]]:[])
  const foreground=editable.filter(x=>x==='1').length
  const toggles=Math.min(foreground,editable.length-foreground)
  const diff=distance(goal.grid,result.grid),autoErrors=distance(result.auto,goal.grid)
  const q=result.questions
  return [family,pair,part,s.width,s.height,Number(s.wrap),s.seed,s.pins,table,goal.grid,result.path,
    result.auto,result.grid,known(s.pins),editable.length,scanCost(editable),2*toggles,scanCost(table),q,
    result.wrongFirst,result.modelMs,result.plainMs,result.modelMs+1000*q,autoErrors,diff].join(',')
}
const header='family,pair,part,w,h,wrap,seed,pins,private,goal,answers,forecast,output,pin_decisions,editable,literal_ms,toggle_presses,full_ms,questions,second,ranked_ms,fixed_ms,loaded_ms,auto_errors,errors'
const cases=[header],changes=['pair,old_errors,reset_questions,review_questions,carry_checks,changed_entries,review_errors']
try{
  const prior=(await ask({op:'predict'})).table
  for(const family of ['neighbors','features','contrary','arbitrary','pins','changed']){
    for(let i=0;i<96;i++){
      const {a,b,table,other}=build(family,prior)
      const firstTarget=desired(a,table),secondTarget=desired(b,other)
      const first=await attempt(a,table,emptyLaw)
      assert.equal(first.grid,firstTarget.grid)
      assert.equal(first.questions,firstTarget.used.size)
      assert.equal(first.questions,cert(a,first.law).length)
      cases.push(record(family,i,'first',a,table,first,firstTarget))
      const cold=await attempt(b,other,emptyLaw)
      assert.equal(cold.grid,secondTarget.grid)
      assert.equal(cold.questions,secondTarget.used.size)
      cases.push(record(family,i,'cold',b,other,cold,secondTarget))
      const transfer=await attempt(b,other,first.law)
      cases.push(record(family,i,'carry',b,other,transfer,secondTarget))
      if(family==='changed'){
        // Walk the correct trace from the beginning. Inspect each reached
        // inherited setting, repair if needed, answer each new setting once.
        let reviewed=first.law,checks=0,updated=0
        for(const code of secondTarget.used)if(first.law[code]!=='?'){
          checks++
          if(first.law[code]!==other[code]){
            updated++;reviewed=replaceChar(reviewed,code,other[code])
          }
        }
        const checked=await attempt(b,other,reviewed)
        assert.equal(checked.grid,secondTarget.grid)
        assert.equal(checks+checked.questions,cold.questions)
        changes.push([i,distance(transfer.grid,cold.grid),cold.questions,checks+checked.questions,checks,updated,0].join(','))
      }else{
        assert.equal(transfer.grid,secondTarget.grid)
        assert.equal(transfer.questions,[...secondTarget.used].filter(c=>first.law[c]==='?').length)
      }
    }
    console.log(family,'complete',requests,'messages')
  }
}finally{planner.stdin.end()}
const [exit]=await done
assert.equal(exit,0)
for(const [file,rows] of [['cases',cases],['changes',changes]]){
  const path=new URL('./'+file+'.csv',import.meta.url)
  const result=rows.join('\n')+'\n'
  if(process.argv.includes('--write'))writeFileSync(path,result,{flag:'wx'})
  else assert.equal(readFileSync(path,'utf8'),result)
}
console.log(cases.length-1,'trial rows,',changes.length-1,'change audits,',requests,'bounded requests.')
