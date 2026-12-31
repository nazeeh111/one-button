// Synthetic tasks. No evaluation answer, future screen or target is sent to
// learnControls, ToolBook, ToolSession or the question selector.
import {rng} from '../../src/domain.js'

export const changes=['subjects','layout','distractors','synonyms','exception','reversal']
export const verbs=['Mute','Light','Lock','Hide','Mark','Fold','Trim','Freeze']
const alternatives=['Silence','Illuminate','Protect','Conceal','Flag','Collapse','Shorten','Hold']
const subjects='guitar voice piano bass flute bells violin cello drum synth brass harp'.split(' ')
const unknown='canal glade ridge grove beach garden pond forest field cliff peak lake'.split(' ')
const noise='Reset Solo Copy Open Rename Close Inspect Pin Split Select Group Zoom Repeat Set Move Arm Seek Delete Shift Restore Fit Sync Swap Invert'.split(' ')
const extra='lanes buses tracks layers clips sources scenes lines'.split(' ')
function shuffle(a,r){
  const b=a.slice()
  for(let i=b.length-1;i>0;i--){
    const j=Math.floor(r()*(i+1))
    ;[b[i],b[j]]=[b[j],b[i]]
  }
  return b
}
export function* episodes(){
  const r=rng(180831)
  for(let run=0;run<128;run++){
    const size=[24,48,72,96][run%4]
    const [verb,other]=shuffle(verbs,r)
    const alias=alternatives[verbs.indexOf(verb)]
    const nouns=shuffle(subjects,r)
    const garden=shuffle(unknown,r)
    const action=(v,n)=>v+' '+n
    const [a,b,c,d]=nouns
    const [u,v,w]=shuffle(extra,r)
    const initial=[action(verb,a),action(verb,b),action(verb,c),action(verb,d)]
    const wide=verb+' all '+u
    const fill=pool=>shuffle(noise.flatMap(t=>pool.map(n=>action(t,n))),r)
    const mix=(labels,pool)=>shuffle(labels.concat(fill(pool).filter(x=>!labels.includes(x)).slice(0,size-labels.length)),r)
    const train=mix([...initial,wide,verb+' all '+v,verb+' all',verb+' all '+w,other+' '+a,
      other+' '+b,other+' all '+u,'Edit '+a+' '+u,'Play '+a+' '+v,'Show '+a+' all'],nouns)
    const test=[]
    for(const change of changes){
      const actionWord=change==='synonyms'?alias:verb
      const pool=change==='layout'?nouns:garden
      const individual=pool.slice(0,4).map(n=>actionWord+' '+n)
      const group=[actionWord+' all '+u,actionWord+' all',actionWord+' all '+v]
      const distract=[other+' '+pool[0],other+' '+a,other+' all',other+' all '+u,verb+'r '+pool[2]]
      if(change==='distractors')distract.push('Do not '+verb+' '+pool[1],verb+' except '+pool[0],'Never '+verb+' '+pool[2],verb+' all '+w)
      const correct=change==='exception'?individual.slice(1):change==='reversal'?group:individual
      const permute=s=>change==='layout'?s.split(' ').reverse().join(' '):s
      const labels=mix([...new Set([...individual,...group,...distract])],pool).map(permute)
      const wanted=correct.map(s=>labels.indexOf(permute(s)))
      // Twelve consecutive selections, three or four blocks containing each
      // desired control once. The private sequence changes independently.
      const targets=Array.from({length:12/wanted.length},()=>shuffle(wanted,r)).flat()
      test.push({change,labels,wanted,targets})
    }
    yield {run,size,verb,train,seed:train.indexOf(initial[0]),negative:train.indexOf(wide),
      positive:initial.map(s=>train.indexOf(s)),test}
  }
}
