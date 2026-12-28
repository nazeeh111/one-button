import { modelFields, fields, rng } from './domain.js'

// A fully local conditional model. Each output head is a categorical distribution.
export const intentions=['Continue','Contrast','Dream']
export const layout=Object.fromEntries(modelFields.map((key,i)=>[key,modelFields.slice(0,i).reduce((n,k)=>n+fields[k].length,0)]))
export const width=modelFields.reduce((n,k)=>n+fields[k].length,0)
export const activeIndices=clip=>modelFields.map(k=>layout[k]+fields[k].indexOf(clip[k]))
export function inputs(clip,mode) {
  return [...activeIndices(clip),width+intentions.indexOf(mode),width+intentions.length]
}
export function initialize(hidden=40,seed=451) {
  const rand=rng(seed)
  const params=n=>Array.from({length:n},()=>.32*(rand()-.5))
  return {format:1,hidden,encode:params((width+intentions.length+1)*hidden),decode:params((hidden+1)*width)}
}
export function predict(net,active) {
  const {hidden,encode,decode}=net
  const state=new Float64Array(hidden+1)
  for(const i of active)
    for(let j=0;j<hidden;j++)state[j]+=encode[i*hidden+j]
  for(let j=0;j<hidden;j++)state[j]=Math.tanh(state[j])
  state[hidden]=1
  const probs=new Float64Array(width)
  for(let j=0;j<=hidden;j++){
    const x=state[j]
    for(let i=0;i<width;i++)probs[i]+=x*decode[j*width+i]
  }
  for(const k of modelFields){
    const start=layout[k], end=start+fields[k].length
    let sum=0, max=-Infinity
    for(let i=start;i<end;i++)max=Math.max(max,probs[i])
    for(let i=start;i<end;i++)sum+=(probs[i]=Math.exp(probs[i]-max))
    for(let i=start;i<end;i++)probs[i]/=sum
  }
  return {state,probs}
}
