import { check,record,formats,contract,digest,utf8,validatePlan,validDigest } from './review.js'
import { archive } from './archive.js'

export const fileDomain='copy-files.1'
export const lanes=['Film','Images','Sound','Writing','Tables','Project','Other','Omit']
export const limitBytes=128*1024*1024
export const limitFiles=256
const common={
  Film:'mp4 mov m4v avi mkv webm mpeg mpg',
  Images:'png jpg jpeg webp gif heic tiff tif avif dng raw bmp',
  Sound:'wav mp3 m4a opus ogg flac aac aiff',
  Writing:'txt md pdf vtt srt doc docx rtf odt pages',
  Tables:'xls xlsx csv tsv ods numbers',
  Project:'glb gltf blend kdenlive fcpxml otio json zip ppt pptx odp key'
}
const extensionMap=new Map(Object.entries(common).flatMap(([k,list])=>list.split(' ').map(ext=>[ext,k])))
export const extension=name=>name.includes('.')?name.split('.').pop().toLowerCase():''
export function classify(name){return extensionMap.get(extension(name))||'Other'}
export function tokens(name){
  return [...new Set(name.replace(/\.[^.]*$/,'').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(x=>x.length>=2&&x.length<=32))]
}
export function filename(name){
  check(typeof name==='string'&&name.length>0&&!/^[. ]|[. ]$|[/\\:*?"<>|\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(name)&&utf8(name).length<=200,'Choose visible files with portable names under 201 bytes. Remove path separators, control characters and leading dots.')
  check(!/^(con|lpt[0-9]|com[0-9]|nul|prn|aux)(\.|$)/i.test(name),'A filename is reserved on some computers.')
  return name.normalize('NFC')
}
export function fileRule(rule){
  return record(rule,['match','value'])&&typeof rule.value==='string'&&rule.value.length>0&&rule.value.length<=32&&(
    (rule.match==='type'&&lanes.slice(0,-1).includes(rule.value))||
    (rule.match==='token'&&/^[\p{L}\p{N}]+$/u.test(rule.value))||
    (rule.match==='extension'&&/^[a-z0-9]+$/.test(rule.value)))
}
export function matches(rule,name){
  if(rule.match==='type')return classify(name)===rule.value
  if(rule.match==='extension')return extension(name)===rule.value
  return tokens(name).includes(rule.value)
}
export function ruleLabel(r){
  return r.match==='token'?'Names containing “'+r.value+'”':r.match==='extension'?'All .'+r.value+' files':'All '+r.value.toLowerCase()
}
// A rule generalizes a correction. Every candidate shows a counterexample or
// a witness, and nothing becomes permanent without the person's explicit choice.
export function explanations(meta,selected){
  const item=meta.find(f=>f.id===selected)
  check(item,'Missing example file.')
  const values=[
    ...tokens(item.name).map(value=>({match:'token',value})),
    {match:'extension',value:extension(item.name)},
    {match:'type',value:classify(item.name)}
  ].filter(fileRule)
  return values.map(rule=>{
    const covered=meta.filter(f=>matches(rule,f.name))
    const witness=covered.find(f=>f.id!==selected)?.name||''
    const counterexample=meta.find(f=>!matches(rule,f.name))?.name||''
    return {rule,covered:covered.map(f=>f.id),witness,counterexample}
  }).sort((a,b)=>(Number(b.covered.length>1)-Number(a.covered.length>1))||a.covered.length-b.covered.length)
}
export function validRules(rules){
  return Array.isArray(rules)&&rules.length<=32&&rules.every(fileRule)
}
export function emptyPolicy(){return {rules:[],held:[],dedupe:false}}
export function normalizePolicy(raw,ids){
  check(record(raw,['rules','held','dedupe'])&&validRules(raw.rules)&&Array.isArray(raw.held)&&
    raw.held.length<=limitFiles&&raw.held.every(id=>ids.has(id))&&typeof raw.dedupe==='boolean','Invalid file rules.')
  return {rules:raw.rules.map(r=>({match:r.match,value:r.value})),held:[...new Set(raw.held)].sort(),dedupe:raw.dedupe}
}
export async function readSources(sources){
  check(sources.length>0&&sources.length<=limitFiles,'Choose 1 to '+limitFiles+' files.')
  let sum=0
  const entries=[]
  const sorted=sources.map(f=>({name:filename(f.name),source:f})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)
  const names=new Set()
  for(const [i,{name,source}] of sorted.entries()){
    const key=name.toLowerCase()
    check(!names.has(key),'Two files share a name. Choose a single flat selection.')
    names.add(key)
    check(Number.isSafeInteger(source.size)&&source.size>=0&&source.size+sum<=limitBytes,'Keep the selection under 128 MiB.')
    const bytes=new Uint8Array(await source.arrayBuffer())
    check(bytes.length===source.size,'A file changed while being read. Start a new review.')
    sum+=bytes.length
    const id='F'+String(i+1).padStart(3,'0')
    entries.push({id,name,size:bytes.length,hash:await digest(bytes),bytes})
  }
  return entries
}
export async function filePolicy(entries,raw=emptyPolicy()){
  const ids=new Set(entries.map(e=>e.id))
  check(ids.size===entries.length&&ids.size>0&&ids.size<=limitFiles,'Invalid selection.')
  const pref=normalizePolicy(raw,ids)
  const reasons=[],hashes=new Map()
  const rows=entries.map(({id,name,size,hash})=>{
    check(filename(name)===name&&validDigest(hash)&&Number.isSafeInteger(size)&&size>=0,'Invalid file record.')
    const rule=pref.rules.find(r=>matches(r,name))
    const type=classify(name)
    let reason=''
    if(type==='Other')reason='Unsupported file type'
    else if(pref.held.includes(id))reason='Excluded by you'
    else if(rule)reason=ruleLabel(rule)
    else if(pref.dedupe&&hashes.has(hash))reason='Same bytes as '+hashes.get(hash)
    if(!reason)hashes.set(hash,id)
    reasons.push(reason)
    return {id,label:name,expected:reason?'Omit':type,allowed:reason?['Omit']:[...lanes]}
  })
  const snapshot=await digest(JSON.stringify([entries.map(e=>[e.id,e.name,e.size,e.hash]),pref]))
  return {policy:await contract(fileDomain,snapshot,rows),pref,reasons}
}
export const outputPath=(id,name,lane)=>lane==='Omit'?null:lane+'/'+id.slice(1)+' - '+filename(name)
export function inventory(entries,reviewed){
  return entries.map((e,i)=>{
    const row=reviewed.rows[i]
    return {id:e.id,name:e.name,size:e.size,lane:row.chosen,path:row.chosen?outputPath(e.id,e.name,row.chosen):null}
  })
}
export async function materialize(entries,pref,plan) {
  const {policy}=await filePolicy(entries,pref)
  const checked=await validatePlan(policy,plan)
  const files=[],manifest=[]
  for(const [i,c] of checked.choices.entries()){
    const {id,name,bytes,hash}=entries[i]
    check(id===c.id&&bytes.byteLength===entries[i].size,'Source mismatch. Review again.')
    if(c.value==='Omit')continue
    // Copy once before checking the digest. Those exact bytes enter the archive.
    const block=new Uint8Array(bytes)
    check(await digest(block)===hash,'Input bytes changed. Review again.')
    const path=outputPath(id,name,c.value)
    files.push({path,bytes:block})
    manifest.push({path,size:block.length,sha256:hash})
  }
  check(files.length,'This plan leaves everything out. Choose at least one file.')
  const ledger={format:'one-button.contents/1',files:manifest}
  files.push({path:'CONTENTS.json',bytes:utf8(JSON.stringify(ledger,null,2)+'\n')})
  const blob=archive(files)
  const receipt={format:formats.receipt,domain:fileDomain,effect:checked.effect,bytes:blob.size,sha256:await digest(await blob.arrayBuffer()),files:manifest}
  const name='One-Button-'+checked.effect.slice(0,14)+'.zip'
  return {blob,receipt,name}
}
