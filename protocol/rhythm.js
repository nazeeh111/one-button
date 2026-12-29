// A rhythm counts all positions, including rests and protected items. The
// result is a proposal. The host retains the actual meanings and permissions.
import {check} from './review.js'

const binary=word=>typeof word==='string'&&/^[01]{1,60}$/.test(word)
const fill=(word,n)=>word.repeat(Math.ceil(n/word.length)).slice(0,n)
function unit(word) {
  for(let n=1;n<word.length;n++)if(word.length%n===0&&fill(word.slice(0,n),word.length)===word)return word.slice(0,n)
  return word
}

export function validRhythm(word){
  return binary(word)&&word.includes('0')&&word.includes('1')&&unit(word)===word
}
export function asRhythm(word){
  check(binary(word),'A rhythm needs 1 to 60 binary positions.')
  const canonical=unit(word)
  check(validRhythm(canonical),'Choose at least one change and one rest.')
  return canonical
}
export function repeatSelection(rhythm,available){
  check(validRhythm(rhythm)&&Array.isArray(available)&&available.length<=1024&&
    Array.from(available).every(v=>typeof v==='boolean'),'Invalid rhythm or positions.')
  return available.map((allowed,i)=>allowed&&rhythm[i%rhythm.length]==='1')
}
export function rhythms(example){
  asRhythm(example)
  const options=new Set()
  for(let n=1;n<=example.length;n++){
    const part=example.slice(0,n)
    if(fill(part,example.length)===example)options.add(unit(part))
  }
  return [...options]
}
// A later question is needed only where the surviving repeats differ.
// In the next n positions there must be a difference. See the proof.
export function continuation(example,answers=[],earliest=false) {
  const n=example.length
  let options=rhythms(example)
  check(Array.isArray(answers)&&answers.length<=n,'Invalid rhythm replies.')
  for(const answer of answers){
    check(Array.isArray(answer)&&answer.length===2&&Number.isInteger(answer[0])&&
      answer[0]>=n&&answer[0]<2*n&&typeof answer[1]==='boolean','Choose a future position.')
    options=options.filter(u=>(u[answer[0]%u.length]==='1')===answer[1])
  }
  let next=null
  if(options.length>1){
    for(let i=n;i<2*n;i++){
      const on=options.filter(w=>w[i%w.length]==='1').length
      const balance=Math.min(on,options.length-on)
      if(balance&&(!next||balance>next.balance)){
        next={i,balance,on,off:options.length-on}
        if(earliest||balance===Math.floor(options.length/2))break
      }
    }
    check(next,'Inconsistent continuations.')
  }
  const choice=options.length===1?options[0]:null
  const future=Array.from({length:n},(_,j)=>{
    const bits=new Set(options.map(w=>w[(n+j)%w.length]))
    return bits.size===1?[...bits][0]:'?'
  }).join('')
  return {options,next,choice,future}
}

// Rank future windows by balance, then length and start. For each repeat,
// the first new occurrence of a symbol determines every longer yes/no answer.
export function windowQuestion(n,options){
  check(Number.isInteger(n)&&n>0&&n<=60&&Array.isArray(options)&&options.length<=n&&options.every(validRhythm),'Invalid rhythm lesson.')
  if(options.length<2)return null
  const last=options.map(u=>fill(u,2*n).slice(n))
  const maximum=Math.floor(options.length/2)
  let best=null
  for(let start=0;start<n;start++){
    const changes=Array(n-start).fill(0),rests=Array(n-start).fill(0)
    for(const bits of last){
      const a=bits.indexOf('1',start),r=bits.indexOf('0',start)
      if(a!==-1)changes[a-start]++
      if(r!==-1)rests[r-start]++
    }
    const limit=best?.balance===maximum?Math.min(best.end-best.i,n-start):n-start
    let yesChange=0,yesRest=0
    for(let j=0;j<limit;j++){
      yesChange+=changes[j]
      yesRest+=rests[j]
      for(const accent of [true,false]){
        const on=accent?yesChange:yesRest,off=options.length-on
        const balance=Math.min(on,off)
        if(balance&&(!best||balance>best.balance||(balance===best.balance&&j<best.end-best.i)))
          best={i:n+start,end:n+start+j,accent,balance,on,off}
      }
      if(best?.balance===maximum&&best.i===n+start)break
    }
    if(best?.balance===maximum&&best.end===best.i)break
  }
  check(best,'No distinct continuation.')
  return best
}

export function hasEvent(unit,query){
  if(query?.returnBy!==undefined){
    check(validRhythm(unit)&&Number.isInteger(query.returnBy)&&query.returnBy>=2&&query.returnBy<=61,'Invalid return boundary.')
    return unit.length+1<=query.returnBy
  }
  const {i,end,accent}=query
  check(validRhythm(unit)&&Number.isInteger(i)&&i>=0&&Number.isInteger(end)&&end>=i&&end<120&&typeof accent==='boolean','Invalid future range.')
  return fill(unit,end+1).slice(i).includes(accent?'1':'0')
}

// Every distinct repeating unit has a distinct earliest full return.
// A balanced question about that return is a fallback only when neither
// a single position nor an interval can keep the optimal binary depth.
export function nextQuestion(n,options,single=false){
  if(options.length<2)return null
  const room=2**(Math.ceil(Math.log2(options.length))-1)
  let point
  for(let i=n;i<2*n;i++){
    const on=options.filter(w=>w[i%w.length]==='1').length,off=options.length-on
    if(Math.min(on,off)>(point?.balance??0))point={i,end:i,accent:true,balance:Math.min(on,off),on,off}
  }
  check(point,'The rhythms must differ within one more example.')
  if(single||Math.max(point.on,point.off)<=room)return point
  const interval=windowQuestion(n,options)
  if(Math.max(interval.on,interval.off)<=room)return interval
  const on=Math.floor(options.length/2)
  const returnBy=options.map(w=>w.length).sort((a,b)=>a-b)[on-1]+1
  return {returnBy,on,off:options.length-on,balance:on}
}

// Keep the narrower language available without discarding earlier answers.
export function teachLoop(example,history=[],single=false){
  const n=example.length
  let options=rhythms(example)
  check(Array.isArray(history)&&history.length<=n,'Invalid history.')
  for(const {query,value} of history){
    check(typeof value==='boolean'&&(query.returnBy===undefined?query.i>=n&&query.end<2*n:query.returnBy<=n+1),'Invalid reply.')
    options=options.filter(unit=>hasEvent(unit,query)===value)
  }
  check(options.length,'The answers need a different rhythm.')
  const next=nextQuestion(n,options,single)
  const future=Array.from({length:n},(_,j)=>{
    const first=options[0][(n+j)%options[0].length]
    return options.every(w=>w[(n+j)%w.length]===first)?first:'?'
  }).join('')
  return {options,next,choice:options.length===1?options[0]:null,future}
}
