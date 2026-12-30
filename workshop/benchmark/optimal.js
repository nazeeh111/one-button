// Emit a finite fixture to a second, exhaustive solver. Vary order, clock,
// probability, length and credit. Do not reveal the internal candidate list.
import {offer} from '../phrases.js'
import {rng} from '../../src/domain.js'
const random=rng(205493)
for(const policy of ['attention','separate','reserve'])for(const depth of [1,2,3,4]){
  for(const step of [800,1600,3200,12000])for(const credit of [0,600,2000,4000,10000]){
    const clock={step,extra:650}
    const trie={}
    function branch(prefix){
      if(prefix.length===depth)return
      const prob=Math.floor(random()*101)/100
      trie[prefix]={prob,value:prob===.5?String(Number(random()<.5)):String(Number(prob>.5))}
      branch(prefix+'0');branch(prefix+'1')
    }
    branch('')
    const result=offer({query:p=>trie[p],depth,policy,clock,credit})
    console.log(JSON.stringify({policy,depth,clock,credit,trie,result}))
  }
}
