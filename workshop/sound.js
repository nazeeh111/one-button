// Offline instrument and nonmusical sound design. There are no recorded
// samples, backing tracks, default melodies or automatic note assignments.
// The director explicitly maps each column to a pitch. Zero means silence.
export function pitch(midi){
  return midi===0?'Rest':['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][midi%12]+(Math.floor(midi/12)-1)
}
export function clockFrames(scene,rate){
  return Math.round(scene.tempo*scene.height*rate/1000)
}
export function soundLength(film,rate=24000){
  return film.scenes.reduce((n,s)=>n+clockFrames(s,rate),0)
}
export function hasSound(film){
  return film.scenes.some(s=>s.volume>0&&s.sound!=='Silent'&&(s.sound!=='Instrument'||
    s.notes.some((n,i)=>n&&s.rows.some(r=>r[i]==='1'))))
}
export function soundSamples(s,rate=24000) {
  const n=clockFrames(s,rate),buffer=new Float32Array(n)
  if(s.sound==='Silent'||!s.volume)return buffer
  const amp=s.volume/100
  const endFade=(i,length)=>Math.min(1,i/(rate*.006),(length-1-i)/(rate*.035))
  if(s.sound==='Instrument'){
    for(let j=0;j<s.height;j++){
      const first=Math.round(j*s.tempo*rate/1000)
      const len=Math.min(n-first,Math.floor(s.tempo*rate*.00093))
      const tones=s.notes.filter((m,i)=>m&&s.rows[j][i]==='1')
      for(const m of tones){
        const angular=2*Math.PI*440*Math.pow(2,(m-69)/12)
        for(let k=0;k<len;k++){
          const t=k/rate
          const p=t*angular
          const wave=s.instrument==='Glass'?Math.sin(p)+.18*Math.sin(2.01*p)+.10*Math.sin(3.99*p):
            s.instrument==='Air'?Math.sin(p+Math.sin(17*t)*.047)+.08*Math.sin(2*p):
              Math.sin(p)*.82+.26*Math.sin(2*p)+.10*Math.sin(3*p)
          const decay=Math.exp(-t*(s.instrument==='Air'?.65:s.instrument==='Pluck'?6.4:2.75))
          buffer[first+k]+=amp*.65/tones.length*endFade(k,len)*wave*decay
        }
      }
    }
    return buffer
  }
  let seed=9012,low=0,filtered=0,smooth=0
  for(let i=0;i<n;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const sample=seed/2147483648-1
    low+=.037*(sample-low);filtered+=.28*(sample-filtered);smooth+=.006*(low-smooth)
    const sec=i/rate
    const beat=sec*1000/s.tempo
    const active=s.rows[Math.min(s.height-1,Math.floor(beat))].includes('1')
    const texture=s.sound==='Wind'?2.1*(low-smooth)*(.43+.21*Math.sin(sec*1.7)+.10*Math.cos(sec*3.7)):
      s.sound==='Surf'?(filtered*.47+low*.95)*(.40+.29*Math.sin(sec*1.45-.7)+.05*Math.cos(sec*3.1)):
        active?(sample-filtered)*Math.exp(-17*(beat%1))*.36:0
    buffer[i]=endFade(i,n)*amp*Math.max(-.8,Math.min(.8,texture))
  }
  return buffer
}
export function pcm(film,rate=24000){
  const data=new Float32Array(soundLength(film,rate))
  let at=0
  for(const scene of film.scenes){
    const s=soundSamples(scene,rate)
    data.set(s,at)
    at+=s.length
  }
  return data
}
export function waveFile(film,rate=24000){
  const samples=pcm(film,rate)
  const out=new Uint8Array(44+samples.length*2)
  const view=new DataView(out.buffer)
  const put=(off,str)=>out.set(new TextEncoder().encode(str),off)
  put(0,'RIFF')
  view.setUint32(4,out.length-8,true)
  put(8,'WAVEfmt ')
  view.setUint32(16,16,true)
  view.setUint16(20,1,true)
  view.setUint16(22,1,true)
  view.setUint32(24,rate,true)
  view.setUint32(28,rate*2,true)
  view.setUint16(32,2,true)
  view.setUint16(34,16,true)
  put(36,'data')
  view.setUint32(40,samples.length*2,true)
  for(let i=0;i<samples.length;i++)view.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),true)
  return out
}
export class Voice {
  constructor(){this.context=null;this.playing=null;this.epoch=0}
  stop(){
    this.epoch++
    if(this.playing){
      try{this.playing.stop()}catch{}
      this.playing.disconnect();this.playing=null
    }
  }
  unlock(){
    const Engine=window.AudioContext||window.webkitAudioContext
    if(!Engine)throw Error('This browser has no local audio output.')
    if(!this.context)this.context=new Engine()
    if(this.context.state==='suspended')return this.context.resume()
    return Promise.resolve()
  }
  start(film,offset=0,output=null){
    this.stop()
    if(!hasSound(film))return
    if(!this.context||this.context.state!=='running')throw Error('Audio is paused. Press Play to try again.')
    const data=pcm(film)
    const buffer=this.context.createBuffer(1,data.length,24000)
    buffer.copyToChannel(data,0)
    const source=this.context.createBufferSource()
    source.buffer=buffer
    source.connect(this.context.destination)
    if(output)source.connect(output)
    source.start(0,Math.max(0,offset/1000))
    this.playing=source
  }
}
export function midiFile(film){
  // Single track, 1000 ticks per quarter, one second per quarter. Delta
  // times count milliseconds, including silent scenes and trailing rests.
  const track=[0,255,81,3,15,66,64]
  let last=0,now=0
  function emit(t,...event){
    let diff=t-last
    const delta=[diff&127]
    while((diff>>=7)>0)delta.unshift((diff&127)|128)
    track.push(...delta,...event);last=t
  }
  for(const s of film.scenes){
    for(let j=0;j<s.height;j++){
      if(s.sound==='Instrument'&&s.volume>0){
        const keys=new Set(s.notes.filter((v,i)=>v&&s.rows[j][i]==='1'))
        for(const m of keys)emit(now,144,m,Math.max(1,Math.round(s.volume*1.4)))
        for(const m of keys)emit(now+Math.floor(.93*s.tempo),128,m,0)
      }
      now+=s.tempo
    }
  }
  emit(now,255,47,0)
  const n=track.length
  return Uint8Array.from([77,84,104,100,0,0,0,6,0,0,0,1,3,232,77,84,114,107,n>>>24,n>>>16&255,n>>>8&255,n&255,...track])
}
