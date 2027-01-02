import {ChoiceMenu,row,back} from '../protocol/choice.js'
import {distinguish,nameTerm} from '../protocol/exchange.js'
import {duration} from './timing.js'
import {readings,allowance,byHand,fitTrade,consequences} from './trades.js'
import {time,units,label,fps} from './reel.js'
import {atShot} from './cutbook.js'

const plural=(n,noun)=>n+' '+noun+(n===1?'':'s')
const names=(s,i)=>(i+1)+' · '+label(s,i)
const stop=act=>back(act,'Cancel')
const property=['Give time from','Give time to','Amount']
const meaning=m=>nameTerm(m[0])+' → '+nameTerm(m[1])+' · '+nameTerm(m[2])
const detail=(s,a)=>units(a.amount,s.media)+' from shot '+(a.i+1)+' to shot '+(a.j+1)
const card=(s,i,act,extra)=>row('place'+i,names(s,i),extra,act,{source:atShot(s,i)})

export class TradeMenu extends ChoiceMenu{
  trades(note=''){
    const b=this.book,lesson=b.exchange
    let moves=null
    try{moves=readings(b.past.at(-1)?.s,this.s)}catch{}
    this.page('trades','Move time',note||'Give one shot time from another. Demonstrate a new move and teach it by showing what should happen on a different film.',[
      lesson&&row('reuse','Use my move',plural(lesson.length,'reading'),()=>this.reuse()),
      row('manual','Trade by hand','Choose both shots',()=>this.give()),
      moves&&row('demonstrate','Learn the last change','Two lengths changed',()=>this.importTrade(moves,false)),
      lesson&&row('explain','Inspect my move','Edit, export or forget',()=>this.explain()),
      row('load-move','Open a move','Local file',()=>this.import('trade')),
      back(()=>this.rhythm())
    ])
  }
  give(){
    const s=this.s
    if(!s.cut.some(c=>duration(c)>1)||s.cut.filter(c=>duration(c)>0).length<2||s.cut.every((c,i)=>!duration(c)||duration(c)===s.spec.spans[i])){
      this.page('room','Make room first','Keep at least two shots. Shorten the film so a shot can receive more time.',[
        row('length','Running time',time(s.spec.target,this.m),()=>this.length()),back(()=>this.trades())])
      return
    }
    this.list('Take time from…','Only these two source ranges may change.',s.cut.map((c,i)=>duration(c)>1&&
      card(s,i,()=>this.receiveTime(i),units(duration(c),this.m))).filter(Boolean),()=>this.trades(),{grid:true})
  }
  receiveTime(i){
    const s=this.s
    const items=s.cut.map((c,j)=>{const limit=allowance(s,i,j)
      return limit&&card(s,j,()=>this.quantity(i,j,limit),'Up to '+units(limit,this.m))}).filter(Boolean)
    if(!items.length)return this.page('blocked','No room for this trade','The current promises or available footage prevent every transfer from shot '+(i+1)+'.',[
      back(()=>this.give()),row('history','Inspect promises','',()=>this.history())],{focus:i})
    this.list('Give it to…','Take time from shot '+(i+1)+'. These shots have space for it.',items,()=>this.give(),{grid:true})
  }
  quantity(i,j,limit){
    const set=n=>this.review(this.book.propose({mode:'direct',cut:byHand(this.s,i,j,n),reason:'Move '+detail(this.s,{i,j,amount:n})}))
    const rate=fps(this.m)
    const sizes=[...new Set([1,Math.round(rate/2),Math.round(rate),Math.round(duration(this.s.cut[i])/4),limit])]
    const title='Shot '+(i+1)+' → '+(j+1)
    this.page('quantity',title,'How many frames should move? All other shots keep their source frames.',[
      ...sizes.filter(x=>x>=1&&x<=limit).map(n=>row('give'+n,units(n,this.m),'Preview',()=>set(n))),
      row('own','Exact amount','1 to '+limit+' frames',()=>this.duration(title,1,limit,set,()=>this.quantity(i,j,limit))),
      back(()=>this.receiveTime(i))],{source:atShot(this.s,j),focus:j})
  }
  importTrade(moves,file,next=null,cancel=null){
    const b=this.book
    const before=b.past.at(-1)?.s
    const old=file?null:before.cut.map(duration)
    const donor=file?-1:this.s.cut.findIndex((v,i)=>duration(v)<old[i])
    const receiver=file?-1:this.s.cut.findIndex((v,i)=>duration(v)>old[i])
    const intro=file?'From a local lesson file. ':'You moved '+detail(this.s,{i:donor,j:receiver,amount:old[donor]-duration(this.s.cut[donor])})+'. '
    this.page('demonstrate',file?'Open this lesson?':'Teach this change?',intro+plural(moves.length,'reading')+
      '. Keep the possible rules in this tab.'+(b.exchange?' Replaces the previous move.':''),[
      stop(cancel??(()=>this.trades())),row('keep','Keep possible rules','No footage or labels',()=>{
        b.setExchange(moves)
        if(next)next()
        else this.trades('Move saved in this tab. Try another film or export the rules.')
      }),
      row('inspect','See the differences','How rules can disagree',()=>this.inspect(moves,()=>this.importTrade(moves,file,next,cancel),false))
    ],{review:true})
  }
  reuse(){
    const s=this.s,programs=this.book.exchange
    const result=consequences(s,programs)
    const {viable,reasons,unanimous}=result
    const blocked=programs.length-viable.reduce((n,v)=>n+v.programs.length,0)
    const again=()=>this.reuse()
    const note=unanimous?'Every reading gives the same edit.':plural(viable.length,'possible edit')+' here. '+blocked+' of '+programs.length+
      ' readings cannot run. Only an explicit choice can narrow the lesson.'
    this.page('reuse','Use my move',note,[
      viable.length>0&&row('choose',viable.length===1?'See the edit':'Choose by example',
        viable.length===1?detail(s,viable[0]):'Show the difference',()=>this.narrow(viable,again)),
      reasons.length>0&&row('blocked','What doesn’t fit?',plural(blocked,'reading'),()=>
        this.list('Blocked readings','These rules stay in the lesson. No promise was removed.',reasons.map((v,i)=>
          row('why'+i,v.why,plural(v.programs.length,'reading'),()=>this.inspect(v.programs,again,false))),again)),
      row('manual','Something else','Choose any legal trade',()=>this.give()),
      back(()=>this.trades())
    ])
  }
  narrow(possible,exit){
    const s=this.s,b=this.book
    const again=()=>this.narrow(possible,exit)
    if(possible.length===1){
      const a=possible[0],cut=fitTrade(s,a.after)
      const d=b.propose({mode:'direct',cut,reason:'Move '+detail(s,a),support:a.programs})
      this.page('match','Is this your move?',detail(s,a)+'. '+a.programs.length+' of '+b.exchange.length+
        ' readings agree. You can keep the lesson open.',[
        row('preview','Review this cut','Use once or teach',()=>this.review(d)),
        row('watch','Play it',time(s.spec.target,this.m),()=>this.play(d.after)),
        row('inspect','See agreeing rules',plural(a.programs.length,'reading'),()=>this.inspect(a.programs,again,false)),
        back(exit),row('manual','Something else','Choose any legal trade',()=>this.give())
      ],{d,s:d.after,focus:a.j,source:atShot(d.after,a.j)})
      return
    }
    const {key,groups}=distinguish(possible)
    const items=groups.map(({value,items},k)=>{
      const a=items[0],target=key==='amount'?units(value,this.m):names(s,value)
      const example={...s,cut:fitTrade(s,a.after)}
      return row('value'+k,target,plural(items.length,'edit'),()=>this.narrow(items,again),{
        example,source:atShot(example,key==='amount'?a.j:value)})
    })
    const note=possible.length+' edits are still possible. Each choice shows one example. Back restores the alternatives.'
    this.list(({i:'Which shot gives time?',j:'Which shot gets time?',amount:'How much moves?'})[key],note,items,exit,{grid:key!=='amount'})
  }
  explain(){
    const b=this.book,lesson=b.exchange
    this.page('explain','My move',plural(lesson.length,'possible rule')+'. Amounts round to the nearest frame. Equal lengths rank in timeline order. Positions include omitted shots.',[
      row('terms','See or change meanings','Inspect each part',()=>this.inspect(lesson,()=>this.explain(),true)),
      b.canWiden&&row('widen','Undo last lesson','Restore more readings',()=>{b.widen();this.explain()}),
      row('export','Export move','Rules and ratios',()=>this.download('trade')),
      row('forget','Forget the move','Clear all readings',()=>this.page('forget','Forget this move?',
        'Erase the rules and lesson history in this tab. Your edits and exported files stay.',[
          stop(()=>this.explain()),row('delete','Forget the move','This cannot be undone',()=>{
            b.setExchange(null);this.trades('Move forgotten.')
          })],{review:true})),
      back(()=>this.trades())
    ])
  }
  inspect(moves,exit,edit){
    const b=this.book
    const again=()=>this.inspect(moves,exit,edit)
    const rows=property.map((label,i)=>{
      const unique=new Map()
      for(const m of moves){
        const name=nameTerm(m[i])
        if(!unique.has(name))unique.set(name,[])
        unique.get(name).push(m)
      }
      return row('property'+i,label,plural(unique.size,'option'),()=>this.list(label,'Choose an interpretation to inspect it.',
        [...unique].map(([k,subset],j)=>row('term'+j,k,plural(subset.length,'reading'),()=>this.inspect(subset,again,edit))),again))
    })
    this.page('inspect','Inspect a move',moves.length===1?meaning(moves[0]):
      plural(moves.length,'reading')+'. Test a meaning for each part. One unit equals one frame here.',[
        ...(moves.length>1?rows.filter((r,i)=>new Set(moves.map(m=>nameTerm(m[i]))).size>1):[]),
        edit&&moves.length<b.exchange.length&&row('only','Keep only these','Review narrowing',()=>this.confirmNarrow(moves,null,again)),
        back(exit)
      ])
  }
  confirmNarrow(moves,d,exit){
    const b=this.book
    this.page('refine',d?'Keep edit and teach?':'Narrow my lesson?',
      'Keep '+moves.length+' of '+b.exchange.length+' readings. Undo the lesson in Inspect my move. Edit history is separate.',[
      stop(exit),row('accept',d?'Keep edit and teach':'Narrow lesson','Remember this meaning',()=>{
        if(d){b.apply(d,true);this.home('Cut kept. '+plural(b.exchange.length,'reading')+' left.')}
        else{b.narrow(moves);this.explain()}
      })
    ],{d,s:d?.after??this.s,review:true})
  }
}
