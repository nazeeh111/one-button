// Run only as a fresh child of benchmark/run.js. The public protocol has no
// target, scorer, task ID, test seed, family name, expected grid or next reply.
import {readFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {interpret,answer,emptyLaw,gridFor,exactKeys,requireThat,validStage,validLaw} from '../core.js'
import {inference,forecast} from '../learner.js'

const model=JSON.parse(readFileSync(new URL('../model.json',import.meta.url),'utf8'))
let task=null,law=null,question=null
function begin(msg){
  requireThat(exactKeys(msg,['op','stage','evidence'])&&task===null&&validStage(msg.stage)&&validLaw(msg.evidence),'Unexpected opening input')
  task=msg.stage
  law=msg.evidence
  const auto=forecast(task,[law],null,model)
  return {auto:gridFor(auto.result,task),...next()}
}
function next(){
  const result=interpret(task,law)
  if(result.complete){
    const grid=gridFor(result,task)
    const knowledge=law
    question=null;task=null;law=null
    return {kind:'finish',knowledge,grid}
  }
  question=result.ask.code
  return {kind:'ask',context:question,first:inference(law,model).explain(question).value}
}
function handle(msg){
  if(msg.op==='begin')return begin(msg)
  if(msg.op==='predict'){
    requireThat(task===null&&exactKeys(msg,['op']),'unexpected request')
    return {table:inference(emptyLaw,model).table()}
  }
  requireThat(task!==null&&question!==null&&exactKeys(msg,['op','value'])&&msg.op==='reply'&&['0','1'].includes(msg.value),'Unexpected answer')
  law=answer(law,question,msg.value)
  question=null
  return next()
}
const input=createInterface({input:process.stdin,crlfDelay:Infinity})
for await(const line of input){
  const result=handle(JSON.parse(line))
  process.stdout.write(JSON.stringify(result)+'\n')
}
