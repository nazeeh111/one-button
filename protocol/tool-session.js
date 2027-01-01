// A short, private lesson. The only outgoing intents are to close, or
// to inspect one member of the CURRENT screen in a separate host review.
import {ChoiceMenu,row,back} from './choice.js'
import {controlLimits,controlWords,learnControls,statusOn,libraryText,readToolSet,sampleControl,nextExample} from './controls.js'
import {insist} from './rewrite.js'

const brief=(text,n=33)=>[...text].length<=n?text:[...text].slice(0,n-1).join('')+'…'
const exampleText=sample=>sample.words.join(' · ')
const option=(id,title,detail,index,act)=>({...row(id,title,detail,act),control:index})
const wordRule=terms=>terms.map(t=>(t.without?'without ':'with ')+t.word).join(', ')
const cut=(text,size=40)=>Array.from({length:Math.max(1,Math.ceil([...text].length/size))},(_,i)=>[...text].slice(i*size,(i+1)*size).join(''))
function safeLabel(s){
  return typeof s==='string'&&s.length<=controlLimits.length&&!/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069\ud800-\udfff]/u.test(s)&&s.trim()?s:''
}
export class ToolBook{
  constructor(raw=null){
    this.data=raw===null?libraryText([]):libraryText(readToolSet(raw))
    this.sets=readToolSet(this.data)
    this.version=0
  }
  replace(sets,version){
    insist(version===this.version,'These tools changed. Open the current list.')
    const raw=libraryText(sets)
    this.sets=readToolSet(raw)
    this.data=raw
    this.version++
  }
  clear(){this.replace([],this.version)}
}

