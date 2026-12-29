import { readFileSync,writeFileSync } from 'node:fs'
import {Script} from 'node:vm'
import {pairs,answerPair,pairTranscript,verifyPairs} from '../protocol/proofread.js'
const read=file=>readFileSync(file,'utf8')
const {arms}=JSON.parse(read('research/results/summary.json'))
const transfer=JSON.parse(read('research/results/transfer.json')).arms.filter(r=>r.policy==='carry')
const verification=JSON.parse(read('research/results/checks.json')).arms.filter(r=>!r.width&&(!r.subset||r.subset==='outside'))
const writing=JSON.parse(read('research/results/order.json')).results
const pairResults=JSON.parse(read('research/results/pairs.json')).groups
const pairDemo=[0,1,2].map(errors=>{
  const initial=[1,0,0,1,1,0,1],target=[0,1,0,1,0,0,1]
  let s=pairs(initial),left=errors
  while(s.page.length){
    const reply=s.page.map(i=>target[i])
    if(s.steps.length<s.schedule.length&&left&&s.page.includes(0)){
      reply[s.page.indexOf(0)]^=1
      left--
    }
    s=answerPair(s,reply)
  }
  const proof=pairTranscript(s)
  verifyPairs(initial,false,proof)
  if(errors===1)writeFileSync('examples/selection.pairs.json',JSON.stringify(proof,null,2)+'\n')
  return {errors,target,proof}
})
const values={
  DATA:JSON.stringify({arms,transfer,verification,writing,pairResults,pairDemo}),
  FONT:readFileSync('assets/InterVariable.woff2').toString('base64'),
  STILL:readFileSync('demo/still.jpg').toString('base64'),
  LOGO:read('assets/mark.svg').trim()
}
const page=read('research/explorer.html').replace('</body>','<script type="application/json" id="licenses">'+JSON.stringify([read('LICENSE'),read('assets/Inter-OFL.txt')]).replaceAll('<','\\u003c')+'</script></body>').replace(/%%([A-Z]+)%%/g,(_,id)=>values[id])
new Script(page.match(/<script>([\s\S]*?)<\/script>/)[1])
writeFileSync('docs/results.html',page)
console.log('Results explorer',page.length,'characters')
