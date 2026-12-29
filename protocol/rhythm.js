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
