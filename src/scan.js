// The scanner is driven by displayed opportunities, not elapsed wall-clock slots.
// If a device stalls, never hop over choices the director didn't see.
export class SwitchScan {
  constructor(prefs) {
    this.prefs=prefs
    this.running=false
    this.phase='ready'
    this.last=-Infinity
    this.mode='menu'
    this.index=0
    this.turns=0
    this.size=0
    this.start=0
    this.until=Infinity
  }
  span(i=this.index){
    return this.prefs.step+(i===0?this.prefs.extra:0)
  }
  open(size,now) {
    this.size=size
    this.turns=0
    this.place(0,now)
  }
  place(index,now) {
    this.index=index
    this.start=now
    this.until=now+this.span()
  }
  begin(size,now) {
    this.running=true
    this.phase='scanning'
    this.open(size,now)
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
    this.place(next,now)
    return true
  }
  pulse(now,size,{repeat=false,blocked=false}={}){
    if(repeat||blocked||now-this.last<this.prefs.guard)return {type:'ignored'}
    this.last=now
    if(!this.running){
      this.begin(size,now)
      return {type:'start'}
    }
    if(this.size!==size||!size) {
      this.open(size,now)
      return {type:'start'}
    }
    // Select exactly what is still lit, even if the timer has just expired.
    return {type:'pick',index:this.index}
  }
}
export function preferenceLabel(key,value) {
  if(key==='cycles')return value===0?'Never':value+' round'+(value===1?'':'s')
  if(key==='guard'||key==='extra')return value?value+' ms':'Off'
  if(key==='step')return value/1000+' s'
  return value?'On':'Off'
}
