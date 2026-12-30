import {Navigation,item,goBack,pad,light} from './navigation.js'
import {featureNames,known,situation,range} from './core.js'
import {rule,copy} from './project.js'
import {smallest,cases,completeByFacts,maskConflict,maskName,featureCount,describeCombination} from './features.js'

const concepts=['Left neighbor','Center light','Right neighbor','Two beats ago','At an edge','Odd beat']
const length=k=>2**featureCount(k)
export class Builder extends Navigation{
  builder(k,original=this.work.rules[k],leave=()=>this.transformRule(k)){
    const back=()=>this.builder(k,original,leave)
    const suggest=smallest(original.law)
    const count=known(original.law)
    const trial=m=>this.propose(k,original,m,back)
    const custom=mask=>this.show('Which facts matter?',maskName(mask)+' · '+length(mask)+' combinations. Every other fact will be ignored.',[
      ...concepts.map((name,j)=>item('toggle'+j,name,mask&(1<<j)?'Used · press to ignore':'Ignored · press to use',()=>custom(mask^(1<<j)))),
      item('next','Check these facts','Compare with earlier answers',()=>this.propose(k,original,mask,()=>custom(mask))),
      goBack(back)
    ],{rule:original})
    const choose=()=>this.list('Smallest sets that fit','Each fits the examples. They may disagree on the next project.',suggest.map(m=>
      item('mask'+m,maskName(m),cases(original.law,m).length+' open combinations',()=>trial(m))),back,{rule:original})
    this.show('What should matter?',count?'Preserve the earlier answers and decide which facts can affect new ones.':'You choose the inputs. Each combination gets its own response.',[
      item('adjacent','Only three neighbors','Left, center and right · 8 combinations',()=>trial(7)),
      item('memory','Remember the center','Center, two beats ago and odd beat',()=>trial(42)),
      item('manual','Choose the facts','Any of six inputs',()=>custom(0)),
      count&&item('minimal','Simplest explanations',suggest.length+' fit · no guarantee on new work',choose),
      count&&item('reset','Begin without examples','Try in a separate draft',()=>this.builder(k,rule(original.name),leave)),
      goBack(leave)
    ],{rule:original})
  }
  propose(k,original,mask,back){
    const problem=maskConflict(original.law,mask)
    if(problem){
      const [a,b]=problem
      const alternatives=range(6).filter(j=>(a^b)&(1<<j))
      this.show('Two examples disagree','These answers would have to match. Restore a fact to tell them apart.',[
        ...alternatives.map(j=>item('add'+j,'Use '+featureNames[j],concepts[j],()=>this.propose(k,original,mask|(1<<j),back))),
        goBack(back)
      ],{rule:original,code:a,summary:'Answer '+pad(a)+' · '+situation(a)+' → '+light(original.law[a]),
        labels:['Answer '+pad(b)+' · '+situation(b)+' → '+light(original.law[b])]})
      return
    }
    const missing=cases(original.law,mask)
    const unconfirmed=64-known(original.law)
    const intro=()=>this.propose(k,original,mask,back)
    const stage=answers=>{
      const next=completeByFacts(original,mask,answers)
      const index=answers.length
      const preview=copy(this.work)
      preview.rules[k]=next
      if(index===missing.length){
        const detail=maskName(mask)+' · '+missing.length+' new direct answers and '+(unconfirmed-missing.length)+' responses by your rule. This covers all 64 situations.'
        const previous=()=>answers.length?stage(answers.slice(0,-1)):intro()
        return this.reviewTechnique(preview,'Keep the complete technique?',detail,previous,()=>this.home())
      }
      const code=missing[index]
      const text=describeCombination(mask,code)
      const label=on=>(on?'On':'Off')+' for this combination'
      const choose=value=>stage(answers.concat(value))
      const cancel=()=>this.confirm('Leave this draft?',answers.length+' new answers would be lost.','Discard answers',back,()=>stage(answers))
      this.show('Combination '+(index+1)+' of '+missing.length,text,[
        item('0',label(false),'Ignore all unlisted facts',()=>choose('0')),
        item('1',label(true),'Ignore all unlisted facts',()=>choose('1')),
        index&&item('undo','Undo a reply','',()=>stage(answers.slice(0,-1))),
        goBack(index?cancel:intro,'Leave the table')
      ],{rule:next,code,summary:maskName(mask)+' · Each choice covers '+(64/length(mask))+' situations.'})
    }
    this.show('Use only these facts?',maskName(mask)+'. '+missing.length+' answers left. Other facts cannot change the result, even on a future project.',[
      item('next',missing.length?'Teach the combinations':'Review the result','The original stays in place until review',()=>stage([])),
      goBack(back)
    ],{rule:original})
  }
}
