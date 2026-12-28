import { writeFileSync, readFileSync } from 'node:fs'
import { modelFields, fields, intro } from '../src/domain.js'
import { activeIndices, initialize, width, inputs, predict, layout } from '../src/net.js'
import { pairs } from './director.js'
import { trainLetters, guesses } from '../src/letters.js'
import { utterances } from './phrases.js'

const trainSeed=741214, testSeed=961871
const examples=pairs(16000,trainSeed).map(([x,i,y])=>[inputs(x,i),activeIndices(y)])
const epochs=11
const net=initialize()
const {hidden,encode,decode}=net
// Minimise the sum of head-wise negative log likelihoods by sparse SGD.
const delta=new Float64Array(hidden)
for(let epoch=0;epoch<epochs;epoch++){
  const rate=.028*Math.pow(.145,epoch/(epochs-1))
  let loss=0
  for(const [active,labels] of examples){
    const {state,probs}=predict(net,active)
    for(const label of labels){
      loss-=Math.log(probs[label])
      probs[label]-=1
    }
    for(let j=0;j<=hidden;j++){
      let error=0
      const step=rate*state[j]
      for(let i=0;i<width;i++){
        const at=j*width+i
        error+=probs[i]*decode[at]
        decode[at]-=step*probs[i]
      }
      if(j<hidden)delta[j]=rate*error*(1-state[j]**2)
    }
    for(const k of active)for(let j=0;j<hidden;j++)encode[k*hidden+j]-=delta[j]
  }
  console.log('Epoch',epoch+1,'mean head loss',(loss/examples.length/modelFields.length).toFixed(4))
}
for(const params of [encode,decode])for(let i=0;i<params.length;i++)params[i]=+params[i].toFixed(7)

function evaluate(set){
  let correct=0, nll=0, identical=0, flatLoss=0
  const perField={}
  for(const [x,mode,y] of set){
    const {probs}=predict(net,inputs(x,mode))
    for(const key of modelFields){
      const off=layout[key], values=fields[key]
      const label=values.indexOf(y[key])
      const pred=probs.slice(off,off+values.length)
      const hit=Number(pred.indexOf(Math.max(...pred))===label)
      correct+=hit
      perField[key]=(perField[key]||0)+hit
      identical+=Number(x[key]===y[key])
      nll-=Math.log(probs[off+label])
      flatLoss+=Math.log(values.length)
    }
  }
  const total=set.length*modelFields.length
  for(const key of modelFields)perField[key]/=set.length
  return {pairs:set.length,fieldAccuracy:correct/total,copyAccuracy:identical/total,lossNats:nll/total,flatLossNats:flatLoss/total,perField}
}
const starter=intro().clips
const events=starter.slice(1).map((shot,i)=>[starter[i],'Continue',shot])
const textTest=['Please give me time.','Let me finish.','Shall we make another film?','I have a different idea.','Please wait a little longer.','What if the day never ended?','The lamp came home.','I need to know.']
const language=trainLetters(utterances)
let hits=0,trials=0
for(const row of textTest)for(const match of row.matchAll(/[A-Za-z']+/g)){
  const prefix=row.slice(0,match.index)
  hits+=Number(guesses(language,prefix).some(g=>g.label.toLowerCase()===match[0].toLowerCase()))
  trials++
}
const report={
  architecture:{features:width+4,hidden,output:width,parameters:encode.length+decode.length,epochs},
  trainSeed,testSeed,trainPairs:examples.length,synthetic:evaluate(pairs(3200,testSeed)),starterSanity:evaluate(events),
  completion:{corpusMessages:utterances.length,authoredProbes:textTest,top3Hits:hits,wordStarts:trials}
}
function emit(path,value) {
  if(process.argv.includes('--check')){
    if(readFileSync(path,'utf8')!==value)throw Error('Training drift at '+path)
  }else writeFileSync(path,value)
}
emit('models/director.js','export const director = '+JSON.stringify(net)+'\n')
emit('models/completion.js','export const completion = '+JSON.stringify(language)+'\n')
emit('models/evaluation.json',JSON.stringify(report,null,2)+'\n')
console.log(JSON.stringify(report))
