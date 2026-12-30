import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {strict as assert} from 'node:assert'
import {Rewrite,opportunity,resolve,parseLine,demonstrate,forms,range,edges,limits} from '../protocol/rewrite.js'
import {probeFor,probeLines} from '../protocol/probes.js'

const here=name=>new URL(name,import.meta.url)
function records(name){return readFileSync(here(name),'utf8').trimEnd().split('\n').map(s=>JSON.parse(s))}
function check(name,bytes){
  if(process.argv.includes('--write'))writeFileSync(here(name),bytes,{flag:'wx'})
  else assert.equal(readFileSync(here(name),'utf8'),bytes,name)
}
const lines=probeLines()
const selectors=[...[...'FEWwNn'].flatMap(k=>range(limits.fields).map(i=>k+i)),...[...edges].flatMap(d=>['<'+d,'>'+d])]
const fingerprints=forms.map(form=>{
  const bytes=JSON.stringify(selectors.map(v=>lines.map(row=>resolve(row,v,form))))
  return createHash('sha256').update(bytes).digest('hex')
})
check('test-lines.json',JSON.stringify({examples:lines.map(l=>l.value),selectors,forms,fingerprints},null,2)+'\n')

const cache=new Map()
function prompt(a){
  const key=JSON.stringify(a)
  if(!cache.has(key))cache.set(key,probeFor(a))
  return cache.get(key)
}
function oracle(t){
  const source=parseLine(t.example)
  return t.slots.map(s=>demonstrate(source,s.index,s.form).via[s.selector])
}
// Only document A and the retained sets are used to generate the questions.
// The oracle receives a presented question. Its role ends after a selection.
function teach(text,rule,answer){
  const learner=new Rewrite(text,rule)
  const before=learner.preview()
  assert.equal(before.pending,0)
  const choices=[]
  for(let k=0;k<rule.atoms.length;k+=2){
    for(;;){
      const q=prompt(learner.rule.atoms[k])
      if(!q)break
      const j=answer(k,q)
      assert.ok(j>=0)
      choices.push([k,q.row,j])
      learner.narrow(k,q.options[j].via,learner.generation)
    }
  }
  assert.deepEqual(learner.preview().report,before.report)
  return {rule:learner.rule,choices}
}
const log=[]
const tasks=records('tasks.jsonl'),history=records('questions.jsonl')
for(const [i,t] of tasks.entries()){
  const old=history[i*3].rule,again=history[i*3+2]
  const target=oracle(t)
  const reply=(k,q)=>{
    const expected=resolve(lines[q.row],target[k/2],old.atoms[k].form)
    return q.options.findIndex(o=>o.value===expected)
  }
  const {rule,choices}=teach(t.a,old,reply)
  const later=new Rewrite(t.b,rule),view=later.preview()
  assert.equal(view.pending,0)
  assert.equal(view.after,again.after)
  let open=0,changed=0,wrong=0,expert=0
  const reversals=new Set(),visible=new Set()
  for(const [j,id] of target.entries()){
    const k=2*j,atom=old.atoms[k],form=atom.form
    assert.ok(rule.atoms[k].via.includes(id))
    if(atom.via.length>1){open++;expert+=opportunity(atom.via.indexOf(id))}
    assert.equal(rule.atoms[k].via.length,1)
    const altered=atom.via.find(q=>later.rows.some(row=>resolve(row,q,form)!==resolve(row,id,form)))
    if(altered){
      changed++
      for(const [e,row] of later.rows.entries()){
        if(resolve(row,id,form)!==resolve(row,altered,form)){
          wrong++
          reversals.add(e)
        }
      }
    }
  }
  for(const e of reversals){
    const row=later.rows[e]
    const values=view.report[e].parts.slice()
    for(const [j,id] of target.entries()){
      const atom=old.atoms[j*2]
      const alt=atom.via.find(q=>later.rows.some(r=>resolve(r,q,atom.form)!==resolve(r,id,atom.form)))??id
      values[j*2]=resolve(row,alt,atom.form)
    }
    const revised=values.includes(null)?row.value:values.join('')
    if(revised!==view.report[e].after)visible.add(e)
  }
  const ms=choices.reduce((sum,c)=>sum+opportunity(c[2]),0)
  log.push({family:t.family,id:t.id,open,expert,choices,ms,deferred:again.ms,deferredChoices:again.steps.length,
    changed,wrong,rows:reversals.size,visible:visible.size})
}
check('probes.jsonl',log.map(v=>JSON.stringify(v)+'\n').join(''))
console.log('Checked',tasks.length,'transfers with',lines.length,'public test lines and',cache.size,'different field states.')
