import {emptyLaw,interpret,requireThat,known,validLaw} from './core.js'
import {rule,revise} from './project.js'
import {predicates} from './revise.js'
import {inference} from './learner.js'

// Ask only about grounded decisions in the work. The ranking expert
// attempts to explain the differences so far. It never edits evidence.
// A disagreement can remove every expert. Literal answers still work.
export function questionOrder(learned,code,prior,model,library=[],assist=true){
  requireThat(validLaw(learned)&&validLaw(prior)&&learned[code]==='?','Not an open decision')
  const prediction=assist?inference(learned,model,library).explain(code):{value:'0',prob:.5,examples:0}
  if(prior[code]==='?'||!assist)return {...prediction,context:'forecast',old:prior[code],support:null}
  const surviving=predicates.filter(h=>{
    for(let i=0;i<64;i++){
      if(prior[i]==='?'||learned[i]==='?')continue
      if((prior[i]!==learned[i])!==(h.table[i]==='1'))return false
    }
    return true
  })
  const total=surviving.length
  if(!total)return {...prediction,context:'outside',old:prior[code],support:0}
  const on=surviving.reduce((n,h)=>n+Number(h.table[code]!==prior[code]),0)
  const p=on/total
  return {context:'relationship',value:p===.5?prediction.value:String(Number(p>.5)),old:prior[code],
    prob:p,examples:prediction.examples,support:total}
}

// A temporary lesson, with local undo and no writes to the archive. In
// recheck mode inherit no unreviewed answers. At any point, switching off
// inference keeps every expressed response and every exception intact.
export class Lesson {
  constructor(work,index,mode='extend'){
    requireThat(['extend','check','empty'].includes(mode)&&work.scenes[index],'Cannot start here')
    this.source=structuredClone(work)
    this.index=index
    this.mode=mode
    this.work=structuredClone(work)
    this.before=work.rules.map(r=>mode==='check'?r.law:emptyLaw)
    this.track=[]
    this.assist=mode!=='empty'
    if(mode!=='extend'){
      const active=new Set([...work.scenes[index].order].map(Number))
      for(const bank of active)this.work.rules[bank]=rule(work.rules[bank].name)
    }
  }
  get scene(){return this.work.scenes[this.index]}
  get result(){return interpret(this.scene.stage,this.work.rules.map(r=>r.law),this.scene.order)}
  rank(model,library,assist){
    const q=this.result.ask
    if(!q)return null
    return questionOrder(this.work.rules[q.bank].law,q.code,this.before[q.bank],model,library,assist&&this.assist)
  }
  reply(value){
    const {ask:q}=this.result
    requireThat(q&&['0','1'].includes(value),'Choose the current question')
    this.work.rules[q.bank]=revise(this.work.rules[q.bank],q.code,value)
    this.track.push({bank:q.bank,code:q.code,value})
  }
  undo(){
    const last=this.track.pop()
    if(!last)return false
    this.work.rules[last.bank]=revise(this.work.rules[last.bank],last.code,'?')
    return true
  }
  noAdvice(){this.assist=false}
  get shortName(){return this.mode==='check'?'Check every choice':this.mode==='empty'?'Start fresh':'Teach next'}
  get answered(){return this.track.length}
  get certificate(){
    return this.work.rules.map((r,i)=>({index:i,known:known(r.law),explicit:this.track.filter(v=>v.bank===i).length}))
  }
}
