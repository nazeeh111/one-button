import {item,goBack,pad,dots,light,detail} from './navigation.js'
import {Builder} from './builder.js'
import {known,range,neighborhood,situation,stage} from './core.js'
import {copy,same,rule,shot,newWork,addProject,limits,composeTrack,forgetRule,mergeRules,revise,transform,rowsFor,suggest,manufacture,modes} from './project.js'
import {Lesson} from './encounters.js'
import {GroupLesson} from './groups.js'
import {twoFutures} from './learner.js'
import {nextProbe,editByExample,explanation} from './revise.js'
import {repliesOnly} from './reject.js'

const sources={'?':'Not yet decided',u:'Direct answer',a:'Model proposal',e:'Example',c:'Combined',d:'Derived'}
const count=r=>known(r.law)+' of 64 known'
const summary=r=>Object.keys(sources).map(k=>[sources[k],[...r.origin].filter(v=>v===k).length]).filter(([,n])=>n).map(([k,n])=>k+' · '+n).join('    ')
export function spokenPattern(code){
  const n=neighborhood(code)
  const status=x=>code&(1<<x)?'on':'off'
  return 'Left '+status(0)+', center '+status(1)+', right '+status(2)+'. Two beats ago '+status(3)+'. '+(n.edge?'Edge':'Interior')+', '+(n.odd?'odd':'even')+' beat.'
}
// Rebase a revision onto new table identities only for the designated shot.
// Other scenes, including their hidden answers and exceptions, remain intact.
export function localize(before,after,index){
  const changed=after.rules.map((r,i)=>before.rules[i]&&!same(r,before.rules[i])?i:-1).filter(i=>i>=0)
  const shared=changed.filter(k=>before.scenes.some((c,j)=>j!==index&&c.order.includes(String(k))))
  if(!shared.length)return {shared,work:after}
  if(shared.length+after.rules.length>limits.rules)return {shared,work:null}
  const next=copy(after)
  for(const k of shared){
    const slot=next.rules.length
    const suffix=' · '+(index+1)
    const label=[...after.rules[k].name].slice(0,48-suffix.length).join('')+suffix
    next.rules.push({...next.rules[k],name:label})
    next.rules[k]=copy(before.rules[k])
    next.scenes[index].order=next.scenes[index].order.replaceAll(String(k),String(slot))
  }
  return {shared,work:next}
}
export class Lessons extends Builder{
  teach(){
    if(!this.scene)return this.addScene()
    const current=rowsFor(this.work,this.scene)
    const n=new Set(this.scene.order).size
    const first=Number(this.scene.order[0])
    const ruleCount=this.work.rules.length
    this.show('Teach a technique',current.complete?'Every light here has an answer. You can change any of them.':'Choose when lights appear. Matching situations will share your answer.',[
      !current.complete&&item('next','Decide what happens','One new situation at a time',()=>this.startLesson('extend')),
      !current.complete&&this.prefs.assist&&item('group','Choose by row','Answer up to four situations together',()=>this.startGroup()),
      current.complete&&item('revise','Teach a change','Show when to reverse a response',()=>this.probe(first)),
      item('empty','Ask from scratch','No suggestions. Keep the first row and pins.',()=>this.startLesson('empty')),
      item('check','Check every choice','Ask again in the order situations appear',()=>this.startLesson('check')),
      !current.complete&&this.prefs.assist&&item('forecast','See a prediction','Preview a separate version',()=>this.forecast()),
      item('rules','Edit techniques',ruleCount+' in this project · '+n+' here',()=>this.rules()),
      item('memory','Saved techniques',this.state.library.length+' available across projects',()=>this.memory()),
      goBack(()=>this.home())
    ],{edit:true,row:current.ask?.y??-1,column:current.ask?.x??-1,selected:current.ask?.columns})
  }
  startLesson(mode='extend'){this.question(new Lesson(this.work,this.index,mode))}
  startGroup(cost=500){this.question(new GroupLesson(this.work,this.index,'extend','attention',cost))}
  groupQuestion(lesson){
    const plan=lesson.choices(this.model,this.archive.learning,this.prefs.assist,this.prefs)
    if(!plan)return this.finishLesson(lesson)
    const first=plan.open[0]
    const offered=plan.open.slice(0,Math.max(...plan.leaves.map(l=>l.bits.length)))
    const back=()=>this.question(lesson)
    const view={work:lesson.work,index:lesson.index,edit:true,row:first.y,column:first.x,
      selected:offered.flatMap(q=>q.columns),groups:offered,decision:first,
      summary:lesson.answered+' answered · '+lesson.history.length+' choices'}
    const places=q=>q.columns.map(x=>x+1).join(', ')
    const options=plan.leaves.map(leaf=>{
      const summary=leaf.questions.map((q,i)=>light(leaf.bits[i])+' at '+places(q)).join(' · ')
      const spoken=leaf.questions.map((q,i)=>'Position '+places(q)+' '+light(leaf.bits[i])).join('. ')
      const columns=leaf.questions.flatMap(q=>q.columns)
      const preview={future:leaf.rows,reply:leaf.bits,rowBits:leaf.rows[first.y],column:columns[0],selected:columns,spoken}
      return item('group'+leaf.bits,summary,'',()=>{lesson.chooseLeaf(leaf);back()},preview)
    })
    const breakHere=()=>this.lessonBreak(lesson,view,back)
    const single=()=>{lesson.oneAtATime();back()}
    this.show('Beat '+first.y+' · Choose a row','Each choice sets just the marked positions. Open rings wait for you.',[
      ...options,
      lesson.answered&&item('undo','Undo last group','Take back the whole choice',()=>{lesson.undo();back()}),
      item('single','One at a time','Keep the earlier choices',single),
      !lesson.answered&&item('cost','Reading time','Change how many choices you see',()=>this.groupCost(back)),
      item('pause','Finish or take a break','Review, rest or leave',breakHere)
    ],view)
  }
  groupCost(back){
    this.show('How much time to compare?', 'Larger estimates make the editor offer fewer alternatives when they add too much reading. Your scan speed stays the same.',[
      ...[500,1000,250,0].map((ms,i)=>item('cost'+ms,['Standard','More time','Less time','No reading limit'][i],
        ms?ms+' ms per extra alternative':'Keep only the scan-time limit',()=>this.startGroup(ms))),
      goBack(back)
    ],{edit:true})
  }
  question(lesson){
    if(lesson instanceof GroupLesson&&lesson.policy!=='single'&&this.prefs.assist)return this.groupQuestion(lesson)
    const q=lesson.result.ask
    const back=()=>this.question(lesson)
    if(!q)return this.finishLesson(lesson)
    const prediction=lesson.rank(this.model,this.archive.learning,this.prefs.assist)
    const advised=lesson.assist&&this.prefs.assist
    const pattern=spokenPattern(q.code)
    const view={work:lesson.work,index:lesson.index,edit:true,row:q.y,column:q.x,selected:q.columns,code:q.code,
      pattern,decision:q,summary:lesson.shortName+' · '+lesson.answered+' answered'}
    const table=lesson.work.rules[q.bank]
    const alternatives=twoFutures(lesson.scene.stage,lesson.work.rules.map(r=>r.law),lesson.scene.order,q)
    const ordered=advised&&prediction.value==='1'?[1,0]:[0,1]
    const plural=q.columns.length>1?'lights':'light'
    const choices=ordered.map((n,index)=>{
      const a=alternatives[n]
      const proof=advised&&index===0?(prediction.context==='relationship'?'Pattern match':'Suggested first'):''
      const result=proof
      return item(a.value,n?'Light up':'Stay dark',result,()=>{lesson.reply(a.value);this.question(lesson)},
        {future:a.result.rows,reply:a.value,rowBits:a.result.rows[q.y],spoken:(n?'On':'Off')+' at '+q.columns.map(x=>x+1).join(', ')})
    })
    this.show('Beat '+q.y+' · '+q.columns.length+' '+plural,table.name+' · '+situation(q.code),[
      ...choices,
      lesson.answered&&item('undo',lesson.history?.at(-1)?.size>1?'Undo last group':'Undo one answer','Change your last response',()=>{lesson.undo();back()}),
      item('what','See both outcomes',advised?'How suggestions work':'Compare without guessing',()=>this.explain(lesson,view,prediction,alternatives,back)),
      item('pause','Finish or take a break','Keep progress, rest or leave',()=>this.lessonBreak(lesson,view,back))
    ],view)
  }
  explain(lesson,view,prediction,alternatives,back){
    const guided=lesson.assist&&this.prefs.assist
    let note=prediction.context==='outside'?'All 164 simple changes disagree with at least one answer.':
      prediction.context==='relationship'?prediction.support+' simple changes fit the answers so far. Before, this was '+light(prediction.old).toLowerCase()+'.':
      prediction.examples+' saved techniques have an answer here. The model compares related situations.'
    if(!guided)note='Stable order. Dark comes first. Both choices cost one press.'
    const choice=(a,j)=>item('look'+j,j?'Light up':'Stay dark','Look further without saving',()=>{
      const v={...view,future:a.result.rows,reply:a.value}
      const done=a.result.complete
      this.show(j?'If it lights up':'If it stays dark',done?'This would finish the scene.':'Large empty circles still need an answer.',[
        item('choose','Choose this outcome','Remember the answer in this draft',()=>{lesson.reply(a.value);this.question(lesson)}),
        goBack(()=>this.explain(lesson,view,prediction,alternatives,back))
      ],v)
    },{future:a.result.rows,reply:a.value})
    this.show('What changes?',note,[
      ...alternatives.map(choice),
      guided&&item('off','Stop suggesting','Keep all my answers',()=>{lesson.noAdvice();back()}),
      item('why','Read the situation',view.pattern,()=>this.show('This situation',view.pattern,[
        item('again','Read how it works','',()=>this.lessonGuide(back)),
        goBack(back)
      ],view)),goBack(back)
    ],view)
  }
  lessonGuide(back){
    const pages=[
      ['How to teach','Read down the grid. The top row is your starting picture at beat zero. Each row below is one beat later.'],
      ['Look up one row','The three circles show the lights above the new cell. Read left, center, right. A filled circle is on.'],
      ['Look back two beats','“Before” is the same column two rows above. It starts dark. An edge means the first or last column.'],
      ['Listen for the beat','Beat 1 is odd. Beat 2 is even. Two situations match if all six facts match.'],
      ['You decide','A reply fills every matching situation using this technique. Pin one cell to break the rule. Suggestions only change the order.']
    ]
    const part=i=>this.show(pages[i][0],pages[i][1],[
      i<pages.length-1&&item('next','Next',(i+2)+' of '+pages.length,()=>part(i+1)),
      i>0&&item('prev','Previous','',()=>part(i-1)),goBack(back,'Close guide')
    ],{edit:true,row:1,column:Math.floor((this.scene?.stage.width||1)/2)})
    part(0)
  }
  lessonBreak(lesson,view,back){
    this.show('Your draft',lesson.answered+' replies. Only a review can change the project.',[
      item('return','Continue teaching','',back),
      lesson.answered&&item('keep','Keep answers so far','Review the unfinished technique',()=>this.finishLesson(lesson)),
      item('rest','Pause here','One press to return',()=>{back();this.io.rest?.()}),
      item('settings','Change scan speed','Keep your place',()=>this.access(back,true)),
      item('leave','Leave the lesson','Return to the previous version',()=>lesson.answered?this.confirm('Discard these answers?',lesson.answered+' replies in this draft.','Discard draft',()=>this.teach(),back,view):this.teach())
    ],view)
  }
  finishLesson(lesson){
    const again=()=>this.question(lesson)
    const back=()=>this.show('Keep teaching?',lesson.answered+' replies in this draft.',[
      lesson.answered&&item('undo',lesson.history?.at(-1)?.size>1?'Undo last group':'Undo last answer','',()=>{lesson.undo();again()}),
      !lesson.result.complete&&item('continue','Continue','',again),
      item('cancel','Discard draft','Leave the project unchanged',()=>this.teach()),
      goBack(()=>this.finishLesson(lesson),'Return to review')
    ],{work:lesson.work,edit:true})
    const note=lesson.answered+' answers. '+(lesson.mode==='extend'?'Earlier answers remain.':'Unasked answers become open in the techniques used here.')
    this.reviewTechnique(lesson.work,lesson.result.complete?'Scene ready':'Keep these answers?',note,back)
  }
  reviewTechnique(work,title,note,back,then=()=>this.home(),preferLocal=true){
    const local=this.scene?localize(this.work,work,this.index):{shared:[]}
    if(!preferLocal||!local.shared.length)return this.review(work,title,back,then,note,this.index,{edit:true})
    const undo=()=>this.reviewTechnique(work,title,note,back,then)
    this.show(title,note+' '+local.shared.length+' techniques also run in other scenes.',[
      local.work&&item('local','Only this scene','Give it a separate technique',()=>this.review(local.work,'Only this scene',undo,then,note,this.index,{edit:true})),
      item('all','Every linked scene','Review all the changes',()=>this.review(work,'Across this project',undo,then,note,this.index,{edit:true})),
      goBack(back,'Go back')
    ],{work,edit:true,review:true})
  }
  forecast(){
    const proposed=suggest(this.work,this.index,this.model,this.archive.learning)
    this.reviewTechnique(proposed.work,'A possible ending',proposed.records.length+' new model answers. Each is marked as a proposal and can be removed later.',()=>this.teach())
  }
  probe(k,answers=[],returnTo=()=>this.technique(k)){
    const old=this.work.rules[k],q=nextProbe(answers)
    const go=()=>this.probe(k,answers,returnTo)
    const undo=()=>this.probe(k,answers.slice(0,-1),returnTo)
    const take=bit=>this.probe(k,[...answers,[q.q,bit]],returnTo)
    const view={edit:true,code:q.q,pattern:q.type==='ask'?spokenPattern(q.q):'',summary:old.name+' · '+answers.length+' examples'}
    const fallback=()=>{
      const {revised,retained,ungrounded}=repliesOnly(old,answers)
      const lesson=new Lesson(this.work,this.index,'extend')
      lesson.work.rules[k]=revised
      lesson.noAdvice()
      const note=retained+' examples have an earlier answer. '+ungrounded+' refer to unknowns and cannot specify a new value. Everything else will be open.'
      this.show('Use replies only',note,[
        item('only','Ask the rest','No suggested answers',()=>this.question(lesson)),
        item('restart','Start over','Ignore all old answers in this scene',()=>this.startLesson('empty')),
        goBack(go)
      ],{...view,work:lesson.work})
    }
    const common=[
      answers.length&&item('undo','Undo one example','',undo),
      answers.length&&this.scene&&item('reject','Use replies only','Reject the interpretation',fallback),
      goBack(returnTo,'Leave unchanged')
    ]
    if(q.type==='ask'){
      const value=old.law[q.q]
      const knownValue=value!=='?'
      this.show('Reverse here?',situation(q.q)+' · '+q.count+' ideas fit',[
        item('same','Keep the response',knownValue?'Leave it '+light(value).toLowerCase():'Hypothetical case',()=>take('0')),
        item('flip','Reverse the response',knownValue?'Change to '+light(value==='1'?'0':'1').toLowerCase():'Hypothetical case',()=>take('1')),
        ...common
      ],{...view,probe:true})
      return
    }
    if(q.type==='outside')return fallback()
    const next=copy(this.work)
    next.rules[k]=editByExample(old,q.item.table)
    const n=[...old.law].filter((v,i)=>v!==next.rules[k].law[i]).length
    const note=explanation(q.item)+' · '+n+' known responses reverse. Unknown responses stay open.'
    this.show('Is this your idea?',note,[
      item('try','Review this change','Inspect the result first',()=>this.reviewTechnique(next,'Reverse these cases?',note,go)),
      item('predicate','Keep the condition itself','A new true or false technique',()=>this.append(rule('Your condition',q.item.table,'derived'),go)),
      ...common
    ],{...view,work:next,review:true})
  }
  rules(){
    const k=this.scene?Number(this.scene.order[0]):0
    const back=()=>this.rules()
    this.show('Techniques','Use different rules for different beats, or combine them into a new one.',[
      item('current',this.work.rules[k].name,count(this.work.rules[k]),()=>this.technique(k)),
      this.work.rules.length>1&&item('choose','All techniques',this.work.rules.length+' in this project',()=>this.pickRule('Which technique?',i=>this.technique(i),back)),
      this.work.rules.length<limits.rules&&item('add','New technique','Start with no answers',()=>this.append(rule('Technique '+(this.work.rules.length+1)),back)),
      item('memory','Saved techniques','Use across projects',()=>this.memory()),
      this.scene&&rowsFor(this.work,this.scene).complete&&this.work.rules.length<limits.rules&&item('extract','Learn from this grid','Keep the fewest possible exceptions',()=>this.fromGrid()),
      goBack(()=>this.scene?this.teach():this.home())
    ],{edit:true})
  }
  pickRule(title,done,back){
    this.list(title,'Each number identifies one technique in this project.',this.work.rules.map((r,i)=>item('rule'+i,(i+1)+' · '+r.name,count(r),()=>done(i))),back,{edit:true})
  }
  append(r,back){
    if(this.work.rules.length>=limits.rules)return this.show('Eight techniques in use','Remove an unused technique to make room.',[goBack(back)])
    const k=this.work.rules.length
    const save=()=>this.alter(w=>w.rules.push(copy(r)),()=>this.technique(k),'Added to this project.')
    this.confirm('Add '+r.name+'?',count(r)+'. Choose which beats to use it on next.','Add technique',save,back,{rule:r})
  }
  fromGrid(){
    const k=this.work.rules.length
    const fit=manufacture(this.work,this.index,'From scene '+(this.index+1))
    const next=copy(this.work)
    next.rules.push(fit.learned)
    next.scenes[this.index]={...composeTrack(this.scene,k),stage:fit.stage}
    this.review(next,'An exact reconstruction',()=>this.rules(),()=>this.technique(k),
      count(fit.learned)+' · '+fit.exceptions+' pins needed. Replaces the earlier pins and sequence in this scene. Every cell looks the same.',this.index,{edit:true})
  }
  technique(k){
    const r=this.work.rules[k],back=()=>this.technique(k)
    const used=this.work.scenes.some(s=>s.order.includes(String(k)))
    this.show(r.name,count(r)+' · '+(used?'Used here':'Ready to assign'),[
      this.scene&&item('assign','Use on this scene','Whole scene or selected beats',()=>this.assign(k)),
      item('inspect','Inspect & correct','Open any of the 64 answers',()=>this.inspect(k,false,back)),
      item('change','Teach a change','Show when responses should reverse',()=>this.probe(k,[],back)),
      item('combine','Build on this','Combine, mirror, invert or remove guesses',()=>this.transformRule(k)),
      item('save','Save across projects','Keep an independent copy',()=>this.keepRule(r,back)),
      item('manage','Name, export or forget','Portable file and JavaScript',()=>this.manageRule(k,false,back)),
      goBack(()=>this.rules())
    ],{edit:true,rule:r,summary:summary(r)})
  }
  assign(k){
    const max=this.scene.stage.height-1,back=()=>this.assign(k)
    const apply=(first=1,last=max)=>{
      const next=copy(this.work)
      next.scenes[this.index]=composeTrack(this.scene,k,first,last)
      this.review(next,'Use '+this.work.rules[k].name+'?',back,()=>this.teach(),'Beat '+first+' through '+last+'. Pins have priority.',this.index,{edit:true})
    }
    const view={edit:true}
    const choose=a=>this.number('Last beat','Include both ends.',a,max,b=>apply(a,b),back,view)
    this.show('When should it run?','Beat zero is the starting picture.',[
      item('all','Whole scene','Keep all pinned cells',()=>apply()),
      item('range','Choose a range','From beat to beat',()=>this.number('First beat','Where should it start?',1,max,choose,back,view)),goBack(()=>this.technique(k))
    ],view)
  }
  inspect(k,saved,leave,block=null){
    const r=saved?this.state.library[k]:this.work.rules[k]
    const back=()=>this.inspect(k,saved,leave)
    const view={rule:r,edit:true,summary:summary(r)}
    if(block===null)return this.show('All 64 answers','Choose a row. Filled means on, a dot means off and a ring is open.',[
      ...range(8).map(i=>item('row'+i,pad(i*8)+'–'+pad(i*8+7)+'   '+dots(r.law.slice(i*8,i*8+8)),situation(i*8).split('  ·  ').slice(1).join(' · '),
        ()=>this.inspect(k,saved,leave,i),{block:i})),goBack(leave)
    ],view)
    const returnHere=()=>this.inspect(k,saved,leave,block)
    const cell=i=>{
      const update=v=>{
        const next=revise(r,i,v)
        if(saved){
          this.confirm('Revise saved copy?',situation(i)+' · '+light(v)+'. Existing projects retain their own answers.',
            'Change answer',()=>this.edit(s=>{s.library[k]=next},returnHere,'Saved copy updated.'),returnHere,view)
        }else{
          const result=copy(this.work)
          result.rules[k]=next
          this.reviewTechnique(result,'Change answer '+pad(i)+'?',situation(i)+' · '+light(v),returnHere,returnHere,false)
        }
      }
      this.show('Answer '+pad(i),spokenPattern(i)+' '+sources[r.origin[i]]+'.',[
        ...['1','0','?'].map(v=>item('set'+v,light(v),v==='?'?'Forget the answer':v===r.law[i]?'Confirm as mine':'Make a direct choice',()=>update(v))),
        goBack(returnHere)
      ],{...view,code:i,pattern:spokenPattern(i)})
    }
    return this.show('Row '+(block+1),situation(block*8).split('  ·  ').slice(1).join(' · '),[
      ...range(8).map(j=>{
        const i=block*8+j
        return item('cell'+i,pad(i)+'   '+neighborhood(i).row+'   '+light(r.law[i]),sources[r.origin[i]],()=>cell(i),{code:i})
      }),goBack(back)
    ],{...view,block})
  }
  transformRule(k){
    const r=this.work.rules[k],back=()=>this.transformRule(k)
    const change=op=>{
      const next=copy(this.work)
      next.rules[k]=transform(r,op)
      this.reviewTechnique(next,'Change this technique?',count(next.rules[k])+'. Earlier versions remain in Undo.',back)
    }
    const mix=j=>this.show('Combine two techniques',r.name+' with '+this.work.rules[j].name,[
      ...[['either','Either is on'],['both','Both are on'],['different','They differ'],['unless','First on and second off'],['complete','Fill gaps in the first']].map(([op,label])=>
        item(op,label,'',()=>this.append(mergeRules(r,this.work.rules[j],op),back))),goBack(back)
    ],{rule:r})
    this.show('Build on this',r.name,[
      item('facts','Choose what matters','Create a rule from just the facts you select',()=>this.builder(k)),
      this.work.rules.length<limits.rules&&item('combine','Combine two','Create a separate technique',()=>this.pickRule('Second technique',mix,back)),
      item('mirror','Mirror','Swap left and right',()=>change('mirror')),
      item('invert','Invert','Reverse known answers',()=>change('invert')),
      r.origin.includes('a')&&item('quiet','Remove predictions','Keep your direct answers',()=>change('quiet')),
      item('reset','Clear every answer','Start over on this technique',()=>change('reset')),
      goBack(()=>this.technique(k))
    ],{rule:r})
  }
  keepRule(r,back){
    if(this.state.library.length>=limits.library)return this.show('Saved techniques full','Remove one of the 32 saved copies first.',[goBack(back)])
    const copyRule=name=>this.confirm('Keep '+name+'?',count(r)+'. Suggestions can learn from this copy when enabled. You can forget it any time.',
      'Save technique',()=>this.edit(s=>s.library.push({...r,name}),()=>this.memory(),'Saved a separate copy.'),back,{rule:r})
    this.show('Save a technique','This copy stays on this device unless you export it.',[
      item('keep','Keep this name',r.name,()=>copyRule(r.name)),
      item('name','Give it a new name','',()=>this.spell('Name your technique','',48,copyRule,back)),goBack(back)
    ],{rule:r,summary:summary(r)})
  }
  memory(){
    const rows=this.state.library.map((r,i)=>item('saved'+i,(i+1)+' · '+r.name,count(r),()=>this.saved(i)))
    const back=()=>this.home()
    if(!rows.length)return this.show('No saved techniques','Save one from a project, then use it in any other project.',[
      item('choose','Save from this project','',()=>this.pickRule('Save a copy',i=>this.keepRule(this.work.rules[i],back),back)),
      goBack(back)
    ])
    this.list('Saved techniques',this.prefs.assist?'These copies also help order suggested choices.':'Suggestions are off. Saved copies still work.',rows,back,{},6)
  }
  saved(k){
    const r=this.state.library[k],back=()=>this.saved(k)
    this.show(r.name,count(r)+' · Independent saved copy',[
      this.work.rules.length<limits.rules&&item('borrow','Use in this project','Adds a separate copy',()=>this.append(r,back)),
      this.state.projects.length<limits.projects&&item('transfer','Start another project','Film, poster, experiment or instrument',()=>this.transfer(r,back)),
      item('inspect','Inspect & correct','Review all 64 answers',()=>this.inspect(k,true,back)),
      item('manage','Name, export or forget','Change the saved copy',()=>this.manageRule(k,true,back)),
      goBack(()=>this.memory())
    ],{rule:r,summary:summary(r)})
  }
  transfer(r,back){
    const make=mode=>{
      const name=mode+' '+(this.state.projects.length+1)
      const w=newWork(name,mode)
      w.rules=[copy(r)]
      const s=stage(13,16)
      s.seed='0010001010000'
      s.wrap=true
      const c=shot('A new beginning',s)
      c.world='Harbor';c.character='Paper bird';c.color='Ice'
      if(mode==='Instrument')c.sound='Instrument'
      w.scenes.push(c)
      const complete=rowsFor(w,c).complete
      this.confirm('Start '+name+'?',r.name+' · '+(complete?'All needed answers are known.':'Open situations will wait for you.')+(mode==='Instrument'?' Assign notes to hear sound.':''),
        'Create project',()=>this.edit(a=>addProject(a,w),()=>complete?this.home():this.teach(),'Kept the source project.'),()=>this.transfer(r,back),{work:w,index:0,edit:!complete})
    }
    this.show('Try a different use','Same technique, new starting picture. Earlier work stays intact.',modes.map((m,i)=>item('mode'+i,m,['Choreograph a scene','Draw a pattern','Explore a grid','Choose pitches by column'][i],()=>make(m))).concat(goBack(back)))
  }
  manageRule(k,saved,back){
    const r=saved?this.state.library[k]:this.work.rules[k]
    const remove=saved||this.work.rules.length>1&&!this.work.scenes.some(s=>s.order.includes(String(k)))
    const drop=()=>this.confirm('Forget this copy?','This also clears undo and redo history. Independent copies in projects, backups and exported files remain.',
      'Forget permanently',()=>this.edit(s=>{if(saved)s.library.splice(k,1);else forgetRule(s.projects[s.active],k)},()=>this.home(),'Copy removed. History cleared.',{forget:true}),back,{rule:r})
    const rename=name=>this.edit(s=>{(saved?s.library:s.projects[s.active].rules)[k].name=name},back,'Technique renamed.')
    this.show(r.name,remove?'Files stay local until you share them.':'Assign every linked scene to another technique before removal. Keep at least one in a project.',[
      item('name','Rename','',()=>this.spell('Name the technique',r.name,48,rename,back)),
      item('file','Save a portable copy','JSON · All 64 answers and sources',()=>this.exportReview('technique',r,back)),
      item('code','Export JavaScript','A pure function for other software',()=>this.exportReview('code',r,back)),
      remove&&item('remove','Forget this copy','Clear local history too',drop),goBack(back)
    ],{rule:r,summary:summary(r)})
  }
}
