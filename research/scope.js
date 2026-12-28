import assert from 'node:assert/strict'
import {writeFileSync,readFileSync} from 'node:fs'
import {makeClip,fields,rng,copy,same} from '../src/domain.js'
import {partitions} from '../protocol/sets.js'
import {scopeLesson,scopeRules,shotId} from '../protocol/timeline.js'
import {digest,contract,request,propose,review,decide,prepare,validatePlan} from '../protocol/review.js'

const seed=954321, n=96
const random=rng(seed)
const choose=options=>options[Math.floor(random()*options.length)]
function identify(project,anchor,truth,method) {
  const cells=project.clips.map((clip,i)=>({id:shotId(i),clip,i}))
  const rules=scopeRules(cells[anchor].clip,anchor)
  const labels={[shotId(anchor)]:true}
  let answerCount=0
  for(;;){
    const state=scopeLesson(project,anchor,labels)
    if(!state.question){
      const toggles=cells.filter(r=>state.selected.includes(r.id)!==truth.includes(r.id)).length
      return {answerCount,toggles}
    }
    let question=state.question.id
    if(method==='ordered'){
      const groups=partitions(cells,rules,labels)
      question=cells.find((r,i)=>groups.some(g=>g.mask[i]!==groups[0].mask[i])).id
    }
    assert.equal(labels[question],undefined)
    labels[question]=truth.includes(question)
    assert.ok(++answerCount<project.clips.length)
  }
}
const rows=[]
const aggregate={}
for(const size of [6,12,24]){
  for(let i=0;i<n;i++){
    const clips=Array.from({length:size},()=>makeClip(Object.fromEntries(Object.entries(fields).map(([key,values])=>[key,choose(values)]))))
    const index=Math.floor(random()*size),project={kind:'film',title:'Probe',clips}
    const cells=clips.map((clip,i)=>({id:shotId(i),i,clip}))
    const masks=partitions(cells,scopeRules(clips[index],index))
    const intended=choose(masks)
    const randomMask=cells.map(r=>r.i===index||random()<.5)
    for(const [type,mask] of [['pattern',intended.mask],['free',randomMask]]){
      const truth=cells.filter((r,j)=>mask[j]).map(r=>r.id)
      const adaptive=identify(project,index,truth,'adaptive')
      const ordered=identify(project,index,truth,'ordered')
      if(type==='pattern')assert.equal(adaptive.toggles+ordered.toggles,0)
      rows.push([size,i,index,type,masks.length,truth.join(' '),adaptive.answerCount,adaptive.toggles,ordered.answerCount,ordered.toggles])
      const key=size+'-'+type
      const a=aggregate[key]??={size,type,n:0,lowerBound:0,adaptive:0,ordered:0,exact:0,toggles:0,orderedToggles:0}
      a.n++;a.lowerBound+=Math.log2(masks.length)
      a.adaptive+=adaptive.answerCount
      a.ordered+=ordered.answerCount
      a.exact+=Number(!adaptive.toggles)
      a.toggles+=adaptive.toggles
      a.orderedToggles+=ordered.toggles
    }
  }
}
for(const a of Object.values(aggregate)){
  for(const k of ['lowerBound','adaptive','ordered','toggles','orderedToggles'])a[k]=+(a[k]/a.n).toFixed(4)
  if(a.type==='free')delete a.lowerBound
}
async function finite(){
  const policy=await contract('two-lanes.1',await digest('reference'),
    Array.from({length:5},(_,i)=>({id:'r'+i,label:'File '+i,allowed:i===4?['Hold']:['A','B'],expected:i===4?'Hold':'A'})))
  const counts={proposals:0,states:0,refused:0,completed:0,unapproved:0,lockChanges:0}
  for(let j=0;j<16;j++){
    const proposal=propose(request(policy),r=>j&(1<<Number(r.id[1]))?'B':'A')
    const original=review(policy,proposal)
    const diff=original.rows.filter(r=>r.chosen===null)
    counts.proposals++
    for(let v=0;v<3**diff.length;v++){
      counts.states++
      let reviewed=original
      const expected=['A','A','A','A','Hold']
      const unknown=[]
      for(let i=0;i<diff.length;i++){
        const option=Math.floor(v/(3**i))%3
        if(option===0){unknown.push(diff[i].id);continue}
        const answer=option===1?'A':'B'
        expected[Number(diff[i].id[1])]=answer
        reviewed=decide(reviewed,diff[i].id,answer)
      }
      if(unknown.length){
        await assert.rejects(prepare(reviewed),/Resolve all/)
        counts.refused++
      }else{
        const result=await validatePlan(policy,await prepare(reviewed))
        counts.completed++
        counts.unapproved+=Number(!same(expected,result.choices.map(c=>c.value)))
        counts.lockChanges+=Number(result.choices.at(-1).value!=='Hold')
      }
    }
  }
  assert.deepEqual(counts,{proposals:16,states:256,refused:175,completed:81,unapproved:0,lockChanges:0})
  return counts
}
const summary={seed,replicates:n,results:Object.values(aggregate),review:await finite()}
console.table(summary.results)
console.log(summary.review)
function emit(name,data) {
  const path='research/results/'+name
  if(process.argv.includes('--check'))assert.equal(readFileSync(path,'utf8')===data,true,'Mismatch '+name)
  else writeFileSync(path,data)
}
emit('scope.csv','size,replicate,anchorIndex,family,distinctMasks,targets,adaptiveAnswers,adaptiveCorrections,orderedAnswers,orderedCorrections\n'+rows.map(r=>r.join(',')).join('\n')+'\n')
emit('scope.json',JSON.stringify(summary,null,2)+'\n')
