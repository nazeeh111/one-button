import {emptyLaw,validLaw,known,range,requireThat,answer,interpret,withReply} from './core.js'

// Every feature subset defines a partition of the 64 situations. A table
// constant within each block can represent any Boolean relation on that
// subset. The last expert represents every table, so exceptions never
// produce an empty model. Preference data changes order only.
export const masks=range(64).filter(n=>n===63||[...n.toString(2)].filter(c=>c==='1').length<=3)
const mul=2**-64
export function posterior(law,mask){
  let seen=0
  const states=new Int8Array(64).fill(-1)
  for(let i=0;i<64;i++){
    if(law[i]==='?')continue
    const d=i&mask,v=Number(law[i])
    if(states[d]===-1){states[d]=v;seen++}
    else if(states[d]!==v)return {likelihood:0,states}
  }
  return {likelihood:2**(-seen),states}
}
export function train(examples,rounds=24){
  requireThat(examples.length>0&&examples.every(law=>validLaw(law)&&known(law)===64),'Training requires complete tables')
  const draws=examples.map(law=>masks.map(mask=>posterior(law,mask).likelihood))
  let weights=masks.map(()=>1/masks.length)
  for(let r=0;r<rounds;r++){
    const mass=masks.map(()=>0.5)
    for(const draw of draws){
      const sum=draw.reduce((s,x,i)=>s+x*weights[i],0)
      for(let i=0;i<mass.length;i++)mass[i]+=draw[i]*weights[i]/sum
    }
    const full=mass.reduce((sum,w)=>sum+w,0)
    weights=mass.map(x=>x/full)
  }
  return {version:1,rounds,examples:examples.length,masks:[...masks],weights:weights.map(w=>Number(w.toPrecision(13)))}
}
export function validModel(model){
  return model?.version===1&&Array.isArray(model.masks)&&Array.isArray(model.weights)&&
    model.masks.length===masks.length&&model.weights.length===masks.length&&
    masks.every((m,i)=>model.masks[i]===m&&Number.isFinite(model.weights[i])&&model.weights[i]>0&&model.weights[i]<1)&&
    Math.abs(model.weights.reduce((a,b)=>a+b,0)-1)<1e-8
}
export function inference(law,model,library=[]){
  requireThat(validLaw(law)&&validModel(model)&&Array.isArray(library)&&library.length<=40&&library.every(validLaw),'Invalid inputs')
  const stats=masks.map(mask=>posterior(law,mask))
  const weights=stats.map((v,i)=>v.likelihood*model.weights[i])
  const norm=weights.reduce((a,w)=>a+w,0)
  requireThat(norm>0,'Missing unrestricted expert')
  const local=library.map(rule=>{
    let matches=0,opposite=0
    for(let i=0;i<64;i++){
      if(rule[i]==='?'||law[i]==='?')continue
      if(rule[i]===law[i])matches++
      else opposite++
    }
    return {rule,weight:Math.min(1e5,(1.65**matches)*(.19**opposite))}
  })
  const explain=code=>{
    requireThat(Number.isInteger(code)&&code>=0&&code<64,'Unknown situation')
    if(law[code]!=='?')return {value:law[code],prob:Number(law[code]),observed:true,examples:0}
    let base=0
    for(let i=0;i<stats.length;i++) {
      const value=stats[i].states[code&masks[i]]
      base+=weights[i]*(value===-1?.5:value)
    }
    base/=norm
    // A weak propensity toward carrying the center light provides an
    // explicit tie-breaker, even with no prior personal examples.
    const carry=Number((code&2)!==0)
    let personal=0,total=0,examples=0
    for(const {rule,weight} of local)if(rule[code]!=='?'){
      total+=weight;personal+=weight*Number(rule[code]);examples++
    }
    const fraction=Math.min(.80,total/(total+4))
    const blended=(1-fraction)*base+fraction*(total?personal/total:base)
    const prob=Math.min(1,Math.max(0,blended))
    return {value:String(Math.abs(prob-.5)<1e-10?carry:Number(prob>.5)),prob,observed:false,examples,base}
  }
  return {explain,table:()=>range(64).map(i=>explain(i).value).join(''),norm:Math.max(norm,mul*model.weights.at(-1))}
}
export function forecast(stage,laws,order,model,library=[]){
  const drafts=laws.slice()
  const records=[]
  // Re-evaluate the conditional distribution as new hypothetical assignments
  // constrain the model. These assignments never enter the live evidence.
  for(let i=0;i<=64*laws.length;i++){
    const result=interpret(stage,drafts,order)
    if(result.complete)return {result,laws:drafts,records}
    const q=result.ask
    const proposal=inference(drafts[q.bank],model,library).explain(q.code)
    drafts[q.bank]=answer(drafts[q.bank],q.code,proposal.value)
    records.push({...q,...proposal})
  }
  throw Error('Too many decisions')
}
export function twoFutures(stage,laws,order,q){
  return ['0','1'].map(value=>{
    const table=withReply(laws,q,value)
    return {value,table,result:interpret(stage,table,order)}
  })
}
export function prior(model){return inference(emptyLaw,model).table()}
