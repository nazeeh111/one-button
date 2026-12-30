// Original miniature corpus. No user inputs or benchmark examples are
// read by this trainer. Each algebraic sketch supplies a whole rule.
import {writeFileSync,readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {range,parts} from './core.js'
import {train,inference,validModel} from './learner.js'
const laws=[]
function add(name,fn){
  const table=range(64).map(i=>Number(!!fn(...parts(i)))).join('')
  if(!laws.some(row=>row.table===table))laws.push({name,table})
}
add('fly east',l=>l)
add('fly west',(_l,_m,r)=>r)
add('keep',(_l,m)=>m)
add('invert',(_l,m)=>!m)
add('memory',(_l,_m,_r,b)=>b)
add('change',(_l,m,_r,b)=>m!==b)
add('breathe',(_l,m,_r,_b,_e,o)=>m!==o)
add('beacon',(_l,_m,_r,_b,e,o)=>e&&o)
add('wave', (l,m,r)=>l!==r||m)
add('lonely',(l,m,r)=>l+m+r===1)
add('majority',(l,m,r)=>l+m+r>=2)
add('all dark',(l,m,r)=>!l&&!m&&!r)
add('many',(l,m,r)=>l||m||r)
add('quiet middle',(l,m,r)=>!m&&(l||r))
add('midway',(l,m,r)=>l&&r)
add('mirror',(l,_m,r)=>l!==r)
add('threshold',(l,m,r)=>l+m+r===2)
add('edge echo',(l,m,_r,_b,e)=>e?m:l)
add('repeat',(l,m,_r,b)=>b?m:l)
add('skip',(_l,m,r,b)=>b?r:m)
add('carry left',(l,m)=>l||m)
add('carry right',(_l,m,r)=>m||r)
add('alternate direction',(l,_m,r,_b,_e,o)=>o?l:r)
add('still edge',(_l,m,_r,_b,e)=>!e&&m)
add('flight',(l,m)=>!m&&l)
add('return',(_l,m,r)=>!m&&r)
add('flash',(l,m,r)=>!!(l^m^r))
add('break out',(_l,m,_r,b,e)=>e||(!m&&b))
add('pause',(l,m,_r,_b,_e,o)=>o?m:l)
add('blink',(_l,_m,_r,_b,_e,o)=>o)
add('scatter',(l,m,r)=>l^!!(m||r))
add('remember last',(_l,m,_r,b)=>!b&&m)
const weights=train(laws.map(l=>l.table))
assert.ok(validModel(weights))
let right=0,n=0
for(const {table} of laws){
  for(let i=0;i<64;i+=7){
    const data=table.slice(0,i)+'?'+table.slice(i+1)
    const {value}=inference(data,weights).explain(i)
    right+=Number(value===table[i]);n++
  }
}
const files=[['examples.json',laws],['model.json',weights]]
for(const [file,data] of files){
  const url=new URL('./'+file,import.meta.url)
  const content=JSON.stringify(data,null,2)+'\n'
  if(process.argv.includes('--check'))assert.equal(readFileSync(url,'utf8'),content)
  else writeFileSync(url,content)
}
console.log('Fitted',weights.weights.length,'feature partitions to',laws.length,'synthetic laws.',right,'of',n,'in-sample consistency checks.')
