import { readFileSync,writeFileSync } from 'node:fs'
import {Script} from 'node:vm'
const read=file=>readFileSync(file,'utf8')
const {arms}=JSON.parse(read('research/results/summary.json'))
const transfer=JSON.parse(read('research/results/transfer.json')).arms.filter(r=>r.policy==='carry')
const verification=JSON.parse(read('research/results/checks.json')).arms.filter(r=>!r.width&&(!r.subset||r.subset==='outside'))
const writing=JSON.parse(read('research/results/order.json')).results
const values={
  DATA:JSON.stringify({arms,transfer,verification,writing}),
  FONT:readFileSync('assets/InterVariable.woff2').toString('base64'),
  STILL:readFileSync('demo/still.jpg').toString('base64'),
  LOGO:read('assets/mark.svg').trim()
}
const page=read('research/explorer.html').replace('</body>','<script type="application/json" id="licenses">'+JSON.stringify([read('LICENSE'),read('assets/Inter-OFL.txt')]).replaceAll('<','\\u003c')+'</script></body>').replace(/%%([A-Z]+)%%/g,(_,id)=>values[id])
new Script(page.match(/<script>([\s\S]*?)<\/script>/)[1])
writeFileSync('docs/results.html',page)
console.log('Results explorer',page.length,'characters')
