// Ordered prefix menus for a binary dialogue. The callback sees only an
// already considered prefix. No callback receives a goal or future answer.
import {range,requireThat,integer} from './core.js'

export const policies=Object.freeze(['single','pairs','probability','contrary','separate','reserve','attention'])
export const regular=Object.freeze({step:1600,extra:650})
export function slotTime(i,clock=regular){
  return i===0?(clock.step+clock.extra)/2:clock.step*(i+.5)+clock.extra
}
function patterns(depth,left){
  if(left===1)return [['']]
  if(!depth)return []
  const out=[]
  for(let j=1;j<left;j++){
    for(const a of patterns(depth-1,j))for(const b of patterns(depth-1,left-j)){
      out.push([...a.map(p=>'0'+p),...b.map(p=>'1'+p)])
    }
  }
  return out
}
const options=range(4).map(i=>[2,3,4,5].flatMap(n=>patterns(i+1,n)))

// Assign late slots first. Give the latest one to the least probable
// remaining leaf whose deadline permits it. In any feasible assignment,
// it can swap with the leaf occupying this slot. The swap cannot increase
// expected time. Induct to obtain the minimum for this tree or fail.
export function underBudget(leaves,credit=0,clock=regular){
  const output=Array(leaves.length),remaining=leaves.slice()
  for(let j=output.length-1;j>=0;j--){
    const duration=slotTime(j,clock)
    let index=-1
    for(let i=0;i<remaining.length;i++){
      const candidate=remaining[i]
      if(candidate.reference+credit<duration)continue
      if(index<0||candidate.mass<=remaining[index].mass)index=i
    }
    if(index<0)return null
    output[j]=remaining.splice(index,1)[0]
  }
  return output
}
export function offer({depth,query,policy='reserve',credit=0,clock=regular,reading=null}){
  if(reading!==null)requireThat(['attention','reserve'].includes(policy)&&
    Number.isFinite(reading.cost)&&reading.cost>=0&&Number.isFinite(reading.balance)&&reading.balance>=0,'Invalid reading allowance')
  requireThat(integer(depth,1,4)&&typeof query==='function'&&policies.includes(policy)&&
    Number.isFinite(credit)&&credit>=0&&Number.isFinite(clock.step)&&clock.step>0&&Number.isFinite(clock.extra)&&clock.extra>=0,'Invalid dialogue')
  const root={bits:'',mass:1,reference:0,children:null}
  const lookup=new Map([['',root]])
  const split=node=>{
    if(node.children)return node.children
    const answer=query(node.bits)
    requireThat(answer&&['0','1'].includes(answer.value)&&Number.isFinite(answer.prob)&&answer.prob>=0&&answer.prob<=1,'Malformed prediction')
    const p=.01+.98*answer.prob
    const order=answer.value==='0'?['0','1']:['1','0']
    node.children=order.map((v,j)=>{
      const child={bits:node.bits+v,mass:node.mass*(v==='1'?p:1-p),
        reference:node.reference+slotTime(j,clock),children:null}
      lookup.set(child.bits,child)
      return child
    })
    return node.children
  }
  const visit=bits=>{
    if(!lookup.has(bits))split(visit(bits.slice(0,-1)))
    return lookup.get(bits)
  }
  const summarize=rows=>{
    let weighted=0,letters=0
    const leaves=rows.map(({bits,mass,reference},i)=>{
      const ms=slotTime(i,clock)
      weighted+=ms*mass
      letters+=bits.length*mass
      const nextCredit=credit+reference-ms
      const nextReading=reading===null?null:reading.balance+reference-ms-reading.cost*(rows.length-2)
      return {bits,mass,reference,ms,nextCredit,nextReading}
    })
    const load=policy==='attention'?900+400*(leaves.length-2):0
    return {leaves,rate:(weighted+load)/letters,weighted,letters}
  }
  const binary=split(root)
  if(depth===1&&policy==='pairs')return summarize(['0','1'].map(visit))
  if(depth===1||policy==='single')return summarize(binary)
  if(policy==='contrary')return summarize([binary[0],...split(binary[1])])
  if(policy==='pairs'||policy==='probability'){
    const rows=['00','01','10','11'].map(visit)
    if(policy==='probability')rows.sort((a,b)=>b.mass-a.mass)
    return summarize(rows)
  }
  const allowance=policy==='separate'?0:credit
  let best=summarize(binary)
  for(const tree of options[depth-1]){
    const effective=reading?Math.min(allowance,reading.balance-reading.cost*(tree.length-2)):allowance
    const order=underBudget(tree.map(visit),effective,clock)
    if(!order)continue
    const proposal=summarize(order)
    if(proposal.rate<best.rate-1e-7)best=proposal
  }
  return best
}
export function reviewOffer(plan,depth){
  // Independently check the finite prefix cover. Matching a longer private
  // intention must always yield exactly one selectable leaf.
  const bits=plan.leaves.map(l=>l.bits)
  requireThat(integer(depth,1,4)&&integer(bits.length,2,5)&&bits.every(b=>/^[01]+$/.test(b)&&b.length<=depth),'Invalid phrase')
  for(let i=0;i<2**depth;i++){
    const full=i.toString(2).padStart(depth,'0')
    requireThat(bits.filter(b=>full.startsWith(b)).length===1,'Missing or ambiguous reply')
  }
  return true
}
