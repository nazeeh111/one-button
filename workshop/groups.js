import {answer,requireThat,interpret} from './core.js'
import {questionOrder,Lesson} from './encounters.js'
import {offer,reviewOffer,regular} from './phrases.js'

// Simultaneous decisions on one beat cannot change each other's situations.
// They can change all later beats. Recompute those only after this choice.
export function fromRow(laws,prior,questions,model,library=[],assist=true){
  requireThat(questions.length>0,'No open situation')
  const open=questions.slice(0,4)
  const k=open[0].bank
  const law=laws[k]
  requireThat(open.every(q=>q.bank===k&&q.y===open[0].y)&&new Set(open.map(q=>q.code)).size===open.length,'These questions are not independent')
  const predictions=new Map()
  const after=bits=>{
    let table=law
    for(let i=0;i<bits.length;i++)table=answer(table,open[i].code,bits[i])
    return table
  }
  const query=prefix=>{
    if(!predictions.has(prefix))predictions.set(prefix,questionOrder(after(prefix),open[prefix.length].code,prior[k],model,library,assist))
    return predictions.get(prefix)
  }
  const menu=(policy='reserve',credit=0,clock=regular,reading=null)=>{
    const plan=offer({depth:open.length,query,policy,credit,clock,reading})
    reviewOffer(plan,open.length)
    return plan
  }
  return {open,query,menu,after}
}
export class GroupLesson extends Lesson{
  constructor(w,i,mode='extend',policy='attention',readingCost=500){
    super(w,i,mode)
    requireThat(['reserve','separate','contrary','attention','single'].includes(policy),'Select a bounded policy')
    this.policy=policy
    this.readingCost=readingCost
    this.balance=null
    this.credit=0
    this.history=[]
    this.pace=''
    this.last=null
  }
  choices(model,library,assist,clock){
    const result=this.result
    if(!result.ask)return null
    const pace=String(clock.step)+'/'+clock.extra
    if(this.pace!==pace){this.credit=0;this.balance=this.pace?0:clock.step;this.pace=pace}
    const laws=this.work.rules.map(r=>r.law)
    const next=fromRow(laws,this.before,result.questions,model,library,assist&&this.assist)
    const reading=this.readingCost&&['attention','reserve'].includes(this.policy)?{cost:this.readingCost,balance:this.balance}:null
    const menu=next.menu(this.policy,this.credit,clock,reading)
    const bank=result.ask.bank
    const leaves=menu.leaves.map(leaf=>{
      const candidate=laws.slice()
      candidate[bank]=next.after(leaf.bits)
      const preview=interpret(this.scene.stage,candidate,this.scene.order)
      return {...leaf,rows:preview.rows,questions:next.open.slice(0,leaf.bits.length)}
    })
    this.last={...menu,leaves,open:next.open,stamp:this.answered}
    return this.last
  }
  chooseLeaf(leaf){
    requireThat(this.last?.stamp===this.answered&&this.last.leaves.includes(leaf)&&leaf.nextCredit>=0,'Review the current row')
    requireThat(leaf.nextReading===null||leaf.nextReading>=0,'The available reading time changed')
    this.history.push({size:leaf.bits.length,pace:this.pace,credit:this.credit,balance:this.balance})
    this.last=null
    for(const bit of leaf.bits)super.reply(bit)
    this.credit=leaf.nextCredit
    this.balance=leaf.nextReading??this.balance
  }
  reply(bit){
    super.reply(bit)
    this.history.push({size:1,pace:this.pace,credit:this.credit,balance:this.balance})
    this.last=null
  }
  undo(){
    if(!this.history.length)return false
    const previous=this.history.pop()
    for(let j=0;j<previous.size;j++)super.undo()
    this.credit=this.pace===previous.pace?previous.credit:0
    this.balance=this.pace===previous.pace?previous.balance:0
    this.last=null
    return true
  }
  oneAtATime(){this.policy='single';this.last=null}
}
