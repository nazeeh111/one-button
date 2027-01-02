import {check,plan,impact,conflict,hold,sameFrames,sum,duration,protectTime} from './timing.js'
import {validateSession,studioCut,units,time,label,sourceAt,position,fps} from './reel.js'
import {weights} from './phrasing.js'
import {lessons} from '../protocol/exchange.js'
import {consequences,fitTrade} from './trades.js'

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function freeze(o){
  if(o&&typeof o==='object'&&!Object.isFrozen(o)){
    for(const v of Object.values(o))freeze(v)
    Object.freeze(o)
  }
  return o
}

export function describeRule(s,r){
  const {media}=s,name=(r.i+1)+' · '+label(s,r.i)
  const frame=x=>'f'+x
  const range=r=>r.from+1===r.to?frame(r.from):frame(r.from)+'–'+(r.to-1)
  switch(r.kind){
    case 'hold':return name+' · Only '+range(r)
    case 'keep':return name+' · Include '+range(r)
    case 'pin':return name+' · '+frame(r.frame)+' at '+units(r.at,media)
    case 'span':return name+' · '+(r.lo===r.hi?units(r.lo,media):r.lo+'–'+r.hi+' f')
    case 'skip':return name+' · Omit this shot'
    case 'cut':return name+' · End at '+units(r.at,media)
    default:throw Error('Check this promise.')
  }
}
export function report(before,after,best=null){
  check(same(before.spec.spans,after.spec.spans),'Compare versions of the same reel.')
  const possible=impact(after.spec,before.cut)
  const changes=after.cut.map((c,i)=>{
    const old=before.cut[i],can=possible[i]
    const moved=old.at!==c.at,changed=!sameFrames(old,c)
    return {i,changed,moved,delta:duration(c)-duration(old),shift:c.at-old.at,...can}
  })
  const least=best??plan(after.spec,{reference:before.cut})
  const lengths=after.cut.map(duration).filter(Boolean)
  return {changes,changed:changes.filter(c=>c.changed).length,moved:changes.filter(c=>c.moved).length,
    must:changes.filter(c=>c.source==='forced').length,
    minimum:least.filter((c,i)=>!sameFrames(c,before.cut[i])).length,
    shortest:Math.min(...lengths),brief:lengths.filter(x=>x<fps(after.media)/2).length}
}

export function atShot(s,i,first=false){
  const c=s.cut[i]
  return sourceAt(s.spec.spans,i)+(duration(c)?(first?c.from:Math.floor((c.from+c.to-1)/2)):0)
}
export function shotOf(s,source){
  let t=0
  return s.spec.spans.findIndex(d=>(t+=d)>source)
}
export const sourceFrame=(s,f)=>position(s,f).source