export class ToolSession extends ChoiceMenu{
  constructor(labels,{book=new ToolBook(),partial=false,order='balanced',seed=-1}={}){
    super(['inspectControl','close'])
    insist(Array.isArray(labels)&&labels.length<=controlLimits.labels,'Use at most 256 visible controls.')
    // Empty labels are kept as unlearnable index placeholders. A practice
    // target and a host target need not share any identifiers.
    this.labels=Object.freeze(Array.from(labels,safeLabel))
    this.partial=!!partial
    this.book=book
    this.order=order
    this.version=book.version
    this.undo=null
    this.target=0
    this.skip=[]
    if(seed>=0)this.seed(seed,()=>this.end())
    else if(this.labels.length&&book.sets.length===1)this.summary(0)
    else this.home()
  }
  get state(){
    const f=super.state
    f.items.forEach((item,i)=>{
      const index=this.items[i].control
      if(Number.isInteger(index))item.control=index
      if(this.items[i].members)item.members=this.items[i].members.slice()
    })
    return {...f,tools:this.book.data}
  }
  choose(id,serial){
    insist(this.version===this.book.version,'These tools changed. Open the current list.')
    return super.choose(id,serial)
  }
  page(key,title,note,items,options={}){
    this.items=items.filter(Boolean)
    insist(this.items.length>=1&&this.items.length<=11&&new Set(this.items.map(v=>v.id)).size===this.items.length,'Check the visible tools.')
    this.prompt={key,title,note:this.toast||note,review:!!options.review,
      proposed:options.label??'',original:'',emphasis:'',line:0,maximum:1}
    this.toast=''
    this.serial++
  }
  end(){this.emit({kind:'close'},()=>this.home())}
  get tools(){return this.book.sets}
  name(k){
    const kept=this.tools[k].filter(s=>s.keep).map(x=>x.words)
    const shared=kept[0].filter(t=>kept.every(v=>v.includes(t)))
    return (k+1)+' · '+brief(shared.join(' + '),24)
  }
  title(i){return (i+1)+' · '+(this.labels[i]?brief(this.labels[i]):'Check at review')}
  fact(i){
    const s=this.labels[i]
    return s?controlWords(s)?.join(' · ')??'Use directly only':'Use directly only'
  }
  peek(i){
    insist(Number.isInteger(i)&&i>=0&&i<this.labels.length,'Choose a current control.')
    this.emit({kind:'inspectControl',index:i},()=>{})
  }
  item(i,detail='Review this control'){return option('control'+i,this.title(i),detail,i,()=>this.peek(i))}
  all(exit){
    this.list('All controls',this.partial?'Partial list. These are the visible results.':'Every observed control, in the original order.',
      this.labels.map((_,i)=>this.item(i)),exit)
  }
  teachList(initial,exit){
    this.list(initial?'Choose a starting example':'Which control should teach?',
      'These are labels. This choice cannot activate a control.',this.labels.map((_,i)=>option('teach'+i,this.title(i),
        brief(this.fact(i),25),i,()=>initial?this.seed(i,exit):this.question(i,exit))),exit)
  }
  read(title,text,exit){
    const chunks=cut(text)
    const step=i=>this.page('read',title,(i+1)+' of '+chunks.length,[
      i+1<chunks.length&&row('next','Next part','',()=>step(i+1)),i>0&&row('previous','Previous part','',()=>step(i-1)),back(exit)
    ],{label:chunks[i]})
    step(0)
  }
  home(){
    const again=()=>this.home()
    const fresh=this.labels.length>0
    const options=this.tools.map((v,k)=>row('set'+k,this.name(k),v.length+(v.length===1?' example':' examples'),()=>fresh?this.summary(k):this.manage(k)))
    this.page('tools','My tools',this.partial?'Partial list. Only observed names can match.':
      'Group controls by words in their names. Tools stay in this session. Every action needs its own review.',[
      ...(options.length<=4?options:[row('open','Choose a tool',options.length+' available',()=>this.list('My tools','Choose a set of labels.',options,again))]),
      fresh&&options.length<controlLimits.sets&&row('new','Make a tool','Begin with one control',()=>this.teachList(true,again)),
      fresh&&row('all','All controls','Ignore the tools',()=>this.all(again)),
      options.length&&row('clear','Forget all tools','Review first',()=>this.page('clear','Forget all tools?',
        'Remove all examples from this session. This cannot be undone.',[
          back(again,'Cancel'),row('forget','Forget all tools','',()=>{
            this.book.clear();this.version=this.book.version;this.undo=null;this.home()
          })
        ],{review:true})),
      row('exit','Close tools','',()=>this.end())
    ])
  }
  seed(i,leave){
    const text=this.labels[i],words=controlWords(text)
    if(!words||this.tools.length>=controlLimits.sets)return this.page('unsupported','Use this control directly',
      'A tool needs a short label with words and room in the library.',[back(leave),this.item(i)])
    const again=()=>this.seed(i,leave)
    this.page('seed','Use these words?','These words may appear on other screens. Keep only in this session. Nothing runs.',[
      back(leave,'Cancel'),option('keep','Make a tool','Keep this example',i,()=>{
        this.replace([...this.tools,[sampleControl(text,true)]])
        this.summary(this.tools.length-1)
      }),
      row('read','Read saved words','Check the complete example',()=>this.read('Words to keep',words.join(' · '),again))
    ],{review:true,label:words.join(' · ')})
  }
  replace(next,undo=null){
    this.book.replace(next,this.version)
    this.version=this.book.version
    this.undo=undo
    this.skip=[]
  }
  membership(rule){return statusOn(rule,this.labels)}
  summary(k){
    if(k!==this.target)this.skip=[]
    this.target=k
    const example=this.tools[k],rule=learnControls(example)
    const status=this.membership(rule)
    const indices=type=>status.flatMap((v,i)=>v===type?[i]:[])
    const match=indices('match'),open=indices('open')
    const here=()=>this.summary(k)
    const direct=match.map(i=>this.item(i,example.some(v=>v.keep&&exampleText(v)===this.fact(i))?'Taught words · check':'Inferred · review'))
    const canTeach=example.length<controlLimits.examples
    const group=()=>this.list('Matching labels','All current rules agree about the words. Check the actual control.',direct,here)
    const question=()=>{
      let q=nextExample(rule,this.labels,{order:this.order,skip:this.skip})
      if(!q&&this.skip.length){this.skip=[];q=nextExample(rule,this.labels,{order:this.order})}
      if(!q)return here()
      this.question(q.index,here,true)
    }
    const extra=()=>this.list('Unsettled controls','Different rules still fit. Inspect an action directly.',open.map(i=>this.item(i)),here)
    const note=(this.partial?'Partial list. ':'')+match.length+' matching · '+open.length+' unsettled · '+this.labels.length+' observed. Check punctuation and effects.'
    this.page('results',this.name(k),note,[
      ...(direct.length<=3?direct:[row('matches','Matching controls',match.length+' possible actions',group)]),
      canTeach&&open.length&&row('ask','Teach a difference','Compare two explanations',question),
      this.undo?.k===k&&row('undo','Undo last lesson','Remove the last answer',()=>{
        const old=this.undo.sets;this.replace(old);here()
      }),
      open.length&&row('unsettled','Unsettled controls',open.length+' options',extra),
      canTeach&&row('teach','Teach from the list','Include or exclude',()=>this.teachList(false,here)),
      row('inspect','Inspect or forget',example.length+(example.length===1?' example':' examples'),()=>this.manage(k)),
      row('all','All controls','Choose independently',()=>this.all(here)),
      row('tools','Other tools','New or existing',()=>this.home()),
      row('exit','Close tools','',()=>this.end())
    ])
  }
  question(i,leave,balanced=false){
    const k=this.target,examples=this.tools[k],text=this.labels[i]
    const rule=learnControls(examples),proof=rule.explain(text)
    const words=controlWords(text)
    if(!words)return this.page('manual','Use directly','Teaching needs a short label with words.',[back(leave),this.item(i)])
    const earlier=examples.findIndex(x=>exampleText(x)===this.fact(i))
    const here=()=>this.question(i,leave,balanced)
    const problem=msg=>this.page('incompatible','Check the examples',msg,[
      back(earlier>=0?leave:here),this.item(i),row('inspect','Inspect or forget','Review examples',()=>this.manage(k)),
      this.tools.length<controlLimits.sets&&row('new','Start a different tool','',()=>this.seed(i,leave))
    ])
    if(earlier>=0)return problem('These exact words are already marked. Remove the example to change its answer.')
    const teach=keep=>{
      const changed=[...examples,{words,keep}]
      try{learnControls(changed)}
      catch(error){return problem(error.message)}
      const all=this.tools.slice()
      all[k]=changed
      this.replace(all,{k,sets:this.tools})
      this.summary(k)
    }
    const evidence=(v,yes)=>row(yes?'whyIn':'whyOut',yes?'Why include it?':'Why leave it out?',brief(wordRule(v),27),
      ()=>this.read(yes?'One rule includes it':'One rule leaves it out',wordRule(v),here))
    this.page('teach',this.title(i),'Teach membership by words. Your answer stays in this session. It never presses the control.',[
      back(leave,'Cancel'),option('yes','Include these words','Teach this example',i,()=>teach(true)),
      option('no','Exclude these words','Teach this example',i,()=>teach(false)),
      proof.yes&&evidence(proof.yes,true),proof.no&&evidence(proof.no,false),
      row('read','Read the full label','',()=>this.read('Control label',text,here)),
      balanced&&row('skip','Skip this example','Try another later',()=>{this.skip.push(i);leave()}),
      this.item(i)
    ],{label:words.join(' · '),review:true})
  }
  manage(k){
    const examples=this.tools[k],home=()=>this.home()
    const backTo=()=>this.labels.length?this.summary(k):home()
    const ask=(j,cancel)=>{
      const next=this.tools.slice()
      const remaining=j===null?[]:examples.filter((_,i)=>i!==j)
      if(remaining.some(x=>x.keep))next[k]=remaining
      else next.splice(k,1)
      const removeAll=next.length!==this.tools.length
      this.page('remove',removeAll?'Forget this tool?':'Forget this example?',
        removeAll?'Remove the entire tool and all its examples. No undo.':'Rebuild without this answer. No undo.',[
          back(cancel,'Cancel'),row('forget','Forget permanently','',()=>{
            this.replace(next)
            if(removeAll)home()
            else this.manage(k)
          })
        ],{review:true,label:removeAll?this.name(k):exampleText(examples[j])})
    }
    const show=j=>{
      const v=examples[j]
      const here=()=>show(j)
      this.page('example',v.keep?'Included words':'Excluded words','Only these normalized words are kept.',[
        row('read','Read all words','',()=>this.read('Words',exampleText(v),here)),
        row('forget','Forget example','Review first',()=>ask(j,here)),back(list)
      ],{label:exampleText(v)})
    }
    const list=()=>this.list('Examples','Choose one to inspect or forget.',examples.map((v,i)=>
      row('eg'+i,v.keep?'Include':'Exclude',brief(exampleText(v)),()=>show(i))),()=>this.manage(k))
    this.page('manage',this.name(k),'Only confirmed examples are kept. Closing the host session ends this memory.',[
      row('examples','Inspect examples',examples.length+' saved here',list),
      row('forget','Forget this tool','Remove all examples',()=>ask(null,()=>this.manage(k))),back(backTo)
    ])
  }
}
