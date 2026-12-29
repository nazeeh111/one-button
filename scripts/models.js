// A portable set of model weights and the exact order of their input rows.
import {readFileSync,writeFileSync} from 'node:fs'
import {director} from '../models/director.js'
import {completion} from '../models/completion.js'
import {fields,modelFields,intro,rng,makeClip} from '../src/domain.js'
import {intentions,inputs,predict} from '../src/net.js'
import {guesses,nextLetters} from '../src/letters.js'
import {utterances} from '../training/phrases.js'

const data={
  format:'one-button.models/1',
  license:'MIT',
  source:'https://github.com/nazeeh111/one-button',
  vocabulary:modelFields.map(name=>({name,values:fields[name]})),intentions,director,completion
}
const path='models/portable.json'
const text=JSON.stringify(data)+'\n'
if(process.argv.includes('--vectors')){
  const random=rng(597331)
  const films=[...intro().clips,...Array.from({length:25},()=>makeClip(Object.fromEntries(modelFields.map(k=>
    [k,fields[k][Math.floor(random()*fields[k].length)]]))))]
  const scores=films.flatMap(clip=>intentions.map(mode=>({clip,mode,probs:[...predict(director,inputs(clip,mode)).probs]})))
  const cases=['','M','The','A new idea. ','Quokka','a river made of','I don\'t ','I am still ',...utterances.map(v=>v.slice(0,Math.ceil(v.length*.54)))]
  const words=cases.map(s=>({s,guesses:guesses(completion,s),letters:nextLetters(completion,s,'abcdefghijklmnopqrstuvwxyz')}))
  process.stdout.write(JSON.stringify({scores,words}))
}else if(process.argv.includes('--check')){
  if(readFileSync(path,'utf8')!==text)throw Error('Portable model differs from the application weights')
  console.log('Portable weights and vocabularies match.')
}else writeFileSync(path,text)
