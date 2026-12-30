// Which facts do two conflicting answers force the director to distinguish?
// For each pair with opposite labels we must keep at least one feature on
// which that pair differs. There are only 64 candidate subsets.
import {featureNames,range,validLaw,integer,requireThat,known} from './core.js'
import {revise,validRule,copy} from './project.js'
export const featureCount=mask=>mask.toString(2).split('1').length-1
export function maskName(mask){
  return featureNames.filter((_,j)=>mask&(1<<j)).join(' + ')||'No facts'
}
export function maskConflict(law,mask){
  requireThat(validLaw(law)&&integer(mask,0,63),'Invalid example')
  const first=new Map()
  for(let i=0;i<64;i++)if(law[i]!=='?'){
    const k=i&mask
    if(!first.has(k))first.set(k,i)
    const a=first.get(k)
    if(law[a]!==law[i])return [a,i]
  }
  return null
}
export function smallest(law){
  requireThat(validLaw(law),'Invalid table')
  const need=new Set()
  for(let i=0;i<64;i++)if(law[i]==='1'){
    for(let j=0;j<64;j++)if(law[j]==='0')need.add(i^j)
  }
  const consistent=range(64).filter(mask=>[...need].every(differ=>(mask&differ)!==0))
  const n=Math.min(...consistent.map(featureCount))
  return consistent.filter(mask=>featureCount(mask)===n)
}
export function effectiveFacts(law){
  requireThat(validLaw(law)&&known(law)===64,'Complete the table first.')
  return smallest(law)[0]
}
export function cases(law,mask){
  requireThat(!maskConflict(law,mask),'These examples require another fact.')
  const values=new Map()
  for(let j=0;j<64;j++)if(law[j]!=='?')values.set(j&mask,law[j])
  return range(64).filter(code=>(code&mask)===code&&!values.has(code))
}
export function describeCombination(mask,code){
  const labels=['Left','Center','Right','Two beats ago','Edge','Odd beat']
  return labels.flatMap((label,i)=>mask&(1<<i)?[label+' '+(code&(1<<i)?'yes':'no')]:[]).join(' · ')||'Every situation'
}
export function completeByFacts(original,mask,replies){
  requireThat(validRule(original)&&Array.isArray(replies),'Invalid answers')
  const missing=cases(original.law,mask)
  requireThat(replies.length<=missing.length&&replies.every(a=>a==='0'||a==='1'),'Choose on or off')
  const table=new Map()
  for(let i=0;i<64;i++)if(original.law[i]!=='?')table.set(i&mask,original.law[i])
  for(const [i,v] of replies.entries())table.set(missing[i],v)
  let out=copy(original)
  for(let j=0;j<64;j++){
    if(original.law[j]!=='?'||!table.has(j&mask))continue
    // An answer concerns a whole class. Only its representative is
    // attributed to direct input. The rest inherit by the declared rule.
    const direct=missing.includes(j)
    out=revise(out,j,table.get(j&mask),direct?'u':'d')
  }
  return out
}
