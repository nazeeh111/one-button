// Follow-up to the observed ambiguity in the Mac practice GUI.
// A complete size-by-index grid, without re-fitting the schedules.
import {strict as assert} from 'node:assert'
import {readFileSync,writeFileSync} from 'node:fs'
import {Contact} from '../Web/rings.js'
const book=JSON.parse(readFileSync(new URL('../Web/rings.json',import.meta.url)))
const rows=['n,attempts,quick_ok,quick_wrong,quick_empty,repairs,reused,reused_max,protected_restart,quick_restart,shift_exact,shift_wrong,shift_none']
const legacy=!process.argv.includes('--reset')
let sum=Array(12).fill(0)
const timing=(contact,index,j,shift)=>contact.codes[index][j]+250+30*j+shift

function original(c,index,fault,substitute) {
  let answer
  while(!c.done){
    const j=c.taps.length
    answer=c.press(j===fault ? substitute:timing(c,index,j,0))
  }
  return answer
}
function finish(c,index,answer,shift){
  const before=c.taps.length
  if(answer) {
    const excluded=answer.kind==='review'?answer.index:null
    if(legacy){
      // Reproduce the original unbroken-clock calculation.
      c.protect=true;c.budget=8;c.done=false
      c.left=c.codes.map((_,i)=>i).filter(i=>i!==excluded)
      answer=c.decide()
    }else answer=c.reconsider(excluded)
  }
  while(!c.done)answer=c.press(timing(c,index,c.taps.length,shift))
  return {extra:c.taps.length-before,ok:answer.kind==='review'&&answer.index===index,none:answer.kind==='none'}
}

for(let n=2;n<=64;n++){
  let attempted=0,correct=0,wrong=0,empty=0,repairs=0,reused=0,max=0,protectedRestart=0,quickRestart=0
  let shiftOk=0,shiftWrong=0,shiftNone=0
  for(let i=0;i<n;i++)for(let fault=0;fault<3;fault++)for(const substitute of [500,2450,5500]){
    attempted++
    const quick=new Contact(book,n,{protect:false})
    const result=original(quick,i,fault,substitute)
    if(result.kind==='review'&&result.index===i){correct++;continue}
    assert.ok(result.kind==='review'||result.kind==='none')
    if(result.kind==='review')wrong++
    else empty++
    repairs++
    const redo=new Contact(book,n,{protect:false})
    const secondary=original(redo,i,fault,substitute)
    const recovered=finish(quick,i,result,0)
    const protectedFresh=finish(new Contact(book,n),i,null,0)
    const quickFresh=finish(new Contact(book,n,{protect:false}),i,null,0)
    assert.ok(recovered.ok&&protectedFresh.ok&&quickFresh.ok)
    reused+=recovered.extra
    max=Math.max(max,recovered.extra)
    protectedRestart+=protectedFresh.extra
    quickRestart+=quickFresh.extra
    const change=finish(redo,i,secondary,480)
    if(change.ok)shiftOk++
    else if(change.none)shiftNone++
    else shiftWrong++
  }
  assert.equal(correct+repairs,attempted)
  assert.equal(shiftOk+shiftNone+shiftWrong,repairs)
  const values=[attempted,correct,wrong,empty,repairs,reused,max,protectedRestart,quickRestart,shiftOk,shiftWrong,shiftNone]
  sum=sum.map((value,index)=>index===6?Math.max(value,values[index]):value+values[index])
  rows.push([n,...values].join(','))
}
const output=new URL(legacy?'./repair.csv':'./repair-reset.csv',import.meta.url)
if(process.argv.includes('--write'))writeFileSync(output,rows.join('\n')+'\n',{flag:'wx'})
else assert.equal(readFileSync(output,'utf8'),rows.join('\n')+'\n')
console.log(rows[0]);console.log(['all',...sum].join(','))
console.log('Mean extra contact taps when repair is needed', [5,7,8].map(i=>(sum[i]/sum[4]).toFixed(4)))