// Proposals never mutate accepted work. An old menu, late file read or
// replayed host action cannot install a proposal in another generation.
export class CutBook{
  #drafts=new WeakSet()
  #media=new WeakMap()
  #exchange=null
  #wider=[]
  #pendingTimings=new WeakMap()
  #personalTimings=new WeakMap()
  constructor(session=studioCut()){
    this.revision=0
    this.past=[];this.future=[]
    this.current=freeze(validateSession(session))
    this.lesson=null
  }
  get file(){return this.#media.get(this.current.media)}
  fileFor(s){return this.#media.get(s.media)}
  #proposal(after,reason,mode,extra={}){
    const d=freeze({before:this.current,after,revision:this.revision,reason,mode,...extra})
    this.#drafts.add(d)
    return d
  }
  open(s,reason,file=null){
    const next=freeze(validateSession(s))
    if(next.media.type==='video'){
      check(file,'Choose the matching source video.')
      this.#media.set(next.media,file)
    }
    return this.#proposal(next,reason,'open')
  }
  propose({reason='Review this cut',spec=this.current.spec,mode='pace',cut=null,threshold=null,support=null,prior=null}={}){
    const base=this.current
    check(['repair','compose','direct','pace'].includes(mode)&&same(base.spec.spans,spec.spans))
    check(mode==='direct'?!!cut:cut===null,'Choose one edit method.')
    const target=threshold??Math.round(fps(base.media))
    if(prior)this.#fresh(prior)
    const directed=!!prior&&(prior.mode==='direct'||prior.directed)
    const pace=mode==='pace'?protectTime(spec,directed?prior.after.cut:base.cut,target,directed?base.cut:null):null
    const chosen=mode==='pace'?pace?.cut:cut??plan(spec,mode==='repair'?{reference:base.cut}:{})
    if(!chosen)return this.#proposal(null,reason,mode,{spec:structuredClone(spec),conflict:conflict(spec)})
    if(support){
      check(mode==='direct'&&same(base.spec,spec)&&this.#exchange,'Use the current lesson and promises.')
      const match=consequences(base,this.#exchange).viable.find(a=>same(a.programs,support))
      check(match&&same(fitTrade(base,match.after),cut),'The move does not explain this edit.')
    }
    const s=validateSession({media:base.media,spec,cut:chosen})
    s.media=base.media
    return this.#proposal(s,reason,mode,{report:report(base,s,mode==='repair'?chosen:null),spec:s.spec,pace,directed,support:support?lessons(support):null})
  }
  #fresh(d){
    check(this.#drafts.has(d)&&d.before===this.current&&d.revision===this.revision,'This preview has expired.')
  }
  saveRange(d,i){
    this.#fresh(d)
    const c=d.report?.changes[i]
    check(c?.changed&&c.source==='optional','That range cannot be kept under these promises.')
    const spec={...d.spec,rules:[...d.spec.rules,hold(i,this.current.cut[i])]}
    return this.propose({spec,reason:'Keep shot '+(i+1)+' too',prior:d})
  }
  saveStart(d,i){
    this.#fresh(d)
    const c=d.report?.changes[i]
    check(i>0&&c?.moved&&c.start==='optional','That start cannot be retained.')
    const rule={kind:'cut',i:i-1,at:this.current.cut[i].at}
    const spec={...d.spec,rules:[...d.spec.rules,rule]}
    return this.propose({spec,reason:'Hold start of shot '+(i+1),prior:d})
  }
  apply(d,remember=false){
    this.#fresh(d)
    check(!!d.after,'Resolve this conflict before applying.')
    if(remember){check(d.support,'No lesson selected.');this.narrow(d.support)}
    this.#drafts.delete(d)
    this.past.push({s:this.current,reason:d.reason})
    if(this.past.length>48)this.past.shift()
    this.future=[];this.current=d.after;this.revision++
  }
  back(redo=false){
    const from=redo?this.future:this.past,to=redo?this.past:this.future
    check(from.length,'This version is no longer available.')
    const {s,reason}=from.pop()
    to.push({s:this.current,reason})
    this.current=s;this.revision++
    return reason
  }
  get timing(){return this.#pendingTimings.get(this.current)??this.#personalTimings.get(this.current)}
  parkTiming(tree){
    this.#pendingTimings.delete(this.current)
    this.#personalTimings.delete(this.current)
    if(tree?.query().answers>0){
      const saved=tree.personalized?this.#personalTimings:this.#pendingTimings
      saved.set(this.current,tree)
    }
  }
  learn(beats){
    this.lesson=beats===null?null:freeze(weights(beats))
    this.#personalTimings=new WeakMap()
    this.revision++
  }
  get exchange(){return this.#exchange}
  get canWiden(){return this.#wider.length>0}
  setExchange(moves){
    this.#exchange=moves===null?null:freeze(lessons(moves))
    this.#wider=[];this.revision++
  }
  narrow(moves){
    const next=lessons(moves),old=this.#exchange
    check(old&&next.length<old.length&&next.every(m=>old.some(p=>same(m,p))),
      'Only keep readings from the current lesson.')
    this.#wider.push(old)
    if(this.#wider.length>12)this.#wider.shift()
    this.#exchange=freeze(next);this.revision++
  }
  widen(){
    check(this.canWiden,'No earlier lesson.')
    this.#exchange=this.#wider.pop()
    this.revision++
  }
  get sea(){
    const s=this.current
    return same(s.media,studioCut().media)&&same(s.spec.spans,[144,96,96,120,120,96,144])
  }
  example(){
    const spec=this.current.spec
    check(this.sea&&spec.target===sum(spec.spans)&&!spec.rules.length,'Start this example with the full film.')
    return this.propose({mode:'compose',reason:'The kite at 13 seconds',spec:{...spec,target:480,rules:[
      {kind:'hold',i:6,from:0,to:144},{kind:'pin',i:5,frame:60,at:312}
    ]}})
  }
  get summary(){
    const {spec,media}=this.current
    return time(spec.target,media)+' · '+spec.rules.length+' '+(spec.rules.length===1?'promise':'promises')
  }
}
