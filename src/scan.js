// The scanner is driven by displayed opportunities, not elapsed wall-clock slots.
// If a device stalls, never hop over choices the director didn't see.
export class SwitchScan {
  constructor(prefs) {
    this.prefs=prefs
    this.floor=0
    this.running=false
    this.phase='ready'
    this.last=-Infinity
    this.clarifying=false
    this.previous=null
    this.index=0
    this.turns=0
    this.size=0
    this.start=0
    this.until=Infinity
  }
  span(i=this.index){
    const step=Math.max(this.floor,this.prefs.step,this.clarifying?2200:0)
    const extra=this.clarifying?Math.max(650,this.prefs.extra):this.prefs.extra
    return step+(i===0?extra:0)
  }
  open(size,now,clarifying=false) {
    this.clarifying=clarifying
    this.previous=null
    this.size=size
    this.turns=0
    this.place(0,now)
  }
  place(index,now) {
    this.index=index
    this.start=now
    this.until=now+this.span()
  }
  begin(size,now,clarifying=false) {
    this.running=true
    this.phase='scanning'
    this.open(size,now,clarifying)
  }
  pause(reason='rest') {
    this.running=false
    this.phase=reason
    this.until=Infinity
  }
  progress(now) {
    return !this.running?0:Math.min(1,Math.max(0,(now-this.start)/(this.until-this.start)))
  }
  tick(now){
    if(!this.running||!this.size||now<this.until)return false
    const next=(this.index+1)%this.size
    if(!next&&++this.turns>=this.prefs.cycles&&this.prefs.cycles){
      this.pause()
      return true
    }
    this.previous=this.index
    this.place(next,now)
    return true
  }
  pulse(now,size,{repeat=false,blocked=false,clarifying=false}={}){
    if(repeat||blocked||now-this.last<this.prefs.guard)return {type:'ignored'}
    this.last=now
    if(!this.running){
      this.begin(size,now,clarifying)
      return {type:'start'}
    }
    if(this.size!==size||!size) {
      this.open(size,now)
      return {type:'start'}
    }
    // Never infer a decision from silence. An optional boundary check asks the
    // director which of two labels they meant without changing either one.
    if(!this.clarifying&&this.previous!==null&&now-this.start<this.prefs.boundary){
      return {type:'clarify',previous:this.previous,index:this.index}
    }
    return {type:'pick',index:this.index}
  }
}
export function preferenceLabel(key,value) {
  if(key==='cycles')return value===0?'Never':value+' round'+(value===1?'':'s')
  if(key==='guard'||key==='extra'||key==='boundary')return value?value+' ms':'Off'
  if(key==='step')return value/1000+' s'
  return value?'On':'Off'
}
