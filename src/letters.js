// A variable-order character model. Word completions never replace committed characters.
export function trainLetters(sentences) {
  const counts=Object.create(null)
  const words=Object.create(null)
  for(const sentence of sentences){
    const lower=sentence.toLowerCase()
    for(let i=0;i<lower.length;i++){
      for(let k=0;k<=Math.min(4,i);k++){
        const row=(counts[lower.slice(i-k,i)]??=Object.create(null))
        row[lower[i]]=(row[lower[i]]||0)+1
      }
    }
    const ws=lower.match(/[a-z']+/g)||[]
    for(let i=0;i<ws.length;i++){
      for(let k=0;k<=Math.min(2,i);k++){
        const prefix=k?ws.slice(i-k,i).join(' '):''
        const row=(words[prefix]??=Object.create(null))
        row[ws[i]]=(row[ws[i]]||0)+1
      }
    }
  }
  return {format:1,counts,words}
}
export function guesses(model,str,limit=3) {
  const text=str.toLowerCase(), prefix=text.match(/[a-z']*$/)[0]
  const history=text.slice(0,text.length-prefix.length).match(/[a-z']+/g)||[]
  const candidates=new Map()
  for(let n=Math.min(2,history.length);n>=0;n--){
    const key=history.slice(history.length-n).join(' ')
    if(!Object.hasOwn(model.words,key)) continue
    for(const [word,count] of Object.entries(model.words[key])) {
      if(!word.startsWith(prefix)||word.length<=prefix.length)continue
      candidates.set(word,(candidates.get(word)||0)+count*6**n)
    }
  }
  return [...candidates].sort((a,b)=>b[1]-a[1]||a[0].length-b[0].length).slice(0,limit).map(([word])=>{
    let suffix=word.slice(prefix.length)
    if(!text||/[.!?]\s+$/.test(text)||suffix==='i'&&!prefix)suffix=suffix[0].toUpperCase()+suffix.slice(1)
    return {label:str.slice(str.length-prefix.length)+suffix,append:suffix+' '}
  })
}
export function nextLetters(model,text,alphabet) {
  const s=text.toLowerCase()
  const score=Object.fromEntries([...alphabet].map(c=>[c,.1]))
  for(let n=0;n<=Math.min(4,s.length);n++){
    const row=model.counts[s.slice(s.length-n)]||{}
    for(const c of alphabet)score[c]+=(row[c]||0)*9**n
  }
  return [...alphabet].sort((a,b)=>score[b]-score[a])
}
