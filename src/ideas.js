import { fields, modelFields, makeClip, copy, same, rng, clamp } from './domain.js'
import { inputs, layout, predict, intentions } from './net.js'
import { director } from '../models/director.js'
import { applyWord } from './language.js'

// A discounted, signed preference score for both context and marginal choice.
// Only explicit, accepted edits or explicit "less like this" update scores.
export function feedback(memory,old,shot,reward=1) {
  const next=Object.fromEntries(Object.entries(memory).map(([k,v])=>[k,v*.964]).filter(([,v])=>Math.abs(v)>.009))
  for(const k of modelFields){
    if(old[k]===shot[k])continue
    const j=fields[k].indexOf(shot[k]), origin=fields[k].indexOf(old[k])
    for(const id of [k+'/'+j,k+'/'+origin+'/'+j]){
      next[id]=clamp((next[id]||0)+reward,-6,6)
    }
  }
  return next
}
export function scores(current,intent,memory={}) {
  const {probs}=predict(director,inputs(current,intent))
  return Object.fromEntries(modelFields.map(k=>{
    const start=layout[k], origin=fields[k].indexOf(current[k])
    const logits=fields[k].map((_,i)=>Math.log(probs[start+i]+1e-6)
      +.36*(memory[k+'/'+i]||0)+.54*(memory[k+'/'+origin+'/'+i]||0))
    return [k,logits]
  }))
}
export function orderedValues(clip,key,memory){
  const logits=scores(clip,'Continue',memory)[key]
  return fields[key].map((v,i)=>[v,logits[i]]).filter(([v])=>v!==clip[key]).sort((a,b)=>b[1]-a[1]).map(([v])=>v)
}

function sample(rand,logits,temp) {
  const weights=logits.map(z=>Math.exp(z/temp))
  let draw=rand()*weights.reduce((a,b)=>a+b,0)
  for(let j=0;j<weights.length;j++)if((draw-=weights[j])<=0)return j
  return weights.length-1
}
export function imagine(clip,locks,memory,seed,append=false){
  const rand=rng(seed)
  const base=append?makeClip({...copy(clip),caption:locks.includes('caption')?clip.caption:'',path:locks.includes('path')?copy(clip.path):[]}):copy(clip)
  if(append&&!locks.includes('ink'))delete base.ink
  const rows=[]
  for(const intent of intentions){
    const logits=scores(clip,intent,memory)
    const choices=[]
    // Keep the shortlist diverse, without letting the model change protected facts.
    for(let round=0;round<22;round++){
      const candidate=copy(base)
      let plausibility=0
      for(const k of modelFields) {
        if(locks.includes(k))continue
        const idx=sample(rand,logits[k],intent==='Dream'?1.09:.81)
        candidate[k]=fields[k][idx]
        plausibility+=logits[k][idx]
      }
      const dif=(a,b)=>modelFields.reduce((n,k)=>n+Number(a[k]!==b[k])*(k==='actor'||k==='place'||k==='palette'?2:1),0)
      const diversity=Math.min(...[clip,...rows.map(r=>r.clip)].map(other=>dif(other,candidate)))
      if(!diversity&&!append)continue
      choices.push({clip:candidate,quality:.34*plausibility+diversity*(intent==='Dream'?1.13:intent==='Contrast'?.73:.24)})
    }
    const best=choices.sort((a,b)=>b.quality-a.quality)[0]
    if(best&&!rows.some(row=>same(row.clip,best.clip)))rows.push({clip:best.clip,intent})
  }
  return rows
}

export function defy(clip,locks,memory,seed) {
  const low=scores(clip,'Continue',memory), rand=rng(seed)
  const result=copy(clip)
  for(const key of modelFields) {
    if(locks.includes(key))continue
    const surprise=fields[key].map((v,i)=>[v,low[key][i]]).filter(([v])=>v!==clip[key]&&v!=='None').sort((a,b)=>a[1]-b[1])
    result[key]=surprise[Math.floor(rand()*Math.ceil(surprise.length*.26))][0]
  }
  return result
}

export function wordChoice(words,usage,clip,kind,locks) {
  let best=null
  for(const [i,word] of words.entries()){
    const {result}=applyWord(word,clip,kind,locks)
    if(same(result,clip))continue
    const last=usage.slice(-32).reverse()
    const score=last.reduce((a,x,d)=>a+Number(x.name===word.name)*(.84**d)*(1+Number(x.kind===kind)+Number(x.actor===clip.actor)),0)
    if(!best||score>best.score)best={i,score,word}
  }
  return best
}
