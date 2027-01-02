// Exhaust every rule consistent with one observed two-shot exchange.
// Each synthetic author privately follows one rule on a new ordered
// budget. The lesson sees only the accepted result on a learning trial.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {demonstrate,predict,transfer,distinguish} from '../../protocol/exchange.js'
import {readSession} from '../reel.js'
import {budget} from '../trades.js'
import {rng} from '../../src/domain.js'

const load=k=>budget(readSession(readFileSync('demo/recut/'+k+'.onecut.json','utf8')))
const initial=load('first'),goal=load('keep-the-kite').values
const programs=demonstrate(initial,goal)
assert.equal(programs.length,150)
const ids=new Map(programs.map((m,i)=>[JSON.stringify(m),i]))
const id=m=>ids.get(JSON.stringify(m))

function sessions(seed,count){
  const rand=rng(seed),num=n=>Math.floor(rand()*n)
  return Array.from({length:count},(_,j)=>{
    const n=3+num(17)
    const values=Array.from({length:n},()=>10+num(186))
    const limits=values.map(v=>v+num(91))
    const rate=[[24,1],[25,1],[30,1],[30000,1001],[60,1],null][j%6]
    return {values,limits,rate}
  })
}
const teach=sessions(18521,12),probe=sessions(44021,24)
const free=sessions(90321,120)
const same=(a,b)=>a.i===b.i&&a.j===b.j&&a.amount===b.amount
function responses(possible,secret){
  const path=[]
  while(possible.length>1){
    const {key,groups}=distinguish(possible)
    const index=groups.findIndex(g=>g.value===secret[key])
    assert.ok(index>=0&&path.length<3)
    path.push([key,index,groups.length])
    possible=groups[index].items
  }
  assert.ok(same(possible[0],secret))
  return {path,programs:possible[0].programs}
}
const archive=programs.map((p,h)=>{
  let moves=programs
  const history=[]
  for(const state of teach){
    const truth=predict(state,p)
    const offered=transfer(state,moves)
    if(truth.blocked){
      assert.equal(offered.unanimous,false)
      history.push(null)
    }else{
      const out=responses(offered.viable,truth)
      const {i,j,amount}=truth
      moves=out.programs
      assert.ok(moves.some(m=>id(m)===h))
      history.push({move:[i,j,amount],questions:out.path,left:moves.length})
    }
  }
  const left=moves.map(id)
  const held=probe.map(s=>{
    const truth=predict(s,p)
    const result=transfer(s,moves)
    if(result.unanimous)assert.ok(!truth.blocked&&same(result.viable[0],truth))
    return truth.blocked?'blocked':result.unanimous?'agree':'ask'
  })
  return {history,left,held}
})
// A deliberate out-of-vocabulary exception on every fresh budget. No
// pruning is permitted for an outcome outside the actual predictions.
const novel=free.map((s,index)=>{
  const {viable}=transfer(s,programs)
  const active=new Set(viable.map(x=>[x.i,x.j,x.amount].join(',')))
  const n=s.values.length
  for(let k=0;k<n;k++)for(let t=1;t<n;t++){
    const i=(index+k)%n,j=(i+t)%n
    const max=Math.min(s.values[i]-1,s.limits[j]-s.values[j])
    for(let a=max;a>=1;a--){
      if(!active.has([i,j,a].join(','))){
        const after=s.values.slice();after[i]-=a;after[j]+=a
        const newPrograms=demonstrate(s,after)
        assert.ok(newPrograms.length>0&&newPrograms.every(q=>!ids.has(JSON.stringify(q))))
        return [i,j,a]
      }
    }
  }
  throw Error('No novel exception')
})
const content=JSON.stringify({initial,goal,programs,teach,probe,free,archive,novel})+'\n'
const output=new URL('./exchanges.json',import.meta.url)
if(process.argv.includes('--write')&&!existsSync(output))writeFileSync(output,content,{flag:'wx'})
assert.equal(readFileSync(output,'utf8'),content)
console.log(programs.length+' rules · '+teach.length+' teaching budgets · '+probe.length+' sealed transfers · '+novel.length+' explicit exceptions')
