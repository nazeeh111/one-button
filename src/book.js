import { intro, blank, makeClip, maxClips, maxProjects, maxWords, copy, same, validClip, validProject, clipKeys, maxText, shared } from './domain.js'
import { validWord, example, applyWord } from './language.js'
import { feedback } from './ideas.js'

export const storageKey='onebutton.studio.v1'
export const maxLibraryBytes=8*1024*1024
export const settings={
  step:[1600,2200,3000,4500,6500,9000,12000,800,1100],
  guard:[280,450,700,1000,100,0],
  extra:[650,1200,2200,0],
  cycles:[3,1,2,5,0],boundary:[0,240,420],
  read:[false,true], large:[false,true], still:[false,true], click:[false,true],
  learn:[true,false], cues:[false,true], personal:[true,false], linear:[false,true]
}
export const defaults=()=>Object.fromEntries(Object.entries(settings).map(([k,v])=>[k,v[0]]))
export function fresh() {
  return {
    projects:[intro()],active:0,index:0,locks:[],words:[],usage:[],examples:[],
    memory:{},phrases:[],seed:239,demonstration:null
  }
}
export function cleanProject(raw){
  if(!validProject(raw))throw Error('The project contains an invalid shot or title.')
  return {title:raw.title,kind:raw.kind,clips:raw.clips.map(c=>makeClip(Object.fromEntries(clipKeys.filter(k=>Object.hasOwn(c,k)).map(k=>[k,copy(c[k])]))))}
}
export function cleanWord(raw){
  if(!validWord(raw))throw Error('The move has unknown instructions.')
  return {name:raw.name,...(raw.scope?{scope:copy(raw.scope)}:{}),...(raw.rhythm?{rhythm:raw.rhythm}:{}),ops:raw.ops.map(o=>['set','step','bend','redraw','restyle'].includes(o.how)?{key:o.key,how:o.how,value:copy(o.value)}:{key:o.key,how:o.how})}
}
export function validState(s) {
  return !!s&&Array.isArray(s.projects)&&s.projects.length>0&&s.projects.length<=maxProjects&&s.projects.every(validProject)&&
    Number.isInteger(s.active)&&!!s.projects[s.active]&&Number.isInteger(s.index)&&!!s.projects[s.active].clips[s.index]&&
    Array.isArray(s.locks)&&s.locks.length<=clipKeys.length&&s.locks.every(k=>clipKeys.includes(k))&&
    Array.isArray(s.words)&&s.words.length<=maxWords&&s.words.every(validWord)&&new Set(s.words.map(w=>w.name)).size===s.words.length&&
    Array.isArray(s.usage)&&s.usage.length<=32&&s.usage.every(u=>u&&typeof u.name==='string'&&['film','message'].includes(u.kind)&&typeof u.actor==='string')&&
    Array.isArray(s.examples)&&s.examples.length<=24&&s.examples.every(x=>x&&validClip(x.from)&&validClip(x.to))&&
    (s.demonstration===null||validClip(s.demonstration))&&
    Array.isArray(s.phrases)&&s.phrases.length<=64&&s.phrases.every(p=>typeof p==='string'&&p.length<=maxText)&&
    !!s.memory&&typeof s.memory==='object'&&!Array.isArray(s.memory)&&Object.entries(s.memory).every(([k,n])=>/^[a-z]+\/\d(\/\d)?$/.test(k)&&Number.isFinite(n)&&Math.abs(n)<=6)&&
    Number.isSafeInteger(s.seed)
}
export function validSettings(p) {
  return !!p&&Object.entries(settings).every(([k,list])=>list.includes(p[k]))
}
export function uniqueName(name,library,except=-1) {
  const used=library.filter((_,i)=>i!==except).map(w=>w.name)
  const fresh=name.trim().slice(0,36)||'Move'
  if(!used.includes(fresh))return fresh
  let n=2
  while(used.includes(fresh.slice(0,31)+' '+n))n++
  return fresh.slice(0,31)+' '+n
}
export function resetSelection(s,active,index=0) {
  s.active=active
  s.index=index
  s.demonstration=null
}
// A v1 file always stays v1 until a person chooses to keep or import a
// rhythm. An earlier reader will decline a v2 export instead of stripping it.
function dataVersion(words){return words.some(w=>w.rhythm!==undefined)?2:1}
export function parseImport(str) {
  if(typeof str!=='string'||str.length>maxLibraryBytes||new TextEncoder().encode(str).length>maxLibraryBytes)throw Error('Choose a One Button file up to 8 MiB.')
  let packet
  try{ packet=JSON.parse(str) }catch{ throw Error('This is not a JSON file.') }
  if(['OneButton/library-1','OneButton/library-2'].includes(packet?.format)){
    const library=cleanLibrary(packet)
    if(packet.format!=='OneButton/library-'+dataVersion(library.words))throw Error('Invalid library version.')
    return {library}
  }
  if(str.length>800000)throw Error('Choose a project or move smaller than 800 KB.')
  if(packet?.format==='OneButton/film-1')return {project:cleanProject(packet.project)}
  if(['OneButton/move-1','OneButton/move-2'].includes(packet?.format)){
    const word=cleanWord(packet.word)
    if(packet.format!=='OneButton/move-'+dataVersion([word]))throw Error('Invalid move version.')
    return {word}
  }
  throw Error('Choose an exported project, move or library.')
}
export function packProject(p){
  return JSON.stringify({format:'OneButton/film-1',project:cleanProject(p)},null,2)
}
export function packWord(w){
  const word=cleanWord(w)
  return JSON.stringify({format:'OneButton/move-'+dataVersion([word]),word},null,2)
}

