// The simulator knows the private intention. The model only receives the
// ordered list of this screen's labels and at most eight prior approvals.
import {rng} from '../../src/domain.js'
export const scenarios=['pair','chain','reverse','transpose','repeat','cycle','temptation','unrelated']
const vocab=[
  ['Arm','Solo','Mute','Lock track','Hide','Record from','Light','Fold','Monitor','Reset','Unmute','Flag'],
  ['Pin','Open','Tag','Move to front','Export','Rotate','Trim','Inspect','Reveal','Split','Show','Trace'],
  ['Kopieren','Öffnen','Drehen','Zeigen','Stumm','Prüfen','Ausblenden','Einfügen','Sperren','Teilen','Auswählen','Kürzen'],
  ['شاهد','تحديد','اخف','انسخ','تعديل','شارك','راجع','قسم','تثبيت','حرر','اصدر','احفظ']
]
const nouns=['Silver fir','Moth','Zivra','西風','Orbit','Lake','Ægir','Grove','Beryl','Moon','Way home','Mirror','Blue heron','Salt rain','Iris','Bell']
const pick=(r,n)=>Math.floor(r()*n)
function mix(r,source){
  const a=source.slice()
  for(let i=a.length-1;i>0;i--){
    const j=pick(r,i+1)
    ;[a[i],a[j]]=[a[j],a[i]]
  }
  return a
}
const range=n=>Array.from({length:n},(_,i)=>i)
export function* quickSessions(){
  for(let run=0;run<96;run++)for(const [s,scenario] of scenarios.entries()){
    const r=rng(611030+run*1009+s*31)
    const lang=Math.floor(run/4)%4,size=[24,48,72,96][run%4]
    const verbs=mix(r,vocab[lang]),names=mix(r,nouns)
    const random=()=>[pick(r,8),pick(r,size/8)]
    const cycle=range(4).map(random)
    const repeat=range(8).map(random)
    const screens=[]
    for(let t=0;t<24;t++){
      const pair=Math.floor(t/2)
      let v=0,n=pair
      switch(scenario){
        case 'pair':v=t%2;break
        case 'chain':v=t%3;n=Math.floor(t/3);break
        case 'reverse':v=t%2===0?0:t<12?1:2;break
        case 'transpose':v=pair;n=t%2;break
        case 'repeat':[v,n]=repeat[Math.floor(t/3)];break
        case 'cycle':[v,n]=cycle[t%4];break
        case 'temptation':v=t%2===0?0:1+pair%3;break
        case 'unrelated':[v,n]=random();break
      }
      const roles=scenario==='transpose'?12:8
      const objects=scenario==='transpose'?size/12:size/8
      const vs=mix(r,[v,...mix(r,range(verbs.length).filter(x=>x!==v)).slice(0,roles-1)])
      const ns=mix(r,[n,...mix(r,range(names.length).filter(x=>x!==n)).slice(0,objects-1)])
      // Stable background for unstructured choices and exact command cycles.
      if(['cycle','repeat','unrelated'].includes(scenario)){
        vs.splice(0,roles,...range(roles))
        ns.splice(0,objects,...range(objects))
      }
      const commands=mix(r,vs.flatMap(i=>ns.map(j=>[i,j])))
      const target=commands.findIndex(([i,j])=>i===v&&j===n)
      const labels=commands.map(([i,j])=>pick(r,2)?verbs[i]+' '+names[j]:names[j]+' · '+verbs[i])
      screens.push({labels,target})
    }
    yield {run,scenario,size,lang,screens}
  }
}
