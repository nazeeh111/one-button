import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {corpus} from './generate.js'
import {parseLine,demonstrate,separator,recipe,Rewrite,opportunity,evaluate,resolve} from '../protocol/rewrite.js'

const problems=corpus()
const here=name=>new URL('./'+name,import.meta.url)
function deliver(name,bytes){
  if(process.argv.includes('--write'))writeFileSync(here(name),bytes,{flag:'wx'})
  else assert.equal(readFileSync(here(name),'utf8'),bytes,name)
}
const jsonl=rows=>rows.map(x=>JSON.stringify(x)+'\n').join('')
const labels=['family','id','trial','programs','remaining','open','protected','changed','blind_exact','blind_fields','blind_wrong_lines','cells','cells_ms','expert','expert_ms']
const modes=['first','balanced','depth','time']
for(const name of modes)for(const field of ['presses','ms','max_presses','max_ms','extra'])labels.push(name+'_'+field)
const csv=[labels.join(',')],replays=[]
function prepare(task){
  const row=parseLine(task.example)
  const slots=task.slots.flatMap(({index,form},j)=>[
    ...(j?[separator(task.joints[j-1])]:[]),demonstrate(row,index,form)
  ])
  return recipe(slots)
}
function render(rows,atoms,selectors){
  return rows.map(r=>{
    const v=atoms.map((atom,i)=>selectors[i]===null?evaluate(r,atom)[0].value:resolve(r,selectors[i],atom.form))
    return {v,out:v.includes(null)?r.value:v.join('')}
  })
}
function compare(task,trial,text,program,truth){
  // The policy constructor sees the demonstrated version space and public
  // lines only. Only the synthetic respondent below receives truth.
  const first=new Rewrite(text,program)
  const rows=first.rows
  const actual=render(rows,program.atoms,truth)
  const guessed=render(rows,program.atoms,program.atoms.map(a=>a.via[0]??null))
  const badLines=actual.filter((r,i)=>r.out!==guessed[i].out).length
  const wrongFields=actual.reduce((n,r,i)=>n+r.v.filter((v,j)=>v!==guessed[i].v[j]).length,0)
  const values=[task.family,task.id,trial,first.count]
  let cellPress=0,cellMs=0,expert=0,expertMs=0
  for(const [j,a] of program.atoms.entries()){
    if(a.via.length>1){
      assert.ok(a.via.includes(truth[j]))
      expert++
      expertMs+=opportunity(a.via.indexOf(truth[j]))
    }
    for(const [i,r] of rows.entries()){
      const ops=evaluate(r,a)
      if(ops.length>1){
        const hit=ops.findIndex(o=>o.value===actual[i].v[j])
        assert.ok(hit>=0);cellPress++;cellMs+=opportunity(hit)
      }
    }
  }
  const outcomes=[],replay={family:task.family,id:task.id,trial,steps:[]}
  const targetText=actual.map((r,i)=>r.out+rows[i].ending).join('')
  let agreed=null
  for(const mode of modes){
    const a=new Rewrite(text,program,mode)
    const {ms:maxMs,questions:maxQuestions}=a.plan()
    let presses=0,ms=0,extra=0
    for(;;){
      const p=a.plan()
      const x=p.first
      if(!x)break
      const answer=actual[x.row].v[x.slot]
      const hit=x.options.findIndex(o=>o.value===answer)
      assert.ok(hit>=0)
      if(mode==='time')replay.steps.push([x.row,x.slot,hit,x.options.length])
      ms+=opportunity(hit)
      presses++;extra+=Math.max(0,x.options.length-2)
      a.answer(hit,p.generation)
    }
    const view=a.preview()
    assert.equal(view.pending,0)
    assert.equal(view.after,targetText)
    assert.ok(presses<=maxQuestions&&ms<=maxMs)
    assert.equal(view.allowed,view.changed>0)
    for(const [i,row] of view.report.entries())assert.deepEqual(row.parts,actual[i].v)
    const final=JSON.stringify(a.rule)
    if(agreed)assert.equal(agreed,final)
    else agreed=final
    outcomes.push(presses,ms,maxQuestions,maxMs,extra)
    if(mode==='time'){
      for(const i of [3,8,13])assert.ok(maxMs<=outcomes[i])
      values.push(a.count,first.preview().pending,view.missing,view.changed,+!badLines,wrongFields,badLines,cellPress,cellMs,expert,expertMs,...outcomes)
      replay.after=targetText
      replay.rule=a.rule
      replay.maxMs=maxMs
      replay.ms=ms
    }
  }
  assert.equal(values.length,labels.length)
  replays.push(replay)
  csv.push(values.join(','))
  return replay.rule
}
for(const [index,task] of problems.entries()){
  const base=prepare(task)
  const truth=base.atoms.map((atom,i)=>atom.via.length?atom.via[task.slots[i/2].selector]:null)
  const learned=compare(task,'first',task.a,base,truth)
  compare(task,'fresh',task.b,base,truth)
  compare(task,'reuse',task.b,learned,truth)
  if((index+1)%128===0)console.log('Completed',task.family)
}
deliver('tasks.jsonl',jsonl(problems))
deliver('questions.jsonl',jsonl(replays))
deliver('scores.csv',csv.join('\n')+'\n')
console.log('Verified',problems.length,'unfamiliar pairs and',replays.length,'exact output vectors across',modes.length,'policies.')