function cleanLibrary(value){
  const {projects,words,phrases}=value||{}
  if(!Array.isArray(projects)||!projects.length||projects.length>maxProjects||
     !Array.isArray(words)||words.length>maxWords||new Set(words.map(w=>w?.name)).size!==words.length||
     !Array.isArray(phrases)||phrases.length>64||!phrases.every(s=>typeof s==='string'&&s.length<=maxText))
    throw Error('Invalid project, move or phrase list in this library.')
  return {projects:projects.map(cleanProject),words:words.map(cleanWord),phrases:[...phrases]}
}
export function packLibrary(state){
  const lib=cleanLibrary(state)
  const raw=JSON.stringify({format:'OneButton/library-'+dataVersion(lib.words),...lib})
  if(new TextEncoder().encode(raw).length>maxLibraryBytes)throw Error('Library exceeds 8 MiB. Export projects and moves separately.')
  return raw
}
export function additions(state,library){
  const contents=cleanLibrary(library)
  const delta={projects:[],words:[],phrases:[]}
  for(const p of contents.projects){
    if(![...state.projects,...delta.projects].some(old=>same(old,p)))delta.projects.push(p)
  }
  for(const w of contents.words){
    const existing=[...state.words,...delta.words]
    const sameMeaning=old=>same(old.ops,w.ops)&&same(old.scope,w.scope)&&old.rhythm===w.rhythm
    const existingName=existing.find(old=>old.name===w.name)
    if(existingName&&sameMeaning(existingName))continue
    if(existingName&&existing.some(old=>sameMeaning(old)&&old.name.startsWith(w.name.slice(0,31)+' ')&&/^\d+$/.test(old.name.slice(w.name.slice(0,31).length+1))))continue
    delta.words.push({...w,name:uniqueName(w.name,existing)})
  }
  for(const p of contents.phrases)if(!state.phrases.includes(p)&&!delta.phrases.includes(p))delta.phrases.push(p)
  if(state.projects.length+delta.projects.length>maxProjects||state.words.length+delta.words.length>maxWords||state.phrases.length+delta.phrases.length>64)
    throw Error('There is not enough space for this library. No items were added. Try a separate browser profile.')
  return delta
}

