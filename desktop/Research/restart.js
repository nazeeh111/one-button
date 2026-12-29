// Independent post-review clocks. The same prefix is used in the follow-up
// with and without one more outlier. Output labels are proposals, never actions.
import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {Contact} from '../Web/rings.js'
const book=JSON.parse(readFileSync(new URL('../Web/rings.json',import.meta.url)))
let rng=9417003
function draw(){
  rng=rng+0x6D2B79F5|0
  let t=Math.imul(rng^rng>>>15,1|rng)
  t^=t+Math.imul(t^t>>>7,61|t)
  return ((t^t>>>14)>>>0)/2**32
}
const vectors=['n,target,prefix,rest,answer']
const data=['n,trials,already_correct,repaired,extra_taps,second_outlier_attempts,second_exact,second_wrong,second_none']
const totals=[0,0,0,0,0,0,0,0]
const names=answer=>answer.kind==='review'?String(answer.index):answer.kind
for(let n=2;n<=64;n++){
  let early=0,correct=0,extra=0,further=0,match=0,wrong=0,empty=0
  for(let i=0;i<n;i++)for(let at=0;at<3;at++){
    const a=150+500*draw(),b=200*draw()-100
    const u=700+300*draw(),v=200*draw()-100
    const slip=400+Math.floor(6101*draw()),late=400+Math.floor(6101*draw())
    const noise=Array.from({length:8},()=>320*draw()-160)
    function start(){
      const c=new Contact(book,n,{protect:false})
      let result
      while(!c.done){
        const j=c.taps.length
        result=c.press(j===at?slip:Math.round(c.codes[i][j]+a+b*j+noise[j]))
      }
      return [c,result]
    }
    const [base,quick]=start()
    if(quick.kind==='review'&&quick.index===i){early++;continue}
    const before=base.taps.length
    for(const again of [false,true]){
      const [trial,first]=start()
      const rejected=first.kind==='review'?first.index:null
      let answer=trial.reconsider(rejected)
      const prefix=trial.taps.slice()
      const more=answer.kind==='more'
      while(answer.kind==='more'){
        const j=trial.taps.length
        const t=again&&j===before?late:Math.round(trial.codes[i][j]+u+v*(j-before)+noise[j])
        answer=trial.press(t)
      }
      const rest=trial.taps.slice(before)
      vectors.push([n,i,prefix.join(' '),rest.join(' ')||'-',names(answer)].join(','))
      if(!again){
        assert.equal(answer.kind,'review')
        assert.equal(answer.index,i)
        assert.ok(rest.length<=4)
        extra+=rest.length
        correct++
      }else if(more){
        further++
        if(answer.kind==='none')empty++
        else if(answer.index===i)match++
        else wrong++
      }
    }
  }
  assert.equal(early+correct,3*n)
  assert.equal(further,match+wrong+empty)
  const counts=[3*n,early,correct,extra,further,match,wrong,empty]
  counts.forEach((v,i)=>{totals[i]+=v})
  data.push([n,...counts].join(','))
}
const path=new URL('./restart.csv',import.meta.url),result=data.join('\n')+'\n'
if(process.argv.includes('--write'))writeFileSync(path,result,{flag:'wx'})
else assert.equal(readFileSync(path,'utf8'),result)
if(process.argv.includes('--vectors'))writeFileSync('work/native/repair-vectors.csv',vectors.join('\n')+'\n')
console.log(data[0]);console.log(['all',...totals].join(','))
console.log(vectors.length-1,'fresh timing vectors')
