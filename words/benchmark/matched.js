import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {sources} from './phrase-source.js'
import {compare} from './direct.js'
const add=(a,b)=>a.map((x,i)=>x+b[i])
const cols=['set','line','fixed_presses','fixed_ms','ranked_presses','ranked_ms','later_presses','later_ms','literal','abc','past','future']
const rows=[cols.join(',')]
const prior=readFileSync(new URL('groups.csv',import.meta.url),'utf8').trim().split('\n').slice(1)
for(const [set,lines] of Object.entries(sources())){
  for(const [j,t] of lines.entries()){
    const r=prior[rows.length-1].split(',')
    const words=t.split(' '),trace=r[3].split(' ')
    assert.equal(r[0],set);assert.equal(+r[1],j+1);assert.equal(trace.length,words.length)
    let record=[1,0,1,0,1,0,0,0,0,0]
    for(const [i,w] of words.entries()){
      record=add(record,compare(w,words[i-1]??'',Number(i===words.length-1),trace[i]))
    }
    assert.ok(record[5]<=+r[5])
    rows.push([set,j+1,...record].join(','))
  }
  console.log('Scored',set,lines.length)
}
const path=new URL('matched.csv',import.meta.url)
const body=rows.join('\n')+'\n'
if(process.argv.includes('--write'))writeFileSync(path,body,{flag:'wx'})
else assert.ok(readFileSync(path,'utf8')===body,'matched trace changed')
console.log('Verified',rows.length-1,'matched word-model comparisons.')