export class Book {
  constructor(storage=null) {
    this.storage=storage
    this.written=null
    this.status=storage?'ready':'temporary'
    this.s=fresh()
    this.prefs=defaults()
    this.undoList=[]
    this.redoList=[]
    if(!storage)return
    try{
      const raw=storage.getItem(storageKey)
      if(raw!==null){
        const data=JSON.parse(raw)
        if(data?.version===1&&data.prefs&&typeof data.prefs==='object'&&!Object.hasOwn(data.prefs,'boundary'))data.prefs.boundary=0
        if(!validState(data.state)||data.version!==dataVersion(data.state.words)||!validSettings(data.prefs))throw Error('Unknown data')
        this.s=data.state
        this.prefs=data.prefs
        this.written=raw
        this.status='saved'
      }
    }catch {
      this.storage=null
      this.status='protected'
    }
  }
  get project(){return this.s.projects[this.s.active]}
  get clip(){return this.project.clips[this.s.index]}
  get kind(){return this.project.kind}
  get memory(){return this.prefs.learn?this.s.memory:{}}
  get canUndo(){return this.undoList.length>0}
  get canRedo(){return this.redoList.length>0}
  save(){
    if(!this.storage)return
    try{
      if(this.storage.getItem(storageKey)!==this.written) {
        this.storage=null
        this.status='conflict'
        return
      }
      const next=JSON.stringify({version:dataVersion(this.s.words),state:this.s,prefs:this.prefs})
      this.storage.setItem(storageKey,next)
      this.written=next
      if(this.storage.getItem(storageKey)!==next)throw Error('Readback failed')
      this.status='saved'
    }catch {
      this.status='temporary'
    }
  }
  configure(key,value){
    if(!Object.hasOwn(settings,key)||!settings[key].includes(value))throw Error('Invalid setting')
    this.prefs[key]=value
    this.save()
  }
  set(next){
    if(!validState(next))throw Error('This edit exceeds a limit or is invalid.')
    this.s=next
    this.save()
  }
  visit(active,index=0){
    const next=copy(this.s)
    resetSelection(next,active,index)
    this.set(next)
  }
  change(label,mutate){
    const next=copy(this.s)
    mutate(next)
    if(same(this.s,next))return false
    if(!validState(next))throw Error('This change is too large or invalid.')
    this.undoList.push({label,s:this.s})
    // Bound both count and approximate bytes. Old entries can contain private text.
    let bytes=0
    for(let i=this.undoList.length-1;i>=0;i--){
      bytes+=JSON.stringify(this.undoList[i].s).length
      if(this.undoList.length-i>50||(bytes>4000000&&i<this.undoList.length-1)){this.undoList.splice(0,i+1);break}
    }
    this.redoList=[]
    this.set(next)
    return true
  }
  undo(reverse=false){
    const a=reverse?this.redoList:this.undoList, b=reverse?this.undoList:this.redoList
    const item=a.pop()
    if(!item)return ''
    b.push({label:item.label,s:this.s})
    this.set(item.s)
    return item.label
  }
  // Every edit, including a learned program, is one reversible transaction.
  edit(clip,label,{append=false,word=null,train=true}={}){
    const from=this.clip
    if(!validClip(clip))throw Error('That shot is invalid.')
    const target=copy(clip)
    for(const k of this.s.locks){
      if(Object.hasOwn(from,k))target[k]=copy(from[k])
      else delete target[k]
    }
    if(!append&&same(from,target))return false
    if(append&&this.project.clips.length>=maxClips)throw Error('This project already has 60 shots.')
    return this.change(label,s=>{
      const p=s.projects[s.active]
      const {from:before,to:after}=example(from,target)
      if(append){
        p.clips.splice(++s.index,0,target)
        s.demonstration=null
      }else{
        p.clips[s.index]=target
        if(!same(before,after))s.demonstration??=before
      }
      if(train&&this.prefs.learn&&!same(before,after)){
        s.memory=feedback(s.memory,from,target)
        if(!append&&!word)s.examples=[...s.examples,{from:before,to:after}].slice(-24)
        if(word)s.usage=[...s.usage,{name:word.name,kind:p.kind,actor:from.actor}].slice(-32)
      }
      s.seed++
    })
  }
  avoid(shot) {
    if(!this.prefs.learn)return false
    return this.change('preference',s=>{
      s.memory=feedback(s.memory,this.clip,shot,-1)
      s.seed++
    })
  }
  addProject(p) {
    if(this.s.projects.length>=maxProjects)throw Error('Save a copy and remove a project to make room.')
    const project=cleanProject(p)
    this.change('new project',s=>{
      s.projects.push(project)
      resetSelection(s,s.projects.length-1)
      s.locks=[]
    })
  }
  create(kind) {
    const titles=this.s.projects.map(p=>p.title)
    let i=1
    while(titles.includes(blank(kind,i).title))i++
    this.addProject(blank(kind,i))
  }
  storeWord(name,ops,scope,rhythm){
    if(this.s.words.length>=maxWords)throw Error('Save a copy and remove a move to make room.')
    const word=cleanWord({name:uniqueName(name,this.s.words),ops,scope,rhythm})
    this.change('learn move',s=>{s.words.push(word);s.demonstration=null})
    return word
  }
  use(word){
    return this.edit(applyWord(word,this.clip,this.kind,this.s.locks).result,word.name,{word})
  }
  merge(library){
    const delta=additions(this.s,library)
    return this.change('library import',s=>{
      s.projects.push(...delta.projects)
      s.words.push(...delta.words)
      s.phrases.push(...delta.phrases)
    })
  }
  resetLearning(){
    // Forget is deliberately permanent, including historical snapshots.
    this.undoList=[]
    this.redoList=[]
    this.set({...this.s,memory:{},examples:[],usage:[],demonstration:null})
  }
}
