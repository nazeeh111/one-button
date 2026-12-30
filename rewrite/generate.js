// A reproducible corpus of invented text. No filesystem or activity history
// supplies a field. The held-out selector ordinals are used only for scoring.
import {rng} from '../src/domain.js'
import {parseLine,demonstrate,range} from '../protocol/rewrite.js'

const nouns='Avery Vale Ida North Reed Uma Birch Hana Mira Jun Pine Cedar Ada Rui Willow Jo Luna Basil Forest Rowan Coco Ellis Rose Asha Stone Kit River Sol Ember Lark Sage Ray Zora Quinn Bay Maple Elm Kai Amina Dara Hale Lake'.split(' ')
const domains=['Light','Crew','Audio','Scene','Lens','Frame','Sound','Art','Makeup','Rig','Wind','Print','Studio']
export function corpus(){
  const roll=rng(563931)
  const draw=n=>Math.floor(n*roll())
  const choose=values=>values[draw(values.length)]
  const count=n=>range(n)
  const person=(repeat=false)=>repeat?choose(nouns.slice(0,3)):choose(nouns)
  const code=(repeat=false)=>String(1+draw(repeat?2:97)).padStart(2+draw(2),'0')
  const all=[]
  for(const family of ['stable','variable','punctuation','repeated'])for(let id=0;id<128;id++){
    const wordCount=1+draw(4),digits=1+draw(2)
    const line=phase=>{
      const vary=phase>0&&family!=='stable'
      const repeats=vary&&family==='repeated'
      const name=count(vary?1+draw(phase===1?4:6):wordCount).map(()=>person(repeats)).join(' ')
      const n=count(vary?1+draw(phase===1?2:4):digits).map(()=>code(repeats)).join(' ')
      const role=repeats?choose(['Vale','Avery','Ida']):choose(domains)
      if(!vary||family==='variable')return name+' / '+n+' | '+role
      const sf=[' / ',' | ',' # ',' · ','  ',' - ',' : ']
      const parts=choose([[n,name,role],[role,n,name],[name,n],[n,name],[name,role,n]])
      return parts.map((v,j)=>(j?choose(sf):'')+v).join('')
    }
    const example=line(0),parsed=parseLine(example)
    const slots=count(1+draw(6)).map(()=>{
      const index=draw(parsed.tokens.length)
      const form=choose(parsed.tokens[index].kind==='word'?['raw','upper','lower','initial']:['raw','number'])
      const rule=demonstrate(parsed,index,form)
      const selector=draw(rule.via.length)
      return {index,form,selector}
    })
    const joints=count(slots.length-1).map(()=>choose(['comma','space','under','slash','hyphen','colon','bar','arrow']))
    const sheet=n=>count(4+draw(9)).map(()=>line(n)).join(n===1?'\n':'\r\n')
    const a=sheet(1),b=sheet(2)
    all.push({family,id,example,slots,joints,a,b})
  }
  return all
}
