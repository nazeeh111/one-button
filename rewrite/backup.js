import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {Rewrite,resolve} from '../protocol/rewrite.js'
import {corpus} from './generate.js'
const histories=readFileSync(new URL('questions.jsonl',import.meta.url),'utf8').trimEnd().split('\n').map(s=>JSON.parse(s))
const tally={}
const log=['family,id,missing,restored,still_missing,changed_before,changed_after,restored_changed']
for(const [i,task] of corpus().entries()){
  const base=histories[i*3+2]
  assert.ok(base.trial==='reuse'&&base.family===task.family&&base.id===task.id)
  const session=new Rewrite(task.b,base.rule)
  const initial=session.preview()
  assert.ok(!initial.pending)
  assert.equal(initial.after,base.after)
  for(const [j,a] of base.rule.atoms.entries())if(a.via.length){
    session.backup(j,a.form==='number'?'n0':'w0',session.generation)
  }
  const next=session.preview()
  assert.ok(!next.pending&&next.missing<=initial.missing)
  let restoredChanged=0
  for(const [j,r] of next.report.entries()){
    const prior=initial.report[j]
    if(prior.status!=='missing')assert.equal(r.after,prior.after)
    else if(r.status!=='missing'&&r.after!==prior.after)restoredChanged++
    for(const [k,x] of prior.parts.entries())if(x!==null)assert.equal(r.parts[k],x)
    else{
      const a=base.rule.atoms[k]
      assert.equal(r.parts[k],resolve(session.rows[j],a.form==='number'?'n0':'w0',a.form))
    }
  }
  while(session.undo()){}
  assert.equal(session.preview().after,initial.after)
  log.push([task.family,task.id,initial.missing,initial.missing-next.missing,next.missing,initial.changed,next.changed,restoredChanged].join(','))
  for(const key of [task.family,'all']){
    const out=tally[key]??={missing:0,resolved:0,changed:0,held:0}
    out.missing+=initial.missing;out.resolved+=initial.missing-next.missing;out.changed+=restoredChanged;out.held+=next.missing
  }
}
const file=new URL('backup.csv',import.meta.url),bytes=log.join('\n')+'\n'
if(process.argv.includes('--write'))writeFileSync(file,bytes,{flag:'wx'})
else assert.equal(readFileSync(file,'utf8'),bytes)
console.log(tally)
