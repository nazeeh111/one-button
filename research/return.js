// Additional experiment following the deliberately alternating counterexample.
// The exact protocol is recorded in commit 0eda6b2.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {rhythms,windowQuestion,nextQuestion,hasEvent} from '../protocol/rhythm.js'
const rows=[]
function run(kind,example,oldDepth){
  const n=example.length,options=rhythms(example)
  const sample={kind,example,n,targets:options.length,bound:Math.ceil(Math.log2(options.length)),
    windowDepth:oldDepth,depth:0,answers:0,points:0,windows:0,returns:0,maxReturns:0,maxOther:0,exact:0}
  function restricted(list){
    if(list.length===1)return 0
    const q=windowQuestion(n,list)
    return 1+Math.max(...[false,true].map(v=>restricted(list.filter(u=>hasEvent(u,q)===v))))
  }
  if(oldDepth===undefined)sample.windowDepth=restricted(options)
  function visit(list,path=[]){
    if(list.length===1){
      const intended=list[0]
      const visible=intended.repeat(2*n).slice(0,2*n)
      assert.equal(visible.slice(0,n),example)
      for(const {q,answer} of path){
        const correct=q.returnBy?visible.indexOf(example,1)+1<=q.returnBy:visible.slice(q.i,q.end+1).includes(q.accent?'1':'0')
        assert.equal(correct,answer)
      }
      const returns=path.filter(({q})=>q.returnBy).length
      sample.maxReturns=Math.max(sample.maxReturns,returns)
      sample.maxOther=Math.max(sample.maxOther,path.length-returns)
      sample.depth=Math.max(sample.depth,path.length)
      sample.exact++
      return
    }
    const q=nextQuestion(n,list)
    sample.answers+=list.length
    sample[q.returnBy?'returns':q.i===q.end?'points':'windows']+=list.length
    for(const answer of [false,true]){
      const next=list.filter(w=>hasEvent(w,q)===answer)
      assert(next.length>0&&next.length<=2**(Math.ceil(Math.log2(list.length))-1))
      visit(next,[...path,{q,answer}])
    }
  }
  visit(options)
  assert.equal(sample.exact,options.length)
  assert.equal(sample.depth,sample.bound)
  assert(options.length<=Math.ceil(n/2)&&sample.depth<=5)
  rows.push(sample)
}
const raw=readFileSync('research/results/windows.csv','utf8').trim().split('\n')
for(const line of raw.slice(1)){
  const [kind,example,,,,,,,depth]=line.split(',')
  run(kind,example,Number(depth))
}
for(let n=14;n<=60;n+=2)for(let toggle=0;toggle<n;toggle++)for(let bit=0;bit<2;bit++){
  const target=Array.from({length:n},(_,i)=>i%2^bit^Number(i===toggle)).join('')
  run('alternating',target)
}
const summary=['small','stress','new','alternating'].map(kind=>{
  const selected=rows.filter(r=>r.kind===kind)
  const data={kind,strips:selected.length}
  for(const key of ['targets','exact','answers','points','windows','returns'])
    data[key]=selected.reduce((a,r)=>a+r[key],0)
  for(const key of ['windowDepth','depth','maxReturns','maxOther'])
    data[key]=Math.max(...selected.map(r=>r[key]))
  data.needed=selected.filter(r=>r.returns>0).length
  data.above=selected.filter(r=>r.windowDepth>r.bound).length
  return data
})
console.table(summary)
const files={'return.csv':[Object.keys(rows[0]).join(','),...rows.map(row=>Object.values(row).join(','))].join('\n'),'return.json':JSON.stringify(summary,null,2)}
for(const [file,text] of Object.entries(files)){
  const dest='research/results/'+file
  if(process.argv.includes('--check'))assert(readFileSync(dest,'utf8')===text+'\n',file+' changed')
  else writeFileSync(dest,text+'\n')
}
