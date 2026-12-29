import {completion} from '../models/completion.js'
import {trainLetters} from './letters.js'

// The printed alphabet and the ordinary scan path are invariant.
export const alphabetRows=['abcdef','ghijkl','mnopqr','stuvwx','yz.,?!']
export const symbolRows=['01234','56789',"'’:-/\"", '@+&()#','%*=<>_']
export const symbols=' '+alphabetRows.join('')
export const slot=(index,prefs)=>(index+.5)*prefs.step+prefs.extra*(index===0?.5:1)

export function plainCost(char,prefs){
  if(char===' ')return slot(0,prefs)
  const at=symbols.indexOf(char.toLowerCase())-1
  if(at<0)throw Error('Outside the letter grid')
  return slot(1+Math.floor(at/6),prefs)+slot(at%6,prefs)
}
export function runCost(text,prefs){
  let ms=0,presses=0
  for(const char of text){
    ms+=plainCost(char,prefs)
    presses+=char===' '?1:2
  }
  return {ms,presses}
}

// The optional local overlay comes only from explicitly saved phrases.
// It is rebuilt for just this draft. The bundled models never change.
export function personalOverlay(phrases){return phrases.length?trainLetters(phrases):null}
export function distribution(text,personal=null){
  const s=text.toLowerCase()
  const probs=Object.fromEntries([...symbols].map(c=>[c,1/symbols.length]))
  for(let n=0;n<=Math.min(4,s.length);n++){
    const key=s.slice(s.length-n)
    const base=completion.counts[key],local=personal?.counts[key]
    if(!base&&!local)continue
    const prior=[31,20,10,6,4][n]
    let total=0
    for(const c of symbols){
      const count=(base?.[c]||0)+6*(local?.[c]||0)
      probs[c]=prior*probs[c]+count
      total+=probs[c]
    }
    for(const c of symbols)probs[c]/=total
  }
  return probs
}
export function endings(text,personal,room,upper){
  const probs=distribution(text,personal)
  const offers=[]
  for(const c of symbols.slice(1))offers.push({insert:upper?c.toUpperCase():c,prob:probs[c]})
  const prefix=text.toLowerCase().match(/[a-z]+$/)?.[0]||''
  if(upper||prefix.length<2||room<2)return {offers,probs}
  const local=personal?.words['']||{},base=completion.words['']
  const words=new Set([...Object.keys(base),...Object.keys(local)])
  const candidates=[],totals={}
  for(const word of words){
    if(!word.startsWith(prefix)||word.length<=prefix.length)continue
    const insert=word.slice(prefix.length)
    const mass=(Object.hasOwn(base,word)?base[word]:0)+6*(Object.hasOwn(local,word)?local[word]:0)
    const key=insert[0]
    totals[key]=(totals[key]||0)+mass
    if(insert.length>1&&insert.length<=Math.min(10,room)&&/^[a-z]+$/.test(insert))candidates.push({insert,mass})
  }
  // Reserve one count for an unseen ending. Assign each suffix only a
  // fraction of the next-character probability for its own first letter.
  for(const {insert,mass} of candidates){
    const key=insert[0]
    offers.push({insert,prob:probs[key]*mass/(totals[key]+1)})
  }
  return {offers,probs}
}

// Minimize the one-step modeled cost, with a press valued at one interval.
// Do not double-count two overlapping completions. Select at most one offer
// per first letter. Each pair is ordered by estimated probability.
export function schedule(text,room,upper,prefs,personal,capacity){
  if(!capacity||!room)return []
  const {offers,probs}=endings(text,personal,room,upper)
  const candidates=offers.map(c=>({...c,...runCost(c.insert,prefs)}))
  let best=0,chosen=[]
  for(let count=1;count<=Math.min(2,capacity);count++){
    const delay=count*prefs.step
    const loss=delay*(1-probs[' '])
    const gain=(o,pos)=>o.prob*(o.ms+delay-slot(pos,prefs)+(o.presses-1)*prefs.step)
    const first=candidates.map(o=>gain(o,1))
    const second=candidates.map(o=>gain(o,2))
    for(let i=0;i<candidates.length;i++){
      const a=candidates[i]
      if(count===1){
        if(first[i]-loss>best){best=first[i]-loss;chosen=[a.insert]}
        continue
      }
      for(let j=0;j<candidates.length;j++){
        const b=candidates[j]
        if(a.prob<b.prob||a.insert[0]===b.insert[0])continue
        if(first[i]+second[j]-loss>best){
          best=first[i]+second[j]-loss
          chosen=[a.insert,b.insert]
        }
      }
    }
  }
  return chosen
}

// The allowance is stored in tenths of a millisecond, so its 10% increment
// is exact for every supported pace. No sensor or performance log is needed.
export const initialCredit=prefs=>20*prefs.step
export const capacityFor=(balance,prefs)=>Math.max(0,Math.min(2,Math.floor(balance/(10*prefs.step))))
export function charge(balance,token,prefs,count,index=-1){
  const baseline=runCost(token,prefs).ms
  const actual=index>=0?slot(index+1,prefs):baseline+(token===' '?0:count*prefs.step)
  return Math.min(60*prefs.step,balance+11*baseline-10*actual)
}
