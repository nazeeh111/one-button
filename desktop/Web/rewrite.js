(()=>{
'use strict'
const OB=Object.create(null)

OB["rewrite"]=(()=>{
// Teach a rewrite by choosing fields in one example. The saved operation
// remembers only structural alternatives and explicit fixed punctuation.
// It is never a text snapshot, an application binding or write authority.
const forms=Object.freeze(['raw','upper','lower','initial','number'])
const separators=Object.freeze({space:' ',comma:', ',dash:' — ',dot:'.',slash:' / ',under:'_',hyphen:'-',colon:': ',
  bar:' | ',open:'(',close:')',bracket:'[',end:']',hash:'#',tab:'\t',quote:'"',plus:' + ',arrow:' → '})
const edges=',.;:/|_-#()[]{}=+~\\—–'
const rewriteFormat='one-button.rewrite/1'
const limits=Object.freeze({lines:64,units:4096,line:256,token:64,fields:32,atoms:16,candidates:6})
function insist(value,why){if(!value)throw Error(why)}
const range=n=>Array.from({length:n},(_,j)=>j)
const number=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<max
const record=(r,keys)=>!!r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).length===keys.length&&keys.every(k=>Object.hasOwn(r,k))
function readable(s){
  return typeof s==='string'&&s.length>0&&s.length<=limits.units&&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069\ud800-\udfff]/u.test(s)
}
function parseLine(value){
  insist(typeof value==='string'&&value.length<=limits.line&&!/[\r\n]/.test(value)&&(!value||readable(value)),'Use short plain-text lines of at most 256 units.')
  const tokens=[],gaps=['']
  let prev=''
  for(const ch of value){
    if(ch===' '||ch==='\t'||edges.includes(ch)){
      gaps[gaps.length-1]+=ch
      prev=''
    }else{
      const kind=ch>='0'&&ch<='9'?'digit':'word'
      if(prev===kind)tokens.at(-1).value+=ch
      else{tokens.push({value:ch,kind});gaps.push('')}
      prev=kind
    }
  }
  insist(tokens.length<=limits.fields&&tokens.every(t=>t.value.length<=limits.token),'A line can have up to 32 fields of 64 units each.')
  const marks=gaps.map(g=>{
    const mark=g.replace(/[ \t]/g,'')
    return mark.length===1&&edges.includes(mark)?mark:''
  })
  return Object.freeze({value,tokens:Object.freeze(tokens.map(t=>Object.freeze(t))),marks:Object.freeze(marks)})
}
function parseSelection(source){
  insist(readable(source),'Choose 1 to 4,096 UTF-16 units of ordinary text.')
  const parts=source.split(/(\r\n|\r|\n)/)
  const rows=[]
  for(let i=0;i<parts.length;i+=2){
    if(i===parts.length-1&&parts[i]==='')break
    rows.push(Object.freeze({...parseLine(parts[i]),ending:parts[i+1]||''}))
  }
  insist(rows.length<=limits.lines&&rows.some(r=>r.tokens.length),'Select up to 64 lines with at least one field.')
  return Object.freeze(rows)
}
function selector(id){
  if(typeof id!=='string'||id.length<2)return false
  if(id[0]==='<'||id[0]==='>')return id.length===2&&edges.includes(id[1])
  return /^[FEWwNn](0|[1-9]|[12][0-9]|3[01])$/.test(id)
}
function meaning(id){
  insist(selector(id),'Unknown selector.')
  const k=id[0]
  if(k==='>'||k==='<')return (k==='>'?'After ':'Before ')+id[1]
  const label=k==='F'||k==='E'?'Field':k==='W'||k==='w'?'Word':'Number'
  return label+' '+(+id.slice(1)+1)+(['E','w','n'].includes(k)?' from end':' from start')
}
function validSlot(s){
  return (record(s,['form','via'])||record(s,['form','via','backup'])&&forms.includes(s.form)&&selector(s.backup))&&Array.isArray(s.via)&&
    (forms.includes(s.form)?s.via.length>0&&s.via.length<=limits.candidates&&
      new Set(s.via).size===s.via.length&&range(s.via.length).every(i=>selector(s.via[i])):
      typeof s.form==='string'&&Object.hasOwn(separators,s.form)&&s.via.length===0)
}
function validRecipe(r){
  return record(r,['format','atoms'])&&r.format===rewriteFormat&&
    Array.isArray(r.atoms)&&r.atoms.length>=1&&r.atoms.length<=limits.atoms&&range(r.atoms.length).every(i=>validSlot(r.atoms[i]))&&
    r.atoms.some(s=>s.via.length>0)
}
function recipe(atoms){
  insist(validRecipe({format:rewriteFormat,atoms}),'Invalid rewrite. Choose at least one field and up to 16 parts.')
  return Object.freeze({format:rewriteFormat,atoms:Object.freeze(atoms.map(a=>Object.freeze({form:a.form,via:Object.freeze([...a.via]),...(a.backup?{backup:a.backup}:{})})))})
}
function loadRecipe(raw){
  insist(typeof raw==='string'&&raw.length<=16384,'Choose a small rewrite JSON file.')
  const data=JSON.parse(raw)
  insist(validRecipe(data),'Unsupported rewrite data.')
  return recipe(data.atoms)
}
function shape(value,form){
  if(form==='raw')return value
  if(form==='upper')return value.replace(/[a-z]/g,c=>c.toUpperCase())
  if(form==='lower')return value.replace(/[A-Z]/g,c=>c.toLowerCase())
  if(form==='number')return /^[0-9]+$/.test(value)?value.replace(/^0+(?=[0-9])/,''):null
  if(form==='initial')return /^[A-Za-z][\x20-\x7e]*$/.test(value)?value[0].toUpperCase():null
  return null
}
function demonstrate(row,index,form='raw'){
  insist(number(index,row.tokens.length),'Choose a field.')
  const current=row.tokens[index]
  insist(shape(current.value,form)!==null,'That style does not apply to this field.')
  const peers=row.tokens.filter(t=>t.kind===current.kind)
  const rank=peers.indexOf(current)
  const group=current.kind==='word'?'W':'N'
  const via=['F'+index,'E'+(row.tokens.length-index-1),group+rank,group.toLowerCase()+(peers.length-rank-1)]
  for(const [j,direction] of [[index,'>'],[index+1,'<']]){
    const mark=row.marks[j]
    if(mark&&row.marks.filter(k=>k===mark).length===1)via.push(direction+mark)
  }
  return {form,via}
}
function separator(form){
  insist(typeof form==='string'&&Object.hasOwn(separators,form),'Choose a supported separator.')
  return {form,via:[]}
}
function resolve(row,id,form){
  insist(selector(id)&&forms.includes(form),'Invalid field instruction.')
  const k=id[0]
  let selected
  if(k==='<'||k==='>'){
    const i=row.marks.indexOf(id[1])
    if(i<0||row.marks.lastIndexOf(id[1])!==i)return null
    selected=row.tokens[i-(k==='<'?1:0)]
  }else{
    const pool=k==='E'||k==='F'?row.tokens:row.tokens.filter(t=>t.kind===(k==='W'||k==='w'?'word':'digit'))
    const n=+id.slice(1)
    selected=pool[['E','w','n'].includes(k)?pool.length-n-1:n]
  }
  return selected?shape(selected.value,form):null
}
function outputAt(row,id,atom){
  const v=resolve(row,id,atom.form)
  return v===null&&atom.backup?resolve(row,atom.backup,atom.form):v
}
function evaluate(row,atom){
  insist(validSlot(atom),'Invalid part.')
  if(!atom.via.length)return [{value:separators[atom.form],via:[]}]
  const by=new Map()
  for(const id of atom.via){
    const v=outputAt(row,id,atom)
    if(!by.has(v))by.set(v,[])
    by.get(v).push(id)
  }
  return [...by].map(([value,via])=>({value,via}))
}
function opportunity(i,step=1600){
  return i===0?(step+650)/2:(i+.5)*step+650
}
// Solve the full remaining finite question game for one independently
// variable field. Partition by rendered output, including a missing field.
// An answer may leave several interpretations alive on future documents.
function decision(atom,rows,indices,mode='time',step=1600){
  insist(validSlot(atom)&&['time','depth','first','balanced'].includes(mode)&&Number.isInteger(step)&&step>=800&&step<=12000,'Invalid planning options.')
  if(atom.via.length<=1||indices.length===0)return null
  const matrix=indices.map(i=>atom.via.map(v=>outputAt(rows[i],v,atom)))
  const cache=new Map()
  const visit=mask=>{
    if(cache.has(mask))return cache.get(mask)
    let best=null
    for(let j=0;j<indices.length;j++){
      const part=new Map()
      for(let k=0;k<atom.via.length;k++)if(mask&(1<<k)){
        const key=matrix[j][k]
        part.set(key,(part.get(key)||0)|(1<<k))
      }
      if(part.size<2)continue
      const options=[...part].map(([value,sub],ordinal)=>{
        const down=visit(sub)
        const via=atom.via.filter((_,p)=>sub&(1<<p))
        return {value,via,ordinal,ms:down?.ms||0,questions:down?.questions||0}
      })
      if(mode==='time')options.sort((a,b)=>b.ms-a.ms||a.ordinal-b.ordinal)
      const ms=Math.max(...options.map((o,i)=>o.ms+opportunity(i,step)))
      const questions=1+Math.max(...options.map(o=>o.questions))
      const metric=mode==='time'?ms:mode==='depth'?questions:mode==='balanced'?Math.max(...options.map(o=>o.via.length)):j
      if(!best||metric<best.metric)best={row:indices[j],options,questions,ms,metric}
      if(mode==='first')break
    }
    cache.set(mask,best)
    return best
  }
  return visit((1<<atom.via.length)-1)
}
function spaceSize(r){
  insist(validRecipe(r),'Invalid rewrite.')
  return r.atoms.reduce((n,atom)=>n*Math.max(1,atom.via.length),1)
}
function describeAtom(atom){
  if(!atom.via.length)return atom.form
  return atom.form+' · '+atom.via.map(meaning).join(' or ')+(atom.backup?' · If missing, '+meaning(atom.backup):'')
}
function literals(s){
  return s===null?'No match':s.replaceAll('\t','⇥').replaceAll(' ','·')
}
class Rewrite{
  constructor(source,input,mode='time',step=1600){
    insist(validRecipe(input),'Choose a valid technique.')
    this.rows=parseSelection(source)
    this.source=source
    this.mode=mode
    this.step=step
    this.rule=recipe(input.atoms)
    this.initial=this.rule
    this.protected=new Set()
    this.changes=new Map()
    this.history=[]
    this.generation=0
    this.cached=null
  }
  get count(){return spaceSize(this.rule)}
  key(i,k){return i*limits.atoms+k}
  indices(k){
    return this.rows.flatMap((r,i)=>r.tokens.length&&!this.protected.has(i)&&!this.changes.has(this.key(i,k))?[i]:[])
  }
  plan(){
    if(this.cached)return this.cached
    const stages=this.rule.atoms.flatMap((atom,k)=>{
      const d=decision(atom,this.rows,this.indices(k),this.mode,this.step)
      return d?[{...d,slot:k}]:[]
    })
    const first=stages[0]||null
    if(first){
      for(const o of first.options){Object.freeze(o.via);Object.freeze(o)}
      Object.freeze(first.options);Object.freeze(first)
    }
    this.cached=Object.freeze({first,generation:this.generation,ms:stages.reduce((n,r)=>n+r.ms,0),
      questions:stages.reduce((n,r)=>n+r.questions,0)})
    return this.cached
  }
  save(){
    this.history.push({rule:this.rule,protected:new Set(this.protected),changes:new Map(this.changes)})
    if(this.history.length>64)this.history.shift()
    this.generation++
    this.cached=null
  }
  check(generation){insist(this.generation===generation,'Review changed. Choose again.')}
  answer(option,generation){
    this.check(generation)
    const p=this.plan().first
    insist(p&&number(option,p.options.length),'Choose a displayed answer.')
    const atoms=this.rule.atoms.slice()
    atoms[p.slot]={...atoms[p.slot],via:p.options[option].via}
    const next=recipe(atoms)
    this.save()
    this.rule=next
  }
  restrict(k,id,generation){
    this.narrow(k,[id],generation)
  }
  narrow(k,ids,generation){
    this.check(generation)
    const atom=this.rule.atoms[k]
    insist(number(k,this.rule.atoms.length)&&atom&&Array.isArray(ids)&&ids.length&&
      ids.every(id=>atom.via.includes(id))&&new Set(ids).size===ids.length,'Choose a retained meaning.')
    const atoms=this.rule.atoms.slice()
    atoms[k]={...atom,via:atom.via.filter(v=>ids.includes(v))}
    const next=recipe(atoms)
    this.save()
    this.rule=next
  }
  teachAgain(i,k,index,generation){
    this.check(generation)
    insist(number(i,this.rows.length)&&number(k,this.rule.atoms.length)&&this.rule.atoms[k].via.length,'Choose a field.')
    const atoms=this.rule.atoms.slice()
    atoms[k]=demonstrate(this.rows[i],index,atoms[k].form)
    const next=recipe(atoms)
    this.save()
    this.rule=next
  }
  backup(k,id,generation){
    this.check(generation)
    const atom=this.rule.atoms[k]
    insist(number(k,this.rule.atoms.length)&&atom&&atom.via.length&&(id===null||selector(id)),'Choose a backup meaning.')
    const atoms=this.rule.atoms.slice()
    atoms[k]={form:atom.form,via:atom.via,...(id===null?{}:{backup:id})}
    const next=recipe(atoms)
    this.save();this.rule=next
  }
  protect(i,generation){
    this.check(generation)
    insist(number(i,this.rows.length),'Choose a line.')
    this.save()
    if(this.protected.has(i))this.protected.delete(i)
    else this.protected.add(i)
  }
  override(i,k,token,generation){
    this.check(generation)
    insist(number(i,this.rows.length)&&number(k,this.rule.atoms.length)&&this.rule.atoms[k].via.length&&!this.protected.has(i),'Choose an open field.')
    const pos=this.key(i,k)
    if(token===null){
      if(!this.changes.has(pos))return
      this.save();this.changes.delete(pos);return
    }
    insist(number(token,this.rows[i].tokens.length)&&shape(this.rows[i].tokens[token].value,this.rule.atoms[k].form)!==null,'Choose a compatible field.')
    this.save();this.changes.set(pos,token)
  }
  // A deliberately unlearned value. It takes priority even over an
  // explicit fallback. It is never copied into the transferable recipe.
  writeOnce(i,k,value,generation){
    this.check(generation)
    insist(number(i,this.rows.length)&&this.rows[i].tokens.length&&number(k,this.rule.atoms.length)&&
      this.rule.atoms[k].via.length&&!this.protected.has(i),'Choose an editable field.')
    insist(typeof value==='string'&&value.length<=limits.token&&(!value||readable(value))&&!/[\r\n\t]/.test(value),'Use a short, single line.')
    this.save()
    this.changes.set(this.key(i,k),value)
  }
  undo(){
    const p=this.history.pop()
    if(!p)return false
    Object.assign(this,p)
    this.cached=null;this.generation++
    return true
  }
  preview(){return this.render(this.rule)}
  previewAnswer(index,generation){
    this.check(generation)
    const q=this.plan().first
    insist(q&&number(index,q.options.length),'Choose a displayed answer.')
    const atoms=this.rule.atoms.slice()
    atoms[q.slot]={...atoms[q.slot],via:q.options[index].via}
    const view=this.render(recipe(atoms))
    // A forecast is neither an answer nor authority to write.
    return {...view,allowed:false,hypothetical:true}
  }
  render(rule){
    const report=this.rows.map((r,i)=>{
      let status=this.protected.has(i)||!r.tokens.length?'kept':'ready'
      const parts=[]
      let changedHere=false
      for(const [k,atom] of rule.atoms.entries()){
        const override=this.changes.get(this.key(i,k))
        const options=override===undefined?evaluate(r,atom):[{value:typeof override==='string'?override:shape(r.tokens[override].value,atom.form),via:[]}]
        if(override!==undefined)changedHere=true
        const value=options.length===1?options[0].value:undefined
        parts.push(value)
        if(status!=='kept'){
          if(value===undefined)status='open'
          else if(value===null&&status!=='open')status='missing'
        }
      }
      const after=status==='ready'?parts.join(''):r.value
      return {i,before:r.value,after,status,override:changedHere,parts}
    })
    const after=report.map((r,i)=>r.after+this.rows[i].ending).join('')
    const pending=report.filter(r=>r.status==='open').length
    const changed=report.filter(r=>r.before!==r.after).length
    return {after,report,pending,changed,missing:report.filter(r=>r.status==='missing').length,generation:this.generation,
      allowed:pending===0&&changed>0&&readable(after)&&report.every(r=>r.after.length<=limits.line)}
  }
  output(generation){
    this.check(generation)
    const view=this.preview()
    insist(view.allowed,'Check unanswered, unchanged or oversized lines.')
    return view.after
  }
}

return {forms,separators,edges,rewriteFormat,limits,insist,range,readable,parseLine,parseSelection,selector,meaning,validSlot,validRecipe,recipe,loadRecipe,shape,demonstrate,separator,resolve,outputAt,evaluate,opportunity,decision,spaceSize,describeAtom,literals,Rewrite}
})()

OB["choice"]=(()=>{
// Every response refers to a current, visible option and a single menu
// generation. A pending host effect freezes the menu until it is resolved.
const {insist}=OB["rewrite"]

const preview=s=>[...s].length<=25?s:[...s].slice(0,24).join('')+'…'
const row=(id,title,detail,act,extra={})=>({id,title,detail,act,...extra})
const back=(act,label='Back')=>row('back',label,'',act)

class ChoiceMenu{
  constructor(effects){
    this.effects=effects
    this.pending=null
    this.serial=0
    this.items=[]
    this.prompt=null
    this.toast=''
  }
  get state(){
    const {prompt,serial,items,pending}=this
    return {serial,...prompt,items:items.map(({id,title,detail,glimpse,draft})=>({id,title,detail,...(glimpse!==undefined?{glimpse}:{}),...(draft!==undefined?{draft}:{})})),
      effect:pending?.effect??null}
  }
  list(title,note,items,exit,options={}){
    insist(items.length>0,'There are no available fields here.')
    if(items.length<=6)return this.page('list',title,note,[...items,back(exit)],options)
    let width=6
    while(Math.ceil(items.length/width)>6)width*=6
    const groups=[]
    const again=()=>this.list(title,note,items,exit,options)
    for(let i=0;i<items.length;i+=width){
      const subset=items.slice(i,i+width)
      groups.push(row('set'+i,(i+1)+' – '+(i+subset.length),preview(subset[0].title+' … '+subset.at(-1).title),
        ()=>this.list(title,note,subset,again,options),
        subset.every(item=>Number.isInteger(item.control))?{members:subset.map(item=>item.control)}:{}))
    }
    this.page('groups',title,note,[...groups,back(exit)],options)
  }
  choose(id,serial){
    insist(serial===this.serial&&!this.pending,'The choices changed. Check the current selection.')
    const item=this.items.find(o=>o.id===id)
    insist(item,'Choose a visible option.')
    item.act()
    return this.state
  }
  emit(effect,done){
    insist(this.effects.includes(effect.kind)&&!this.pending,'Unknown host request.')
    this.pending={effect:Object.freeze(effect),done}
    this.serial++
  }
  resume(serial,ok){
    insist(this.pending&&serial===this.serial&&typeof ok==='boolean','This review expired.')
    const {done}=this.pending
    this.pending=null
    this.serial++
    done(ok)
    return this.state
  }
}

return {row,back,ChoiceMenu}
})()

OB["controls"]=(()=>{
// Membership is a statement about visible words only. This module has no
// application handles, credentials, dispatch, persistence or event listeners.
const {insist,readable}=OB["rewrite"]
const controlLimits=Object.freeze({labels:256,terms:12,examples:12,length:160,sets:8,bytes:60000})
const controlFormat='one-button.control-sets/1'
const exact=(obj,names)=>!!obj&&typeof obj==='object'&&!Array.isArray(obj)&&
  Object.keys(obj).length===names.length&&names.every(k=>Object.hasOwn(obj,k))
const terms=s=>s.normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}]+|\p{N}+/gu)??[]
function controlWords(label){
  if(!readable(label)||label.length>controlLimits.length||/[\t\r\n]/.test(label))return null
  const words=[...new Set(terms(label))].sort()
  if(!words.length||words.length>controlLimits.terms||words.join(' ').length>controlLimits.length)return null
  return Object.freeze(words)
}
function cleanSample(example){
  insist(exact(example,['words','keep'])&&typeof example.keep==='boolean'&&Array.isArray(example.words)&&
    example.words.length>0&&example.words.length<=controlLimits.terms&&
    example.words.every(w=>typeof w==='string'&&w.length<=controlLimits.length),'Use a short example with visible words.')
  const words=controlWords(example.words.join(' '))
  insist(words&&JSON.stringify(words)===JSON.stringify(example.words),'Check the words in this example.')
  return Object.freeze({words,keep:example.keep})
}
function sampleControl(label,keep){
  const words=controlWords(label)
  insist(words,'This label has no usable short set of words. You can still choose the action directly.')
  return cleanSample({words,keep})
}
const wordSet=sample=>new Set(sample.words)
const has=(atom,row)=>row.has(atom.word)!==atom.without
const literal=a=>Object.freeze({word:a.word,without:a.without})

// A literal covers the negative examples it rejects. Bit zero requires a
// positive word. An answer is an irredundant cover, not an arbitrary guess
// among all subsets of all words that have ever appeared on the screen.
function learnControls(examples){
  insist(Array.isArray(examples)&&examples.length>0&&examples.length<=controlLimits.examples,'Choose 1 to 12 examples.')
  const samples=Object.freeze(Array.from(examples,cleanSample))
  const seen=samples.filter(x=>x.keep).map(wordSet),rejected=samples.filter(x=>!x.keep).map(wordSet)
  insist(seen.length,'Keep at least one positive example.')
  const include=[...seen[0]].filter(t=>seen.every(s=>s.has(t)))
  const forbid=[...new Set(rejected.flatMap(s=>[...s]))].filter(t=>seen.every(s=>!s.has(t))).sort()
  insist(include.length,'No shared word. Start a different tool, or choose this action directly.')
  const all=(2<<rejected.length)-1
  const features=[]
  for(const [terms,without] of [[include,false],[forbid,true]])for(const word of terms){
    const a={word,without,mask:without?0:1}
    for(const [j,s] of rejected.entries())if(!has(a,s))a.mask|=2<<j
    features.push(a)
  }
  const cover=list=>list.reduce((s,x)=>s|x.mask,0)
  insist(cover(features)===all,'No word rule fits both answers. Remove a conflicting example or choose directly.')
  insist(new Set(samples.map(x=>x.words.join(' '))).size===samples.length,'This wording was already taught.')
  // A condition can belong to an irredundant explanation iff there is a
  // constraint it can cover privately. For each constraint, union all the
  // OTHER conditions that do not cover that one.
  const spare=[]
  for(let b=1;b<=all;b*=2)spare.push([b,cover(features.filter(a=>!(a.mask&b)))])
  const active=[]
  for(const a of features){
    const found=spare.find(([bit,others])=>(a.mask&bit)&&(a.mask|others)===all)
    if(found)active.push({...a,private:found[0]})
  }
  function classifySet(words){
    if(!words)return 'manual'
    let hit=0,missing=false
    for(const a of active)if(has(a,words))hit|=a.mask
    else missing=true
    return !missing?'match':hit===all?'open':'outside'
  }
  function classify(label){
    const words=controlWords(label)
    return classifySet(words?new Set(words):null)
  }
  function minimal(list){
    if(cover(list)!==all)return null
    let rest=list.slice()
    for(let i=rest.length-1;i>=0;i--){
      const trial=rest.slice(0,i).concat(rest.slice(i+1))
      if(cover(trial)===all)rest=trial
    }
    return Object.freeze(rest.map(literal))
  }
  function explain(label){
    const terms=controlWords(label)
    if(!terms)return {status:'manual',yes:null,no:null}
    const row=new Set(terms),status=classifySet(row)
    const yes=minimal(active.filter(a=>has(a,row)))
    const failed=active.find(a=>!has(a,row))
    const no=failed?minimal([failed,...active.filter(a=>!(a.mask&failed.private))]):null
    insist((yes!==null)===(status!=='outside')&&(no!==null)===(status!=='match'),'Check the word explanations.')
    return {status,yes,no}
  }
  return Object.freeze({classify,classifySet,explain,samples,literals:Object.freeze(active.map(literal))})
}
function statusOn(rule,labels){
  insist(Array.isArray(labels)&&labels.length<=controlLimits.labels,'Choose up to 256 labels.')
  return labels.map(label=>rule.classify(label))
}
// The only feedback to this routine is the examples already confirmed.
// Choose an actual unresolved label. Evaluate both answers hypothetically.
function nextExample(rule,labels,{order='balanced',skip=[]}={}){
  if(rule.samples.length>=controlLimits.examples)return null
  const status=statusOn(rule,labels)
  const words=labels.map(controlWords)
  const sets=words.map(w=>w?new Set(w):null)
  const used=new Set(skip.map(i=>words[i]?.join(' ')))
  let best=null
  for(const [i,s] of status.entries()){
    if(s!=='open'||used.has(words[i].join(' ')))continue
    used.add(words[i].join(' '))
    const counts=[true,false].map(keep=>{
      const changed=learnControls([...rule.samples,{words:words[i],keep}])
      return sets.filter(set=>changed.classifySet(set)==='open').length
    })
    const worst=Math.max(...counts),sum=counts[0]+counts[1]
    if(!best||worst<best.worst||worst===best.worst&&sum<best.sum)best={index:i,counts,worst,sum}
    if(order==='first')break
  }
  return best
}
function toolSet(input){
  insist(Array.isArray(input)&&input.length<=controlLimits.sets,'Keep up to eight control sets.')
  const sets=Object.freeze(Array.from(input,examples=>learnControls(examples).samples))
  insist(JSON.stringify({format:controlFormat,sets}).length<=controlLimits.bytes,'The control set library is full.')
  return sets
}
function libraryText(sets){return JSON.stringify({format:controlFormat,sets:toolSet(sets)})}
function readToolSet(raw){
  insist(typeof raw==='string'&&raw.length<=controlLimits.bytes,'Check the size of the control sets.')
  let input
  try{input=JSON.parse(raw)}catch{throw Error('Check the control sets file.')}
  insist(exact(input,['format','sets'])&&input.format===controlFormat,'Unknown control sets format.')
  return toolSet(input.sets)
}

return {controlLimits,controlFormat,controlWords,sampleControl,learnControls,statusOn,nextExample,toolSet,libraryText,readToolSet}
})()

OB["quick"]=(()=>{
// An optional copy of one observed control at the top level. No label
// invents a new action and an ordinary navigation path is never removed.
const {controlLimits,controlWords}=OB["controls"]
const {insist}=OB["rewrite"]

const format='one-button.quick/1'
const historySize=8
const key=words=>words?.join(' ')||''
const same=(a,b)=>!!a&&!!b&&key(a)===key(b)
// Preserve a punctuation distinction such as “Delete…” versus “Delete”
// without retaining the original string. A mark cannot be a subject.
const signs=s=>/^[\p{P}\p{Sm}]+$/u.test(s)
const punctuation=words=>signs(words.at(-1))?words.at(-1):''
const lexical=words=>punctuation(words)?words.slice(0,-1):words
function quickTokens(label){
  const words=controlWords(label)
  if(!words)return null
  const marks=label.normalize('NFKC').toLowerCase().replace(/[\p{L}\p{M}\p{N}\s·]/gu,'')
  if(!marks)return words
  if(marks.length>24||!signs(marks)||key(words).length+marks.length+1>controlLimits.length)return null
  return Object.freeze([...words,marks])
}
function canonical(rows){
  insist(Array.isArray(rows)&&rows.length<=historySize,'Use up to eight recent choices.')
  return Object.freeze(Array.from(rows,words=>{
    if(words===null)return null // a break, never an example
    insist(Array.isArray(words)&&words.length>0&&words.length<=controlLimits.terms+1&&
      words.every(t=>typeof t==='string'&&t.length<=controlLimits.length),'Check the choice.')
    const checked=quickTokens(key(words))
    insist(checked&&JSON.stringify(checked)===JSON.stringify(words),'Check these choice words.')
    return checked
  }))
}
function quickText(rows){
  const choices=canonical(rows)
  return JSON.stringify({format,choices})
}
function readQuick(raw){
  insist(typeof raw==='string'&&raw.length<10000,'Check the recent choices.')
  let data
  try{data=JSON.parse(raw)}catch{throw Error('Check the recent choices.')}
  insist(data?.format===format&&Object.keys(data).length===2&&Object.hasOwn(data,'choices'),'Check the recent choices.')
  return canonical(data.choices)
}
// null means off. A JSON string, including an empty history, means on.
// Call only after separate host consent and an approved, submitted control.
function appendQuick(raw,label){
  if(raw===null)return null
  const old=readQuick(raw)
  return quickText([...old,quickTokens(label)].slice(-historySize))
}
function forgetQuick(raw,index){
  const rows=readQuick(raw).slice()
  insist(Number.isInteger(index)&&rows[index],'This observation has changed.')
  // Never join A to C merely because B was erased.
  rows[index]=null
  return quickText(rows.some(Boolean)?rows:[])
}

function projectChange(before,after,current){
  if(!before||!after||!current||same(before,current))return null
  if(punctuation(before)!==punctuation(current))return null
  const marks=punctuation(after)
  before=lexical(before);after=lexical(after);current=lexical(current)
  const remove=before.filter(w=>!after.includes(w))
  const add=after.filter(w=>!before.includes(w))
  if(!remove.length||remove.length===before.length||!add.length)return null
  if(!remove.every(w=>current.includes(w))||add.some(w=>current.includes(w)))return null
  const keep=current.filter(w=>!remove.includes(w))
  if(!keep.length)return null
  const result=[...keep,...add].sort()
  if(marks)result.push(marks)
  return {result,keep,remove,add}
}
function currentIndex(labels){
  insist(Array.isArray(labels)&&labels.length<=controlLimits.labels,'Check the current list.')
  const lookup=new Map()
  for(const [i,label] of labels.entries()){
    const k=key(controlWords(label))
    if(k)lookup.set(k,lookup.has(k)?-1:i)
  }
  return words=>{
    const i=words?lookup.get(key(lexical(words)))??-1:-1
    return i>=0&&same(quickTokens(labels[i]),words)?i:-1
  }
}
// Each transition offers at most one vote. An exact continuation starts
// with two votes and doubles up to three times for a longer context.
// The returned mass is a ranking heuristic, not a calibrated probability.
function evidence(rows,find){
  const last=rows.at(-1),votes=[]
  if(!last)return votes
  for(let j=0;j+1<rows.length;j++){
    const a=rows[j],b=rows[j+1]
    if(!a||!b)continue
    if(same(a,last)){
      const index=find(b)
      if(index<0)continue
      let depth=1
      while(depth<4&&j>=depth&&same(rows[j-depth],rows.at(-1-depth)))depth++
      votes.push({index,at:j,kind:'sequence',weight:2**depth,depth})
    }else{
      const change=projectChange(a,b,last)
      if(!change)continue
      const index=find(change.result)
      if(index>=0)votes.push({index,at:j,kind:'change',weight:1,change})
    }
  }
  return votes
}
// paths[i] is [ordinary first group, full milliseconds to select i].
// slots[j-1] is the cost of a shortcut *after* j ordinary groups. Use
// integer arithmetic with a fifth of mass reserved uniformly over all rows.
// Controls using a group at or after j wait one more step. Every control
// retains its old path. Candidates never displace the first group.
function chooseSlot(paths,slots,step,votes,earliest=1){
  const n=paths.length
  const sane=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000
  insist(n>0&&n<=controlLimits.labels&&slots.length>0&&slots.length<=6&&slots.every(sane)&&sane(step)&&step>0&&
    paths.every(([i,t])=>Number.isInteger(i)&&i>=0&&i<slots.length&&sane(t)),'Check the menu schedule.')
  insist(Number.isInteger(earliest)&&earliest>=1&&earliest<=slots.length,'Check the protected part of this menu.')
  const points=Array(n).fill(0)
  let total=0
  for(const {index,weight} of votes){
    insist(Number.isInteger(index)&&index>=0&&index<n&&Number.isInteger(weight)&&weight>0&&weight<=64,'Check the supporting examples.')
    points[index]+=weight
    total+=weight
  }
  if(!total)return null
  insist(total<=1024,'Too many votes.')
  const scale=5*n*total
  const mass=points.map(v=>total+4*n*v)
  const branches=Array(slots.length).fill(0)
  paths.forEach(([g],i)=>{branches[g]+=mass[i]})
  let delayed=scale,best=null
  for(let k=0;k<slots.length;k++){
    delayed-=branches[k]
    if(k+1<earliest)continue
    for(let i=0;i<n;i++){
      if(!points[i])continue
      const [g,ms]=paths[i],saved=ms-slots[k]
      if(saved<=0)continue
      const net=mass[i]*(saved+(g>k?step:0))-step*delayed-500*scale
      if(net<=0)continue
      if(!best||net>best.net||net===best.net&&k+1>best.slot)best={index:i,slot:k+1,net,scale}
    }
  }
  return best
}
function quickChoice(raw,labels,paths,slots,step,earliest=1){
  if(raw===null||labels.length===0)return null
  insist(labels.length===paths.length,'Check the current labels.')
  const history=readQuick(raw),votes=evidence(history,currentIndex(labels))
  const result=chooseSlot(paths,slots,step,votes,earliest)
  if(!result)return null
  const witness=votes.filter(e=>e.index===result.index).sort((a,b)=>b.weight-a.weight||b.at-a.at)[0]
  const pair=(witness.at+1)+' → '+(witness.at+2)
  const short=words=>{
    const s=[...words.join(' ')]
    return s.length<=30?s.join(''):s.slice(0,29).join('')+'…'
  }
  const change=witness.change
  const reason=change?'From '+pair+' · '+short(change.remove)+' → '+short(change.add)+' · keep '+short(change.keep):
    'After a similar sequence · choices '+pair
  return Object.freeze({index:result.index,slot:result.slot,reason,kind:witness.kind})
}

return {historySize,quickTokens,quickText,readQuick,appendQuick,forgetQuick,projectChange,currentIndex,evidence,chooseSlot,quickChoice}
})()

OB["quick-menu"]=(()=>{
const {ChoiceMenu,row,back}=OB["choice"]
const {quickText,readQuick,forgetQuick}=OB["quick"]

class QuickMenu extends ChoiceMenu {
  constructor(raw=null){
    super(['close'])
    this.raw=raw
    this.home()
  }
  get state(){
    return {...super.state,quick:this.raw}
  }
  screen(key,title,note,items,proposed='',review=false){
    this.prompt={key,title,note,original:'',proposed,review,emphasis:'',line:0,maximum:1}
    this.items=items.filter(Boolean)
    this.serial++
  }
  end(){this.emit({kind:'close'},()=>this.home())}
  home(){
    const exit=()=>this.end()
    if(this.raw===null){
      this.screen('consent','Enable Quick choice?',
        'Keep words and punctuation from up to eight approved controls this session. One suggestion can appear after the first group. Review every action.',[
        back(exit,'Cancel'),row('enable','Enable','Only until disconnect',()=>{
          this.raw=quickText([]);exit()
        })
      ],'',true)
      return
    }
    const again=()=>this.home()
    const items=readQuick(this.raw).flatMap((words,i)=>{
      if(!words)return []
      const text=words.join(' · '),chars=[...text]
      const show=start=>{
        const here=()=>show(start)
        this.screen('memory','Choice '+(i+1),'Only these words and marks are kept. Gaps separate examples.',[
          start+40<chars.length&&row('next','Next part','',()=>show(start+40)),
          start>0&&row('previous','Previous part','',()=>show(start-40)),
          row('remove','Forget this choice','Review first',()=>{
            this.screen('remove','Forget choice '+(i+1)+'?','Its neighbors will stay separate.',[
              back(here,'Cancel'),row('forget','Forget permanently','',()=>{
                this.raw=forgetQuick(this.raw,i);again()
              })
            ],text,true)
          }),back(again)
        ],chars.slice(start,start+40).join(''))
      }
      return [row('choice'+i,(i+1)+' · '+(chars.length>29?chars.slice(0,28).join('')+'…':text),'Inspect or forget',()=>show(0))]
    })
    const off=()=>this.screen('stop','Stop Quick choice?','Forget all recent choices and stop keeping new ones.',[
      back(again,'Cancel'),row('forget','Stop and forget','',()=>{this.raw=null;exit()})
    ],'',true)
    this.screen('active','Quick choice is on','Choose an entry to inspect. Waiting or canceling never teaches. This session ends when you disconnect.',[
      row('stop','Stop and forget','Review first',off),
      items.length&&row('choices','Recent choices',String(items.length)+' in this session',()=>{
        this.list('Recent choices','Choose one to inspect or forget.',items,again)
      }),row('exit','Close','',exit)
    ])
  }
  page(key,title,note,items){this.screen(key,title,note,items)}
}

return {QuickMenu}
})()

OB["tool-session"]=(()=>{
// A short, private lesson. The only outgoing intents are to close, or
// to inspect one member of the CURRENT screen in a separate host review.
const {ChoiceMenu,row,back}=OB["choice"]
const {controlLimits,controlWords,learnControls,statusOn,libraryText,readToolSet,sampleControl,nextExample}=OB["controls"]
const {insist}=OB["rewrite"]

const brief=(text,n=33)=>[...text].length<=n?text:[...text].slice(0,n-1).join('')+'…'
const exampleText=sample=>sample.words.join(' · ')
const option=(id,title,detail,index,act)=>({...row(id,title,detail,act),control:index})
const wordRule=terms=>terms.map(t=>(t.without?'without ':'with ')+t.word).join(', ')
const cut=(text,size=40)=>Array.from({length:Math.max(1,Math.ceil([...text].length/size))},(_,i)=>[...text].slice(i*size,(i+1)*size).join(''))
function safeLabel(s){
  return typeof s==='string'&&s.length<=controlLimits.length&&!/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069\ud800-\udfff]/u.test(s)&&s.trim()?s:''
}
class ToolBook{
  constructor(raw=null){
    this.data=raw===null?libraryText([]):libraryText(readToolSet(raw))
    this.sets=readToolSet(this.data)
    this.version=0
  }
  replace(sets,version){
    insist(version===this.version,'These tools changed. Open the current list.')
    const raw=libraryText(sets)
    this.sets=readToolSet(raw)
    this.data=raw
    this.version++
  }
  clear(){this.replace([],this.version)}
}

class ToolSession extends ChoiceMenu{
  constructor(labels,{book=new ToolBook(),partial=false,order='balanced',seed=-1}={}){
    super(['inspectControl','close'])
    insist(Array.isArray(labels)&&labels.length<=controlLimits.labels,'Use at most 256 visible controls.')
    // Empty labels are kept as unlearnable index placeholders. A practice
    // target and a host target need not share any identifiers.
    this.labels=Object.freeze(Array.from(labels,safeLabel))
    this.partial=!!partial
    this.book=book
    this.order=order
    this.version=book.version
    this.undo=null
    this.target=0
    this.skip=[]
    if(seed>=0)this.seed(seed,()=>this.end())
    else if(this.labels.length&&book.sets.length===1)this.summary(0)
    else this.home()
  }
  get state(){
    const f=super.state
    f.items.forEach((item,i)=>{
      const index=this.items[i].control
      if(Number.isInteger(index))item.control=index
      if(this.items[i].members)item.members=this.items[i].members.slice()
    })
    return {...f,tools:this.book.data}
  }
  choose(id,serial){
    insist(this.version===this.book.version,'These tools changed. Open the current list.')
    return super.choose(id,serial)
  }
  page(key,title,note,items,options={}){
    this.items=items.filter(Boolean)
    insist(this.items.length>=1&&this.items.length<=11&&new Set(this.items.map(v=>v.id)).size===this.items.length,'Check the visible tools.')
    this.prompt={key,title,note:this.toast||note,review:!!options.review,
      proposed:options.label??'',original:'',emphasis:'',line:0,maximum:1}
    this.toast=''
    this.serial++
  }
  end(){this.emit({kind:'close'},()=>this.home())}
  get tools(){return this.book.sets}
  name(k){
    const kept=this.tools[k].filter(s=>s.keep).map(x=>x.words)
    const shared=kept[0].filter(t=>kept.every(v=>v.includes(t)))
    return (k+1)+' · '+brief(shared.join(' + '),24)
  }
  title(i){return (i+1)+' · '+(this.labels[i]?brief(this.labels[i]):'Check at review')}
  fact(i){
    const s=this.labels[i]
    return s?controlWords(s)?.join(' · ')??'Use directly only':'Use directly only'
  }
  peek(i){
    insist(Number.isInteger(i)&&i>=0&&i<this.labels.length,'Choose a current control.')
    this.emit({kind:'inspectControl',index:i},()=>{})
  }
  item(i,detail='Review this control'){return option('control'+i,this.title(i),detail,i,()=>this.peek(i))}
  all(exit){
    this.list('All controls',this.partial?'Partial list. These are the visible results.':'Every observed control, in the original order.',
      this.labels.map((_,i)=>this.item(i)),exit)
  }
  teachList(initial,exit){
    this.list(initial?'Choose a starting example':'Which control should teach?',
      'These are labels. This choice cannot activate a control.',this.labels.map((_,i)=>option('teach'+i,this.title(i),
        brief(this.fact(i),25),i,()=>initial?this.seed(i,exit):this.question(i,exit))),exit)
  }
  read(title,text,exit){
    const chunks=cut(text)
    const step=i=>this.page('read',title,(i+1)+' of '+chunks.length,[
      i+1<chunks.length&&row('next','Next part','',()=>step(i+1)),i>0&&row('previous','Previous part','',()=>step(i-1)),back(exit)
    ],{label:chunks[i]})
    step(0)
  }
  home(){
    const again=()=>this.home()
    const fresh=this.labels.length>0
    const options=this.tools.map((v,k)=>row('set'+k,this.name(k),v.length+(v.length===1?' example':' examples'),()=>fresh?this.summary(k):this.manage(k)))
    this.page('tools','My tools',this.partial?'Partial list. Only observed names can match.':
      'Group controls by words in their names. Tools stay in this session. Every action needs its own review.',[
      ...(options.length<=4?options:[row('open','Choose a tool',options.length+' available',()=>this.list('My tools','Choose a set of labels.',options,again))]),
      fresh&&options.length<controlLimits.sets&&row('new','Make a tool','Begin with one control',()=>this.teachList(true,again)),
      fresh&&row('all','All controls','Ignore the tools',()=>this.all(again)),
      options.length&&row('clear','Forget all tools','Review first',()=>this.page('clear','Forget all tools?',
        'Remove all examples from this session. This cannot be undone.',[
          back(again,'Cancel'),row('forget','Forget all tools','',()=>{
            this.book.clear();this.version=this.book.version;this.undo=null;this.home()
          })
        ],{review:true})),
      row('exit','Close tools','',()=>this.end())
    ])
  }
  seed(i,leave){
    const text=this.labels[i],words=controlWords(text)
    if(!words||this.tools.length>=controlLimits.sets)return this.page('unsupported','Use this control directly',
      'A tool needs a short label with words and room in the library.',[back(leave),this.item(i)])
    const again=()=>this.seed(i,leave)
    this.page('seed','Use these words?','These words may appear on other screens. Keep only in this session. Nothing runs.',[
      back(leave,'Cancel'),option('keep','Make a tool','Keep this example',i,()=>{
        this.replace([...this.tools,[sampleControl(text,true)]])
        this.summary(this.tools.length-1)
      }),
      row('read','Read saved words','Check the complete example',()=>this.read('Words to keep',words.join(' · '),again))
    ],{review:true,label:words.join(' · ')})
  }
  replace(next,undo=null){
    this.book.replace(next,this.version)
    this.version=this.book.version
    this.undo=undo
    this.skip=[]
  }
  membership(rule){return statusOn(rule,this.labels)}
  summary(k){
    if(k!==this.target)this.skip=[]
    this.target=k
    const example=this.tools[k],rule=learnControls(example)
    const status=this.membership(rule)
    const indices=type=>status.flatMap((v,i)=>v===type?[i]:[])
    const match=indices('match'),open=indices('open')
    const here=()=>this.summary(k)
    const direct=match.map(i=>this.item(i,example.some(v=>v.keep&&exampleText(v)===this.fact(i))?'Taught words · check':'Inferred · review'))
    const canTeach=example.length<controlLimits.examples
    const group=()=>this.list('Matching labels','All current rules agree about the words. Check the actual control.',direct,here)
    const question=()=>{
      let q=nextExample(rule,this.labels,{order:this.order,skip:this.skip})
      if(!q&&this.skip.length){this.skip=[];q=nextExample(rule,this.labels,{order:this.order})}
      if(!q)return here()
      this.question(q.index,here,true)
    }
    const extra=()=>this.list('Unsettled controls','Different rules still fit. Inspect an action directly.',open.map(i=>this.item(i)),here)
    const note=(this.partial?'Partial list. ':'')+match.length+' matching · '+open.length+' unsettled · '+this.labels.length+' observed. Check punctuation and effects.'
    this.page('results',this.name(k),note,[
      ...(direct.length<=3?direct:[row('matches','Matching controls',match.length+' possible actions',group)]),
      canTeach&&open.length&&row('ask','Teach a difference','Compare two explanations',question),
      this.undo?.k===k&&row('undo','Undo last lesson','Remove the last answer',()=>{
        const old=this.undo.sets;this.replace(old);here()
      }),
      open.length&&row('unsettled','Unsettled controls',open.length+' options',extra),
      canTeach&&row('teach','Teach from the list','Include or exclude',()=>this.teachList(false,here)),
      row('inspect','Inspect or forget',example.length+(example.length===1?' example':' examples'),()=>this.manage(k)),
      row('all','All controls','Choose independently',()=>this.all(here)),
      row('tools','Other tools','New or existing',()=>this.home()),
      row('exit','Close tools','',()=>this.end())
    ])
  }
  question(i,leave,balanced=false){
    const k=this.target,examples=this.tools[k],text=this.labels[i]
    const rule=learnControls(examples),proof=rule.explain(text)
    const words=controlWords(text)
    if(!words)return this.page('manual','Use directly','Teaching needs a short label with words.',[back(leave),this.item(i)])
    const earlier=examples.findIndex(x=>exampleText(x)===this.fact(i))
    const here=()=>this.question(i,leave,balanced)
    const problem=msg=>this.page('incompatible','Check the examples',msg,[
      back(earlier>=0?leave:here),this.item(i),row('inspect','Inspect or forget','Review examples',()=>this.manage(k)),
      this.tools.length<controlLimits.sets&&row('new','Start a different tool','',()=>this.seed(i,leave))
    ])
    if(earlier>=0)return problem('These exact words are already marked. Remove the example to change its answer.')
    const teach=keep=>{
      const changed=[...examples,{words,keep}]
      try{learnControls(changed)}
      catch(error){return problem(error.message)}
      const all=this.tools.slice()
      all[k]=changed
      this.replace(all,{k,sets:this.tools})
      this.summary(k)
    }
    const evidence=(v,yes)=>row(yes?'whyIn':'whyOut',yes?'Why include it?':'Why leave it out?',brief(wordRule(v),27),
      ()=>this.read(yes?'One rule includes it':'One rule leaves it out',wordRule(v),here))
    this.page('teach',this.title(i),'Teach membership by words. Your answer stays in this session. It never presses the control.',[
      back(leave,'Cancel'),option('yes','Include these words','Teach this example',i,()=>teach(true)),
      option('no','Exclude these words','Teach this example',i,()=>teach(false)),
      proof.yes&&evidence(proof.yes,true),proof.no&&evidence(proof.no,false),
      row('read','Read the full label','',()=>this.read('Control label',text,here)),
      balanced&&row('skip','Skip this example','Try another later',()=>{this.skip.push(i);leave()}),
      this.item(i)
    ],{label:words.join(' · '),review:true})
  }
  manage(k){
    const examples=this.tools[k],home=()=>this.home()
    const backTo=()=>this.labels.length?this.summary(k):home()
    const ask=(j,cancel)=>{
      const next=this.tools.slice()
      const remaining=j===null?[]:examples.filter((_,i)=>i!==j)
      if(remaining.some(x=>x.keep))next[k]=remaining
      else next.splice(k,1)
      const removeAll=next.length!==this.tools.length
      this.page('remove',removeAll?'Forget this tool?':'Forget this example?',
        removeAll?'Remove the entire tool and all its examples. No undo.':'Rebuild without this answer. No undo.',[
          back(cancel,'Cancel'),row('forget','Forget permanently','',()=>{
            this.replace(next)
            if(removeAll)home()
            else this.manage(k)
          })
        ],{review:true,label:removeAll?this.name(k):exampleText(examples[j])})
    }
    const show=j=>{
      const v=examples[j]
      const here=()=>show(j)
      this.page('example',v.keep?'Included words':'Excluded words','Only these normalized words are kept.',[
        row('read','Read all words','',()=>this.read('Words',exampleText(v),here)),
        row('forget','Forget example','Review first',()=>ask(j,here)),back(list)
      ],{label:exampleText(v)})
    }
    const list=()=>this.list('Examples','Choose one to inspect or forget.',examples.map((v,i)=>
      row('eg'+i,v.keep?'Include':'Exclude',brief(exampleText(v)),()=>show(i))),()=>this.manage(k))
    this.page('manage',this.name(k),'Only confirmed examples are kept. Closing the host session ends this memory.',[
      row('examples','Inspect examples',examples.length+' saved here',list),
      row('forget','Forget this tool','Remove all examples',()=>ask(null,()=>this.manage(k))),back(backTo)
    ])
  }
}

return {ToolBook,ToolSession}
})()

OB["utterance"]=(()=>{
// A message is a row of literal spans, including the gaps. Only explicitly
// retained examples inform which spans may change together. No target,
// credentials, application command or permission belongs in an example.
const {insist,readable,range}=OB["rewrite"]

const wordLimits=Object.freeze({size:512,words:48,entries:12,examples:12,history:64,bytes:160000})
const personalFormat='one-button.messages/1'
const familyFormat='one-button.pattern/1'
const index=(k,n)=>Number.isSafeInteger(k)&&k>=0&&k<n
const keys=(o,list)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===list.length&&list.every(k=>Object.hasOwn(o,k))
const plainWords=(s,cap=wordLimits.size,empty=false)=>typeof s==='string'&&s.length<=cap&&(empty||s.trim().length>0)&&
  (!s||readable(s)&&!/[\n\t\r]/.test(s))

function spans(text){
  insist(plainWords(text),'Choose one short printable line.')
  const matches=[...text.matchAll(/[\p{L}\p{M}\p{N}_]+/gu)]
  if(!matches.length)return Object.freeze(['',text,''])
  const result=[]
  let start=0
  for(const [i,m] of matches.entries()){
    const j=m.index,rest=i===wordLimits.words-1&&matches.length>wordLimits.words
    const token=rest?text.slice(j):m[0]
    result.push(text.slice(start,j),token)
    start=j+token.length
    if(rest)break
  }
  result.push(text.slice(start))
  insist(result.join('')===text,'Message could not be split.')
  return Object.freeze(result)
}
function validRow(row,width){
  return Array.isArray(row)&&row.length===width&&width>=3&&width<=wordLimits.words*2+1&&width%2===1&&
    range(width).every(i=>plainWords(row[i],wordLimits.size,true))&&plainWords(row.join(''))
}
function family(rows){
  insist(Array.isArray(rows)&&rows.length>0&&rows.length<=wordLimits.examples,'Choose 1 to 12 personal examples.')
  const n=rows[0]?.length
  insist(range(rows.length).every(i=>validRow(rows[i],n))&&new Set(rows.map(r=>JSON.stringify(r))).size===rows.length,
    'Check the wording and example alignment.')
  return Object.freeze({format:familyFormat,rows:Object.freeze(rows.map(r=>Object.freeze([...r])))})
}
function checkFamily(f){
  insist(keys(f,['format','rows'])&&f.format===familyFormat,'Unknown message format.')
  return family(f.rows)
}
const startFamily=text=>family([spans(text)])
function messages(families){
  insist(Array.isArray(families)&&families.length<=wordLimits.entries,'Store up to 12 message patterns.')
  const entries=range(families.length).map(i=>checkFamily(families[i]))
  const raw=JSON.stringify({format:personalFormat,entries})
  insist(raw.length<=wordLimits.bytes,'This message shelf is full.')
  return raw
}
function readMessages(raw){
  insist(typeof raw==='string'&&raw.length<=wordLimits.bytes,'The message shelf is too large.')
  let value
  try{value=JSON.parse(raw)}catch{throw Error('Could not read the message shelf.')}
  insist(keys(value,['format','entries'])&&value.format===personalFormat,'Unknown message shelf.')
  return Object.freeze(JSON.parse(messages(value.entries)).entries.map(checkFamily))
}
function forgetExample(f,i){
  const checked=checkFamily(f)
  insist(index(i,checked.rows.length),'Choose a saved example.')
  return checked.rows.length===1?null:family(checked.rows.filter((_,j)=>i!==j))
}
const wordNumber=k=>(k+1)/2
const slotName=k=>k%2?'Word '+wordNumber(k):k?'After word '+(k/2):'Before word 1'
function partition(f){
  const {rows}=checkFamily(f)
  const group=new Map()
  return Object.freeze(range(rows[0].length).map(i=>{
    // Never assume an equal word and a punctuation span share a role.
    const signature=JSON.stringify([i%2,...rows.map(r=>r[i])])
    if(!group.has(signature))group.set(signature,i)
    return group.get(signature)
  }))
}
function inspectLink(f,left,right){
  const {rows}=checkFamily(f)
  insist(index(left,rows[0].length)&&index(right,rows[0].length),'Choose two positions.')
  const contrast=rows.findIndex(r=>r[left]!==r[right])
  return {sameRole:left%2===right%2,contrast,examples:rows.length,compatible:left%2===right%2&&contrast===-1}
}

class WordDraft{
  constructor(input,at=0){
    this.family=typeof input==='string'?startFamily(input):checkFamily(input)
    insist(index(at,this.family.rows.length),'Choose a message.')
    this.groups=partition(this.family)
    this.base=at
    this.row=this.family.rows[at]
    this.origin=this.row
    this.operations=Object.freeze([])
    this.past=[]
    this.future=[]
    this.generation=0
  }
  get text(){return this.row.join('')}
  get original(){return this.family.rows[this.base].join('')}
  get parts(){return range(this.row.length)}
  get words(){return this.parts.filter(k=>k%2)}
  get changed(){return this.parts.filter(i=>this.row[i]!==this.family.rows[this.base][i])}
  get seen(){return this.family.rows.findIndex(r=>r.every((v,i)=>this.row[i]===v))}
  remember(){
    if(this.seen>=0)return this.family
    return family([...this.family.rows,this.row])
  }
  otherValues(k){
    insist(index(k,this.row.length),'Choose a position.')
    return [...new Set(this.family.rows.map(r=>r[k]))].filter(v=>v!==this.row[k])
  }
  scope(k){
    insist(index(k,this.row.length),'Choose a position.')
    const matches=!this.row[k]||!(k%2)?[]:this.words.filter(i=>k!==i&&this.row[k]===this.row[i])
    const proposal=matches.map(i=>this.groups[k]===this.groups[i]?'1':'0').join('')
    return Object.freeze({anchor:k,matches:Object.freeze(matches),proposal,generation:this.generation})
  }
  check(generation){insist(generation===this.generation,'The wording changed. Check this choice again.')}
  preview(k,value,mask,generation){
    this.check(generation)
    insist(plainWords(value,wordLimits.size,true),'Choose printable text within the message limit.')
    const scope=this.scope(k)
    insist(typeof mask==='string'&&mask.length===scope.matches.length&&!/[^01]/.test(mask),'Check each repeated occurrence.')
    const selected=[k,...scope.matches.filter((_,j)=>mask[j]==='1')].sort((a,b)=>a-b)
    const row=[...this.row]
    for(const i of selected)row[i]=value
    const text=row.join('')
    return Object.freeze({row:Object.freeze(row),mask,selected:Object.freeze(selected),old:this.text,text,generation,
      allowed:validRow(row,this.row.length)&&this.row[k]!==value})
  }
  snapshot(){return {row:this.row,origin:this.origin,operations:this.operations}}
  record(operations,p){
    insist(p.allowed,'Choose a different result that fits the message.')
    this.past.push(this.snapshot())
    if(this.past.length>wordLimits.history)this.past.shift()
    if(operations.length>wordLimits.history){
      const first=operations.shift()
      const seed=this.origin.slice()
      for(const j of first.selected)seed[j]=first.value
      this.origin=Object.freeze(seed)
    }
    this.operations=Object.freeze(operations)
    this.row=p.row
    this.future=[]
    this.generation++
    return p.text
  }
  apply(k,value,mask,generation){
    const p=this.preview(k,value,mask,generation)
    const op=Object.freeze({...this.scope(k),before:this.row[k],value,mask,selected:p.selected})
    return this.record([...this.operations,op],p)
  }
  later(i){
    insist(index(i,this.operations.length),'Select an earlier change.')
    return new Set(this.operations.slice(i+1).flatMap(op=>op.selected))
  }
  previewRevision(i,mask,generation,value){
    this.check(generation)
    insist(index(i,this.operations.length),'Select an earlier change.')
    const op=this.operations[i]
    if(value===undefined)value=op.value
    insist(plainWords(value,wordLimits.size,true),'Choose a short, printable replacement.')
    insist(typeof mask==='string'&&mask.length===op.matches.length&&!/[^01]/.test(mask),'Check the new group.')
    const selected=Object.freeze([op.anchor,...op.matches.filter((_,j)=>mask[j]==='1')].sort((a,b)=>a-b))
    const revised=Object.freeze({...op,mask,selected,value})
    const row=this.origin.slice()
    for(const [j,e] of this.operations.entries()){
      const chosen=j===i?revised:e
      for(const k of chosen.selected)row[k]=chosen.value
    }
    const text=row.join('')
    const locked=this.later(i)
    const kept=Object.freeze([...new Set([...op.selected,...selected])].filter(k=>locked.has(k)))
    return Object.freeze({row:Object.freeze(row),old:this.text,text,revised,kept,selected,mask,generation,
      allowed:validRow(row,this.row.length)&&text!==this.text})
  }
  revise(i,mask,generation,value){
    const p=this.previewRevision(i,mask,generation,value)
    const next=this.operations.slice()
    next[i]=p.revised
    return this.record(next,p)
  }
  history(back,generation){
    this.check(generation)
    const [from,to]=back?[this.past,this.future]:[this.future,this.past]
    insist(from.length,'No further change in that direction.')
    to.push(this.snapshot())
    Object.assign(this,from.pop())
    this.generation++
    return this.text
  }
}

return {wordLimits,personalFormat,familyFormat,plainWords,spans,validRow,family,checkFamily,startFamily,messages,readMessages,forgetExample,wordNumber,slotName,partition,inspectLink,WordDraft}
})()

OB["word-turns"]=(()=>{
const wordTurns={"12":"others","33":"others","103":"others","130":"others","131":"nextWord","203":"others","232":"others","233":"nextWord","300":"others","301":"others","302":"others","303":"nextWord","313":"others","321":"others","322":"others","323":"nextWord","1000":"others","1003":"others","1010":"others","1012":"others","1013":"nextWord","1023":"others","1103":"nextWord","1110":"others","1120":"others","1121":"nextWord","1132":"others","1320":"nextWord","1322":"others","1323":"others","2002":"others","2003":"nextWord","2010":"others","2013":"others","2020":"others","2022":"others","2103":"others","2111":"others","2112":"others","2121":"others","2123":"nextWord","2130":"nextWord","2201":"others","2203":"others","2210":"others","2223":"others","2230":"others","2231":"others","2232":"others","2302":"nextWord","2303":"others","2312":"others","2313":"nextWord","3103":"nextWord","3120":"others","3122":"others","3202":"nextWord","10010":"others","10012":"others","10013":"others","10020":"nextWord","10021":"others","10022":"nextWord","10023":"others","10110":"others","10111":"others","10113":"others","10201":"others","10203":"nextWord","10213":"nextWord","10220":"others","10222":"nextWord","10223":"others","11000":"others","11001":"others","11003":"nextWord","11013":"nextWord","11021":"others","11022":"others","11023":"others","11110":"others","11111":"nextWord","11113":"nextWord","11122":"nextWord","11123":"others","11131":"others","11132":"others","11221":"others","11223":"others","11230":"nextWord","11231":"others","11300":"others","11303":"nextWord","11310":"nextWord","11312":"others","11313":"nextWord","13210":"others","13212":"others","13213":"others","13331":"others","13332":"others","20000":"others","20002":"nextWord","20003":"others","20010":"others","20011":"others","20012":"nextWord","20013":"others","20110":"others","20120":"others","20122":"nextWord","20123":"others","20213":"others","20230":"others","20231":"others","20232":"others","21000":"others","21001":"nextWord","21002":"exact","21003":"others","21010":"others","21012":"nextWord","21013":"nextWord","21021":"others","21022":"others","21102":"nextWord","21103":"others","21130":"nextWord","21131":"nextWord","21132":"nextWord","21200":"others","21201":"others","21202":"others","21203":"nextWord","21220":"others","21221":"others","21222":"nextWord","21223":"nextWord","21310":"others","21311":"nextWord","21312":"nextWord","21321":"nextWord","21323":"nextWord","22002":"others","22020":"others","22021":"nextWord","22022":"others","22023":"nextWord","22110":"others","22111":"others","22112":"nextWord","22113":"nextWord","22120":"others","22121":"others","22122":"nextWord","22130":"others","22131":"others","22132":"others","22200":"others","22202":"others","22203":"others","22210":"others","22213":"nextWord","23001":"nextWord","23002":"others","23003":"others","23010":"others","23012":"others","23013":"nextWord","23100":"others","23101":"others","23102":"others","23103":"nextWord","23112":"others","23113":"others","31000":"others","31001":"others","31003":"nextWord","31012":"others","31013":"others","31020":"others","31021":"others","31023":"nextWord","31100":"others","31101":"others","31102":"others","31112":"nextWord","31121":"nextWord","31122":"nextWord","31123":"nextWord","31130":"others","31131":"others","31211":"nextWord","31230":"others","31232":"others","32000":"nextWord","32001":"others","32002":"nextWord","32003":"others","32011":"others","32012":"nextWord","100110":"others","100113":"others","101121":"others","101122":"nextWord","101123":"nextWord","102000":"nextWord","102002":"others","102020":"nextWord","102021":"nextWord","102022":"nextWord","102023":"others","102100":"others","102102":"others","102103":"nextWord","102110":"others","102111":"others","102112":"others","102113":"nextWord","102120":"nextWord","102122":"nextWord","102211":"others","102212":"nextWord","102213":"others","110020":"nextWord","110021":"others","110022":"others","110023":"nextWord","110101":"others","110102":"nextWord","110110":"others","110112":"others","110113":"others","110120":"nextWord","110121":"others","110122":"others","110123":"nextWord","110201":"others","110202":"others","111120":"others","111121":"others","111201":"nextWord","111202":"others","111210":"nextWord","111211":"others","111212":"nextWord","111302":"nextWord","112200":"nextWord","112202":"nextWord","112220":"others","112223":"others","113010":"others","113011":"nextWord","113012":"others","113013":"others","113020":"others","113021":"others","113022":"nextWord","113023":"nextWord","113110":"others","113113":"others","132111":"others","132112":"others","132113":"nextWord","200010":"nextWord","201110":"nextWord","201111":"others","201112":"others","201113":"nextWord","201121":"nextWord","201122":"nextWord","201123":"nextWord","201130":"others","201131":"nextWord","201210":"others","201211":"others","201212":"others","201213":"others","202101":"others","202102":"others","202110":"nextWord","202111":"others","210111":"others","210112":"others","210113":"others","210200":"others","210201":"others","210202":"nextWord","211000":"nextWord","211001":"others","211010":"others","211011":"others","211012":"others","211013":"nextWord","213200":"others","220000":"others","220001":"nextWord","220011":"nextWord","220012":"others","222011":"nextWord","222111":"others","230001":"others","230110":"others","230111":"others","231100":"others","231101":"others","231102":"others","231103":"nextWord","231110":"others","231113":"nextWord","310020":"nextWord","310021":"others","310022":"others","310023":"nextWord","310100":"others","310101":"nextWord","310102":"nextWord","310110":"others","310112":"nextWord","311101":"others","311102":"nextWord","311103":"nextWord","311111":"others","311113":"others","311202":"others","312100":"others","312101":"others","312120":"nextWord","312121":"others","312122":"nextWord","1001110":"exact","1011200":"nextWord","1020010":"nextWord","1020011":"nextWord","1020012":"others","1020013":"others","1021010":"others","1021012":"others","1022100":"others","1022101":"others","1022102":"nextWord","1022103":"others","1101000":"others","1101001":"others","1101002":"others","1101110":"exact","1101111":"others","1101112":"others","1101113":"nextWord","1102001":"nextWord","1102002":"others","1111220":"others","1111221":"others","1111223":"nextWord","1112131":"nextWord","1113001":"others","1122010":"others","1122011":"nextWord","1122012":"others","2000110":"others","2000111":"nextWord","2000112":"nextWord","2000120":"nextWord","2000121":"others","2000122":"nextWord","2000130":"nextWord","2000131":"nextWord","2000132":"nextWord","2000133":"nextWord","2011200":"nextWord","2011202":"nextWord","2021001":"others","2021130":"nextWord","2021131":"nextWord","2021132":"others","2021200":"others","2021201":"others","2021203":"others","2021220":"others","2101100":"nextWord","2101101":"others","2101103":"nextWord","2110020":"others","2110021":"others","2110022":"nextWord","2200102":"nextWord","2220100":"others","2220101":"nextWord","2220102":"others","2221100":"others","2221101":"nextWord","2221102":"others","2300000":"others","2300002":"nextWord","2300021":"others","2300022":"others","2301121":"nextWord","2301122":"others","2301123":"nextWord","2311110":"others","2311111":"nextWord","2311112":"nextWord","2311113":"nextWord","2311121":"nextWord","2311122":"others","3101110":"nextWord","3111000":"others","3111002":"others","3111101":"others","3121022":"others","10112010":"others","10112011":"others","11121301":"others","20210020":"others","20210021":"nextWord","21011020":"nextWord","21011022":"others","31011113":"others","000000":"nextWord","000001":"nextWord","00000200":"others","0000021":"others","0000022":"nextWord","0000023":"nextWord","00001":"nextWord","000020":"nextWord","000021":"others","000022":"others","000023":"nextWord","00003":"nextWord","0001000":"others","0001001":"nextWord","0001002":"others","0001010":"others","0001011":"others","000102":"others","000103":"nextWord","000110":"nextWord","000111":"others","000112":"others","000113":"nextWord","00012":"nextWord","00013":"nextWord","0002000":"others","0002001":"others","0002002":"nextWord","000201":"others","000202":"others","000203":"nextWord","000210":"others","000211":"others","000212":"others","000213":"nextWord","00022":"nextWord","00023":"others","0003":"others","001000":"others","001001":"others","001002":"others","00101000":"others","00101001":"nextWord","0010101":"nextWord","0010102":"others","0010103":"nextWord","001011":"others","001012":"nextWord","001013":"others","00102":"others","00103":"nextWord","0011000":"nextWord","0011001":"others","0011002":"others","001101":"others","001102":"nextWord","001103":"others","0011100":"nextWord","0011101":"others","00111022":"others","0011103":"nextWord","001111":"others","001112":"others","001113":"others","0011200":"nextWord","0011201":"others","0011202":"nextWord","001121":"others","001122":"nextWord","00113":"nextWord","00120":"others","00121":"others","00122":"others","001230":"nextWord","001231":"nextWord","001232":"others","0013":"others","0020":"others","002100":"nextWord","0021010":"nextWord","0021011":"nextWord","0021012":"others","0021013":"others","0021020":"others","0021022":"others","002103":"others","00211020":"nextWord","00211021":"nextWord","00211022":"others","002111":"others","002112":"nextWord","0021132":"others","002120":"others","002121":"nextWord","002122":"others","00213":"others","002200":"nextWord","002201":"others","002202":"others","002203":"others","00221000":"others","0022101":"nextWord","0022102":"others","002211":"others","002212":"nextWord","002213":"others","00222":"others","00223":"others","0023":"others","003":"nextWord","010000":"others","010001":"others","010002":"others","010003":"others","010010":"others","010011":"others","010012":"others","010013":"others","01002001":"others","0100202":"others","0100210":"nextWord","0100211":"others","0100212":"others","010022":"others","01003":"others","010100":"others","010101":"nextWord","010102":"exact","0101100":"others","0101101":"others","0101102":"nextWord","0101103":"others","0101110":"others","0101111":"others","010112":"others","010113":"nextWord","01012":"nextWord","01013":"others","010200":"others","010202":"nextWord","010203":"nextWord","01021":"others","0102200":"nextWord","0102201":"nextWord","0102202":"others","010221":"others","010223":"nextWord","01023":"nextWord","0103":"others","0110":"exact","01110":"exact","01111000":"nextWord","01111002":"others","01111010":"nextWord","01111011":"others","01111012":"nextWord","01111013":"nextWord","0111102":"others","0111103":"others","011111":"nextWord","01111200":"nextWord","01111201":"nextWord","0111121":"others","0111122":"others","0111123":"others","011113":"others","0111200":"others","0111201":"nextWord","0111202":"nextWord","011121":"others","011122":"others","011130":"nextWord","01113100":"others","01113101":"others","0111311":"others","0111320":"others","0111321":"others","0111322":"nextWord","0112":"others","011300":"others","011301":"nextWord","011302":"others","011303":"others","011310":"others","011311":"others","011312":"others","01132":"others","01133":"nextWord","012":"others","013":"others","0200000":"others","0200003":"others","020001":"others","020002":"others","020003":"nextWord","020010":"others","020011":"others","020012":"others","020013":"others","02002":"others","02003":"nextWord","0201":"others","02020":"others","020210":"others","020220":"nextWord","020221":"nextWord","02023":"others","02030":"others","02031":"others","02032":"nextWord","02033":"nextWord","0210":"others","02110":"others","02111":"others","02112":"others","02113":"others","0212":"others","02130":"others","021310":"others","021311":"nextWord","021312":"nextWord","02132":"others","02200":"others","0220100":"others","0220101":"nextWord","0220102":"nextWord","022011":"others","0220120":"nextWord","0220121":"others","02202":"nextWord","02203":"nextWord","022100":"others","02210102":"others","022102":"nextWord","022103":"others","02211":"others","02212":"others","022130":"others","022131":"nextWord","022132":"nextWord","02220020":"nextWord","022203":"nextWord","02221":"others","0223":"others","0230":"others","023101":"others","023102":"others","02311":"others","02312":"others","02313":"nextWord","023200":"others","023201":"others","02322":"others","03":"others"}

return {wordTurns}
})()

OB["group-model"]=(()=>{
const groupModel={"format":"one-button.spelling/1","groups":["abcdefgh","ijklmnop","qrst","uvwxyz"],"frequencies":[["the",32199],["and",21222],["to",18977],["of",18522],["a",15669],["i",12097],["in",10310],["was",9904],["it",9870],["he",9517],["that",8489],["you",7816],["her",7028],["his",6361],["she",6308],["as",6040],["not",6025],["had",6006],["be",5625],["with",5545],["but",5264],["for",5217],["is",4875],["at",4387],["have",4062],["said",3594],["on",3590],["all",3528],["him",3328],["so",3156],["they",3139],["very",2966],["this",2743],["by",2678],["could",2678],["were",2567],["my",2481],["which",2447],["no",2440],["what",2384],["would",2327],["one",2254],["from",2250],["there",2249],["been",2230],["me",2161],["or",2159],["if",2082],["do",2049],["little",2030],["an",2006],["them",1952],["more",1892],["when",1845],["are",1843],["mr",1832],["we",1807],["will",1785],["their",1649],["any",1614],["like",1597],["who",1565],["mrs",1543],["man",1528],["than",1512],["out",1507],["am",1475],["your",1471],["can",1451],["only",1435],["up",1430],["such",1384],["must",1383],["did",1310],["know",1309],["then",1302],["much",1286],["some",1273],["about",1251],["now",1232],["well",1231],["time",1222],["think",1200],["other",1163],["good",1161],["see",1154],["how",1140],["every",1115],["into",1090],["should",1058],["never",1045],["thing",1030],["again",1028],["miss",1020],["say",993],["might",992],["great",985],["own",984],["has",954],["being",938],["two",937],["before",917],["down",907],["made",907],["quite",895],["emma",866],["after",854],["came",848],["too",841],["want",829],["first",821],["nothing",803],["thought",803],["herself",796],["way",777],["over",775],["just",765],["most",751],["go",743],["even",741],["come",737],["long",728],["may",728],["day",721],["seemed",697],["father",694],["something",690],["himself",689],["elinor",685],["looked",684],["still",683],["without",683],["soon",680],["though",680],["here",679],["always",672],["old",663],["make",660],["last",652],["back",649],["away",637],["upon",636],["ever",623],["saw",620],["us",614],["shall",611],["its",608],["went",583],["really",569],["marianne",566],["look",564],["home",558],["where",558],["house",557],["rather",553],["off",546],["another",545],["turnbull",545],["yet",542],["oh",532],["sure",530],["moment",526],["dear",520],["syme",519],["give",518],["heard",514],["lady",512],["once",511],["cried",510],["anne",509],["enough",509],["young",508],["harriet",506],["face",495],["almost",494],["place",494],["room",493],["found",492],["head",490],["indeed",490],["many",489],["mother",486],["same",486],["however",485],["our",484],["going",481],["felt",474],["right",474],["tell",474],["eyes",472],["yes",467],["take",460],["sir",459],["better",454],["half",454],["brown",452],["friend",451],["while",450],["mind",449],["voice",447],["those",445],["people",442],["weston",440],["why",434],["left",432],["world",429],["macian",426],["please",424],["because",422],["sister",417],["began",414],["morning",413],["don",404],["these",403],["let",400],["poor",400],["alice",399],["men",399],["done",396],["whole",391],["knightley",389],["asked",388],["perhaps",388],["elton",387],["through",378],["having",377],["knew",376],["believe",374],["under",374],["sort",372],["three",369],["cannot",367],["happy",367],["get",366],["myself",365],["few",364],["seen",362],["put",361],["things",360],["does",355],["both",354],["kind",354],["replied",354],["woman",352],["mean",350],["light",346],["sea",344],["looking",341],["round",341],["life",339],["next",337],["side",337],["till",337],["love",335],["wish",335],["hope",332],["captain",329],["door",328],["between",327],["got",322],["took",318],["against",317],["far",316],["end",315],["hand",314],["woodhouse",314],["hear",313],["word",312],["colonel",311],["heart",308],["family",305],["certainly",304],["jane",303],["evening",302],["find",301],["least",301],["body",298],["told",298],["each",294],["together",292],["part",291],["gone",290],["towards",290],["elliot",289],["feel",284],["turned",278],["john",276],["stood",275],["new",274],["different",272],["edward",272],["bear",271],["speak",271],["course",269],["gave",268],["present",267],["ask",266],["else",266],["suppose",266],["feelings",265],["idea",265],["coming",264],["less",263],["white",263],["whom",263],["called",261],["pleasure",260],["subject",260],["night",259],["black",258],["name",258],["short",258],["leave",256],["god",254],["ready",253],["dashwood",252],["nor",248],["behind",247],["anything",246],["hardly",246],["ought",246],["whether",244],["garden",243],["king",243],["fairfax",241],["friends",241],["letter",241],["need",241],["best",240],["often",239],["small",239],["red",238],["understand",238],["answer",237],["since",237],["others",236],["party",236],["words",236],["brother",235],["talk",234],["jennings",230],["buster",229],["help",229],["person",229],["doubt",226],["sat",226],["set",226],["suddenly",226],["boy",225],["frank",225],["churchill",224],["deal",224],["years",224],["answered",223],["known",222],["longer",222],["manner",220],["open",220],["passed",220],["possible",219],["meant",218],["story",218],["wanted",218],["wentworth",218],["willoughby",216],["spoke",215],["either",213],["table",213],["sense",211],["therefore",211],["hair",210],["keep",210],["brought",209],["gentleman",208],["large",208],["point",208],["read",208],["afraid",206],["children",206],["given",206],["change",205],["glad",205],["ll",205],["big",204],["question",204],["hour",203],["wife",203],["full",202],["pretty",202],["near",201],["ran",201],["already",200],["perfectly",200],["air",199],["thinking",197],["feeling",196],["also",195],["among",195],["fell",195],["green",195],["silence",195],["walked",195],["visit",192],["girl",191],["immediately",191],["sky",191],["acquaintance",190],["along",189],["business",189],["continued",189],["beyond",188],["happened",188],["happiness",188],["matter",188],["strong",188],["minutes",187],["everything",186],["lucy",186],["street",186],["whose",186],["rest",185],["saying",185],["true",185],["talking",184],["smile",183],["spirits",182],["taken",181],["able",180],["reason",180],["ill",179],["call",178],["bad",177],["across",176],["dark",176],["high",176],["town",176],["smith",175],["used",175],["quiet",174],["themselves",174],["days",173],["general",172],["hands",172],["added",171],["case",171],["real",171],["opinion",170],["professor",170],["child",169],["certain",168],["common",168],["turn",168],["charles",167],["country",167],["daughter",167],["exactly",167],["making",167],["fact",166],["interest",166],["comfort",165],["wonder",165],["obliged",164],["try",164],["care",163],["figure",163],["nobody",163],["window",163],["alone",162],["kept",162],["doing",161],["nature",161],["remember",161],["appeared",160],["attention",160],["hartfield",160],["walk",160],["within",160],["chapter",159],["fine",159],["stay",159],["talked",159],["wrong",158],["afterwards",155],["eye",155],["means",155],["four",154],["second",154],["seeing",154],["situation",154],["account",152],["yourself",152],["dr",151],["farther",151],["surprise",151],["london",150],["particular",150],["russell",149],["seem",149],["use",149],["bates",148],["tree",148],["walter",148],["carriage",147],["low",147],["mary",147],["road",147],["ve",147],["above",146],["natural",146],["conversation",145],["grey",145],["sometimes",145],["brandon",144],["character",144],["tried",144],["except",143],["neither",143],["priest",143],["return",143],["truth",143],["walking",143],["work",143],["affection",142],["cold",142],["forward",142],["sitting",142],["blue",141],["evan",141],["feet",141],["returned",141],["sight",140],["sorry",140],["state",140],["five",139],["wished",139],["break",138],["entirely",138],["year",138],["beautiful",137],["fancy",137],["silent",137],["struck",137],["sword",137],["dare",136],["husband",136],["earth",135],["fear",135],["mere",135],["early",134],["opened",134],["sent",134],["show",134],["instant",133],["married",133],["company",132],["itself",132],["thank",132],["fight",131],["ferrars",130],["flambeau",130],["manners",130],["musgrove",130],["caught",129],["didn",129],["lived",129],["received",129],["run",129],["usual",129],["wait",129],["dinner",128],["louisa",128],["hard",127],["strange",127],["bath",125],["expected",125],["followed",125],["highbury",125],["regard",125],["son",125],["assure",124],["begin",124],["marry",124],["merely",124],["object",124],["speaking",124],["beginning",123],["giving",123],["living",123],["met",123],["seems",123],["society",123],["water",123],["hat",122],["likely",122],["repeated",122],["probably",121],["until",121],["waiting",121],["engagement",120],["farmer",120],["gregory",120],["meet",120],["pleased",120],["re",120],["fortune",119],["hours",119],["impossible",119],["power",119],["human",118],["ladies",118],["past",118],["trees",118],["wall",118],["bull",117],["live",117],["police",117],["ten",117],["determined",116],["eat",116],["smiling",116],["stand",116],["believed",115],["lost",115],["settled",115],["times",115],["equal",114],["taking",114],["agreeable",113],["fellow",113],["particularly",113],["satisfied",113],["curiosity",112],["directly",112],["engaged",112],["heavy",112],["joe",112],["mad",112],["serious",112],["close",111],["front",111],["laugh",111],["marriage",111],["money",111],["tone",111],["fire",110],["meeting",110],["secret",110],["moon",109],["late",108],["tired",108],["attachment",107],["became",107],["bed",107],["cut",107],["hold",107],["mouse",107],["standing",107],["whatever",107],["week",106],["imagine",105],["laughing",105],["respect",105],["sudden",105],["sunday",105],["worse",105],["handsome",104],["kindness",104],["ago",103],["cottage",103],["degree",103],["entered",103],["glass",103],["says",103],["taste",103],["turning",103],["appearance",102],["ground",102],["lord",102],["middleton",102],["elizabeth",101],["extremely",101],["looks",101],["twenty",101],["worth",101],["chance",100],["companion",100],["dead",100],["supposed",100],["broken",99],["equally",99],["honour",99],["minute",99],["sun",99],["broke",98],["doctor",98],["law",98],["notice",98],["pain",98],["sit",98],["top",98],["allow",97],["cross",97],["difference",97],["drawing",97],["grew",97],["knows",97],["mistake",97],["none",97],["stopped",97],["temper",97],["admiral",96],["easy",96],["free",96],["gold",96],["lay",96],["rose",96],["ah",95],["catch",95],["forest",95],["greater",95],["knowledge",95],["robert",95],["spite",95],["thoughts",95],["thousand",95],["behaviour",94],["bring",94],["church",94],["circumstances",94],["death",94],["fixed",94],["around",93],["city",93],["fond",93],["instead",93],["necessary",93],["queen",93],["carried",92],["comfortable",92],["months",92],["proper",92],["self",92],["square",92],["trying",92],["acquainted",91],["extraordinary",91],["laughed",91],["park",91],["stars",91],["especially",90],["meaning",90],["mine",90],["randalls",90],["spoken",90],["tall",90],["wild",90],["barton",89],["held",89],["simple",89],["anxious",88],["clear",88],["hearing",88],["hoped",88],["listening",88],["public",88],["allowed",87],["evil",87],["hill",87],["martin",87],["mouth",87],["understood",87],["view",87],["wood",87],["distance",86],["easily",86],["everybody",86],["growing",86],["stop",86],["superior",86],["comes",85],["conduct",85],["consequence",85],["gentlemen",85],["hundred",85],["led",85],["letters",85],["nearly",85],["perfect",85],["plan",85],["reached",85],["sisters",85],["women",85],["won",85],["advantage",84],["changed",84],["corner",84],["drew",84],["fast",84],["getting",84],["important",84],["instantly",84],["remained",84],["soul",84],["appear",83],["consider",83],["considered",83],["danger",83],["english",83],["favour",83],["horses",83],["moving",83],["music",83],["seat",83],["wonderful",83],["creature",82],["horse",82],["loved",82],["news",82],["paper",82],["plain",82],["sake",82],["weather",82],["written",82],["court",81],["pleasant",81],["satisfaction",81],["somewhat",81],["train",81],["breakfast",80],["deep",80],["excellent",80],["film",80],["jackal",80],["morrow",80],["perry",80],["rabbit",80],["six",80],["bright",79],["convinced",79],["delighted",79],["excuse",79],["fall",79],["form",79],["health",79],["heaven",79],["hurry",79],["odd",79],["trouble",79],["beard",78],["beauty",78],["difficulty",78],["fallen",78],["former",78],["interesting",78],["line",78],["play",78],["somehow",78],["sound",78],["stick",78],["whenever",78],["french",77],["palmer",77],["rich",77],["slowly",77],["uppercross",77],["wind",77],["ball",76],["bit",76],["burst",76],["generally",76],["greatest",76],["order",76],["outside",76],["pity",76],["style",76],["blood",75],["boat",75],["book",75],["chair",75],["fair",75],["fly",75],["frightened",75],["harville",75],["knowing",75],["later",75],["leaving",75],["nearer",75],["arm",74],["aunt",74],["couldn",74],["henrietta",74],["middle",74],["river",74],["sweet",74],["circumstance",73],["dreadful",73],["happen",73],["kellynch",73],["margery",73],["nose",73],["opportunity",73],["otherwise",73],["passage",73],["pause",73],["president",73],["safe",73],["sensible",73],["shop",73],["slow",73],["spent",73],["started",73],["warm",73],["altogether",72],["car",72],["decided",72],["delightful",72],["excited",72],["influence",72],["occasion",72],["pass",72],["promise",72],["speech",72],["spirit",72],["surprised",72],["tea",72],["become",71],["calling",71],["dancing",71],["forget",71],["grass",71],["highly",71],["justice",71],["liked",71],["marquis",71],["observed",71],["running",71],["slight",71],["understanding",71],["yesterday",71],["benwick",70],["clay",70],["expect",70],["invitation",70],["move",70],["moved",70],["ordinary",70],["resolution",70],["secretary",70],["servants",70],["ship",70],["smiled",70],["third",70],["thus",70],["write",70],["england",69],["fish",69],["hall",69],["isabella",69],["listen",69],["staring",69],["angry",68],["confidence",68],["eager",68],["effect",68],["future",68],["guess",68],["lion",68],["match",68],["prince",68],["scarcely",68],["stone",68],["yours",68],["actually",67],["age",67],["crossed",67],["finding",67],["lyme",67],["mentioned",67],["occurred",67],["pool",67],["send",67],["summer",67],["admiration",66],["forgotten",66],["friendship",66],["master",66],["mistaken",66],["praise",66],["regret",66],["shut",66],["start",66],["twice",66],["anybody",65],["ashamed",65],["cheerful",65],["curious",65],["distress",65],["dress",65],["favourite",65],["finish",65],["follow",65],["join",65],["judge",65],["ma",65],["moments",65],["note",65],["quick",65],["remembered",65],["sad",65],["wrote",65],["yellow",65],["besides",64],["clever",64],["complete",64],["countenance",64],["girls",64],["miles",64],["pale",64],["purpose",64],["delight",63],["event",63],["explain",63],["information",63],["nice",63],["persuaded",63],["rain",63],["telling",63],["amiable",62],["considerable",62],["enjoyment",62],["forced",62],["listened",62],["modern",62],["piece",62],["promised",62],["service",62],["seven",62],["silver",62],["turtle",62],["wishes",62],["aware",61],["cause",61],["clothes",61],["cole",61],["died",61],["expression",61],["joined",61],["joy",61],["makes",61],["mock",61],["picture",61],["pray",61],["presence",61],["pride",61],["private",61],["reply",61],["resolved",61],["save",61],["smallest",61],["straight",61],["trust",61],["weeks",61],["arms",60],["cloud",60],["direction",60],["disposed",60],["duty",60],["flying",60],["foot",60],["fox",60],["james",60],["otter",60],["path",60],["prevent",60],["produced",60],["simply",60],["tears",60],["thrown",60],["act",59],["arrival",59],["devil",59],["distant",59],["dropped",59],["due",59],["escape",59],["goddard",59],["grow",59],["history",59],["judgment",59],["land",59],["offer",59],["policeman",59],["vain",59],["watch",59],["agreed",58],["astonishment",58],["charming",58],["croft",58],["dance",58],["decide",58],["edge",58],["exclaimed",58],["hatter",58],["isn",58],["opening",58],["parties",58],["shape",58],["shook",58],["unhappy",58],["whale",58],["writing",58],["attempt",57],["coat",57],["completely",57],["die",57],["during",57],["gratitude",57],["grave",57],["journey",57],["leaves",57],["neck",57],["noise",57],["pounds",57],["proof",57],["rate",57],["servant",57],["swords",57],["absolutely",56],["begun",56],["box",56],["command",56],["doors",56],["empty",56],["faces",56],["flowers",56],["laughter",56],["loss",56],["presently",56],["queer",56],["quietly",56],["snow",56],["spring",56],["terrible",56],["abruptly",55],["arrived",55],["beg",55],["elegant",55],["evidently",55],["finished",55],["fit",55],["following",55],["fresh",55],["glance",55],["grown",55],["gryphon",55],["higher",55],["hole",55],["importance",55],["killed",55],["pocket",55],["pointed",55],["share",55],["sprang",55],["streets",55],["village",55],["war",55],["youth",55],["colour",54],["concern",54],["eagerly",54],["finger",54],["impression",54],["inside",54],["kill",54],["pay",54],["rooms",54],["seriously",54],["strength",54],["suffered",54],["thinks",54],["unless",54],["anxiety",53],["card",53],["disposition",53],["express",53],["fully",53],["hurried",53],["iron",53],["misery",53],["nightingale",53],["norland",53],["respectable",53],["several",53],["somebody",53],["wanting",53],["worst",53],["blacky",52],["boulnois",52],["cat",52],["dream",52],["exceedingly",52],["fanny",52],["field",52],["humour",52],["lately",52],["lives",52],["margaret",52],["passing",52],["wine",52],["campbell",51],["clock",51],["confess",51],["dreamed",51],["ease",51],["hopes",51],["huge",51],["indifference",51],["lifted",51],["paid",51],["proved",51],["spot",51],["suffering",51],["suspicion",51],["taylor",51],["affair",50],["avoid",50],["below",50],["cousin",50],["ending",50],["enemy",50],["goes",50],["hers",50],["inclination",50],["larger",50],["mention",50],["opposite",50],["placed",50],["shadow",50],["shoulder",50],["shouted",50],["sigh",50],["st",50],["staying",50],["value",50],["welcome",50],["advice",49],["agitation",49],["baby",49],["bank",49],["broad",49],["conviction",49],["depend",49],["difficulties",49],["doesn",49],["donwell",49],["emperor",49],["flung",49],["hint",49],["houses",49],["loud",49],["muscari",49],["naturally",49],["nonsense",49],["peace",49],["possibly",49],["sing",49],["song",49],["steady",49],["wasn",49],["alarm",48],["amusement",48],["assured",48],["attentions",48],["consciousness",48],["delay",48],["disappointed",48],["indifferent",48],["latter",48],["marrying",48],["melancholy",48],["midnight",48],["mile",48],["pleasing",48],["poet",48],["remain",48],["required",48],["ring",48],["rising",48],["sides",48],["sunset",48],["tailor",48],["thoroughly",48],["windows",48],["anyone",47],["attached",47],["disappointment",47],["habit",47],["hot",47],["immediate",47],["interrupted",47],["learn",47],["lovely",47],["observe",47],["pardon",47],["post",47],["reach",47],["reading",47],["reasonable",47],["safely",47],["showed",47],["single",47],["terms",47],["threw",47],["touch",47],["waited",47],["wishing",47],["wore",47],["alive",46],["berries",46],["bringing",46],["closed",46],["concerned",46],["crown",46],["drawn",46],["explanation",46],["increased",46],["jumped",46],["march",46],["named",46],["notion",46],["number",46],["obliging",46],["painful",46],["proud",46],["receive",46],["scheme",46],["school",46],["stranger",46],["thirty",46],["uncle",46],["unfortunate",46],["watching",46],["absence",45],["books",45],["consideration",45],["dangerous",45],["dixon",45],["fat",45],["hills",45],["imagined",45],["inquiry",45],["neighbourhood",45],["papa",45],["quarter",45],["relief",45],["returning",45],["sharp",45],["shot",45],["shoulders",45],["warmth",45],["accept",44],["anarchist",44],["blind",44],["brahmin",44],["claims",44],["compliment",44],["couple",44],["daughters",44],["declared",44],["dressed",44],["ear",44],["elegance",44],["expectation",44],["fancied",44],["formed",44],["ideas",44],["invited",44],["project",44],["quickly",44],["recovered",44],["silly",44],["stairs",44],["watched",44],["wise",44],["civil",43],["confusion",43],["david",43],["desire",43],["drink",43],["evident",43],["folly",43],["force",43],["hurt",43],["intimacy",43],["laid",43],["necessity",43],["office",43],["period",43],["pulled",43],["rank",43],["reflection",43],["sand",43],["scene",43],["sick",43],["size",43],["spectacles",43],["surely",43],["suspect",43],["thick",43],["yards",43],["address",42],["anger",42],["bent",42],["considering",42],["declare",42],["duchess",42],["filled",42],["finally",42],["fool",42],["friendly",42],["frustrated",42],["hastily",42],["lot",42],["nay",42],["observation",42],["places",42],["sammy",42],["solid",42],["stared",42],["tail",42],["tiny",42],["ways",42],["anywhere",41],["asking",41],["busy",41],["circle",41],["civility",41],["constant",41],["credit",41],["crowd",41],["eight",41],["eldest",41],["expressed",41],["fault",41],["feared",41],["fir",41],["france",41],["gentle",41],["hate",41],["length",41],["loose",41],["lose",41],["lying",41],["musgroves",41],["opinions",41],["particulars",41],["property",41],["questions",41],["severe",41],["sharply",41],["shepherd",41],["shock",41],["sleep",41],["soft",41],["spend",41],["stronger",41],["swung",41],["throw",41],["tiger",41],["tower",41],["vanity",41],["agree",40],["altered",40],["assistance",40],["blow",40],["calm",40],["carefully",40],["conscious",40],["cousins",40],["deny",40],["dormouse",40],["dull",40],["earnest",40],["elephant",40],["ended",40],["entrance",40],["fairy",40],["foolish",40],["fortnight",40],["gingerbread",40],["golden",40],["horrible",40],["intelligence",40],["liberty",40],["lines",40],["lit",40],["lower",40],["matters",40],["month",40],["pail",40],["prepared",40],["resumed",40],["shew",40],["simplicity",40],["step",40],["stepped",40],["steps",40],["suffer",40],["useful",40],["warmly",40],["winter",40],["wouldn",40],["accident",39],["astonished",39],["awful",39],["billy",39],["born",39],["bread",39],["brook",39],["carry",39],["charge",39],["christmas",39],["compassion",39],["crime",39],["cry",39],["dog",39],["draw",39],["emotion",39],["explained",39],["fears",39],["gesture",39],["gravely",39],["heads",39],["impatient",39],["income",39],["instrument",39],["leaning",39],["michael",39],["mountain",39],["ourselves",39],["personal",39],["position",39],["puzzled",39],["quarrel",39],["rational",39],["settle",39],["somewhere",39],["sooner",39],["weak",39],["william",39],["admitted",38],["beside",38],["capable",38],["chief",38],["composure",38],["cruel",38],["daily",38],["darkness",38],["de",38],["dine",38],["dislike",38],["drive",38],["earnestly",38],["existence",38],["floor",38],["hayter",38],["innocent",38],["intended",38],["introduced",38],["lips",38],["objection",38],["parted",38],["patience",38],["properly",38],["pull",38],["raised",38],["saved",38],["space",38],["steadily",38],["steele",38],["support",38],["thin",38],["throat",38],["violent",38],["wicked",38],["wondering",38],["affectionate",37],["attended",37],["chin",37],["consent",37],["cool",37],["encouragement",37],["enormous",37],["forgive",37],["gay",37],["gogol",37],["grateful",37],["greatly",37],["hung",37],["instance",37],["lane",37],["machine",37],["maid",37],["noticed",37],["occupied",37],["papers",37],["parlour",37],["picked",37],["politeness",37],["possibility",37],["putting",37],["recollect",37],["seconds",37],["smart",37],["spread",37],["startled",37],["suit",37],["surprize",37],["tenderness",37],["treated",37],["trout",37],["truly",37],["views",37],["wallis",37],["woods",37],["wretched",37],["admired",36],["approbation",36],["attend",36],["attending",36],["authority",36],["breaking",36],["coloured",36],["dashwoods",36],["described",36],["desirable",36],["duel",36],["education",36],["enscombe",36],["exertion",36],["fanshaw",36],["features",36],["flower",36],["forth",36],["further",36],["game",36],["grove",36],["happily",36],["hare",36],["highest",36],["interested",36],["keeping",36],["kindly",36],["lean",36],["material",36],["persons",36],["pretend",36],["profession",36],["refuse",36],["rolled",36],["science",36],["succeeded",36],["taught",36],["unknown",36],["utmost",36],["venture",36],["wholly",36],["admire",35],["assist",35],["atheist",35],["belong",35],["bottle",35],["breath",35],["comparison",35],["cook",35],["covered",35],["deserve",35],["drove",35],["estate",35],["faith",35],["fingers",35],["forgot",35],["gate",35],["grounds",35],["horror",35],["lamp",35],["legs",35],["neighbours",35],["offered",35],["passion",35],["powerful",35],["proceeded",35],["receiving",35],["recollection",35],["scientific",35],["slightly",35],["solicitude",35],["steel",35],["sufficient",35],["takes",35],["acknowledge",34],["acknowledged",34],["admit",34],["alligator",34],["amused",34],["bottom",34],["boys",34],["carrying",34],["choice",34],["comprehend",34],["connected",34],["detective",34],["dining",34],["doubtful",34],["duke",34],["eagerness",34],["ears",34],["enter",34],["haired",34],["inn",34],["marked",34],["message",34],["peculiar",34],["playing",34],["regular",34],["removed",34],["secure",34],["sending",34],["sign",34],["station",34],["success",34],["teeth",34],["tender",34],["touched",34],["trick",34],["wants",34],["afford",33],["anarchists",33],["arranged",33],["begged",33],["bowed",33],["castle",33],["companions",33],["comrade",33],["contrary",33],["courage",33],["delicacy",33],["enjoy",33],["epaminondas",33],["falling",33],["fields",33],["flew",33],["food",33],["fortunate",33],["gardens",33],["gradually",33],["guessed",33],["gutenberg",33],["harm",33],["haven",33],["increase",33],["intimate",33],["judged",33],["key",33],["language",33],["likewise",33],["luck",33],["lucky",33],["mistress",33],["motive",33],["nerves",33],["persuade",33],["points",33],["quitted",33],["shade",33],["shining",33],["todhunter",33],["universe",33],["unpleasant",33],["violence",33],["working",33],["abbey",32],["absent",32],["apparently",32],["art",32],["asylum",32],["boots",32],["bow",32],["brain",32],["cheerfulness",32],["claim",32],["connexion",32],["dared",32],["dearest",32],["devonshire",32],["difficult",32],["dry",32],["extreme",32],["flat",32],["gloves",32],["hearted",32],["height",32],["henry",32],["lively",32],["memory",32],["merit",32],["miserable",32],["movement",32],["natured",32],["nurse",32],["ordered",32],["overcome",32],["probability",32],["prospect",32],["prove",32],["recommend",32],["religion",32],["remark",32],["sentiments",32],["setting",32],["sorrow",32],["spare",32],["surprized",32],["tale",32],["thief",32],["twelve",32],["undoubtedly",32],["witness",32],["worked",32],["add",31],["alike",31],["anxiously",31],["aye",31],["bird",31],["cab",31],["calmly",31],["chuse",31],["council",31],["description",31],["distinguished",31],["domestic",31],["eating",31],["energy",31],["escaped",31],["excitement",31],["faint",31],["fighting",31],["forty",31],["giant",31],["glasses",31],["hell",31],["honest",31],["improved",31],["inclined",31],["inferior",31],["island",31],["jolly",31],["lead",31],["leisure",31],["locked",31],["maple",31],["monstrous",31],["pendragon",31],["persuasion",31],["powers",31],["prevented",31],["purple",31],["rapidly",31],["remaining",31],["rise",31],["separate",31],["shaking",31],["shame",31],["shortly",31],["south",31],["sunlight",31],["terror",31],["tongue",31],["valley",31],["willing",31],["worthy",31],["advise",30],["arrangement",30],["borne",30],["chose",30],["colours",30],["communication",30],["connection",30],["consolation",30],["delaford",30],["dignity",30],["engage",30],["fashioned",30],["final",30],["heartily",30],["hopeless",30],["imagination",30],["impatience",30],["lawn",30],["major",30],["moral",30],["mystery",30],["nervous",30],["pair",30],["paused",30],["pressed",30],["probable",30],["rid",30],["safety",30],["shake",30],["sincere",30],["singing",30],["smooth",30],["sounds",30],["steeles",30],["stones",30],["tomorrow",30],["totally",30],["twilight",30],["unable",30],["vast",30],["voices",30],["whisper",30],["absurd",29],["action",29],["affected",29],["apology",29],["blessing",29],["buildings",29],["camden",29],["careful",29],["caution",29],["chatterer",29],["compared",29],["complexion",29],["compliments",29],["conscience",29],["cow",29],["delicate",29],["doubted",29],["enemies",29],["exquisite",29],["fifty",29],["funny",29],["hirsch",29],["illness",29],["intellectual",29],["leapt",29],["murder",29],["objects",29],["pasture",29],["perceived",29],["pink",29],["possession",29],["principal",29],["produce",29],["propriety",29],["relations",29],["roman",29],["seldom",29],["selfish",29],["seymour",29],["shewed",29],["social",29],["soldiers",29],["splendid",29],["struggle",29],["subjects",29],["sunk",29],["suspected",29],["tells",29],["unnecessary",29],["walls",29],["wherever",29],["accepted",28],["agony",28],["angel",28],["army",28],["birds",28],["blush",28],["bore",28],["built",28],["caterpillar",28],["ceased",28],["certainty",28],["chick",28],["comparatively",28],["creatures",28],["dalrymple",28],["decision",28],["deeply",28],["deserved",28],["differently",28],["dim",28],["driving",28],["ebook",28],["employment",28],["fashion",28],["fetch",28],["fix",28],["gained",28],["habits",28],["harrogate",28],["hermit",28],["inconvenience",28],["infinitely",28],["learnt",28],["midst",28],["mink",28],["mutual",28],["mysterious",28],["pace",28],["palace",28],["parting",28],["pianoforte",28],["plans",28],["played",28],["precious",28],["proceed",28],["proposed",28],["race",28],["removal",28],["seated",28],["sentence",28],["shoes",28],["strike",28],["suggested",28],["today",28],["uncomfortable",28],["ye",28],["advantages",27],["adventures",27],["affections",27],["bound",27],["brothers",27],["building",27],["bye",27],["calmness",27],["carriages",27],["champion",27],["choose",27],["chosen",27],["cleveland",27],["conceal",27],["conclusion",27],["crooked",27],["damned",27],["decidedly",27],["direct",27],["discovered",27],["employed",27],["engagements",27],["established",27],["excessively",27],["forehead",27],["frequently",27],["goodness",27],["grandfather",27],["happens",27],["humoured",27],["ignorance",27],["indignation",27],["jack",27],["leading",27],["lie",27],["names",27],["offence",27],["older",27],["orders",27],["perceive",27],["plenty",27],["readily",27],["refused",27],["regarded",27],["report",27],["reproach",27],["result",27],["rule",27],["rushed",27],["slipped",27],["smiles",27],["statue",27],["swear",27],["thursday",27],["tied",27],["tolerably",27],["trial",27],["usher",27],["whispered",27],["accent",26],["active",26],["addition",26],["aloud",26],["animal",26],["artist",26],["asleep",26],["ate",26],["becoming",26],["board",26],["campbells",26],["cap",26],["cards",26],["catching",26],["catholic",26],["clouds",26],["collected",26],["continual",26],["courtiers",26],["crow",26],["cure",26],["cutler",26],["describe",26],["destroy",26],["disagreeable",26],["driven",26],["embarrassment",26],["esteem",26],["exercise",26],["expense",26],["failed",26],["hadn",26],["hanging",26],["healthy",26],["helped",26],["hen",26],["hidden",26],["hood",26],["humble",26],["idle",26],["impatiently",26],["improvement",26],["informed",26],["inquired",26],["inquiries",26],["intention",26],["joke",26],["madam",26],["north",26],["occur",26],["ones",26],["original",26],["patient",26],["policemen",26],["raise",26],["risk",26],["row",26],["sang",26],["secured",26],["sensation",26],["sensations",26],["shaken",26],["shore",26],["sincerity",26],["softly",26],["star",26],["strict",26],["striking",26],["supper",26],["supposing",26],["united",26],["unusual",26],["valuable",26],["vane",26],["vanished",26],["wit",26],["wondered",26],["acting",25],["american",25],["argument",25],["assurance",25],["attentive",25],["attitude",25],["bag",25],["beast",25],["behaved",25],["centre",25],["clean",25],["confused",25],["convince",25],["decent",25],["dirty",25],["dread",25],["excepting",25],["expecting",25],["fail",25],["false",25],["families",25],["frog",25],["gun",25],["hedge",25],["hide",25],["hotel",25],["induced",25],["intercourse",25],["jay",25],["jump",25],["kidd",25],["knees",25],["level",25],["madeleine",25],["majesty",25],["milk",25],["motionless",25],["moustache",25],["niece",25],["observing",25],["offended",25],["partly",25],["plainly",25],["pointing",25],["principle",25],["ratcliffe",25],["remembrance",25],["reserve",25],["rude",25],["satisfy",25],["seeming",25],["shewn",25],["silently",25],["solitude",25],["sought",25],["special",25],["stage",25],["stare",25],["string",25],["stupid",25],["suggest",25],["superiority",25],["turns",25],["unlike",25],["unwilling",25],["visitors",25],["visits",25],["wedding",25],["amazement",24],["apparent",24],["balcony",24],["beat",24],["bill",24],["bless",24],["blessed",24],["branch",24],["cases",24],["charlotte",24],["charm",24],["christian",24],["clad",24],["cleared",24],["confined",24],["cray",24],["crofts",24],["desired",24],["disappeared",24],["distinction",24],["doubts",24],["effort",24],["encouraging",24],["exact",24],["exist",24],["fate",24],["favourable",24],["fishing",24],["fun",24],["german",24],["gives",24],["grace",24],["grief",24],["handed",24],["happier",24],["humanity",24],["independence",24],["meadows",24],["practical",24],["principles",24],["pure",24],["quit",24],["roared",24],["shocked",24],["singular",24],["solemn",24],["steep",24],["supply",24],["triumph",24],["trusted",24],["tuesday",24],["ventured",24],["visited",24],["west",24],["abroad",23],["acted",23],["addressed",23],["ancient",23],["announce",23],["anyhow",23],["approach",23],["arose",23],["attempted",23],["autumn",23],["bare",23],["belonged",23],["blade",23],["butter",23],["cell",23],["ceremony",23],["cigar",23],["composed",23],["concerns",23],["concert",23],["concluded",23],["condition",23],["deceived",23],["depended",23],["discourse",23],["divided",23],["dressing",23],["drop",23],["elbow",23],["endeavour",23],["entering",23],["events",23],["everyone",23],["evidence",23],["experience",23],["farm",23],["felicity",23],["frederick",23],["gently",23],["happiest",23],["harp",23],["heavily",23],["hero",23],["hesitation",23],["highlander",23],["hints",23],["hitherto",23],["honourable",23],["indulgence",23],["learned",23],["likeness",23],["lover",23],["loves",23],["mamma",23],["measure",23],["missed",23],["nearest",23],["nights",23],["nodding",23],["notions",23],["paying",23],["proposal",23],["recommended",23],["remarkable",23],["remarked",23],["restless",23],["restored",23],["risen",23],["romantic",23],["scattered",23],["seek",23],["shocking",23],["silk",23],["someone",23],["sounded",23],["spared",23],["strongly",23],["supported",23],["swept",23],["thanks",23],["thou",23],["trembling",23],["unnatural",23],["upper",23],["various",23],["wealth",23],["wide",23],["abrupt",22],["advanced",22],["afternoon",22],["alteration",22],["appeal",22],["awkward",22],["beds",22],["bench",22],["burning",22],["cared",22],["careless",22],["contrast",22],["courier",22],["crying",22],["declined",22],["dependence",22],["design",22],["desperate",22],["earlier",22],["elsa",22],["eltons",22],["facts",22],["fierce",22],["figures",22],["frightful",22],["furniture",22],["glow",22],["heavens",22],["host",22],["housekeeper",22],["ignorant",22],["increasing",22],["jealous",22],["jury",22],["kick",22],["knife",22],["leg",22],["lights",22],["magistrate",22],["mass",22],["merits",22],["momentary",22],["motor",22],["narrow",22],["neat",22],["nine",22],["nodded",22],["official",22],["opposition",22],["parade",22],["pleasantly",22],["positive",22],["precisely",22],["pursued",22],["related",22],["remarkably",22],["rendered",22],["request",22],["rights",22],["rough",22],["sadly",22],["season",22],["shouting",22],["sink",22],["smoke",22],["stir",22],["study",22],["suspense",22],["syllable",22],["todd",22],["tolerable",22],["virtue",22],["vulgar",22],["wear",22],["weary",22],["wet",22],["wilkinson",22],["wooden",22],["worms",22],["worn",22],["younger",22],["actual",21],["addressing",21],["affliction",21],["apples",21],["bigger",21],["brilliant",21],["buttons",21],["cage",21],["century",21],["charade",21],["cherry",21],["chiefly",21],["class",21],["clearly",21],["comfortably",21],["convey",21],["conveyed",21],["crash",21],["cruelty",21],["danced",21],["dawn",21],["despair",21],["discovery",21],["dreadfully",21],["east",21],["endure",21],["essential",21],["eyebrows",21],["fancying",21],["faster",21],["feels",21],["flame",21],["forgiven",21],["fought",21],["gaiety",21],["grand",21],["gravity",21],["guests",21],["harmless",21],["hungry",21],["ireland",21],["lock",21],["longed",21],["lucifer",21],["manage",21],["managed",21],["mark",21],["mixed",21],["moonlight",21],["moreover",21],["mountains",21],["musical",21],["naked",21],["nephew",21],["occasionally",21],["pains",21],["paris",21],["perfection",21],["performance",21],["permitted",21],["peter",21],["pick",21],["positively",21],["pot",21],["preference",21],["presented",21],["progress",21],["rage",21],["remarks",21],["renard",21],["rock",21],["roll",21],["sacrifice",21],["savage",21],["screamed",21],["scruple",21],["sentiment",21],["sincerely",21],["soldier",21],["stories",21],["strongest",21],["sufficiently",21],["suited",21],["thoughtfully",21],["throwing",21],["thrust",21],["tricks",21],["uneasiness",21],["unjust",21],["vague",21],["visitor",21],["weapon",21],["wildly",21],["wound",21],["alarmed",20],["anarchy",20],["angle",20],["animation",20],["aside",20],["attack",20],["banker",20],["basket",20],["battle",20],["beloved",20],["betrayed",20],["birth",20],["bitter",20],["bred",20],["bushes",20],["butler",20],["cares",20],["cloak",20],["collection",20],["concealed",20],["contempt",20],["continually",20],["continue",20],["continuing",20],["curse",20],["daylight",20],["drinking",20],["dying",20],["effects",20],["encouraged",20],["everywhere",20],["fairly",20],["fearful",20],["flash",20],["foreign",20],["fortitude",20],["frequent",20],["fright",20],["frock",20],["furious",20],["gratified",20],["guard",20],["hawkins",20],["hearts",20],["hence",20],["hiding",20],["holding",20],["intentions",20],["interval",20],["introduce",20],["introduction",20],["involved",20],["judging",20],["knocked",20],["lazy",20],["leap",20],["literally",20],["lonely",20],["mammy",20],["mighty",20],["mud",20],["needed",20],["offering",20],["parts",20],["patch",20],["phrase",20],["pieces",20],["pleasures",20],["poetry",20],["politely",20],["provided",20],["railway",20],["rapidity",20],["realized",20],["relation",20],["resentment",20],["rigid",20],["rome",20],["secrecy",20],["sees",20],["sensibility",20],["sighed",20],["softened",20],["specially",20],["speed",20],["supernatural",20],["thorough",20],["ugly",20],["unexpected",20],["unfortunately",20],["useless",20],["vaguely",20],["weight",20],["actions",19],["actor",19],["advancing",19],["affairs",19],["agitated",19],["although",19],["animals",19],["animated",19],["announced",19],["appears",19],["arrangements",19],["atmosphere",19],["ay",19],["bell",19],["beneath",19],["bought",19],["cake",19],["cart",19],["cease",19],["chamber",19],["cheeks",19],["coin",19],["consequently",19],["constantly",19],["destroyed",19],["discover",19],["distressed",19],["divine",19],["editor",19],["firm",19],["forming",19],["gates",19],["group",19],["hedges",19],["helpless",19],["hit",19],["hoping",19],["improve",19],["independent",19],["invite",19],["lantern",19],["lighted",19],["likes",19],["lunatic",19],["mankind",19],["method",19],["middletons",19],["minded",19],["mood",19],["newspapers",19],["obviously",19],["openly",19],["patiently",19],["philip",19],["portrait",19],["prefer",19],["preferred",19],["presume",19],["previous",19],["putnam",19],["relieved",19],["remains",19],["repeat",19],["resemblance",19],["reserved",19],["roar",19],["rush",19],["salt",19],["scream",19],["seats",19],["seized",19],["selfishness",19],["senses",19],["sex",19],["shown",19],["smaller",19],["soup",19],["states",19],["strode",19],["stuck",19],["successful",19],["suspicions",19],["thieves",19],["thy",19],["tie",19],["tortoise",19],["type",19],["unaccountable",19],["uncertain",19],["uneasy",19],["usually",19],["utterly",19],["variety",19],["violently",19],["waste",19],["wearing",19],["widow",19],["yard",19],["accepting",18],["afforded",18],["allenham",18],["attach",18],["balloon",18],["beasts",18],["belief",18],["believing",18],["blame",18],["branches",18],["brief",18],["brow",18],["bullet",18],["buy",18],["censure",18],["cheerfully",18],["civilities",18],["club",18],["communicated",18],["coolly",18],["criminal",18],["denied",18],["discussion",18],["dome",18],["ebooks",18],["employ",18],["enjoyed",18],["entire",18],["expressions",18],["extent",18],["faded",18],["faults",18],["fence",18],["fled",18],["foundation",18],["fourth",18],["fruit",18],["gallantry",18],["handle",18],["harvilles",18],["heir",18],["hesitated",18],["imprudence",18],["inevitable",18],["insisted",18],["interference",18],["italian",18],["keeper",18],["leaned",18],["liberal",18],["lodgings",18],["mental",18],["military",18],["moderate",18],["modest",18],["mortification",18],["november",18],["officer",18],["ours",18],["oxford",18],["passionate",18],["pistol",18],["plants",18],["poison",18],["press",18],["previously",18],["puppy",18],["pursuit",18],["pushed",18],["rapid",18],["reconciled",18],["resist",18],["ridiculous",18],["roof",18],["separation",18],["sicily",18],["similar",18],["sons",18],["stirred",18],["stolen",18],["submitted",18],["swiftly",18],["symbol",18],["tempered",18],["temple",18],["total",18],["trap",18],["tune",18],["upright",18],["urged",18],["waving",18],["weymouth",18],["wig",18],["wings",18],["abilities",17],["accommodation",17],["according",17],["ahead",17],["alas",17],["angrily",17],["appearing",17],["apple",17],["approached",17],["approve",17],["arthur",17],["assisted",17],["awake",17],["belonging",17],["belongs",17],["berkeley",17],["bitterly",17],["blank",17],["brows",17],["bruno",17],["buried",17],["camel",17],["cats",17],["chamberlain",17],["check",17],["climb",17],["coast",17],["coles",17],["comforts",17],["commonly",17],["complain",17],["concealment",17],["connexions",17],["convenience",17],["copy",17],["costume",17],["crimson",17],["declaration",17],["deeper",17],["distinct",17],["dreary",17],["elsewhere",17],["entreat",17],["error",17],["establishment",17],["evils",17],["examination",17],["examined",17],["example",17],["exciting",17],["fantastic",17],["february",17],["fill",17],["flow",17],["footman",17],["formerly",17],["fortunately",17],["gown",17],["gravel",17],["ha",17],["hated",17],["hats",17],["hid",17],["holy",17],["injured",17],["insane",17],["intelligible",17],["intervals",17],["landscape",17],["lessons",17],["madness",17],["magic",17],["main",17],["mama",17],["mask",17],["mill",17],["morton",17],["navy",17],["newspaper",17],["nigger",17],["noble",17],["occasions",17],["officers",17],["orchard",17],["parish",17],["partial",17],["partiality",17],["pattern",17],["paul",17],["peculiarly",17],["permit",17],["philosophy",17],["polite",17],["preparation",17],["prosperous",17],["protest",17],["pursuing",17],["quayle",17],["reasons",17],["recommendation",17],["recover",17],["reddy",17],["relative",17],["renewed",17],["residence",17],["revolution",17],["ride",17],["rope",17],["royal",17],["ruin",17],["sane",17],["sank",17],["scarf",17],["schemes",17],["seeking",17],["shone",17],["showing",17],["shrill",17],["sinking",17],["solitary",17],["source",17],["stole",17],["strolled",17],["submit",17],["sugar",17],["sympathy",17],["teach",17],["theatre",17],["theirs",17],["thoughtful",17],["trace",17],["troublesome",17],["twisted",17],["vicarage",17],["waistcoat",17],["worship",17],["absolute",16],["additional",16],["advance",16],["alter",16],["arise",16],["artificial",16],["assurances",16],["attempts",16],["attraction",16],["avoided",16],["beach",16],["beau",16],["beer",16],["benefit",16],["bewildered",16],["bloom",16],["british",16],["bursting",16],["bustle",16],["calculated",16],["cane",16],["carstairs",16],["cast",16],["central",16],["chaise",16],["chase",16],["cheek",16],["chimney",16],["christ",16],["climbed",16],["combe",16],["comic",16],["complaint",16],["conceive",16],["counsel",16],["county",16],["crab",16],["crept",16],["dagger",16],["demanded",16],["distinctly",16],["donkey",16],["drunk",16],["durand",16],["duties",16],["eccentric",16],["engaging",16],["europe",16],["examine",16],["exeter",16],["ezza",16],["fever",16],["ford",16],["gain",16],["george",16],["glory",16],["grieved",16],["guided",16],["harder",16],["harley",16],["hollow",16],["hoppity",16],["hurrying",16],["hutton",16],["impulse",16],["incredible",16],["indescribable",16],["instinct",16],["justified",16],["justify",16],["kings",16],["leant",16],["legal",16],["legend",16],["louder",16],["lunch",16],["merry",16],["mild",16],["misfortune",16],["neglect",16],["outer",16],["owed",16],["painted",16],["paw",16],["pencil",16],["philosopher",16],["pictures",16],["practice",16],["prayer",16],["professed",16],["recovering",16],["recovery",16],["reflect",16],["reflections",16],["regrets",16],["rejoiced",16],["remembering",16],["reminded",16],["remove",16],["repeating",16],["resolve",16],["respects",16],["reward",16],["rocks",16],["roots",16],["sanguine",16],["satisfactory",16],["series",16],["shewing",16],["shouldn",16],["smoking",16],["solemnity",16],["speaks",16],["startling",16],["stopt",16],["stout",16],["strangers",16],["sweetness",16],["tear",16],["temptation",16],["thanked",16],["traveller",16],["travelling",16],["trifle",16],["trousers",16],["uniform",16],["unreasonable",16],["valued",16],["visiting",16],["weakness",16],["weapons",16],["yacht",16],["yourselves",16],["accomplished",15],["accounts",15],["alleged",15],["amongst",15],["amuse",15],["apologies",15],["applied",15],["approaching",15],["assent",15],["assented",15],["backward",15],["bald",15],["bar",15],["beaming",15],["bestow",15],["bomb",15],["breeze",15],["bride",15],["brigand",15],["cathedral",15],["caw",15],["champagne",15],["christians",15],["churchills",15],["coach",15],["coffee",15],["coldness",15],["collar",15],["commonplace",15],["contained",15],["conventional",15],["cordiality",15],["corn",15],["corners",15],["crack",15],["crowded",15],["dagda",15],["defend",15],["deficient",15],["delivered",15],["devils",15],["devoted",15],["dignified",15],["dined",15],["directed",15],["directions",15],["doctors",15],["doubtfully",15],["earnestness",15],["easier",15],["endeavoured",15],["endeavouring",15],["ends",15],["entreaties",15],["exclamation",15],["exert",15],["exposed",15],["expressing",15],["famous",15],["fellows",15],["firmly",15],["fitted",15],["flaming",15],["flattered",15],["genuine",15],["gloomy",15],["grimly",15],["grin",15],["guide",15],["headed",15],["honoured",15],["hunting",15],["inner",15],["inquire",15],["insensible",15],["intelligent",15],["inviting",15],["irrational",15],["january",15],["jealousy",15],["judgement",15],["knee",15],["lasted",15],["lessen",15],["lifting",15],["liking",15],["list",15],["lodge",15],["macnab",15],["meanwhile",15],["mercy",15],["monkey",15],["motives",15],["necessarily",15],["neighbour",15],["nightmare",15],["oppose",15],["partner",15],["philistine",15],["pond",15],["popular",15],["preparing",15],["prevailed",15],["prisoner",15],["proprietor",15],["prospects",15],["punishment",15],["quitting",15],["raising",15],["removing",15],["require",15],["retired",15],["revolver",15],["romance",15],["roused",15],["rows",15],["screaming",15],["scruples",15],["settling",15],["shaped",15],["smashed",15],["snatched",15],["solemnly",15],["stepping",15],["sticks",15],["stopping",15],["stretched",15],["stuff",15],["succeeding",15],["sufferings",15],["suggestion",15],["tables",15],["talks",15],["tempted",15],["treat",15],["trifling",15],["tumbled",15],["unwell",15],["unworthy",15],["walks",15],["western",15],["whiskers",15],["whoever",15],["youngest",15],["zelia",15],["accordingly",14],["acorn",14],["amid",14],["amusing",14],["appetite",14],["application",14],["apt",14],["arrive",14],["astonishing",14],["bid",14],["blew",14],["blushed",14],["bulk",14],["cautious",14],["ceiling",14],["charity",14],["chauffeur",14],["claude",14],["coarse",14],["cobb",14],["commission",14],["compare",14],["concealing",14],["confirmed",14],["consulted",14],["contented",14],["count",14],["crawled",14],["created",14],["curve",14],["cutting",14],["depends",14],["determine",14],["diamond",14],["dinah",14],["discretion",14],["disengaged",14],["distinguish",14],["dubosc",14],["elaborate",14],["enquiries",14],["entertaining",14],["errand",14],["examining",14],["exception",14],["excite",14],["excused",14],["exertions",14],["exmoor",14],["faintly",14],["familiar",14],["fashionable",14],["fatigue",14],["female",14],["fiery",14],["finest",14],["flatter",14],["follows",14],["forbearance",14],["formal",14],["freedom",14],["furiously",14],["fury",14],["gaze",14],["generous",14],["gentleness",14],["guilt",14],["guilty",14],["haste",14],["heels",14],["hereafter",14],["holes",14],["hush",14],["implied",14],["insulted",14],["intellect",14],["irregular",14],["kingdom",14],["kitchen",14],["knock",14],["lake",14],["lies",14],["limbs",14],["losing",14],["ludgate",14],["mentioning",14],["million",14],["mist",14],["mixture",14],["morbid",14],["observations",14],["occasional",14],["otto",14],["page",14],["parents",14],["pavement",14],["perpetually",14],["perplexity",14],["physical",14],["pig",14],["pigeon",14],["poetical",14],["policy",14],["preserved",14],["pretence",14],["print",14],["promising",14],["prudence",14],["prudent",14],["pulling",14],["pursuits",14],["rang",14],["readiness",14],["reasonably",14],["recent",14],["recollected",14],["repeatedly",14],["respectability",14],["riddle",14],["ridge",14],["rollaround",14],["rolling",14],["ropes",14],["saturday",14],["shiny",14],["shout",14],["situations",14],["skin",14],["snapped",14],["sore",14],["staid",14],["statement",14],["strictly",14],["suckling",14],["supplied",14],["surrounded",14],["swallowed",14],["talents",14],["test",14],["thankful",14],["thousands",14],["tight",14],["tis",14],["tonight",14],["tore",14],["toward",14],["travelled",14],["treatment",14],["trivial",14],["twelvemonth",14],["twinkling",14],["uncommon",14],["uncommonly",14],["unconscious",14],["underneath",14],["unfit",14],["upset",14],["urge",14],["using",14],["volume",14],["acceptable",13],["accidental",13],["accidentally",13],["america",13],["announcing",13],["appointment",13],["approved",13],["aren",13],["article",13],["artistic",13],["assertion",13],["beautifully",13],["begins",13],["behave",13],["brass",13],["brutal",13],["bush",13],["celebrated",13],["chairs",13],["characters",13],["checked",13],["clerical",13],["closer",13],["clown",13],["collect",13],["commanded",13],["communicate",13],["conclude",13],["congratulate",13],["conjecture",13],["constancy",13],["containing",13],["contrived",13],["convenient",13],["crazy",13],["cumberland",13],["curate",13],["date",13],["declining",13],["denying",13],["desirous",13],["desperately",13],["detail",13],["disgust",13],["distressing",13],["distrust",13],["disturbed",13],["dodo",13],["dogs",13],["doorway",13],["dragged",13],["ducroix",13],["eaten",13],["elder",13],["elderly",13],["embarrassed",13],["eyed",13],["fairies",13],["falconroy",13],["fanciful",13],["fiercely",13],["flesh",13],["forgetting",13],["forms",13],["gallant",13],["gathering",13],["gazed",13],["generosity",13],["genius",13],["glancing",13],["glaring",13],["glimpse",13],["gloom",13],["glowing",13],["grandmama",13],["grant",13],["hart",13],["hatred",13],["hearty",13],["heat",13],["holiday",13],["horizon",13],["hospitality",13],["impertinent",13],["imprudent",13],["inch",13],["including",13],["individual",13],["injustice",13],["interruption",13],["invisible",13],["jacket",13],["larkins",13],["lasting",13],["lawyer",13],["leaping",13],["leather",13],["letting",13],["literary",13],["machinery",13],["maintained",13],["martins",13],["materially",13],["meetings",13],["minds",13],["mischief",13],["monster",13],["mortal",13],["motion",13],["mouths",13],["muttered",13],["nash",13],["nursery",13],["objections",13],["occupation",13],["offend",13],["offices",13],["opponent",13],["outward",13],["paradise",13],["paradox",13],["parsonage",13],["penance",13],["plough",13],["plunged",13],["plymouth",13],["pope",13],["priests",13],["procured",13],["professions",13],["propose",13],["pursuers",13],["quarrelled",13],["quicker",13],["recently",13],["reception",13],["recollecting",13],["regretted",13],["rejoice",13],["rent",13],["rescue",13],["resources",13],["restaurant",13],["richmond",13],["rival",13],["sacred",13],["saul",13],["scenes",13],["seeds",13],["sergeant",13],["seventeen",13],["shabby",13],["shan",13],["shapeless",13],["shoot",13],["shy",13],["sickly",13],["signs",13],["sixteen",13],["sofa",13],["sold",13],["speedily",13],["squirrel",13],["storm",13],["stream",13],["supreme",13],["suspecting",13],["swam",13],["swinging",13],["tap",13],["tempt",13],["tenant",13],["tete",13],["throne",13],["throughout",13],["thunder",13],["tin",13],["torture",13],["trade",13],["tranquillity",13],["troubles",13],["umbrella",13],["unaffected",13],["unkind",13],["unwelcome",13],["vexation",13],["vexed",13],["victoria",13],["wandering",13],["wee",13],["wilson",13],["witnessed",13],["writes",13],["accompanied",12],["adopt",12],["adventure",12],["advised",12],["affect",12],["alarming",12],["alliance",12],["amendment",12],["ample",12],["answering",12],["apart",12],["applause",12],["appointed",12],["armies",12],["assembled",12],["attempting",12],["baronet",12],["bells",12],["bert",12],["bestowed",12],["blades",12],["blessings",12],["blows",12],["brave",12],["build",12],["cafe",12],["calls",12],["capital",12],["capture",12],["carteret",12],["changing",12],["chased",12],["clearer",12],["clearness",12],["clerk",12],["cliff",12],["cloven",12],["committed",12],["compassionate",12],["confession",12],["constitution",12],["consult",12],["contradiction",12],["correct",12],["cost",12],["crabs",12],["crawling",12],["criminals",12],["crowned",12],["curved",12],["dearer",12],["deepest",12],["defence",12],["deliberately",12],["demands",12],["deserted",12],["desk",12],["details",12],["disgrace",12],["displeased",12],["double",12],["drank",12],["drowned",12],["dwell",12],["dynamite",12],["eighteen",12],["eligible",12],["emotions",12],["emphasis",12],["empire",12],["expenses",12],["extended",12],["fan",12],["fathers",12],["feature",12],["finds",12],["flattery",12],["fog",12],["founded",12],["frame",12],["frode",12],["gets",12],["gods",12],["graceful",12],["granted",12],["gratification",12],["gratifying",12],["hasty",12],["heroes",12],["hoarse",12],["hundreds",12],["husbands",12],["idiot",12],["impossibility",12],["included",12],["indignantly",12],["indisposition",12],["injury",12],["innocence",12],["instinctively",12],["insult",12],["intently",12],["invented",12],["invitations",12],["irish",12],["irresistible",12],["irritated",12],["islands",12],["jester",12],["leaf",12],["lesson",12],["lest",12],["liable",12],["liberality",12],["lined",12],["local",12],["loudly",12],["mansion",12],["medical",12],["mirth",12],["mix",12],["mob",12],["modesty",12],["monk",12],["mounted",12],["native",12],["nevertheless",12],["nineteen",12],["noises",12],["notes",12],["numbers",12],["oath",12],["oblige",12],["openness",12],["oppressed",12],["origin",12],["pack",12],["painfully",12],["panting",12],["patty",12],["pen",12],["pepper",12],["peril",12],["pilgrim",12],["pin",12],["pitch",12],["plant",12],["planted",12],["plate",12],["plucked",12],["polished",12],["poured",12],["prayers",12],["pressing",12],["prevail",12],["principally",12],["prize",12],["promote",12],["pronounced",12],["proportion",12],["prosperity",12],["protection",12],["qualities",12],["quarters",12],["ragged",12],["raptures",12],["rattling",12],["reflected",12],["relate",12],["release",12],["religious",12],["resolute",12],["reverse",12],["roads",12],["roaring",12],["rustic",12],["sailors",12],["saint",12],["sands",12],["sealed",12],["security",12],["sell",12],["sentences",12],["serpent",12],["serve",12],["services",12],["shawl",12],["sheep",12],["shoemaker",12],["sickness",12],["signify",12],["sin",12],["slighted",12],["slightest",12],["slope",12],["smell",12],["snail",12],["somersetshire",12],["songs",12],["spear",12],["spending",12],["split",12],["sprung",12],["spy",12],["stiff",12],["stillness",12],["stoop",12],["strip",12],["sum",12],["sunrise",12],["swim",12],["system",12],["talent",12],["tales",12],["tendency",12],["terribly",12],["thee",12],["thumb",12],["timidly",12],["tops",12],["torn",12],["track",12],["tradition",12],["treasure",12],["trunk",12],["tulip",12],["turf",12],["twinkle",12],["ultimate",12],["unfeeling",12],["ungrateful",12],["union",12],["unmistakable",12],["virgin",12],["voluntarily",12],["whistle",12],["wolf",12],["wretchedness",12],["acknowledging",11],["adjoining",11],["aid",11],["allowance",11],["amends",11],["amount",11],["angels",11],["answers",11],["apartment",11],["apartments",11],["appearances",11],["apprehension",11],["appropriate",11],["armagnac",11],["arriving",11],["attendance",11],["avenue",11],["baked",11],["balls",11],["band",11],["bathing",11],["beating",11],["betray",11],["bewildering",11],["boiling",11],["breathe",11],["bronze",11],["brunswick",11],["burglar",11],["burn",11],["cabman",11],["candles",11],["changes",11],["chat",11],["childish",11],["cigarette",11],["citizen",11],["clinging",11],["clumsy",11],["coats",11],["considerably",11],["continuance",11],["convict",11],["convincing",11],["coolness",11],["cover",11],["creation",11],["curiously",11],["curly",11],["damp",11],["dances",11],["dazed",11],["deadly",11],["decisive",11],["defy",11],["denial",11],["designs",11],["discipline",11],["disturb",11],["dreamy",11],["dried",11],["earliest",11],["ecstasy",11],["encourage",11],["engine",11],["envy",11],["eternal",11],["evenings",11],["eventually",11],["excellence",11],["excess",11],["excuses",11],["expectations",11],["exploring",11],["faced",11],["fame",11],["fancies",11],["feverish",11],["flames",11],["fleet",11],["fourteen",11],["frozen",11],["gardeners",11],["gathered",11],["gestures",11],["gipsies",11],["glittering",11],["governess",11],["government",11],["gratefully",11],["gray",11],["happening",11],["hateful",11],["hin",11],["honestly",11],["hunt",11],["hurriedly",11],["ii",11],["improving",11],["inconvenient",11],["indulge",11],["infernal",11],["insolence",11],["inspector",11],["irritation",11],["israel",11],["jar",11],["jew",11],["justly",11],["kicked",11],["labour",11],["ladyship",11],["laying",11],["learning",11],["literal",11],["lizard",11],["luckily",11],["luxury",11],["magna",11],["matrimony",11],["meadow",11],["mortified",11],["mostly",11],["movements",11],["murdered",11],["needless",11],["neglected",11],["nicely",11],["noisy",11],["obligation",11],["obvious",11],["occasioned",11],["occupy",11],["outline",11],["owe",11],["owl",11],["owner",11],["paralytic",11],["parcel",11],["parkinson",11],["peering",11],["perceiving",11],["perpetual",11],["persuading",11],["piano",11],["pine",11],["pipe",11],["ploughed",11],["pockets",11],["pooley",11],["pork",11],["possessed",11],["poverty",11],["praised",11],["privilege",11],["procure",11],["producing",11],["professional",11],["promises",11],["provide",11],["provoking",11],["purchase",11],["push",11],["puzzling",11],["quality",11],["quarrelling",11],["rare",11],["realised",11],["reality",11],["reconciliation",11],["regarding",11],["released",11],["repent",11],["repetition",11],["requires",11],["revealed",11],["ribbon",11],["root",11],["rules",11],["runs",11],["rushing",11],["saffron",11],["sailor",11],["sanity",11],["scarlet",11],["scotch",11],["scotland",11],["separated",11],["september",11],["shadows",11],["shapes",11],["shirley",11],["shriek",11],["sighing",11],["skill",11],["sly",11],["smoked",11],["snap",11],["sorts",11],["souls",11],["spirited",11],["splash",11],["spoiled",11],["staff",11],["steadiness",11],["stock",11],["stretch",11],["stroke",11],["struggling",11],["stunned",11],["suitable",11],["superstition",11],["sussex",11],["sweep",11],["symptoms",11],["theory",11],["thirteen",11],["thither",11],["tilted",11],["tossed",11],["tragic",11],["travel",11],["troubled",11],["trundle",11],["unequal",11],["unhappiness",11],["upward",11],["urgent",11],["utter",11],["uttered",11],["vacant",11],["verses",11],["vii",11],["violet",11],["virtues",11],["waking",11],["warmest",11],["watering",11],["westons",11],["whispering",11],["whither",11],["winthrop",11],["wives",11],["woke",11],["works",11],["worldly",11],["wrapped",11],["zeal",11],["acquit",10],["adopted",10],["advisable",10],["ages",10],["allowing",10],["amiss",10],["angles",10],["anticipated",10],["armed",10],["arrest",10],["attendant",10],["avoiding",10],["awakened",10],["awkwardness",10],["backwards",10],["barn",10],["barouche",10],["becomes",10],["behold",10],["beings",10],["benevolence",10],["bewilderment",10],["biggest",10],["blinked",10],["blunder",10],["bodies",10],["bodily",10],["bold",10],["bond",10],["brandy",10],["breathing",10],["breeding",10],["brigands",10],["brun",10],["camille",10],["carpet",10],["cells",10],["challenge",10],["charms",10],["cheap",10],["china",10],["chorus",10],["christianity",10],["cigars",10],["clearing",10],["clergyman",10],["closing",10],["colourless",10],["combination",10],["commendation",10],["complaints",10],["comrades",10],["confound",10],["connect",10],["consented",10],["contradicted",10],["control",10],["corridor",10],["coward",10],["crickets",10],["cries",10],["custom",10],["dalroy",10],["daring",10],["darker",10],["dears",10],["deceive",10],["defer",10],["degrees",10],["departure",10],["desert",10],["deserving",10],["despise",10],["destiny",10],["detained",10],["determination",10],["disinterested",10],["dozen",10],["dragon",10],["dreaming",10],["eagle",10],["eh",10],["election",10],["em",10],["encounter",10],["endless",10],["endured",10],["enquiry",10],["enthusiasm",10],["entreated",10],["envelope",10],["etc",10],["excessive",10],["exchange",10],["explains",10],["explosion",10],["exultation",10],["feather",10],["fifteen",10],["filling",10],["finn",10],["flattering",10],["folded",10],["footprint",10],["foremost",10],["foreseen",10],["formidable",10],["frantic",10],["frost",10],["fur",10],["furnished",10],["gabriel",10],["gazing",10],["gigantic",10],["gladly",10],["glorious",10],["gottlieb",10],["gracious",10],["grandeur",10],["grandmother",10],["greasy",10],["greek",10],["greeted",10],["grind",10],["grinned",10],["growled",10],["grows",10],["guarded",10],["hairy",10],["hang",10],["harris",10],["heated",10],["heavenly",10],["holds",10],["honesty",10],["honours",10],["horrid",10],["horseback",10],["image",10],["impressions",10],["improvements",10],["impudence",10],["inches",10],["induce",10],["infinite",10],["inhuman",10],["innumerable",10],["invariably",10],["iv",10],["jaws",10],["jumping",10],["june",10],["kindest",10],["kinds",10],["knave",10],["ladder",10],["lament",10],["latin",10],["leaden",10],["lessened",10],["librarian",10],["limited",10],["loaded",10],["lobster",10],["lords",10],["lovers",10],["lowered",10],["lowering",10],["maidens",10],["market",10],["measures",10],["meat",10],["meditation",10],["medium",10],["miracle",10],["monday",10],["monotonous",10],["mustard",10],["nameless",10],["negro",10],["nowhere",10],["obtained",10],["opposed",10],["pained",10],["palmers",10],["parent",10],["penetration",10],["performed",10],["personally",10],["picturesque",10],["platform",10],["plays",10],["practically",10],["preceding",10],["prepare",10],["preserve",10],["prison",10],["procession",10],["procuring",10],["prompted",10],["proofs",10],["protested",10],["pulse",10],["purposes",10],["quickness",10],["recollections",10],["reference",10],["reflectively",10],["refusal",10],["represent",10],["resolutely",10],["respectful",10],["restraint",10],["reverie",10],["riding",10],["rode",10],["selina",10],["severely",10],["shelf",10],["slave",10],["sleepy",10],["slender",10],["slip",10],["smallridge",10],["soothing",10],["spreading",10],["staggered",10],["staggering",10],["stern",10],["sticking",10],["straw",10],["stride",10],["studied",10],["subdued",10],["submission",10],["substance",10],["succeed",10],["sunshine",10],["suspicious",10],["taller",10],["task",10],["tavern",10],["tearing",10],["tide",10],["tiresome",10],["traitor",10],["trembled",10],["trumpet",10],["unpardonable",10],["unreserve",10],["urging",10],["varied",10],["vision",10],["wandered",10],["warmer",10],["washed",10],["wave",10],["wavering",10],["wax",10],["welfare",10],["wholesome",10],["wingfield",10],["wiser",10],["abominable",9],["accommodations",9],["acknowledgment",9],["acquiescence",9],["adding",9],["admiring",9],["affectation",9],["ain",9],["alacrity",9],["allusion",9],["arguments",9],["armour",9],["arrange",9],["articles",9],["ascertain",9],["attractions",9],["auntie",9],["aurora",9],["balance",9],["bandstand",9],["barbaric",9],["barely",9],["barrel",9],["base",9],["bay",9],["beauties",9],["beaux",9],["beetle",9],["bend",9],["bending",9],["benevolent",9],["betraying",9],["blinking",9],["blossoms",9],["boiled",9],["boyish",9],["bridge",9],["brightened",9],["brings",9],["bristol",9],["brush",9],["calhoun",9],["calmer",9],["captured",9],["carved",9],["catholics",9],["cautiously",9],["ceaseless",9],["chairman",9],["characteristic",9],["checking",9],["cheese",9],["childhood",9],["choked",9],["churches",9],["cleric",9],["cliffs",9],["closely",9],["coincidence",9],["collecting",9],["colossal",9],["combat",9],["comforted",9],["complaisance",9],["comprehension",9],["conceit",9],["conceived",9],["concluding",9],["confessed",9],["confident",9],["confinement",9],["confirm",9],["congratulations",9],["conjectures",9],["consultation",9],["contain",9],["contemptuous",9],["contradict",9],["corpse",9],["correspondence",9],["cosmos",9],["cows",9],["creating",9],["crisis",9],["croquet",9],["crossing",9],["curacy",9],["cutlass",9],["darted",9],["decline",9],["deed",9],["deer",9],["deficiency",9],["delightfully",9],["dependent",9],["depressed",9],["descended",9],["deserves",9],["desolate",9],["dewdrop",9],["din",9],["disgusting",9],["disparity",9],["display",9],["displeasure",9],["dissuade",9],["dived",9],["downs",9],["downstairs",9],["dreams",9],["dropt",9],["drum",9],["dublin",9],["duck",9],["duellists",9],["dwelling",9],["dwelt",9],["earn",9],["earned",9],["educated",9],["eggs",9],["eighteenth",9],["energetic",9],["enjoying",9],["entertained",9],["entertainment",9],["entreaty",9],["escaping",9],["estimate",9],["ethel",9],["expensive",9],["experienced",9],["extensive",9],["extravagant",9],["eyeing",9],["farewell",9],["feeble",9],["figs",9],["fitting",9],["flinging",9],["floated",9],["flock",9],["flutter",9],["fluttered",9],["folk",9],["foresee",9],["forlorn",9],["foul",9],["fringe",9],["frown",9],["frowning",9],["gather",9],["genteel",9],["gentlemanlike",9],["glanced",9],["goose",9],["gossip",9],["governed",9],["grieving",9],["gruel",9],["gruffly",9],["gulls",9],["hardened",9],["hardship",9],["harry",9],["hears",9],["hedgehog",9],["helping",9],["hose",9],["humility",9],["hunted",9],["iii",9],["illustration",9],["imaginary",9],["impropriety",9],["incapable",9],["incessant",9],["incomprehensible",9],["incongruous",9],["inconstancy",9],["indies",9],["indignant",9],["indulged",9],["inferiority",9],["influenced",9],["inquiring",9],["insolent",9],["instances",9],["instantaneous",9],["intending",9],["interfere",9],["interior",9],["interrupt",9],["interview",9],["intimately",9],["intolerable",9],["israelites",9],["italy",9],["jewels",9],["joint",9],["jokes",9],["journalism",9],["journalist",9],["jungle",9],["kettle",9],["killing",9],["knocking",9],["languid",9],["lettuce",9],["library",9],["lip",9],["lunatics",9],["luxurious",9],["madhouse",9],["magnificent",9],["melted",9],["messenger",9],["mildly",9],["mildness",9],["misconduct",9],["missing",9],["model",9],["mortifying",9],["mourning",9],["mushroom",9],["nest",9],["net",9],["newest",9],["numerous",9],["nutt",9],["october",9],["oftener",9],["oman",9],["organ",9],["owned",9],["pan",9],["paragraph",9],["peg",9],["perch",9],["phrases",9],["piccola",9],["picking",9],["pitied",9],["pitiless",9],["placidly",9],["placing",9],["plaister",9],["plea",9],["portion",9],["possess",9],["pratt",9],["prejudice",9],["presumed",9],["pretensions",9],["proceeding",9],["process",9],["projected",9],["prompt",9],["quaint",9],["questioned",9],["radish",9],["reaching",9],["regards",9],["republic",9],["respected",9],["respecting",9],["restore",9],["revived",9],["revolt",9],["revolutionary",9],["richard",9],["rifles",9],["ripe",9],["robes",9],["rouse",9],["ruled",9],["rum",9],["sailed",9],["salad",9],["satan",9],["scornfully",9],["scrupulous",9],["seas",9],["seriousness",9],["served",9],["sharing",9],["shaven",9],["shelves",9],["ships",9],["shirt",9],["shops",9],["shorter",9],["sins",9],["sits",9],["slid",9],["sneer",9],["solicitous",9],["soothe",9],["sorrowful",9],["sorrows",9],["sparkling",9],["squares",9],["stable",9],["stamping",9],["stands",9],["steal",9],["sternly",9],["strangely",9],["strayed",9],["strengthened",9],["stricken",9],["struggled",9],["suppressed",9],["surry",9],["swarthy",9],["swayed",9],["swell",9],["temporary",9],["theories",9],["thread",9],["threatened",9],["timid",9],["tipped",9],["tones",9],["topic",9],["tragedy",9],["trailing",9],["tranquil",9],["tug",9],["tumbling",9],["typical",9],["unlikely",9],["unwillingness",9],["velvet",9],["vessel",9],["victory",9],["viii",9],["vivacity",9],["vivid",9],["wealthy",9],["wept",9],["wheat",9],["witherspoon",9],["wounded",9],["wrist",9],["xi",9],["yell",9],["yorkshire",9],["absurdity",8],["abundance",8],["acceptance",8],["accompany",8],["acquired",8],["activity",8],["addresses",8],["afterward",8],["agreeing",8],["airs",8],["ale",8],["alluded",8],["altar",8],["ambition",8],["ape",8],["applications",8],["apprehensive",8],["ardent",8],["aristocratic",8],["asserted",8],["atheists",8],["attractive",8],["audrey",8],["automatic",8],["awfully",8],["babies",8],["backs",8],["bade",8],["badly",8],["bargain",8],["bearded",8],["bearing",8],["begging",8],["believes",8],["bible",8],["birthday",8],["bite",8],["biting",8],["blaze",8],["bleak",8],["blindness",8],["blocked",8],["bloody",8],["blowing",8],["blown",8],["blunders",8],["bone",8],["bones",8],["brains",8],["briefly",8],["brighter",8],["brisk",8],["briskly",8],["burned",8],["burnt",8],["candour",8],["captive",8],["carelessness",8],["caused",8],["chances",8],["cheshire",8],["choking",8],["civilly",8],["coachman",8],["colder",8],["communications",8],["complacency",8],["completed",8],["compliance",8],["composedly",8],["conducted",8],["confirmation",8],["conquest",8],["consequences",8],["constable",8],["consulting",8],["contentment",8],["contents",8],["copyright",8],["cordial",8],["cordially",8],["corresponding",8],["cox",8],["create",8],["creed",8],["crosses",8],["cunning",8],["cup",8],["curled",8],["curricle",8],["curtain",8],["cushions",8],["december",8],["declaring",8],["decorum",8],["deemed",8],["defeated",8],["deference",8],["delayed",8],["delicious",8],["deprived",8],["despite",8],["detain",8],["detected",8],["detectives",8],["development",8],["discoveries",8],["disdain",8],["disguise",8],["distinguishing",8],["ditch",8],["divide",8],["division",8],["document",8],["donations",8],["downward",8],["drawer",8],["drawings",8],["dreaded",8],["dreyfus",8],["dropping",8],["dubious",8],["ducks",8],["dumb",8],["dynamiter",8],["earthly",8],["echo",8],["eliza",8],["employments",8],["enabled",8],["engrossed",8],["entertain",8],["equality",8],["estimation",8],["exclaim",8],["exclaiming",8],["exhausted",8],["explanations",8],["expose",8],["faithful",8],["falls",8],["fastidious",8],["fires",8],["fixing",8],["flight",8],["fondly",8],["footing",8],["forbid",8],["fork",8],["freed",8],["friday",8],["friendliness",8],["fuss",8],["gag",8],["gardener",8],["gendarmes",8],["gentility",8],["giants",8],["gift",8],["gifts",8],["gilt",8],["globe",8],["gloomily",8],["glowed",8],["goodwill",8],["grain",8],["greatness",8],["grotesque",8],["guest",8],["guinea",8],["handkerchief",8],["hansom",8],["hasn",8],["hawker",8],["heap",8],["heel",8],["highland",8],["holidays",8],["horns",8],["horribly",8],["hotter",8],["humiliation",8],["idiotic",8],["idly",8],["idol",8],["immense",8],["impudent",8],["imputed",8],["incumbent",8],["indispensable",8],["indisposed",8],["inevitably",8],["ink",8],["innkeeper",8],["introducing",8],["invalid",8],["irony",8],["ix",8],["jove",8],["keepers",8],["kicking",8],["kingston",8],["kissed",8],["knelt",8],["knives",8],["la",8],["laconia",8],["lamps",8],["landed",8],["landlord",8],["lanes",8],["lap",8],["larks",8],["latest",8],["leader",8],["leicester",8],["lesser",8],["lift",8],["lightly",8],["longstaple",8],["madman",8],["malvoli",8],["map",8],["marched",8],["marlborough",8],["matches",8],["meal",8],["member",8],["michaelmas",8],["millionaire",8],["millstones",8],["monkford",8],["morality",8],["mull",8],["murmured",8],["nobleman",8],["nod",8],["nursing",8],["oblong",8],["occurrence",8],["olive",8],["omnibus",8],["oppression",8],["ould",8],["overpowered",8],["overpowering",8],["owing",8],["pages",8],["pairs",8],["pausing",8],["paws",8],["peeped",8],["permanent",8],["perseverance",8],["planned",8],["pleasanter",8],["plunging",8],["poem",8],["poets",8],["prayed",8],["precise",8],["presents",8],["pretended",8],["profile",8],["projecting",8],["prominent",8],["promptitude",8],["prosaic",8],["prose",8],["purposely",8],["pushing",8],["quivering",8],["raillery",8],["random",8],["recall",8],["reckon",8],["recognized",8],["recommendations",8],["reduced",8],["refined",8],["regretting",8],["regularly",8],["relationship",8],["relieve",8],["remind",8],["representation",8],["represented",8],["reproof",8],["resolving",8],["resume",8],["retirement",8],["ringing",8],["rivet",8],["robbed",8],["roses",8],["rousing",8],["rubber",8],["ruined",8],["sakes",8],["saluted",8],["saving",8],["schoolboy",8],["scissors",8],["scolded",8],["scratch",8],["screen",8],["seclusion",8],["secondly",8],["secrets",8],["securing",8],["seed",8],["sensitive",8],["shades",8],["shed",8],["shelter",8],["shifted",8],["shine",8],["shooting",8],["shopkeeper",8],["shrubbery",8],["shyness",8],["sighted",8],["sinister",8],["skull",8],["slates",8],["slept",8],["slower",8],["smoothly",8],["sneezing",8],["soil",8],["spiritual",8],["splashed",8],["spoil",8],["sportsman",8],["spun",8],["staircase",8],["stake",8],["starting",8],["steam",8],["stirring",8],["stooping",8],["strangled",8],["strawberries",8],["stretching",8],["strings",8],["sturdy",8],["suggesting",8],["sunlit",8],["superstitious",8],["surface",8],["surgeon",8],["tails",8],["tarts",8],["tasted",8],["thames",8],["thinker",8],["tramp",8],["treacle",8],["treating",8],["tropical",8],["trot",8],["trusting",8],["twigs",8],["uncertainty",8],["unconsciously",8],["unexceptionable",8],["ungracious",8],["unimportant",8],["unique",8],["universally",8],["unlucky",8],["unobtrusive",8],["unseen",8],["upwards",8],["varying",8],["verse",8],["vi",8],["vigorous",8],["villagers",8],["wake",8],["washing",8],["wednesday",8],["welcomed",8],["westgate",8],["wheel",8],["whence",8],["whipped",8],["whiting",8],["wisdom",8],["wisest",8],["worry",8],["writer",8],["xii",8],["yankee",8],["abide",7],["abode",7],["absorbed",7],["accommodate",7],["accused",7],["achieved",7],["admirable",7],["affecting",7],["affectionately",7],["airy",7],["allowable",7],["allowances",7],["alloy",7],["anarchism",7],["announcement",7],["anticipation",7],["apologize",7],["apothecary",7],["appealed",7],["applying",7],["apprehensions",7],["arch",7],["archway",7],["ardour",7],["arresting",7],["assisting",7],["assumed",7],["assuming",7],["atlantic",7],["attaching",7],["attentively",7],["attract",7],["attribute",7],["austere",7],["avail",7],["background",7],["baffling",7],["banished",7],["banquet",7],["bark",7],["beam",7],["beards",7],["beastly",7],["beforehand",7],["bellowing",7],["bewitching",7],["blackberry",7],["blameless",7],["blast",7],["blazes",7],["blazing",7],["blinded",7],["bloodshed",7],["blushing",7],["boast",7],["boasted",7],["bobby",7],["bolt",7],["bonnet",7],["boot",7],["bounded",7],["bounding",7],["bragge",7],["breach",7],["breast",7],["broth",7],["brushed",7],["busily",7],["butterfly",7],["byron",7],["cabs",7],["caesar",7],["calculations",7],["canoe",7],["capacity",7],["caprice",7],["chanced",7],["channel",7],["charmed",7],["chuckling",7],["climbing",7],["cloudy",7],["clung",7],["cockney",7],["colouring",7],["combatants",7],["comer",7],["commit",7],["compose",7],["conditions",7],["conduit",7],["connections",7],["conquered",7],["considerate",7],["considers",7],["contemptible",7],["contemptuously",7],["content",7],["contrasted",7],["copper",7],["cottages",7],["counter",7],["courteous",7],["courtesy",7],["creditable",7],["cruet",7],["cupboard",7],["cursed",7],["dashed",7],["dashing",7],["davis",7],["deception",7],["declares",7],["defect",7],["defended",7],["degradation",7],["delays",7],["delusion",7],["demand",7],["dig",7],["dinners",7],["dirt",7],["disappointments",7],["discern",7],["discovering",7],["disliked",7],["dismal",7],["disorder",7],["displayed",7],["disposal",7],["dissatisfied",7],["dissipated",7],["domain",7],["dorsetshire",7],["doubtless",7],["drawback",7],["dripping",7],["droll",7],["drown",7],["dust",7],["eden",7],["efforts",7],["egg",7],["eleven",7],["eloquence",7],["eloquent",7],["elves",7],["enable",7],["enlightened",7],["entangled",7],["entitled",7],["er",7],["errors",7],["esq",7],["esteemed",7],["eustache",7],["ex",7],["exceed",7],["executioner",7],["expedient",7],["expressive",7],["extravagance",7],["eyres",7],["fable",7],["failure",7],["falsehood",7],["fare",7],["fatigued",7],["fearing",7],["fifth",7],["finery",7],["finishing",7],["firmness",7],["fisherman",7],["flashed",7],["flies",7],["flushed",7],["foam",7],["fomorians",7],["footpath",7],["footsteps",7],["forcing",7],["forgiveness",7],["forte",7],["freely",7],["frenzy",7],["frighten",7],["gaining",7],["gallery",7],["gap",7],["ghost",7],["glare",7],["gordon",7],["graciousness",7],["gratify",7],["gross",7],["grunted",7],["handsomely",7],["handwriting",7],["hanged",7],["harbour",7],["harsh",7],["hastened",7],["heightened",7],["heraldic",7],["heroic",7],["hesitate",7],["hesitatingly",7],["hilt",7],["hind",7],["homes",7],["hopped",7],["hospitable",7],["household",7],["hygienic",7],["hysterical",7],["ice",7],["ideal",7],["imagining",7],["improper",7],["incident",7],["incurable",7],["india",7],["indian",7],["inducement",7],["indulging",7],["industrious",7],["inform",7],["innocently",7],["insist",7],["insufferable",7],["integrity",7],["interrupting",7],["invent",7],["investigate",7],["keeps",7],["knightleys",7],["lace",7],["landau",7],["laura",7],["leaders",7],["lecture",7],["ledge",7],["lessening",7],["lighter",7],["lingering",7],["livery",7],["lobsters",7],["longest",7],["lory",7],["loyal",7],["maids",7],["masks",7],["masses",7],["medicine",7],["meditations",7],["memories",7],["merciful",7],["metal",7],["mists",7],["misunderstood",7],["monstrosity",7],["montano",7],["muddy",7],["nancy",7],["needs",7],["negative",7],["noticing",7],["novelty",7],["oak",7],["objected",7],["observant",7],["obstacle",7],["ocean",7],["oddly",7],["officials",7],["oneself",7],["oop",7],["operation",7],["opportunities",7],["opposing",7],["orange",7],["originally",7],["ornament",7],["outrageous",7],["overheard",7],["overlook",7],["panic",7],["parcels",7],["pardoned",7],["partially",7],["pays",7],["peasant",7],["peered",7],["penny",7],["perception",7],["persisted",7],["pewter",7],["piercing",7],["pies",7],["pile",7],["piled",7],["pit",7],["pitiable",7],["pole",7],["ponderous",7],["pools",7],["pop",7],["pots",7],["practicable",7],["practise",7],["precision",7],["presumption",7],["preventing",7],["prick",7],["prime",7],["printed",7],["promoted",7],["proposals",7],["proving",7],["provision",7],["provocation",7],["provoke",7],["provoked",7],["prow",7],["purse",7],["pursue",7],["puzzle",7],["raging",7],["rags",7],["range",7],["ranked",7],["ransom",7],["rat",7],["rationally",7],["rattled",7],["reappeared",7],["rebellion",7],["rebels",7],["recalled",7],["reckoned",7],["record",7],["refrain",7],["refusing",7],["rejected",7],["rejoicing",7],["rejoined",7],["relating",7],["relish",7],["reluctance",7],["reputation",7],["rested",7],["resuming",7],["retorted",7],["ribbons",7],["robe",7],["rooke",7],["roughly",7],["rubbing",7],["sandwiches",7],["scale",7],["scenery",7],["sceptre",7],["sends",7],["sham",7],["sherry",7],["shower",7],["shure",7],["silenced",7],["singularly",7],["situated",7],["sized",7],["slate",7],["sleeping",7],["slung",7],["snug",7],["sobs",7],["solomon",7],["soo",7],["spaniard",7],["spanish",7],["sparks",7],["spasm",7],["speculation",7],["speedy",7],["spell",7],["spoilt",7],["sport",7],["sprawling",7],["stained",7],["stealing",7],["stockings",7],["stolidly",7],["stomach",7],["strained",7],["stray",7],["strides",7],["stupidity",7],["submissive",7],["summons",7],["surprising",7],["swallow",7],["sympathetic",7],["talker",7],["tangle",7],["tax",7],["term",7],["testimony",7],["th",7],["thimble",7],["thomas",7],["thoughtless",7],["thunderbolt",7],["tightened",7],["title",7],["tm",7],["tossing",7],["touching",7],["toy",7],["transformation",7],["travellers",7],["treachery",7],["triumphantly",7],["truths",7],["twentieth",7],["twist",7],["tyrant",7],["universal",7],["unmeaning",7],["upside",7],["upstairs",7],["valognes",7],["vegetables",7],["victim",7],["virginity",7],["visage",7],["visible",7],["vote",7],["vulgarity",7],["waiter",7],["warning",7],["warrant",7],["warriors",7],["wasted",7],["waters",7],["waves",7],["weeds",7],["whispers",7],["whistling",7],["wid",7],["wider",7],["williams",7],["winding",7],["wink",7],["wits",7],["wooded",7],["woodpecker",7],["workmen",7],["worthless",7],["yawned",7],["yelled",7],["yield",7],["yielded",7],["youthful",7],["abruptness",6],["accustomed",6],["acute",6],["admirer",6],["affluence",6],["aged",6],["aha",6],["alien",6],["alighted",6],["ally",6],["amazing",6],["amply",6],["annoyed",6],["apologetically",6],["apply",6],["appreciate",6],["april",6],["aquiline",6],["arches",6],["aristocracy",6],["aristocrat",6],["arrested",6],["arrogance",6],["arrow",6],["ascertained",6],["asp",6],["ass",6],["assume",6],["astray",6],["asunder",6],["atmospheres",6],["atonement",6],["attachments",6],["attacked",6],["attracted",6],["attributed",6],["august",6],["awoke",6],["banks",6],["barren",6],["bartlett",6],["beak",6],["bears",6],["bedroom",6],["behaving",6],["benches",6],["benefited",6],["bet",6],["betook",6],["bishop",6],["blasted",6],["blockhead",6],["bombs",6],["bothered",6],["breeches",6],["brilliancy",6],["broader",6],["bubbles",6],["burnished",6],["butcher",6],["calculate",6],["camp",6],["cannibal",6],["caps",6],["carelessly",6],["cars",6],["catholicism",6],["celestial",6],["chain",6],["chaos",6],["charitable",6],["cheated",6],["cheer",6],["chicken",6],["chinese",6],["chuck",6],["circus",6],["citizens",6],["civilization",6],["claimed",6],["clamour",6],["climate",6],["cloth",6],["cocked",6],["cocoa",6],["combined",6],["communicating",6],["communicative",6],["compact",6],["complained",6],["comprehended",6],["compromise",6],["conceited",6],["conceivable",6],["consisted",6],["consistent",6],["conspirators",6],["contemplation",6],["contract",6],["converse",6],["cooled",6],["correctly",6],["correspondent",6],["counted",6],["counteract",6],["cowdray",6],["coxcomb",6],["crest",6],["cropped",6],["crouched",6],["crushed",6],["cultivated",6],["curls",6],["curtains",6],["dancer",6],["darkening",6],["dearly",6],["decay",6],["defeat",6],["defiance",6],["defied",6],["deliver",6],["descent",6],["desiring",6],["desolation",6],["despatch",6],["detest",6],["devotion",6],["dialogue",6],["diamonds",6],["dick",6],["dictate",6],["dies",6],["differ",6],["diplomacy",6],["disadvantage",6],["disagree",6],["discerned",6],["discuss",6],["disease",6],["disordered",6],["dispose",6],["distresses",6],["diverted",6],["doo",6],["downright",6],["draught",6],["drifting",6],["driver",6],["eel",6],["elect",6],["elected",6],["electric",6],["element",6],["elevated",6],["elizabethan",6],["elliots",6],["embankment",6],["eminent",6],["emotional",6],["emphatic",6],["englishman",6],["enjoyments",6],["enquire",6],["enquired",6],["enthusiastic",6],["erect",6],["exaggeration",6],["examples",6],["exclamations",6],["excusable",6],["executed",6],["execution",6],["exhibited",6],["experiment",6],["explanatory",6],["eyelids",6],["failing",6],["faintest",6],["farthest",6],["feast",6],["feelingly",6],["feminine",6],["fervent",6],["festive",6],["fewer",6],["fired",6],["fireside",6],["fists",6],["flannel",6],["floating",6],["flown",6],["folding",6],["forefinger",6],["forests",6],["formality",6],["fortress",6],["frankness",6],["freckles",6],["freshness",6],["frogs",6],["frosty",6],["fulfilled",6],["garments",6],["garraun",6],["gas",6],["gasped",6],["gleaming",6],["glimmering",6],["glistening",6],["gorgeous",6],["graces",6],["graciously",6],["grasp",6],["greywood",6],["grievance",6],["grinding",6],["grinning",6],["guarding",6],["guessing",6],["guidance",6],["handsomest",6],["harmony",6],["hath",6],["haunted",6],["hazard",6],["headache",6],["hideous",6],["hither",6],["hoarsely",6],["homely",6],["hop",6],["huh",6],["hunters",6],["hurled",6],["hysterics",6],["illiterate",6],["images",6],["imaginations",6],["impertinence",6],["impressed",6],["imprisoned",6],["improbable",6],["incline",6],["inconsistent",6],["indicate",6],["indubitable",6],["indulgent",6],["ingenuity",6],["ingratitude",6],["inspire",6],["instantaneously",6],["interests",6],["interfering",6],["investigation",6],["involuntarily",6],["involuntary",6],["involve",6],["irritably",6],["irritating",6],["isle",6],["jaw",6],["jimmy",6],["jist",6],["joyful",6],["july",6],["justification",6],["kensington",6],["keyhole",6],["kinder",6],["knotted",6],["landing",6],["lands",6],["largest",6],["lark",6],["laws",6],["leaped",6],["lemon",6],["lengthened",6],["lengths",6],["lifeless",6],["linen",6],["listener",6],["load",6],["lodging",6],["loneliness",6],["longing",6],["luminous",6],["lunged",6],["lustrous",6],["maddening",6],["madrid",6],["mail",6],["maintain",6],["maintaining",6],["maniac",6],["manly",6],["marble",6],["marking",6],["marks",6],["marriages",6],["marries",6],["massacre",6],["massive",6],["materials",6],["meek",6],["meekly",6],["mid",6],["midsummer",6],["minister",6],["mirror",6],["misled",6],["moderation",6],["monologue",6],["monotony",6],["moods",6],["mount",6],["murderer",6],["murderers",6],["museum",6],["musician",6],["muttering",6],["mystical",6],["narration",6],["naval",6],["ned",6],["negligence",6],["negligent",6],["neighbors",6],["newly",6],["northern",6],["noted",6],["obstinate",6],["offers",6],["orb",6],["orleans",6],["ornamental",6],["orphan",6],["outlived",6],["overcame",6],["overhead",6],["overlooked",6],["overlooking",6],["overtook",6],["paced",6],["pacific",6],["painting",6],["pane",6],["panel",6],["pang",6],["parchment",6],["parliament",6],["parody",6],["passages",6],["per",6],["philosophers",6],["philosophic",6],["pie",6],["pier",6],["pigs",6],["plague",6],["planet",6],["planning",6],["plaster",6],["players",6],["political",6],["politics",6],["port",6],["portraits",6],["postman",6],["posture",6],["pour",6],["practised",6],["practising",6],["pre",6],["preparations",6],["pretending",6],["prettily",6],["prizes",6],["probabilities",6],["profess",6],["profit",6],["promptly",6],["pronounce",6],["proportions",6],["provisions",6],["prussian",6],["puff",6],["qualified",6],["quantity",6],["radishes",6],["rained",6],["rake",6],["ranks",6],["rap",6],["readers",6],["realize",6],["recital",6],["recognition",6],["recommending",6],["reconcile",6],["refinement",6],["refreshment",6],["remote",6],["repair",6],["replying",6],["reports",6],["repose",6],["representative",6],["representing",6],["republican",6],["requested",6],["requisite",6],["resent",6],["resident",6],["resignation",6],["resistance",6],["resisted",6],["restrain",6],["restraints",6],["retain",6],["retained",6],["reviving",6],["richer",6],["riddles",6],["rider",6],["ridicule",6],["rightly",6],["robed",6],["robinson",6],["rooted",6],["rumour",6],["sacrificed",6],["safer",6],["sandy",6],["sash",6],["saucy",6],["scanty",6],["scent",6],["scepticism",6],["schools",6],["scientist",6],["scott",6],["scrap",6],["scratching",6],["search",6],["seemingly",6],["seize",6],["semi",6],["sensational",6],["severity",6],["shared",6],["shattering",6],["shell",6],["shield",6],["shingle",6],["shrewd",6],["shrieked",6],["shrubberies",6],["signal",6],["signed",6],["silvery",6],["simpler",6],["simultaneously",6],["sixty",6],["slanting",6],["slim",6],["slipping",6],["slumber",6],["smash",6],["sobbed",6],["sober",6],["sole",6],["sophy",6],["sources",6],["speaker",6],["spears",6],["specialist",6],["splendour",6],["spontaneous",6],["spruce",6],["squire",6],["stagger",6],["stamped",6],["statues",6],["stayed",6],["steed",6],["strikes",6],["striving",6],["stroll",6],["subsequent",6],["successfully",6],["succession",6],["sucklings",6],["suddenness",6],["suicide",6],["suits",6],["suliman",6],["summoned",6],["sunbeams",6],["supplanted",6],["surrounding",6],["swaying",6],["sweetly",6],["symptom",6],["talkative",6],["tame",6],["tastes",6],["taunton",6],["telescope",6],["terrace",6],["thickly",6],["thoughtfulness",6],["threatening",6],["threshers",6],["thrill",6],["throbbing",6],["thrusting",6],["thundering",6],["tidings",6],["tiles",6],["timber",6],["timed",6],["tip",6],["toes",6],["tolstoy",6],["topics",6],["torrent",6],["towers",6],["toys",6],["trail",6],["trains",6],["tribute",6],["unanswerable",6],["unc",6],["unceasing",6],["unfairly",6],["unkindness",6],["unmanageable",6],["unsuspicious",6],["usefulness",6],["valet",6],["valour",6],["veil",6],["verbal",6],["villages",6],["vinegar",6],["voluntary",6],["walker",6],["wash",6],["waved",6],["weakly",6],["wedge",6],["whirling",6],["whisky",6],["whist",6],["whitwell",6],["wickedness",6],["widower",6],["willingly",6],["wimpey",6],["winds",6],["windsor",6],["wing",6],["wiped",6],["withdrawn",6],["withdrew",6],["witted",6],["wonders",6],["wow",6],["wronged",6],["xiii",6],["xiv",6],["xv",6],["yea",6],["abandoned",5],["ability",5],["abstract",5],["abstraction",5],["abused",5],["abyss",5],["accidents",5],["accomplishment",5],["accomplishments",5],["accounted",5],["accurately",5],["acquitted",5],["admires",5],["adviser",5],["affectedly",5],["affording",5],["agreeably",5],["agreement",5],["aimed",5],["alert",5],["alertness",5],["almighty",5],["amateur",5],["amazed",5],["amiably",5],["amidst",5],["animating",5],["aperture",5],["apologetic",5],["apologise",5],["apprehend",5],["approving",5],["architecture",5],["archive",5],["arisen",5],["aristocrats",5],["arrogant",5],["artillery",5],["artless",5],["ascended",5],["ascending",5],["ash",5],["ashes",5],["asks",5],["aslant",5],["aspect",5],["assault",5],["associate",5],["assuring",5],["attained",5],["attendants",5],["audience",5],["australia",5],["author",5],["authorised",5],["average",5],["awe",5],["bachelor",5],["bang",5],["barking",5],["barlow",5],["basin",5],["bateses",5],["battles",5],["beams",5],["beans",5],["beatrice",5],["beginnings",5],["beheld",5],["bias",5],["bishops",5],["bitten",5],["bitterness",5],["blackmailed",5],["blinding",5],["blooming",5],["blueberries",5],["blunt",5],["boarder",5],["borderland",5],["borrowed",5],["bother",5],["bowing",5],["boxes",5],["brandishing",5],["breakwater",5],["breathless",5],["brightest",5],["brute",5],["bulky",5],["bullets",5],["bumped",5],["bundle",5],["burgundy",5],["calais",5],["candle",5],["canterbury",5],["cape",5],["carries",5],["casual",5],["catastrophism",5],["causes",5],["cavalry",5],["cavern",5],["certificate",5],["chained",5],["chains",5],["chambers",5],["champions",5],["chap",5],["chart",5],["cheers",5],["cheery",5],["chocolate",5],["chuckled",5],["chusing",5],["circles",5],["clamorous",5],["clash",5],["claws",5],["clerks",5],["closet",5],["colds",5],["collapse",5],["collision",5],["commercial",5],["commonest",5],["comprehending",5],["conception",5],["concession",5],["concurrence",5],["condescend",5],["conference",5],["confessing",5],["confidential",5],["confirming",5],["confounded",5],["congratulated",5],["conjectured",5],["conjuring",5],["consternation",5],["contact",5],["contend",5],["continuous",5],["contracted",5],["contributed",5],["contrive",5],["conversations",5],["conversing",5],["convert",5],["convulsions",5],["cooler",5],["coon",5],["copied",5],["cornish",5],["cornwall",5],["cotton",5],["cough",5],["countries",5],["couples",5],["covering",5],["cowper",5],["coxes",5],["creep",5],["critical",5],["crowds",5],["crumbs",5],["crust",5],["crystal",5],["culture",5],["cured",5],["curling",5],["curves",5],["daggers",5],["damages",5],["damn",5],["dangers",5],["darkened",5],["darling",5],["dawlish",5],["deaf",5],["debating",5],["debt",5],["decisively",5],["defects",5],["definite",5],["degrading",5],["deliberation",5],["demure",5],["den",5],["denounce",5],["deplorable",5],["depressing",5],["derive",5],["describing",5],["descriptions",5],["designed",5],["desperation",5],["destination",5],["destroys",5],["detaining",5],["deuce",5],["devoid",5],["diffident",5],["digging",5],["dimensions",5],["disagreement",5],["disappearance",5],["disappearing",5],["disappoint",5],["disapprobation",5],["disapprove",5],["discontented",5],["discreet",5],["disgusted",5],["dish",5],["disinclination",5],["dismissed",5],["dispute",5],["distribute",5],["district",5],["dizzy",5],["donavan",5],["doomed",5],["doth",5],["downwards",5],["dragging",5],["drake",5],["draped",5],["drawled",5],["drugger",5],["dusk",5],["dwarfish",5],["dynamiters",5],["easter",5],["eastern",5],["editions",5],["editors",5],["effusion",5],["ejaculated",5],["elbows",5],["elector",5],["emptied",5],["emptiness",5],["enquiring",5],["ensued",5],["ensured",5],["entrapped",5],["escorted",5],["european",5],["evolution",5],["exalted",5],["exceeding",5],["excluded",5],["exerted",5],["existed",5],["exists",5],["exit",5],["expand",5],["expert",5],["explaining",5],["exploded",5],["explore",5],["exquisitely",5],["extraordinarily",5],["facing",5],["fainter",5],["farce",5],["fatigues",5],["faultless",5],["feathers",5],["feebly",5],["feed",5],["females",5],["fenced",5],["fetching",5],["filthy",5],["firewood",5],["firmer",5],["fished",5],["fist",5],["fits",5],["flags",5],["flamingo",5],["flowed",5],["foliage",5],["foolishly",5],["fools",5],["forcibly",5],["foresaw",5],["foreseeing",5],["forwards",5],["fowls",5],["framed",5],["freak",5],["freeze",5],["frenchmen",5],["frivolous",5],["fro",5],["fund",5],["furnish",5],["gaily",5],["gayest",5],["genially",5],["germany",5],["ghastly",5],["giddy",5],["gilbert",5],["giles",5],["glances",5],["gleam",5],["gleamed",5],["gong",5],["gout",5],["grieve",5],["gripped",5],["grossenmark",5],["groups",5],["grumbly",5],["grupello",5],["guns",5],["hammer",5],["harshly",5],["hating",5],["hayters",5],["headlines",5],["heathen",5],["heights",5],["heiligwaldenstein",5],["hemlock",5],["herr",5],["hickory",5],["hilarious",5],["ho",5],["hodges",5],["hookah",5],["hopelessly",5],["horrors",5],["hullo",5],["humouredly",5],["idleness",5],["ignore",5],["inattention",5],["inconveniences",5],["indebted",5],["indecision",5],["indicated",5],["indisputable",5],["inequality",5],["inexpressibly",5],["infection",5],["infinity",5],["ingenious",5],["inimitable",5],["injunction",5],["inland",5],["inquisitive",5],["inspired",5],["institution",5],["instruments",5],["insulting",5],["intent",5],["interchange",5],["interminable",5],["internal",5],["intoxicated",5],["intuition",5],["invariable",5],["irresolute",5],["islet",5],["italians",5],["jackals",5],["jenning",5],["jerked",5],["jerry",5],["jerusalem",5],["joyous",5],["judges",5],["judicious",5],["keen",5],["kid",5],["knights",5],["knitting",5],["knot",5],["laboriously",5],["laden",5],["lame",5],["lamenting",5],["largely",5],["leads",5],["legends",5],["lent",5],["lets",5],["levity",5],["lightened",5],["lightning",5],["likelihood",5],["limb",5],["limits",5],["linger",5],["liveliness",5],["locks",5],["log",5],["logical",5],["lordship",5],["loving",5],["lowest",5],["luggage",5],["lunge",5],["lungs",5],["mabel",5],["macnabs",5],["maintenance",5],["male",5],["mane",5],["margate",5],["marvellous",5],["masked",5],["mast",5],["maze",5],["meals",5],["measles",5],["mechanically",5],["meditated",5],["melt",5],["mesopotamian",5],["messages",5],["mice",5],["milsom",5],["miracles",5],["mirrors",5],["misapprehension",5],["misses",5],["moonlit",5],["moonshine",5],["morbidity",5],["mornings",5],["mothers",5],["moves",5],["mowers",5],["muskrat",5],["mutton",5],["naming",5],["nation",5],["national",5],["nations",5],["neatly",5],["needle",5],["neighbouring",5],["nibble",5],["nibbled",5],["nicest",5],["noon",5],["normal",5],["nut",5],["obedience",5],["obey",5],["obscure",5],["observance",5],["observer",5],["occupying",5],["oddest",5],["oddity",5],["odious",5],["offending",5],["oil",5],["oldest",5],["orderly",5],["ornamented",5],["ostler",5],["otway",5],["outlined",5],["overtake",5],["overtaken",5],["owes",5],["paces",5],["pagan",5],["paint",5],["paling",5],["palpable",5],["pantomime",5],["parallelogram",5],["parched",5],["passionately",5],["pathetic",5],["paths",5],["patients",5],["pattering",5],["payment",5],["peacock",5],["peas",5],["peasants",5],["pendragons",5],["perceptible",5],["perform",5],["permission",5],["pert",5],["perturbation",5],["philistines",5],["philosophical",5],["pines",5],["pistols",5],["pitched",5],["pitiful",5],["placid",5],["pleasantest",5],["pleases",5],["plot",5],["ploughing",5],["plunge",5],["pointedly",5],["poked",5],["pooh",5],["poorly",5],["popularity",5],["pose",5],["possum",5],["posters",5],["praying",5],["precipice",5],["preferring",5],["prejudiced",5],["prejudices",5],["premature",5],["preparatory",5],["presumably",5],["prevailing",5],["price",5],["princess",5],["principals",5],["prints",5],["privations",5],["problem",5],["prodigy",5],["promoting",5],["promotion",5],["proposition",5],["proudly",5],["proves",5],["publicity",5],["punctually",5],["punish",5],["puts",5],["quadrille",5],["quest",5],["quickest",5],["rabbits",5],["raced",5],["railings",5],["rapture",5],["rapturous",5],["rationality",5],["rattle",5],["raving",5],["rays",5],["recognised",5],["recognize",5],["reformer",5],["refresh",5],["regularity",5],["reliable",5],["relied",5],["reluctant",5],["remainder",5],["reminding",5],["reminds",5],["renewal",5],["renewing",5],["repentance",5],["requiring",5],["resembled",5],["resigned",5],["respectfully",5],["restrained",5],["results",5],["retreated",5],["reverend",5],["revive",5],["rewarded",5],["riches",5],["richly",5],["ripped",5],["rivals",5],["rivers",5],["roast",5],["rub",5],["rubbed",5],["rubbish",5],["rugged",5],["rumbly",5],["sacrifices",5],["saddle",5],["sagacity",5],["sail",5],["saints",5],["sallow",5],["salute",5],["satisfying",5],["savagely",5],["scorn",5],["scornful",5],["searched",5],["seaside",5],["seaweed",5],["secretly",5],["selves",5],["senile",5],["senseless",5],["sentry",5],["shadowy",5],["shakespeare",5],["shallow",5],["shameful",5],["shark",5],["sheer",5],["sheet",5],["shift",5],["shilling",5],["shows",5],["shrink",5],["shrinking",5],["shrubs",5],["shudder",5],["signified",5],["singers",5],["sketch",5],["skies",5],["slay",5],["slippery",5],["smallness",5],["smarter",5],["smote",5],["sneering",5],["socks",5],["soften",5],["softer",5],["softness",5],["solicited",5],["solidly",5],["sombre",5],["sour",5],["spat",5],["specimen",5],["speeches",5],["spike",5],["sporting",5],["squalid",5],["stain",5],["stair",5],["stalk",5],["standard",5],["starved",5],["steering",5],["stiffly",5],["stony",5],["store",5],["storms",5],["strangest",5],["stubbornly",5],["sublime",5],["submitting",5],["suffice",5],["sulky",5],["sullen",5],["supposition",5],["surged",5],["surrender",5],["suspended",5],["swagger",5],["sweetest",5],["swelled",5],["swift",5],["swiftness",5],["tattered",5],["teaching",5],["tenants",5],["tenderest",5],["tenderly",5],["terrified",5],["text",5],["thanking",5],["thence",5],["thinkers",5],["thoroughfare",5],["thrones",5],["thump",5],["toad",5],["toil",5],["tolerate",5],["tools",5],["toothpick",5],["touches",5],["tracks",5],["trailed",5],["trained",5],["trampled",5],["treason",5],["triangle",5],["tries",5],["trimmed",5],["trudged",5],["tube",5],["tugged",5],["tumbler",5],["twisting",5],["types",5],["unbearable",5],["uncles",5],["unconcerned",5],["undesirable",5],["unexpectedly",5],["unfair",5],["unfavourable",5],["unlocked",5],["unluckily",5],["unnaturally",5],["unquestionably",5],["unreasonably",5],["unsuitable",5],["unto",5],["unusually",5],["unwholesome",5],["uproar",5],["urgency",5],["usage",5],["ushered",5],["utility",5],["variation",5],["variations",5],["varieties",5],["vastly",5],["vehicle",5],["villain",5],["visions",5],["void",5],["waded",5],["waistcoats",5],["waltz",5],["wander",5],["warder",5],["wars",5],["watson",5],["wavered",5],["wayside",5],["weakened",5],["wearily",5],["weariness",5],["wears",5],["weren",5],["whims",5],["whistled",5],["wildness",5],["win",5],["wintry",5],["witch",5],["witnesses",5],["witty",5],["woodland",5],["worlds",5],["worried",5],["wrapt",5],["wretchedly",5],["wrinkled",5],["xvi",5],["xvii",5],["xviii",5],["yer",5],["abhorrence",4],["absently",4],["abuse",4],["accomplish",4],["accuse",4],["accustomary",4],["aches",4],["aching",4],["acknowledgments",4],["acquaintances",4],["acquisition",4],["actress",4],["additions",4],["adieu",4],["adieus",4],["advances",4],["advantageous",4],["advising",4],["advocate",4],["afflicted",4],["affront",4],["afternoons",4],["aggravation",4],["agitations",4],["ailment",4],["airing",4],["almond",4],["altering",4],["alternative",4],["amazingly",4],["ambitious",4],["amiability",4],["analogy",4],["andersen",4],["anew",4],["anguish",4],["angular",4],["ankles",4],["ann",4],["annuities",4],["annuity",4],["anti",4],["anticipating",4],["anyway",4],["apollo",4],["appeased",4],["apprehended",4],["apron",4],["arbitrary",4],["archbishop",4],["arched",4],["argue",4],["argued",4],["arranging",4],["arrows",4],["artful",4],["articulation",4],["artists",4],["ashore",4],["aspiring",4],["assembly",4],["assert",4],["associates",4],["association",4],["associations",4],["astley",4],["astounding",4],["asylums",4],["attends",4],["attributing",4],["audible",4],["augusta",4],["authorities",4],["avarice",4],["averted",4],["axe",4],["babe",4],["baffled",4],["baker",4],["balanced",4],["baldwin",4],["ballroom",4],["banyan",4],["barbarous",4],["barns",4],["barrier",4],["bars",4],["basis",4],["bat",4],["bats",4],["beaten",4],["beet",4],["belt",4],["berry",4],["berrying",4],["betty",4],["billows",4],["bind",4],["biscuits",4],["blackmail",4],["blasphemer",4],["bllcr",4],["block",4],["blossom",4],["boisterous",4],["bolder",4],["boldly",4],["bough",4],["bravado",4],["breaks",4],["breathed",4],["brick",4],["brilliantly",4],["brim",4],["bronzed",4],["broom",4],["brutally",4],["bullock",4],["bully",4],["burden",4],["cabin",4],["cakes",4],["candid",4],["candide",4],["cannon",4],["cant",4],["captains",4],["captivity",4],["carbines",4],["career",4],["careys",4],["caricature",4],["caring",4],["caro",4],["casually",4],["cattle",4],["cecil",4],["cellars",4],["celtic",4],["ceremonial",4],["ceremonious",4],["charades",4],["chariot",4],["charmingly",4],["cheered",4],["cheering",4],["cheerless",4],["chesterton",4],["chooses",4],["chuses",4],["clang",4],["clapped",4],["clasped",4],["classic",4],["cleft",4],["cleverer",4],["clue",4],["clump",4],["cluster",4],["cock",4],["coins",4],["collector",4],["combine",4],["comment",4],["comparative",4],["comparing",4],["comparisons",4],["compelled",4],["competence",4],["complex",4],["composition",4],["compressed",4],["concentration",4],["concerning",4],["condemned",4],["condolence",4],["confide",4],["confidentially",4],["confine",4],["confronted",4],["confusing",4],["conjurer",4],["conquer",4],["conqueror",4],["conscientious",4],["consciously",4],["consequent",4],["considerations",4],["consist",4],["consisting",4],["conspicuous",4],["conspiracy",4],["conspirator",4],["contraction",4],["contributing",4],["contrition",4],["conveniences",4],["conveniently",4],["conversed",4],["converted",4],["conveying",4],["cooked",4],["cord",4],["cornered",4],["cornfield",4],["corps",4],["corridors",4],["cosy",4],["crashed",4],["creeping",4],["crescent",4],["crested",4],["crimes",4],["criminologist",4],["crops",4],["crucifix",4],["crush",4],["crushing",4],["culloden",4],["cupboards",4],["cups",4],["cursing",4],["customs",4],["czar",4],["daisies",4],["dalrymples",4],["damnable",4],["daren",4],["dares",4],["dawdling",4],["dawned",4],["decease",4],["deceitful",4],["deciding",4],["decorative",4],["defending",4],["deficiencies",4],["defying",4],["dejection",4],["delicacies",4],["deliverance",4],["democratic",4],["demon",4],["denmark",4],["denote",4],["departed",4],["depending",4],["derived",4],["deserts",4],["desires",4],["despised",4],["dessert",4],["destined",4],["detached",4],["devilish",4],["dicotyledonous",4],["diminished",4],["dingy",4],["dipped",4],["directing",4],["disappointing",4],["disaster",4],["discerning",4],["discharged",4],["disclosure",4],["discoloured",4],["discontent",4],["discussed",4],["disgraced",4],["dismiss",4],["disproportion",4],["disregarded",4],["dissipation",4],["dissolved",4],["distributed",4],["dividing",4],["divisions",4],["dixons",4],["dock",4],["dodge",4],["dogma",4],["doom",4],["dotted",4],["doubled",4],["doubly",4],["doubtingly",4],["dove",4],["dowager",4],["draws",4],["dreamily",4],["drearily",4],["dresser",4],["drift",4],["drinks",4],["drowsy",4],["drunkard",4],["drunken",4],["dryly",4],["dryness",4],["ducked",4],["dug",4],["dustbin",4],["dusty",4],["eats",4],["echoed",4],["economy",4],["edged",4],["edges",4],["effectually",4],["efficacy",4],["efficient",4],["elegantly",4],["elemental",4],["elevation",4],["elliott",4],["emerged",4],["encountered",4],["endeavours",4],["ensure",4],["envied",4],["environs",4],["epic",4],["epsom",4],["equalled",4],["equivalent",4],["ere",4],["erected",4],["essentially",4],["est",4],["eve",4],["everlasting",4],["exasperation",4],["exchanged",4],["excursion",4],["exhibition",4],["existing",4],["expects",4],["expediency",4],["expedition",4],["experts",4],["expressly",4],["extend",4],["exterior",4],["facade",4],["factory",4],["fading",4],["falcon",4],["familiarity",4],["farmhouse",4],["fascinating",4],["favourably",4],["fearfully",4],["fearless",4],["featured",4],["fed",4],["feebleness",4],["fettered",4],["feverishly",4],["fiercer",4],["fig",4],["fighter",4],["figured",4],["file",4],["flag",4],["flakes",4],["flanked",4],["flapped",4],["flapping",4],["flaring",4],["flask",4],["fleeing",4],["fling",4],["flour",4],["flowing",4],["foe",4],["footmen",4],["foreigners",4],["foresight",4],["foretold",4],["forgetful",4],["forgets",4],["formally",4],["fortunes",4],["fragmentary",4],["fragments",4],["frail",4],["framework",4],["frightfully",4],["fruitless",4],["fuller",4],["fullest",4],["fundamental",4],["gallop",4],["games",4],["gaped",4],["gaping",4],["garage",4],["garment",4],["gasp",4],["gasping",4],["generations",4],["genial",4],["glared",4],["glee",4],["gloried",4],["gloved",4],["goal",4],["gobbled",4],["goblin",4],["gongs",4],["governor",4],["grasped",4],["grassley",4],["greedy",4],["grimace",4],["grimm",4],["groaning",4],["growl",4],["growling",4],["grumbled",4],["grumbling",4],["habitation",4],["hail",4],["hamilton",4],["hammering",4],["handsomer",4],["hangs",4],["hanover",4],["hazarded",4],["headstrong",4],["heartiness",4],["heaved",4],["hedwig",4],["helmet",4],["henceforth",4],["henceforward",4],["hereabouts",4],["heresies",4],["heretic",4],["hermitage",4],["heroism",4],["hesitating",4],["hides",4],["hillside",4],["hindrance",4],["historical",4],["hobby",4],["homeward",4],["honey",4],["honourably",4],["hook",4],["horn",4],["housekeeping",4],["housemaid",4],["hovering",4],["howl",4],["http",4],["humbly",4],["humbug",4],["humours",4],["humph",4],["hurting",4],["idiots",4],["illiberal",4],["imaginative",4],["imagines",4],["imbecile",4],["imitate",4],["imitated",4],["imitation",4],["impenetrable",4],["imperfect",4],["imperfection",4],["impetuous",4],["imply",4],["impostor",4],["impressive",4],["inaudible",4],["incidents",4],["inclinations",4],["incommoded",4],["incomplete",4],["inconsiderable",4],["inconsistency",4],["indistinct",4],["indolent",4],["industry",4],["inexcusable",4],["inexhaustible",4],["infatuation",4],["inferred",4],["infirm",4],["inhabitants",4],["inhabited",4],["injure",4],["injuries",4],["inns",4],["insensibility",4],["insignificant",4],["insincerity",4],["insipid",4],["insipidity",4],["insists",4],["inspection",4],["inspiration",4],["instinctive",4],["instincts",4],["instruction",4],["insufficient",4],["intense",4],["intermission",4],["interposed",4],["intrusion",4],["inured",4],["invaluable",4],["involving",4],["ironical",4],["irritable",4],["isolated",4],["isolation",4],["issue",4],["ivory",4],["jemima",4],["jerk",4],["job",4],["joining",4],["journalistic",4],["journalists",4],["juliet",4],["jumps",4],["jurors",4],["jurymen",4],["keenly",4],["keys",4],["kiss",4],["kneeling",4],["lain",4],["lamplight",4],["lancy",4],["languor",4],["lanterns",4],["laundry",4],["lavender",4],["lawless",4],["lawns",4],["legged",4],["lend",4],["liability",4],["lighting",4],["lightness",4],["lippety",4],["lists",4],["literature",4],["livid",4],["loft",4],["loosened",4],["louis",4],["loup",4],["loyalty",4],["lush",4],["luxuries",4],["madder",4],["madmen",4],["magdalen",4],["maggie",4],["maker",4],["malady",4],["management",4],["mania",4],["mantelpiece",4],["marching",4],["mare",4],["masculine",4],["masquerade",4],["materialism",4],["maternal",4],["meaningless",4],["meanness",4],["mechanical",4],["mediterranean",4],["meets",4],["menacing",4],["merriment",4],["methods",4],["minor",4],["minutiae",4],["miserably",4],["misty",4],["misunderstandings",4],["mode",4],["moderately",4],["modes",4],["momentarily",4],["monarch",4],["monks",4],["monsieur",4],["moonrise",4],["morals",4],["mortify",4],["moses",4],["motto",4],["multiplied",4],["murmur",4],["murmuring",4],["mustn",4],["mutually",4],["mystic",4],["naivete",4],["napoleon",4],["needles",4],["needn",4],["nephews",4],["nervously",4],["network",4],["nicety",4],["ninety",4],["noah",4],["nobility",4],["non",4],["nonsensical",4],["novels",4],["nursed",4],["obeyed",4],["obscurity",4],["obtain",4],["occurs",4],["offensive",4],["officious",4],["offspring",4],["ogre",4],["oho",4],["omission",4],["ootiful",4],["opaque",4],["oppressive",4],["optimist",4],["ordering",4],["ordinarily",4],["originated",4],["orion",4],["ornaments",4],["ostensible",4],["outgrown",4],["outrage",4],["outwardly",4],["outweigh",4],["overhearing",4],["overthrow",4],["packages",4],["packed",4],["packing",4],["palm",4],["panama",4],["parallel",4],["paralysis",4],["parapet",4],["parley",4],["parried",4],["parry",4],["partners",4],["passes",4],["patches",4],["paternal",4],["pathos",4],["patriotism",4],["pebbles",4],["penetrating",4],["penitence",4],["performers",4],["performing",4],["perish",4],["permanently",4],["perplexed",4],["persevered",4],["persisting",4],["perspective",4],["pessimist",4],["pet",4],["pheasant",4],["phoo",4],["physician",4],["pictured",4],["pinch",4],["plains",4],["plantation",4],["plates",4],["plausible",4],["playful",4],["playfulness",4],["pleaded",4],["pleading",4],["plumage",4],["plump",4],["poignant",4],["pointer",4],["poisonous",4],["pondered",4],["populace",4],["population",4],["porch",4],["porpoise",4],["possibilities",4],["posted",4],["posts",4],["poultry",4],["powder",4],["preached",4],["precaution",4],["preceded",4],["precedence",4],["preferable",4],["prepossession",4],["preposterous",4],["prescribed",4],["presenting",4],["preserving",4],["princes",4],["privately",4],["privileged",4],["privy",4],["proceedings",4],["proclaimed",4],["prodigious",4],["productive",4],["professedly",4],["profits",4],["profound",4],["prolonged",4],["protected",4],["protesting",4],["protoplasm",4],["psychological",4],["pub",4],["punctual",4],["punished",4],["purity",4],["pursuer",4],["radiant",4],["raises",4],["rapier",4],["rated",4],["raw",4],["reader",4],["reasoning",4],["reasonings",4],["receipt",4],["redder",4],["reeling",4],["reflecting",4],["refreshing",4],["refreshments",4],["refund",4],["regiment",4],["region",4],["regulations",4],["reluctantly",4],["remembers",4],["remiss",4],["remonstrance",4],["renaissance",4],["render",4],["rending",4],["reporter",4],["repressed",4],["repulsive",4],["resemble",4],["residing",4],["respectably",4],["responsibility",4],["resting",4],["restrictions",4],["retort",4],["retract",4],["reveal",4],["revenge",4],["reverence",4],["reverently",4],["reverted",4],["revival",4],["revolting",4],["rigidity",4],["ritual",4],["rob",4],["rocky",4],["romeo",4],["roofs",4],["rotten",4],["ruby",4],["ruddy",4],["runaway",4],["rupture",4],["rustling",4],["sack",4],["saddled",4],["sadness",4],["sailing",4],["salary",4],["salmon",4],["sanction",4],["sarcastically",4],["scabbard",4],["scar",4],["sceptic",4],["scholar",4],["score",4],["scotchmen",4],["scoundrel",4],["scrambled",4],["scrambling",4],["scrape",4],["scraps",4],["scratched",4],["screens",4],["screwed",4],["seal",4],["secondary",4],["seconded",4],["section",4],["sedentary",4],["seduced",4],["seizing",4],["seizure",4],["selected",4],["sentimental",4],["sequel",4],["serenity",4],["sets",4],["sew",4],["sh",4],["shadowed",4],["shakily",4],["shamefully",4],["sheath",4],["shedding",4],["shells",4],["shews",4],["shifting",4],["shillings",4],["shivering",4],["shots",4],["shouldered",4],["shrugged",4],["shuddered",4],["shuddering",4],["shuffling",4],["sickening",4],["signalled",4],["significant",4],["significantly",4],["silken",4],["similarity",4],["simpleton",4],["singer",4],["sings",4],["sixteenth",4],["sleek",4],["sleepless",4],["sleeves",4],["slew",4],["slice",4],["slighting",4],["smashing",4],["smelling",4],["smelt",4],["snatch",4],["sneered",4],["sniffed",4],["snobbish",4],["snows",4],["soaked",4],["soberly",4],["solely",4],["sophia",4],["spacious",4],["species",4],["specimens",4],["speculations",4],["sped",4],["sphere",4],["spies",4],["splendidly",4],["sportsmen",4],["sposo",4],["spud",4],["stammered",4],["starlit",4],["startlingly",4],["stationary",4],["stature",4],["steeper",4],["steeple",4],["stem",4],["stokes",4],["stooped",4],["stores",4],["straightforward",4],["striding",4],["strikingly",4],["struggles",4],["stuart",4],["stubborn",4],["studying",4],["stung",4],["subdue",4],["subjection",4],["subordinates",4],["sucked",4],["suggestions",4],["sulkily",4],["summon",4],["sung",4],["sunny",4],["superficial",4],["supplying",4],["surmise",4],["surmised",4],["surroundings",4],["survivor",4],["suspension",4],["suspiciously",4],["sweeping",4],["swifter",4],["swimming",4],["swinburne",4],["swing",4],["swisserland",4],["swore",4],["sworn",4],["symbolism",4],["sympathize",4],["systems",4],["tallest",4],["tangled",4],["temperate",4],["tempers",4],["tenth",4],["thankfully",4],["theatrical",4],["thicker",4],["thirsty",4],["thorn",4],["thorns",4],["threaten",4],["thrice",4],["thrilling",4],["throats",4],["throws",4],["thundered",4],["thunderstruck",4],["tickled",4],["tidy",4],["tinned",4],["tinted",4],["tints",4],["tobacco",4],["tooth",4],["torches",4],["torment",4],["towering",4],["traced",4],["trademark",4],["tramped",4],["trance",4],["transfer",4],["transfigured",4],["transparent",4],["travels",4],["tremendous",4],["trenches",4],["triumphant",4],["triviality",4],["tropics",4],["trunks",4],["tucked",4],["tulips",4],["tunnel",4],["turnip",4],["tweeds",4],["twin",4],["twinkled",4],["um",4],["un",4],["unanimous",4],["unavoidable",4],["unbroken",4],["unchanged",4],["uncivil",4],["unconcern",4],["unconnected",4],["understands",4],["undertakes",4],["uneasily",4],["unemployed",4],["unfathomable",4],["unfolded",4],["ungenerous",4],["unintelligible",4],["unite",4],["uniting",4],["unnecessarily",4],["unnoticed",4],["unpersuadable",4],["unpleasing",4],["unquestionable",4],["unsuspected",4],["untie",4],["unwillingly",4],["vapour",4],["varnished",4],["vengeance",4],["vent",4],["venturing",4],["verdict",4],["vex",4],["viewed",4],["vigorously",4],["vigour",4],["vindication",4],["viscountess",4],["visibly",4],["vitality",4],["voiceless",4],["vowed",4],["wagga",4],["waiters",4],["waits",4],["wanderers",4],["warmed",4],["wasting",4],["watches",4],["watchful",4],["watchfulness",4],["weaken",4],["weaker",4],["weeding",4],["weird",4],["westminster",4],["westward",4],["wheels",4],["widely",4],["wilder",4],["wildest",4],["willingness",4],["winked",4],["winning",4],["wint",4],["wiping",4],["wistfully",4],["withstand",4],["witnessing",4],["wonderland",4],["woodhouses",4],["worshipping",4],["wounding",4],["wrap",4],["wrath",4],["wreck",4],["wright",4],["wrinkles",4],["wrongs",4],["wrought",4],["yearly",4],["yielding",4],["zealous",4]],"transitions":[["of","the",3483],["in","the",2531],["to","be",1879],["it","was",1709],["to","the",1439],["i","am",1355],["and","the",1259],["it","is",1122],["in","a",1095],["he","was",1092],["he","had",1089],["on","the",980],["at","the",974],["of","a",950],["i","have",935],["with","a",911],["had","been",905],["she","had",848],["of","his",837],["she","was",837],["was","a",791],["said","the",768],["all","the",747],["that","he",745],["of","her",740],["could","not",731],["with","the",707],["for","the",692],["have","been",656],["a","little",622],["and","i",620],["did","not",618],["is","a",573],["there","was",568],["to","her",568],["they","were",560],["by","the",557],["from","the",552],["out","of",548],["i","want",546],["want","to",536],["the","other",531],["a","very",528],["and","he",528],["such","a",527],["was","not",522],["you","are",518],["in","his",511],["he","said",504],["the","little",495],["do","not",493],["would","be",493],["but","i",487],["of","it",486],["that","the",473],["the","same",470],["as","he",460],["that","she",456],["into","the",453],["to","see",452],["to","have",448],["she","could",443],["that","i",428],["and","a",427],["like","a",427],["for","a",422],["must","be",415],["i","do",412],["i","was",412],["one","of",409],["was","the",409],["will","be",408],["is","not",407],["a","great",405],["that","is",403],["and","she",397],["and","then",389],["you","know",389],["a","man",386],["do","you",380],["as","she",376],["as","a",371],["as","if",369],["i","can",368],["to","say",367],["would","have",367],["at","all",365],["if","you",364],["he","is",363],["there","is",363],["not","be",362],["would","not",361],["that","it",357],["the","world",351],["i","think",350],["as","to",346],["to","do",345],["her","own",343],["he","could",340],["as","the",337],["to","make",334],["you","will",327],["seemed","to",326],["but","the",324],["it","would",324],["the","first",324],["in","her",319],["the","whole",318],["had","not",316],["i","will",312],["they","had",310],["when","he",309],["i","should",306],["sort","of",304],["but","it",302],["his","own",302],["to","his",302],["i","know",298],["and","as",297],["and","that",293],["more","than",292],["to","me",292],["i","had",291],["but","he",289],["and","his",288],["to","him",288],["i","shall",286],["is","the",286],["be","a",285],["so","much",284],["to","a",280],["if","he",271],["a","few",270],["when","the",270],["could","be",269],["of","their",269],["you","have",269],["my","dear",268],["for","her",264],["and","it",263],["the","man",263],["the","very",260],["this","is",258],["what","i",256],["and","in",253],["the","house",251],["a","good",249],["was","in",249],["that","you",248],["of","them",247],["to","go",247],["with","her",247],["may","be",246],["that","was",246],["had","a",245],["if","i",245],["he","would",244],["of","all",243],["the","sea",243],["the","most",240],["at","last",238],["him","to",238],["might","be",238],["as","i",237],["with","his",236],["any","thing",234],["i","could",234],["who","had",234],["am","sure",233],["was","to",233],["all","that",230],["a","moment",227],["and","her",224],["he","did",224],["she","would",224],["to","you",224],["the","two",223],["they","are",223],["the","last",220],["not","to",218],["the","room",217],["at","least",216],["should","be",216],["her","to",212],["every","thing",211],["then","he",211],["was","very",211],["as","they",210],["on","his",210],["but","she",209],["enough","to",207],["father","brown",207],["she","is",207],["and","so",206],["as","it",205],["it","to",205],["of","this",205],["about","the",203],["of","course",201],["was","so",201],["began","to",200],["have","a",200],["to","give",200],["of","that",199],["not","know",198],["very","much",197],["we","are",197],["captain","wentworth",196],["going","to",196],["the","old",196],["the","door",195],["and","mrs",194],["and","was",194],["he","has",194],["and","when",193],["might","have",193],["of","my",193],["that","they",193],["of","him",192],["ought","to",191],["it","had",189],["must","have",189],["are","you",188],["as","you",188],["him","and",186],["when","i",186],["will","not",186],["not","have",185],["said","he",185],["and","to",184],["to","think",184],["be","the",182],["had","no",182],["her","sister",182],["i","must",182],["not","a",182],["and","they",181],["end","of",179],["the","next",179],["look","at",177],["over","the",177],["very","well",177],["you","think",177],["has","been",175],["her","father",175],["i","hope",175],["it","and",175],["of","being",175],["miss","woodhouse",174],["mr","elliot",174],["the","subject",174],["you","must",174],["the","great",172],["the","time",172],["with","him",171],["and","all",170],["at","a",170],["as","well",169],["his","head",169],["on","a",169],["tell","you",169],["and","there",168],["think","of",168],["able","to",167],["by","a",166],["i","don",166],["in","this",166],["kind","of",166],["like","the",166],["the","king",165],["i","cannot",164],["young","man",163],["when","they",162],["at","once",158],["have","no",158],["came","to",157],["had","the",157],["in","which",157],["on","her",157],["part","of",157],["we","have",157],["you","see",157],["after","a",156],["me","to",156],["say","that",156],["through","the",156],["who","was",156],["you","can",156],["and","with",155],["her","and",155],["of","mr",155],["which","she",155],["which","was",155],["could","have",154],["for","it",154],["her","mother",154],["in","their",154],["was","no",154],["i","suppose",153],["of","your",153],["great","deal",152],["i","never",152],["into","a",152],["which","he",152],["with","all",152],["frank","churchill",151],["you","would",151],["down","the",150],["if","it",150],["in","my",150],["looked","at",150],["of","what",150],["she","did",150],["the","way",150],["to","take",150],["up","the",150],["the","rest",149],["the","sky",149],["as","soon",148],["every","body",148],["the","only",148],["lady","russell",147],["soon","as",147],["for","his",146],["it","will",146],["you","were",146],["had","never",145],["i","would",145],["see","you",144],["to","tell",144],["i","believe",143],["up","to",143],["a","sort",142],["buster","bear",142],["she","said",142],["in","that",141],["the","light",141],["when","she",141],["a","long",140],["a","time",140],["he","saw",140],["not","the",140],["to","get",140],["to","hear",140],["i","need",139],["to","come",139],["and","said",138],["each","other",138],["know","what",138],["upon","the",138],["of","an",137],["to","know",137],["to","speak",137],["up","and",137],["for","him",136],["no","more",136],["sir","walter",136],["about","it",135],["it","in",135],["what","a",135],["what","is",135],["with","an",135],["be","so",134],["been","a",134],["for","you",134],["in","an",134],["should","not",133],["under","the",133],["and","you",132],["as","much",132],["but","you",132],["by","her",132],["colonel","brandon",132],["does","not",132],["the","end",132],["of","such",131],["this","was",131],["what","you",131],["you","may",131],["you","to",131],["or","two",130],["to","herself",130],["be","in",129],["it","all",129],["obliged","to",129],["of","some",129],["that","there",129],["the","others",129],["and","yet",128],["can","we",128],["so","very",128],["come","to",127],["i","did",127],["in","such",127],["said","she",127],["am","not",126],["and","mr",126],["i","ll",126],["is","very",126],["it","must",126],["should","have",126],["the","young",126],["went","on",126],["you","mean",126],["but","a",125],["miss","fairfax",125],["what","do",125],["you","and",125],["again","and",124],["of","any",124],["of","its",124],["in","all",123],["the","professor",123],["to","them",123],["used","to",123],["you","do",123],["all","this",122],["to","it",122],["have","not",121],["in","it",121],["was","all",121],["and","if",120],["is","so",120],["let","me",120],["of","mrs",120],["said","turnbull",120],["the","best",120],["to","keep",120],["too","much",120],["at","her",119],["well","as",119],["his","wife",118],["i","thought",118],["just","as",118],["of","those",118],["can","be",117],["do","it",117],["said","syme",117],["them","and",117],["a","most",116],["at","first",116],["for","me",116],["full","of",116],["is","no",116],["no","one",116],["said","alice",116],["than","the",116],["what","was",116],["all","her",115],["and","of",115],["for","my",115],["such","an",115],["and","had",114],["are","not",114],["he","looked",114],["i","dare",114],["a","different",113],["from","her",113],["have","the",113],["he","came",113],["his","eyes",113],["make","a",113],["miss","bates",113],["sir","john",113],["he","went",112],["know","that",112],["thank","you",112],["to","my",112],["if","we",111],["jane","fairfax",111],["little","joe",111],["made","a",111],["side","of",111],["there","were",111],["to","find",111],["was","quite",111],["be","very",110],["her","in",110],["him","in",110],["if","she",110],["is","to",110],["not","think",110],["they","could",110],["think","it",110],["to","look",110],["were","to",110],["with","them",110],["a","new",109],["an","hour",109],["dare","say",109],["nothing","to",109],["so","that",109],["be","sure",108],["i","wish",108],["it","might",108],["but","as",107],["for","some",107],["that","a",107],["thought","of",107],["very","good",107],["have","you",106],["he","will",106],["i","like",106],["shall","be",106],["assure","you",105],["from","his",105],["he","might",105],["man","who",105],["said","to",105],["the","evening",105],["them","to",105],["was","that",105],["what","she",105],["which","the",105],["before","the",104],["he","should",104],["which","had",104],["at","this",103],["but","that",103],["did","you",103],["his","face",103],["idea","of",103],["man","in",103],["she","must",103],["this","time",103],["we","shall",103],["see","the",102],["the","matter",102],["thought","it",102],["up","in",102],["what","he",102],["and","though",101],["the","garden",101],["a","woman",100],["at","his",100],["farmer","brown",100],["have","done",100],["the","table",100],["which","i",100],["all","his",99],["but","in",99],["had","to",99],["it","seemed",99],["much","as",99],["my","own",99],["the","priest",99],["and","what",98],["at","home",98],["that","we",98],["the","place",98],["towards","the",98],["tried","to",98],["with","me",98],["you","had",98],["against","the",97],["and","at",97],["but","there",97],["can","you",97],["go","to",97],["he","cried",97],["to","mrs",97],["was","as",97],["was","at",97],["a","word",96],["me","a",96],["she","might",96],["with","you",96],["and","by",95],["i","meant",95],["in","love",95],["lady","middleton",95],["some","time",95],["the","day",95],["the","more",95],["and","now",94],["but","they",94],["for","he",94],["if","they",94],["that","his",94],["the","green",94],["was","too",94],["we","must",94],["when","you",94],["any","body",93],["for","i",93],["it","as",93],["not","been",93],["rest","of",93],["so","many",93],["that","if",93],["time","to",93],["were","not",93],["across","the",92],["and","after",92],["by","his",92],["i","ve",92],["if","the",92],["in","spite",92],["was","now",92],["but","when",91],["him","with",91],["in","one",91],["like","that",91],["of","which",91],["round","the",91],["she","felt",91],["some","of",91],["spite","of",91],["the","road",91],["there","are",91],["to","feel",91],["to","mr",91],["we","were",91],["a","small",90],["at","him",90],["nothing","but",90],["ready","to",90],["saw","the",90],["wanted","to",90],["and","even",89],["and","on",89],["give","me",89],["glad","to",89],["of","every",89],["to","their",89],["a","story",88],["down","to",88],["it","with",88],["or","the",88],["she","thought",88],["was","an",88],["and","how",87],["i","assure",87],["looked","up",87],["no","doubt",87],["of","you",87],["only","to",87],["sat","down",87],["we","can",87],["along","the",86],["and","every",86],["and","miss",86],["it","the",86],["not","in",86],["show","you",86],["the","party",86],["the","window",86],["upon","a",86],["and","not",85],["be","done",85],["from","a",85],["he","must",85],["her","husband",85],["is","that",85],["it","were",85],["something","to",85],["them","all",85],["to","talk",85],["his","father",84],["i","mean",84],["in","some",84],["much","more",84],["not","at",84],["the","idea",84],["the","morning",84],["those","who",84],["was","only",84],["afraid","of",83],["have","had",83],["it","a",83],["man","of",83],["said","macian",83],["she","has",83],["they","would",83],["with","such",83],["your","sister",83],["among","the",82],["an","old",82],["and","for",82],["and","this",82],["felt","that",82],["had","seen",82],["he","knew",82],["i","saw",82],["in","every",82],["is","what",82],["one","thing",82],["she","saw",82],["the","truth",82],["to","all",82],["a","break",81],["after","all",81],["better","than",81],["but","if",81],["his","hand",81],["i","say",81],["must","not",81],["on","to",81],["seem","to",81],["the","country",81],["the","police",81],["the","poor",81],["think","i",81],["a","thing",80],["and","very",80],["any","other",80],["away","from",80],["him","as",80],["it","has",80],["the","moon",80],["then","the",80],["back","to",79],["but","not",79],["deal","of",79],["instead","of",79],["it","could",79],["like","it",79],["made","her",79],["man","with",79],["not","so",79],["than","i",79],["that","in",79],["they","will",79],["was","still",79],["were","all",79],["your","own",79],["and","more",78],["for","ever",78],["his","mother",78],["their","own",78],["want","of",78],["was","just",78],["when","it",78],["which","is",78],["him","a",77],["or","a",77],["tell","me",77],["than","she",77],["that","had",77],["the","queen",77],["to","marry",77],["you","for",77],["a","kind",76],["at","that",76],["been","the",76],["came","back",76],["father","and",76],["like","to",76],["they","have",76],["very","little",76],["who","is",76],["a","more",75],["after","the",75],["at","present",75],["been","so",75],["fond","of",75],["had","come",75],["he","thought",75],["herself","to",75],["likely","to",75],["only","a",75],["she","should",75],["such","as",75],["the","colonel",75],["to","any",75],["and","who",74],["be","no",74],["by","any",74],["can","do",74],["every","day",74],["her","as",74],["my","mother",74],["the","name",74],["the","present",74],["were","the",74],["will","you",74],["a","young",73],["all","my",73],["and","looked",73],["before","he",73],["enough","for",73],["half","a",73],["have","heard",73],["her","friend",73],["her","that",73],["her","with",73],["in","your",73],["of","mind",73],["she","found",73],["so","long",73],["the","moment",73],["them","in",73],["thing","that",73],["acquainted","with",72],["any","of",72],["could","see",72],["in","short",72],["of","our",72],["said","i",72],["she","knew",72],["state","of",72],["that","her",72],["the","least",72],["the","right",72],["where","the",72],["with","some",72],["with","this",72],["be","more",71],["far","as",71],["it","for",71],["it","may",71],["let","us",71],["nothing","of",71],["of","one",71],["said","in",71],["sense","of",71],["the","earth",71],["the","people",71],["the","wall",71],["way","to",71],["you","said",71],["he","felt",70],["her","eyes",70],["miss","dashwood",70],["much","of",70],["or","other",70],["the","ground",70],["the","miss",70],["the","top",70],["to","himself",70],["a","large",69],["a","letter",69],["at","any",69],["between","the",69],["like","this",69],["my","father",69],["need","not",69],["now","i",69],["see","him",69],["she","went",69],["think","you",69],["to","ask",69],["top","of",69],["was","going",69],["we","could",69],["went","to",69],["were","in",69],["asked","the",68],["been","in",68],["he","spoke",68],["know","it",68],["much","to",68],["of","life",68],["once","more",68],["she","will",68],["so","far",68],["the","doctor",68],["the","family",68],["thing","to",68],["to","leave",68],["to","meet",68],["was","his",68],["was","more",68],["what","the",68],["you","say",68],["a","low",67],["a","short",67],["and","emma",67],["are","the",67],["as","far",67],["at","hartfield",67],["have","to",67],["how","to",67],["i","may",67],["is","it",67],["so","well",67],["think","that",67],["to","this",67],["trying","to",67],["wish","to",67],["a","day",66],["cannot","be",66],["green","forest",66],["his","friend",66],["in","any",66],["in","town",66],["is","quite",66],["it","did",66],["mrs","clay",66],["mrs","musgrove",66],["no","longer",66],["not","only",66],["only","one",66],["so","he",66],["the","air",66],["this","morning",66],["time","of",66],["you","my",66],["a","voice",65],["and","elinor",65],["and","we",65],["any","one",65],["can","i",65],["emma","was",65],["have","seen",65],["i","see",65],["looking","at",65],["me","that",65],["the","case",65],["the","stars",65],["without","a",65],["a","friend",64],["a","gentleman",64],["a","question",64],["and","therefore",64],["before","she",64],["but","what",64],["for","an",64],["for","she",64],["for","them",64],["go","home",64],["he","began",64],["her","head",64],["in","fact",64],["might","not",64],["mrs","smith",64],["said","that",64],["saw","that",64],["sure","i",64],["that","could",64],["the","white",64],["to","morrow",64],["to","your",64],["what","it",64],["while","the",64],["you","that",64],["because","he",63],["because","it",63],["down","and",63],["for","all",63],["had","done",63],["how","much",63],["into","his",63],["knew","that",63],["may","have",63],["on","it",63],["so","i",63],["the","greatest",63],["to","try",63],["up","his",63],["as","possible",62],["being","in",62],["by","this",62],["few","minutes",62],["from","him",62],["head","and",62],["heard","of",62],["her","mind",62],["him","that",62],["i","made",62],["of","having",62],["on","one",62],["see","her",62],["take","a",62],["the","carriage",62],["the","face",62],["the","marquis",62],["the","middle",62],["they","came",62],["to","show",62],["well","i",62],["with","us",62],["you","re",62],["am","glad",61],["as","for",61],["be","as",61],["did","the",61],["emma","could",61],["has","a",61],["have","made",61],["he","asked",61],["he","were",61],["heard","the",61],["little","jackal",61],["ma","am",61],["me","and",61],["more","and",61],["on","that",61],["point","of",61],["talked","of",61],["than","a",61],["the","thing",61],["upon","my",61],["was","one",61],["air","of",60],["an","instant",60],["and","went",60],["are","very",60],["be","at",60],["had","just",60],["mean","to",60],["meant","to",60],["my","mind",60],["not","even",60],["not","like",60],["said","elinor",60],["said","emma",60],["than","he",60],["that","made",60],["the","good",60],["the","long",60],["the","sun",60],["wait","for",60],["which","they",60],["with","great",60],["you","could",60],["and","my",59],["are","all",59],["as","an",59],["as","his",59],["at","it",59],["between","them",59],["but","her",59],["even","the",59],["for","any",59],["go","back",59],["has","not",59],["he","seemed",59],["i","wonder",59],["in","front",59],["is","in",59],["is","only",59],["made","him",59],["made","me",59],["make","it",59],["quite","a",59],["said","father",59],["sight","of",59],["the","secretary",59],["the","smallest",59],["then","i",59],["they","must",59],["told","me",59],["where","he",59],["you","like",59],["a","fine",58],["and","no",58],["but","this",58],["could","only",58],["cried","the",58],["he","turned",58],["her","a",58],["him","for",58],["his","feet",58],["in","general",58],["john","knightley",58],["know","how",58],["knowledge","of",58],["miss","smith",58],["name","of",58],["reason","to",58],["said","mrs",58],["said","with",58],["see","that",58],["that","this",58],["the","fact",58],["the","pleasure",58],["the","street",58],["a","minute",57],["am","very",57],["be","able",57],["but","his",57],["come","in",57],["doubt","of",57],["had","already",57],["himself","and",57],["in","time",57],["on","which",57],["out","the",57],["said","mr",57],["that","mr",57],["the","cottage",57],["the","lady",57],["the","water",57],["the","word",57],["to","miss",57],["to","put",57],["a","mistake",56],["and","their",56],["but","for",56],["captain","benwick",56],["him","the",56],["i","always",56],["i","said",56],["know","the",56],["mock","turtle",56],["never","been",56],["out","to",56],["the","big",56],["the","black",56],["the","one",56],["they","all",56],["though","he",56],["though","she",56],["to","believe",56],["what","they",56],["young","lady",56],["came","out",55],["had","gone",55],["have","something",55],["he","heard",55],["his","life",55],["i","love",55],["is","all",55],["it","be",55],["just","like",55],["man","and",55],["no","i",55],["not","do",55],["not","quite",55],["only","the",55],["sorry","to",55],["that","would",55],["the","head",55],["the","president",55],["thing","in",55],["to","change",55],["to","understand",55],["way","of",55],["without","any",55],["you","want",55],["a","quiet",54],["about","you",54],["and","began",54],["but","at",54],["but","now",54],["but","to",54],["degree","of",54],["fell","into",54],["had","taken",54],["he","took",54],["herself","and",54],["house","and",54],["is","right",54],["long","as",54],["love","with",54],["my","word",54],["on","him",54],["opinion","of",54],["out","in",54],["right","to",54],["shall","not",54],["speak","to",54],["that","of",54],["the","dark",54],["the","mock",54],["the","river",54],["the","wind",54],["there","had",54],["was","always",54],["who","could",54],["a","certain",53],["all","over",53],["eyes","and",53],["face","of",53],["for","their",53],["front","of",53],["had","ever",53],["his","being",53],["it","said",53],["leave","it",53],["mother","and",53],["on","this",53],["one","day",53],["or","any",53],["the","children",53],["the","girl",53],["the","gryphon",53],["the","words",53],["to","that",53],["very","soon",53],["voice","of",53],["you","a",53],["you","i",53],["you","should",53],["about","a",52],["about","him",52],["almost","as",52],["are","a",52],["be","an",52],["but","with",52],["came","home",52],["could","do",52],["had","better",52],["her","for",52],["her","heart",52],["his","mind",52],["i","knew",52],["i","tell",52],["it","seems",52],["not","you",52],["of","us",52],["on","their",52],["over","his",52],["the","admiral",52],["the","hatter",52],["the","letter",52],["the","question",52],["the","red",52],["to","call",52],["to","day",52],["took","the",52],["two","or",52],["up","a",52],["we","go",52],["we","had",52],["were","a",52],["young","woman",52],["a","year",51],["all","these",51],["and","one",51],["be","of",51],["beginning","to",51],["but","still",51],["care","of",51],["glad","you",51],["good","deal",51],["it","but",51],["its","being",51],["make","the",51],["me","the",51],["not","what",51],["of","these",51],["old","man",51],["on","my",51],["or","three",51],["so","she",51],["sure","you",51],["talk","of",51],["than","to",51],["that","one",51],["the","passage",51],["time","and",51],["to","which",51],["was","here",51],["yes","i",51],["yes","said",51],["you","don",51],["a","mere",50],["a","week",50],["a","wonderful",50],["account","of",50],["all","to",50],["answered","the",50],["ask","me",50],["came","in",50],["crossed","the",50],["do","this",50],["even","in",50],["go","on",50],["going","on",50],["had","always",50],["half","an",50],["he","can",50],["how","was",50],["if","there",50],["it","just",50],["my","life",50],["next","morning",50],["no","other",50],["no","said",50],["once","upon",50],["out","and",50],["so","little",50],["the","kind",50],["thinking","of",50],["this","moment",50],["was","almost",50],["was","obliged",50],["was","of",50],["yes","that",50],["a","smile",49],["and","made",49],["and","marianne",49],["and","only",49],["and","see",49],["as","her",49],["because","i",49],["before","her",49],["believe","that",49],["beyond","the",49],["course","of",49],["even","to",49],["first","time",49],["good","morning",49],["good","night",49],["had","made",49],["have","never",49],["he","found",49],["he","replied",49],["his","hands",49],["how","are",49],["it","so",49],["looked","like",49],["me","in",49],["miss","taylor",49],["more","of",49],["no","that",49],["of","miss",49],["that","when",49],["the","fire",49],["the","new",49],["the","past",49],["though","it",49],["to","eat",49],["want","a",49],["was","your",49],["what","happened",49],["while","he",49],["who","are",49],["with","one",49],["you","did",49],["you","in",49],["you","really",49],["a","big",48],["a","second",48],["a","sudden",48],["am","ready",48],["and","your",48],["change","the",48],["drawing","room",48],["eyes","were",48],["face","and",48],["feel","that",48],["give","you",48],["had","passed",48],["he","didn",48],["in","law",48],["is","an",48],["it","at",48],["little","longer",48],["miss","elliot",48],["never","had",48],["now","and",48],["one","who",48],["same","time",48],["the","cross",48],["this","part",48],["to","fight",48],["to","finish",48],["was","it",48],["while","she",48],["with","it",48],["you","might",48],["you","something",48],["am","afraid",47],["and","anne",47],["anne","was",47],["edge","of",47],["had","had",47],["had","only",47],["he","made",47],["he","stood",47],["her","at",47],["i","might",47],["i","really",47],["is","one",47],["joe","otter",47],["known","to",47],["marianne","was",47],["may","not",47],["rather","than",47],["see","it",47],["she","looked",47],["that","all",47],["the","church",47],["the","edge",47],["the","sight",47],["the","three",47],["time","for",47],["way","home",47],["well","and",47],["where","did",47],["which","you",47],["will","have",47],["with","mr",47],["with","that",47],["a","bad",46],["a","bit",46],["a","boat",46],["a","look",46],["a","place",46],["and","be",46],["and","saw",46],["another","way",46],["as","this",46],["be","back",46],["be","said",46],["believe","it",46],["day","and",46],["far","from",46],["hand","and",46],["happened","to",46],["her","from",46],["his","voice",46],["in","its",46],["made","the",46],["me","again",46],["more","to",46],["put","it",46],["said","and",46],["story","about",46],["than","any",46],["the","park",46],["the","sort",46],["the","tailor",46],["then","she",46],["thing","at",46],["to","stay",46],["up","with",46],["was","soon",46],["we","will",46],["well","said",46],["whom","he",46],["with","which",46],["would","never",46],["all","about",45],["are","here",45],["as","ever",45],["be","quite",45],["be","seen",45],["but","we",45],["by","no",45],["come","and",45],["could","never",45],["did","it",45],["for","that",45],["had","left",45],["have","another",45],["have","thought",45],["him","at",45],["i","felt",45],["is","always",45],["left","the",45],["love","you",45],["made","up",45],["middle","of",45],["not","but",45],["of","me",45],["pleasure","of",45],["see","what",45],["she","heard",45],["sure","that",45],["that","mrs",45],["that","no",45],["the","better",45],["the","latter",45],["the","real",45],["the","side",45],["the","worst",45],["they","saw",45],["think","he",45],["to","walk",45],["to","what",45],["was","like",45],["was","waiting",45],["what","are",45],["who","have",45],["whom","she",45],["wished","to",45],["with","any",45],["with","my",45],["am","a",44],["and","could",44],["and","from",44],["away","and",44],["behind","the",44],["but","one",44],["coming","to",44],["door","and",44],["dreamed","of",44],["elinor","was",44],["face","was",44],["for","your",44],["found","it",44],["he","may",44],["how","do",44],["is","just",44],["is","nothing",44],["it","from",44],["it","i",44],["light","on",44],["light","was",44],["my","answer",44],["next","day",44],["of","edward",44],["off","the",44],["power","of",44],["say","to",44],["see","them",44],["stay","a",44],["the","car",44],["the","corner",44],["the","point",44],["the","second",44],["the","story",44],["this","for",44],["to","every",44],["turn","the",44],["way","it",44],["when","a",44],["why","should",44],["you","shall",44],["a","better",43],["a","child",43],["and","again",43],["and","left",43],["and","still",43],["appearance","of",43],["ask","one",43],["behind","him",43],["but","then",43],["different","way",43],["do","with",43],["give","him",43],["good","day",43],["had","she",43],["he","does",43],["her","the",43],["his","heart",43],["his","sword",43],["i","understand",43],["is","as",43],["my","brother",43],["not","help",43],["not","very",43],["seems","to",43],["still","more",43],["the","back",43],["the","child",43],["the","emperor",43],["the","lion",43],["the","town",43],["them","the",43],["them","with",43],["they","might",43],["they","should",43],["thousand","pounds",43],["to","an",43],["very","true",43],["was","nothing",43],["was","on",43],["was","really",43],["which","it",43],["you","stay",43],["about","her",42],["am","still",42],["am","tired",42],["and","put",42],["any","more",42],["at","midnight",42],["because","you",42],["before","i",42],["begin","again",42],["being","a",42],["could","fly",42],["finish","my",42],["for","mr",42],["had","given",42],["had","he",42],["happy","to",42],["he","added",42],["he","ran",42],["head","of",42],["her","face",42],["him","so",42],["himself","to",42],["home","is",42],["how","it",42],["is","different",42],["it","that",42],["left","at",42],["matter","of",42],["more","time",42],["my","friend",42],["my","heart",42],["need","a",42],["no","no",42],["of","harriet",42],["other","and",42],["piece","of",42],["please","let",42],["read","that",42],["regard","for",42],["some","quiet",42],["something","of",42],["still","thinking",42],["thought","he",42],["till","the",42],["to","another",42],["to","join",42],["to","whom",42],["was","rather",42],["we","take",42],["were","so",42],["what","if",42],["which","seemed",42],["you","cannot",42],["a","way",41],["a","whale",41],["all","in",41],["all","their",41],["as","long",41],["back","soon",41],["could","we",41],["ever","since",41],["from","one",41],["go","and",41],["had","heard",41],["happened","next",41],["he","wanted",41],["her","hand",41],["his","name",41],["in","and",41],["know","yet",41],["look","of",41],["made","this",41],["mrs","croft",41],["need","help",41],["need","more",41],["not","ready",41],["opportunity","of",41],["or","to",41],["quite","as",41],["saw","her",41],["sea","looked",41],["see","how",41],["she","began",41],["slow","down",41],["something","that",41],["speak","of",41],["stars","came",41],["tell","a",41],["that","again",41],["that","moment",41],["the","duchess",41],["the","night",41],["time","the",41],["to","avoid",41],["to","emma",41],["to","sit",41],["upon","it",41],["want","some",41],["we","try",41],["which","a",41],["which","her",41],["will","tell",41],["with","mrs",41],["your","day",41],["a","moving",40],["am","excited",40],["am","frustrated",40],["and","an",40],["and","found",40],["and","sister",40],["and","would",40],["another","idea",40],["be","happy",40],["boat","came",40],["but","no",40],["can","begin",40],["changed","my",40],["could","hardly",40],["different","ending",40],["for","listening",40],["from","it",40],["help","with",40],["home","and",40],["i","changed",40],["i","dreamed",40],["i","miss",40],["i","remember",40],["i","show",40],["in","bath",40],["in","london",40],["in","what",40],["keep","going",40],["last","train",40],["light","go",40],["me","decide",40],["me","i",40],["me","laugh",40],["miss","you",40],["moon","fell",40],["moving","light",40],["my","film",40],["my","thought",40],["new","film",40],["no","means",40],["off","his",40],["one","side",40],["other","side",40],["over","to",40],["people","who",40],["please","ask",40],["please","give",40],["please","leave",40],["please","read",40],["please","start",40],["please","turn",40],["please","wait",40],["quiet","city",40],["ready","now",40],["ready","yet",40],["replied","the",40],["said","it",40],["saw","him",40],["shall","have",40],["so","you",40],["start","over",40],["take","care",40],["the","ball",40],["the","men",40],["this","myself",40],["though","i",40],["to","let",40],["train","left",40],["try","a",40],["try","again",40],["try","to",40],["was","her",40],["was","over",40],["was","something",40],["was","sure",40],["we","slow",40],["whale","crossed",40],["what","can",40],["when","we",40],["which","must",40],["who","were",40],["wonderful","surprise",40],["you","feeling",40],["you","later",40],["young","ladies",40],["a","face",39],["a","person",39],["advantage","of",39],["am","i",39],["an","end",39],["as","we",39],["at","randalls",39],["been","very",39],["determined","to",39],["either","of",39],["equal","to",39],["fear","of",39],["for","this",39],["found","that",39],["from","that",39],["gave","her",39],["give","her",39],["hair","and",39],["her","brother",39],["his","way",39],["hope","you",39],["i","ever",39],["in","our",39],["indeed","i",39],["is","this",39],["it","by",39],["it","does",39],["it","up",39],["it","very",39],["left","her",39],["looked","down",39],["much","in",39],["of","both",39],["or","even",39],["pleased","with",39],["pleasure","in",39],["saw","a",39],["she","came",39],["talk","to",39],["the","trees",39],["time","he",39],["to","live",39],["told","him",39],["told","you",39],["turnbull","with",39],["was","gone",39],["we","do",39],["whole","of",39],["will","do",39],["without","the",39],["you","all",39],["a","mile",38],["a","slight",38],["a","state",38],["again","to",38],["and","seemed",38],["and","such",38],["anne","had",38],["close","to",38],["dear","miss",38],["felt","the",38],["from","their",38],["got","to",38],["had","all",38],["have","found",38],["have","it",38],["he","never",38],["here","is",38],["him","from",38],["is","he",38],["it","he",38],["make","her",38],["man","was",38],["never","have",38],["not","see",38],["of","something",38],["only","of",38],["put","the",38],["quite","so",38],["returned","to",38],["so","the",38],["soon","afterwards",38],["stood","up",38],["take","the",38],["than","ever",38],["the","drawing",38],["the","gentleman",38],["the","small",38],["the","third",38],["their","being",38],["they","went",38],["till","she",38],["to","catch",38],["to","such",38],["to","wait",38],["told","her",38],["turned","to",38],["very","pretty",38],["what","had",38],["what","would",38],["will","never",38],["with","their",38],["with","your",38],["would","do",38],["you","not",38],["allowed","to",37],["and","twenty",37],["appeared","to",37],["as","that",37],["ashamed","of",37],["at","one",37],["back","and",37],["by","mr",37],["by","some",37],["captain","harville",37],["emma","had",37],["fact","that",37],["her","daughter",37],["him","but",37],["him","on",37],["hold","of",37],["how","could",37],["is","too",37],["it","out",37],["john","dashwood",37],["less","than",37],["little","red",37],["me","as",37],["must","go",37],["near","the",37],["necessary","to",37],["not","say",37],["not","that",37],["nothing","could",37],["or","not",37],["run","away",37],["that","any",37],["that","will",37],["the","common",37],["the","course",37],["the","devil",37],["the","front",37],["the","grass",37],["the","weather",37],["the","wood",37],["them","as",37],["think","the",37],["to","hartfield",37],["to","help",37],["upon","his",37],["was","by",37],["was","most",37],["were","at",37],["who","would",37],["a","strong",36],["an","excellent",36],["and","almost",36],["and","harriet",36],["and","while",36],["anxious","to",36],["are","so",36],["as","in",36],["be","made",36],["but","my",36],["by","it",36],["depend","upon",36],["for","they",36],["here","and",36],["how","he",36],["i","only",36],["i","ought",36],["in","him",36],["it","should",36],["last","night",36],["listen","to",36],["looked","as",36],["most","of",36],["not","believe",36],["on","and",36],["other","people",36],["out","a",36],["over","and",36],["people","of",36],["place","where",36],["say","it",36],["set","off",36],["some","one",36],["ten","minutes",36],["the","court",36],["the","difference",36],["the","grey",36],["the","prince",36],["there","will",36],["they","did",36],["to","listen",36],["to","us",36],["too","late",36],["very","happy",36],["was","impossible",36],["was","there",36],["was","with",36],["we","should",36],["were","very",36],["whether","it",36],["wish","i",36],["and","some",35],["and","walked",35],["and","without",35],["at","barton",35],["attached","to",35],["attention","to",35],["away","with",35],["back","again",35],["been","at",35],["but","mr",35],["called","out",35],["for","though",35],["from","any",35],["gave","him",35],["had","in",35],["he","and",35],["her","being",35],["her","life",35],["his","companion",35],["hope","of",35],["if","a",35],["is","my",35],["is","really",35],["is","something",35],["just","now",35],["like","an",35],["made","no",35],["not","mean",35],["of","marianne",35],["of","no",35],["on","such",35],["on","your",35],["one","could",35],["over","it",35],["shall","i",35],["silence","and",35],["style","of",35],["sure","of",35],["take","it",35],["talk","about",35],["than","his",35],["than","that",35],["than","you",35],["the","beginning",35],["the","dormouse",35],["the","mouse",35],["the","sound",35],["there","could",35],["though","the",35],["to","prevent",35],["took","a",35],["very","glad",35],["was","looking",35],["we","may",35],["weston","was",35],["am","going",34],["and","good",34],["and","have",34],["be","all",34],["being","so",34],["being","the",34],["by","all",34],["can","see",34],["corner","of",34],["feelings","of",34],["for","having",34],["found","the",34],["have","given",34],["he","sat",34],["her","spirits",34],["house","in",34],["how","can",34],["how","she",34],["i","beg",34],["i","heard",34],["if","not",34],["in","vain",34],["it","can",34],["little","boy",34],["low","voice",34],["not","come",34],["not","much",34],["not","want",34],["now","that",34],["object","of",34],["of","great",34],["of","seeing",34],["one","to",34],["only","in",34],["she","believed",34],["she","does",34],["she","spoke",34],["should","like",34],["since","the",34],["soon","be",34],["sure","it",34],["talking","of",34],["talking","to",34],["than","her",34],["that","might",34],["that","my",34],["that","time",34],["the","brahmin",34],["the","event",34],["the","utmost",34],["the","voice",34],["this","man",34],["to","send",34],["to","work",34],["upon","her",34],["was","perfectly",34],["were","both",34],["who","has",34],["worse","than",34],["you","ever",34],["a","hurry",33],["a","matter",33],["a","point",33],["a","pretty",33],["again","in",33],["all","of",33],["and","captain",33],["and","down",33],["and","make",33],["and","were",33],["as","of",33],["aware","of",33],["charles","hayter",33],["dear","emma",33],["entered","the",33],["for","what",33],["had","any",33],["have","known",33],["having","a",33],["her","so",33],["hour","of",33],["is","there",33],["is","your",33],["know","you",33],["left","to",33],["may","i",33],["me","for",33],["much","the",33],["none","of",33],["not","seem",33],["nothing","else",33],["of","spirits",33],["of","two",33],["one","can",33],["out","into",33],["people","in",33],["room","and",33],["say","you",33],["she","wanted",33],["she","wished",33],["that","as",33],["the","advantage",33],["the","bottom",33],["the","highest",33],["the","mere",33],["then","it",33],["to","bath",33],["to","begin",33],["to","some",33],["understand","the",33],["voice","and",33],["was","and",33],["which","were",33],["will","soon",33],["with","no",33],["would","you",33],["you","the",33],["an","air",32],["an","idea",32],["and","ran",32],["and","which",32],["anne","could",32],["any","rate",32],["are","quite",32],["as","fast",32],["as","mrs",32],["at","them",32],["away","to",32],["been","able",32],["been","to",32],["brother","and",32],["by","him",32],["can","have",32],["capable","of",32],["cried","out",32],["day","or",32],["disposed","to",32],["during","the",32],["even","if",32],["fast","as",32],["few","moments",32],["friend","of",32],["had","said",32],["have","any",32],["he","really",32],["hear","the",32],["him","by",32],["his","mouth",32],["i","told",32],["impossible","to",32],["in","order",32],["in","silence",32],["is","i",32],["it","came",32],["know","i",32],["little","man",32],["men","who",32],["more","like",32],["never","was",32],["no","time",32],["not","being",32],["not","i",32],["now","you",32],["of","good",32],["one","is",32],["one","or",32],["power","to",32],["rather","a",32],["reached","the",32],["said","his",32],["soon","after",32],["sure","he",32],["sure","to",32],["the","happiness",32],["the","march",32],["then","said",32],["there","he",32],["thing","was",32],["this","and",32],["those","of",32],["till","he",32],["to","each",32],["to","elinor",32],["to","one",32],["together","and",32],["tone","of",32],["turning","to",32],["under","a",32],["under","his",32],["very","great",32],["view","of",32],["whether","he",32],["which","could",32],["why","i",32],["wish","you",32],["with","its",32],["with","so",32],["you","be",32],["you","ll",32],["a","doubt",31],["a","family",31],["a","general",31],["a","half",31],["a","hundred",31],["all","i",31],["all","your",31],["and","came",31],["and","took",31],["appear","to",31],["be","to",31],["believe","in",31],["body","else",31],["come","back",31],["down","on",31],["due","to",31],["elton","was",31],["every","one",31],["for","one",31],["forward","to",31],["got","a",31],["had","an",31],["had","nothing",31],["harriet","smith",31],["harriet","was",31],["having","been",31],["heard","a",31],["heard","him",31],["her","first",31],["herself","in",31],["his","daughter",31],["his","side",31],["his","son",31],["how","the",31],["however","i",31],["i","came",31],["in","being",31],["in","england",31],["made","it",31],["making","a",31],["many","of",31],["maple","grove",31],["march","hare",31],["morning","and",31],["nature","of",31],["never","be",31],["never","seen",31],["not","one",31],["occurred","to",31],["of","man",31],["of","pleasure",31],["of","yours",31],["on","earth",31],["on","every",31],["on","them",31],["on","with",31],["perhaps","it",31],["presence","of",31],["proof","of",31],["robert","martin",31],["said","dr",31],["sake","of",31],["so","it",31],["something","more",31],["sound","of",31],["that","every",31],["the","french",31],["the","power",31],["the","sake",31],["them","at",31],["there","and",31],["to","bed",31],["to","read",31],["to","stop",31],["very","bad",31],["was","sitting",31],["what","did",31],["what","to",31],["which","made",31],["which","might",31],["will","make",31],["within","a",31],["would","go",31],["a","degree",30],["a","house",30],["a","rather",30],["as","good",30],["back","of",30],["be","allowed",30],["be","too",30],["be","with",30],["because","she",30],["before","and",30],["beg","your",30],["belong","to",30],["by","such",30],["change","of",30],["could","he",30],["day","of",30],["elinor","had",30],["every","other",30],["fir","tree",30],["for","herself",30],["from","them",30],["gone","to",30],["had","got",30],["had","his",30],["have","her",30],["he","gave",30],["he","ought",30],["he","told",30],["her","of",30],["her","very",30],["him","of",30],["his","seat",30],["i","feel",30],["interest","in",30],["it","looked",30],["it","ought",30],["laughing","brook",30],["life","and",30],["little","of",30],["long","and",30],["man","had",30],["man","is",30],["manner","of",30],["many","years",30],["not","give",30],["nothing","more",30],["notice","of",30],["of","god",30],["of","going",30],["of","other",30],["off","with",30],["or","at",30],["out","for",30],["seen","him",30],["shall","we",30],["she","cried",30],["she","sat",30],["table","and",30],["the","business",30],["the","crown",30],["the","duke",30],["the","hill",30],["the","laughing",30],["the","sword",30],["the","village",30],["them","a",30],["though","not",30],["up","at",30],["very","few",30],["was","but",30],["was","he",30],["was","such",30],["we","all",30],["woman","of",30],["you","ve",30],["your","father",30],["a","thousand",29],["and","here",29],["and","looking",29],["and","sat",29],["are","going",29],["are","in",29],["as","usual",29],["be","gone",29],["bear","to",29],["behaviour","to",29],["by","and",29],["call","it",29],["camden","place",29],["came","into",29],["come","on",29],["comfort","of",29],["danger","of",29],["down","at",29],["down","in",29],["expectation","of",29],["few","days",29],["find","it",29],["from","being",29],["gave","a",29],["had","fallen",29],["had","found",29],["had","so",29],["had","some",29],["hat","and",29],["have","nothing",29],["he","put",29],["he","says",29],["he","stopped",29],["him","was",29],["his","eye",29],["his","house",29],["his","manner",29],["house","of",29],["i","fear",29],["i","found",29],["into","it",29],["it","again",29],["little","more",29],["made","of",29],["mean","that",29],["met","with",29],["miss","steeles",29],["much","for",29],["never","heard",29],["never","saw",29],["nothing","in",29],["now","he",29],["now","to",29],["of","things",29],["on","each",29],["perhaps","the",29],["poor","little",29],["project","gutenberg",29],["read","it",29],["said","marianne",29],["said","nothing",29],["see","a",29],["seeing","him",29],["side","and",29],["something","in",29],["such","things",29],["syme","had",29],["that","very",29],["the","appearance",29],["the","floor",29],["the","person",29],["the","secret",29],["the","usual",29],["there","would",29],["things","that",29],["to","spend",29],["two","men",29],["up","as",29],["use","of",29],["waiting","for",29],["was","ready",29],["was","silent",29],["way","and",29],["who","can",29],["who","seemed",29],["wish","of",29],["young","people",29],["a","much",28],["a","piece",28],["a","secret",28],["affection","for",28],["almost","every",28],["and","most",28],["and","never",28],["as","any",28],["at","me",28],["at","my",28],["back","in",28],["be","better",28],["be","found",28],["be","satisfied",28],["billy","mink",28],["blue","eyes",28],["but","of",28],["by","an",28],["by","that",28],["can","hardly",28],["certain","that",28],["colonel","campbell",28],["did","so",28],["do","that",28],["end","to",28],["engaged","to",28],["exactly","the",28],["first","to",28],["five","minutes",28],["fixed","on",28],["for","being",28],["for","such",28],["for","us",28],["friend","and",28],["get","out",28],["give","the",28],["good","will",28],["habit","of",28],["had","once",28],["happiness","of",28],["happy","and",28],["have","come",28],["have","some",28],["he","got",28],["he","walked",28],["hear","of",28],["heart","was",28],["his","back",28],["his","brother",28],["his","great",28],["his","manners",28],["i","declare",28],["in","no",28],["it","now",28],["it","on",28],["last","he",28],["like","one",28],["line","of",28],["lived","in",28],["make","him",28],["me","said",28],["me","with",28],["midst","of",28],["my","head",28],["number","of",28],["of","colonel",28],["of","doing",28],["of","each",28],["of","men",28],["of","so",28],["oh","i",28],["one","and",28],["open","and",28],["place","in",28],["possibility","of",28],["right","and",28],["said","evan",28],["she","added",28],["she","hoped",28],["she","were",28],["so","good",28],["some","other",28],["staring","at",28],["tell","her",28],["the","bank",28],["the","city",28],["the","comfort",28],["the","company",28],["the","contrary",28],["the","direction",28],["the","open",28],["the","sense",28],["the","streets",28],["the","visit",28],["then","you",28],["there","must",28],["thing","i",28],["this","way",28],["thought","you",28],["time","in",28],["to","pay",28],["towards","her",28],["ve","got",28],["was","said",28],["weston","and",28],["where","they",28],["which","would",28],["world","to",28],["you","as",28],["your","pardon",28],["a","white",27],["above","the",27],["after","that",27],["again","with",27],["all","those",27],["all","was",27],["am","so",27],["am","the",27],["an","opportunity",27],["and","did",27],["and","nothing",27],["attachment","to",27],["be","some",27],["be","supposed",27],["because","they",27],["before","him",27],["better","for",27],["but","even",27],["by","one",27],["came","a",27],["came","from",27],["can","it",27],["convinced","that",27],["cried","emma",27],["elinor","could",27],["excuse","me",27],["for","many",27],["gingerbread","boy",27],["give","up",27],["good","natured",27],["good","to",27],["half","chick",27],["has","no",27],["he","continued",27],["he","knows",27],["hear","it",27],["her","she",27],["him","he",27],["him","like",27],["his","hair",27],["i","confess",27],["in","mr",27],["it","she",27],["just","the",27],["just","what",27],["knew","the",27],["know","he",27],["little","half",27],["long","enough",27],["long","time",27],["miss","steele",27],["necessity","of",27],["no","such",27],["not","it",27],["not","speak",27],["of","herself",27],["of","mine",27],["old","pasture",27],["one","morning",27],["opened","the",27],["or","in",27],["order","to",27],["other","end",27],["pair","of",27],["pretend","to",27],["quarter","of",27],["resolved","to",27],["satisfied","with",27],["seemed","as",27],["seen","a",27],["seen","the",27],["shall","never",27],["she","never",27],["she","ought",27],["shook","his",27],["sit","down",27],["that","at",27],["that","can",27],["that","sort",27],["that","way",27],["that","your",27],["the","affair",27],["the","entrance",27],["the","evil",27],["the","feelings",27],["the","fox",27],["the","future",27],["the","heart",27],["the","high",27],["the","horses",27],["the","ladies",27],["the","master",27],["the","nature",27],["the","neighbourhood",27],["them","for",27],["they","can",27],["think","we",27],["time","she",27],["to","anne",27],["to","kill",27],["turnbull","and",27],["up","on",27],["us","all",27],["very","kind",27],["very","likely",27],["very","long",27],["was","afraid",27],["was","coming",27],["was","never",27],["was","standing",27],["well","that",27],["went","out",27],["whom","i",27],["a","dream",26],["a","girl",26],["a","heavy",26],["a","while",26],["about","them",26],["always","been",26],["and","lady",26],["and","mother",26],["and","stood",26],["and","told",26],["and","two",26],["are","to",26],["are","too",26],["as","one",26],["asked","syme",26],["at","lyme",26],["away","the",26],["best","of",26],["but","from",26],["but","on",26],["can","never",26],["chance","of",26],["come","down",26],["common","sense",26],["continued","to",26],["could","make",26],["did","he",26],["do","for",26],["does","it",26],["door","of",26],["even","as",26],["except","that",26],["felt","it",26],["figure","of",26],["for","every",26],["for","marianne",26],["for","mrs",26],["for","nothing",26],["found","herself",26],["found","himself",26],["from","my",26],["go","with",26],["had","received",26],["hard","to",26],["have","i",26],["he","couldn",26],["her","by",26],["him","out",26],["his","family",26],["house","was",26],["however","was",26],["i","didn",26],["leave","the",26],["little","fir",26],["look","and",26],["me","at",26],["means","of",26],["mind","and",26],["mind","to",26],["mr","shepherd",26],["much","better",26],["no","use",26],["not","allow",26],["not","look",26],["not","make",26],["not","understand",26],["not","yet",26],["now","said",26],["of","himself",26],["of","nothing",26],["of","sight",26],["old","fashioned",26],["one","else",26],["or","of",26],["out","his",26],["out","with",26],["perhaps","you",26],["possible","that",26],["replied","elinor",26],["resolution","of",26],["so","often",26],["spoken","of",26],["superior","to",26],["suppose","that",26],["sure","she",26],["syme","with",26],["that","such",26],["that","their",26],["that","to",26],["the","castle",26],["the","caterpillar",26],["the","engagement",26],["the","general",26],["the","midst",26],["the","rabbit",26],["the","strange",26],["the","woman",26],["then","they",26],["they","do",26],["think","him",26],["this","very",26],["thought","alice",26],["thought","that",26],["to","assist",26],["to","break",26],["to","bring",26],["to","play",26],["to","return",26],["to","town",26],["use","to",26],["very","fine",26],["was","already",26],["was","enough",26],["which","in",26],["why","do",26],["why","you",26],["will","give",26],["with","what",26],["without","being",26],["would","rather",26],["years","ago",26],["you","never",26],["you","please",26],["a","black",25],["a","lot",25],["a","pause",25],["a","strange",25],["a","third",25],["about","and",25],["after","her",25],["all","day",25],["all","right",25],["am","quite",25],["among","them",25],["and","has",25],["and","jane",25],["and","rather",25],["any","such",25],["at","their",25],["be","called",25],["be","married",25],["been","used",25],["before","they",25],["but","very",25],["but","was",25],["by","their",25],["can","only",25],["come","from",25],["consciousness","of",25],["cried","marianne",25],["down","with",25],["ever","be",25],["expected","to",25],["felt","a",25],["for","half",25],["for","himself",25],["forced","to",25],["found","her",25],["from","all",25],["from","which",25],["give","them",25],["good","humoured",25],["had","it",25],["had","known",25],["hands","and",25],["heard","it",25],["her","feelings",25],["her","side",25],["her","thoughts",25],["her","voice",25],["him","up",25],["his","friends",25],["his","shoulder",25],["how","very",25],["if","one",25],["in","another",25],["in","so",25],["is","now",25],["is","such",25],["it","off",25],["it","only",25],["it","possible",25],["it","you",25],["kellynch","hall",25],["knew","it",25],["knightley","and",25],["know","him",25],["lady","dalrymple",25],["like","him",25],["listened","to",25],["little","gingerbread",25],["made","his",25],["me","if",25],["me","of",25],["men","of",25],["moment","of",25],["my","love",25],["no","idea",25],["no","reason",25],["not","go",25],["of","and",25],["of","buster",25],["of","captain",25],["of","little",25],["of","thing",25],["of","time",25],["of","white",25],["old","gentleman",25],["one","has",25],["only","by",25],["open","the",25],["out","again",25],["put","on",25],["sammy","jay",25],["set","of",25],["she","gave",25],["sir","said",25],["sitting","in",25],["something","like",25],["that","emma",25],["that","has",25],["the","baby",25],["the","campbells",25],["the","change",25],["the","figure",25],["the","hermit",25],["the","honour",25],["the","year",25],["there","in",25],["think","she",25],["this","evening",25],["to","explain",25],["to","laugh",25],["to","move",25],["to","shew",25],["to","turn",25],["to","visit",25],["turnbull","was",25],["turned","his",25],["two","of",25],["unable","to",25],["up","for",25],["very","different",25],["what","we",25],["whether","she",25],["you","ought",25],["you","remember",25],["your","friend",25],["a","happy",24],["a","heart",24],["a","lady",24],["a","part",24],["a","single",24],["a","tone",24],["a","visit",24],["a","wife",24],["about","in",24],["about","this",24],["above","all",24],["and","elizabeth",24],["and","felt",24],["and","having",24],["and","indeed",24],["and","is",24],["and","perhaps",24],["as","might",24],["as","there",24],["at","an",24],["be","afraid",24],["be","expected",24],["be","his",24],["begun","to",24],["come","out",24],["doubt","that",24],["down","a",24],["eager","to",24],["edward","and",24],["favour","of",24],["for","as",24],["for","more",24],["from","this",24],["given","her",24],["got","up",24],["had","i",24],["happy","in",24],["have","always",24],["have","said",24],["he","called",24],["he","only",24],["head","to",24],["heart","and",24],["her","more",24],["his","feelings",24],["his","first",24],["his","hat",24],["his","long",24],["how","you",24],["however","he",24],["i","ask",24],["i","got",24],["is","more",24],["it","made",24],["it","not",24],["just","in",24],["justice","to",24],["letter","from",24],["many","a",24],["moment","and",24],["mr","glass",24],["mrs","harville",24],["never","could",24],["not","bear",24],["not","for",24],["not","hear",24],["nothing","at",24],["of","more",24],["of","people",24],["off","and",24],["off","to",24],["one","would",24],["only","for",24],["or","i",24],["over","a",24],["over","her",24],["person","who",24],["round","and",24],["same","moment",24],["sense","and",24],["should","never",24],["so","as",24],["so","soon",24],["suppose","you",24],["supposed","to",24],["syme","was",24],["that","nothing",24],["that","some",24],["that","though",24],["that","were",24],["the","atheist",24],["the","consequence",24],["the","cook",24],["the","crofts",24],["the","distance",24],["the","effect",24],["the","english",24],["the","occasion",24],["the","shop",24],["the","snow",24],["the","tiger",24],["their","acquaintance",24],["them","both",24],["there","being",24],["these","things",24],["they","both",24],["they","walked",24],["thing","is",24],["thing","of",24],["this","he",24],["this","place",24],["through","a",24],["to","alice",24],["to","harriet",24],["to","hold",24],["to","hope",24],["to","london",24],["to","observe",24],["to","set",24],["to","stand",24],["to","write",24],["trees","and",24],["until","he",24],["up","into",24],["very","far",24],["was","certainly",24],["was","out",24],["was","then",24],["where","she",24],["while","they",24],["woman","who",24],["would","give",24],["would","make",24],["you","need",24],["a","beautiful",23],["a","tall",23],["a","tree",23],["agree","with",23],["all","he",23],["always","be",23],["am","sorry",23],["and","do",23],["anne","elliot",23],["answer","for",23],["be","always",23],["be","on",23],["be","only",23],["believe","i",23],["but","by",23],["but","how",23],["but","mrs",23],["but","why",23],["by","every",23],["by","mrs",23],["cold","and",23],["colonel","wallis",23],["could","give",23],["dashwood","was",23],["done","for",23],["down","again",23],["effect","of",23],["every","moment",23],["exactly","what",23],["eyes","of",23],["father","had",23],["felt","as",23],["for","harriet",23],["for","we",23],["great","many",23],["had","expected",23],["had","something",23],["have","felt",23],["heard","that",23],["her","family",23],["her","good",23],["her","on",23],["her","opinion",23],["here","i",23],["him","again",23],["him","i",23],["his","sister",23],["how","i",23],["however","she",23],["i","fancy",23],["i","went",23],["i","were",23],["in","company",23],["indeed","it",23],["is","said",23],["it","into",23],["its","own",23],["knew","what",23],["let","the",23],["light","of",23],["little","priest",23],["little","way",23],["long","ago",23],["loss","of",23],["macian","with",23],["make","me",23],["marianne","and",23],["men","in",23],["miss","dashwoods",23],["mother","was",23],["my","opinion",23],["myself","to",23],["never","to",23],["now","she",23],["object","to",23],["of","lady",23],["of","sir",23],["off","in",23],["on","me",23],["on","mrs",23],["only","be",23],["out","at",23],["red","hair",23],["sent","for",23],["share","of",23],["she","and",23],["should","think",23],["smile","and",23],["something","else",23],["story","of",23],["subject","of",23],["tell","the",23],["that","day",23],["that","miss",23],["the","cat",23],["the","crow",23],["the","eyes",23],["the","hope",23],["the","law",23],["the","policeman",23],["the","rain",23],["the","reason",23],["the","smiling",23],["the","tree",23],["these","were",23],["they","passed",23],["thing","for",23],["think","so",23],["think","they",23],["to","captain",23],["to","follow",23],["to","myself",23],["to","our",23],["two","thousand",23],["us","to",23],["venture","to",23],["very","often",23],["voice","that",23],["was","for",23],["was","indeed",23],["was","she",23],["way","that",23],["we","cannot",23],["well","be",23],["were","more",23],["which","his",23],["why","did",23],["will","find",23],["wishing","to",23],["you","he",23],["a","change",22],["a","curious",22],["a","fortnight",22],["a","hint",22],["a","light",22],["a","pity",22],["a","pleasant",22],["a","quarter",22],["a","real",22],["a","sensible",22],["about","his",22],["about","me",22],["across","to",22],["after","his",22],["all","and",22],["and","happy",22],["and","look",22],["and","will",22],["ask","you",22],["at","mrs",22],["be","taken",22],["been","there",22],["been","too",22],["bit","of",22],["blacky","the",22],["bottom","of",22],["but","had",22],["by","them",22],["can","tell",22],["consequence","of",22],["could","think",22],["de","worms",22],["delighted","to",22],["do","as",22],["done","it",22],["each","side",22],["else","to",22],["emma","and",22],["family","and",22],["find","a",22],["first","of",22],["from","an",22],["garden","and",22],["gold","and",22],["good","humour",22],["had","at",22],["had","very",22],["have","an",22],["have","told",22],["he","left",22],["her","again",22],["her","but",22],["his","black",22],["his","coming",22],["his","nose",22],["home","to",22],["however","it",22],["i","come",22],["impossible","for",22],["impression","of",22],["in","great",22],["in","many",22],["in","mrs",22],["inclined","to",22],["into","her",22],["is","of",22],["it","down",22],["know","where",22],["last","the",22],["let","him",22],["let","it",22],["little","pool",22],["live","in",22],["long","before",22],["look","like",22],["man","to",22],["miss","musgroves",22],["moment","to",22],["my","feelings",22],["my","name",22],["my","poor",22],["name","is",22],["not","an",22],["not","get",22],["not","merely",22],["notion","of",22],["now","in",22],["now","the",22],["of","another",22],["of","highbury",22],["old","friend",22],["on","being",22],["out","from",22],["perhaps","he",22],["pleasure","to",22],["plenty","of",22],["red","hen",22],["return","of",22],["return","to",22],["saw","it",22],["say","i",22],["say","what",22],["saying","that",22],["she","may",22],["she","tried",22],["sister","and",22],["son","and",22],["speaking","of",22],["still","in",22],["than","they",22],["that","man",22],["that","something",22],["the","elephant",22],["the","fish",22],["the","following",22],["the","hall",22],["the","horse",22],["the","instrument",22],["the","necessity",22],["the","presence",22],["the","spot",22],["the","stranger",22],["their","heads",22],["their","way",22],["they","re",22],["thing","else",22],["thought","the",22],["time","there",22],["to","and",22],["to","answer",22],["to","attend",22],["to","lose",22],["to","receive",22],["to","watch",22],["understand","you",22],["very","sure",22],["went","away",22],["were","quite",22],["were","still",22],["weston","had",22],["what","could",22],["when","her",22],["while","i",22],["white","rabbit",22],["who","will",22],["willing","to",22],["with","two",22],["yet","he",22],["your","brother",22],["your","majesty",22],["a","considerable",21],["a","high",21],["a","manner",21],["a","pleasure",21],["a","well",21],["a","whole",21],["acquaintance","with",21],["after","him",21],["agreed","to",21],["almost","to",21],["always","a",21],["and","just",21],["and","must",21],["and","say",21],["and","soon",21],["and","thought",21],["any","time",21],["as","could",21],["as","little",21],["as","mr",21],["asked","turnbull",21],["be","and",21],["be","here",21],["been","long",21],["been","more",21],["before","them",21],["but","all",21],["but","however",21],["but","without",21],["came","the",21],["comfort","to",21],["could","hear",21],["could","she",21],["could","you",21],["cried","mrs",21],["curiosity","to",21],["day","to",21],["deal","more",21],["deal","to",21],["delighted","with",21],["difference","between",21],["do","any",21],["do","i",21],["door","was",21],["down","by",21],["even","for",21],["fairfax","and",21],["fancy","that",21],["fell","on",21],["figure","in",21],["find","that",21],["found","a",21],["friend","to",21],["from","mrs",21],["from","you",21],["given","to",21],["grandfather","frog",21],["had","brought",21],["had","such",21],["half","of",21],["have","got",21],["have","him",21],["her","situation",21],["herself","that",21],["himself","in",21],["his","behaviour",21],["his","sisters",21],["hope","that",21],["in","highbury",21],["in","those",21],["in","with",21],["it","appeared",21],["it","cannot",21],["it","really",21],["king","of",21],["knew","not",21],["large","and",21],["leaving","the",21],["little","old",21],["little","while",21],["longer","than",21],["love","and",21],["make","you",21],["mind","was",21],["moment","he",21],["mr","musgrove",21],["my","sister",21],["not","by",21],["not","feel",21],["not","tell",21],["now","be",21],["now","it",21],["of","very",21],["of","whom",21],["oh","yes",21],["one","was",21],["only","that",21],["only","two",21],["or","his",21],["or","rather",21],["or","that",21],["own","way",21],["place","and",21],["possible","to",21],["promised","to",21],["put","his",21],["quite","out",21],["regard","to",21],["repeated","the",21],["say","and",21],["say","the",21],["she","made",21],["she","soon",21],["small","and",21],["spoke","to",21],["strong","and",21],["that","said",21],["the","conversation",21],["the","eye",21],["the","field",21],["the","former",21],["the","gentlemen",21],["the","interest",21],["the","lawn",21],["the","marriage",21],["the","mind",21],["the","news",21],["the","poet",21],["the","possibility",21],["the","work",21],["them","that",21],["then","and",21],["there","came",21],["there","can",21],["they","said",21],["they","seemed",21],["this","she",21],["till","i",21],["till","it",21],["time","that",21],["to","accept",21],["to","barton",21],["to","consider",21],["to","highbury",21],["to","please",21],["to","prove",21],["towards","them",21],["true","that",21],["unwilling","to",21],["us","and",21],["very","agreeable",21],["visit","to",21],["wanting","to",21],["was","another",21],["was","beginning",21],["was","hardly",21],["was","made",21],["well","if",21],["went","off",21],["were","now",21],["were","you",21],["what","does",21],["where","i",21],["where","there",21],["white","and",21],["will","take",21],["with","more",21],["word","to",21],["would","think",21],["yet","it",21],["you","come",21],["you","going",21],["your","opinion",21],["a","boy",20],["a","mind",20],["a","note",20],["a","public",20],["a","right",20],["a","situation",20],["a","subject",20],["a","terrible",20],["a","vast",20],["again","the",20],["air","and",20],["all","at",20],["all","round",20],["an","odd",20],["and","another",20],["and","before",20],["and","half",20],["and","its",20],["and","let",20],["and","spoke",20],["and","take",20],["anything","else",20],["arrival","of",20],["as","many",20],["as","was",20],["at","uppercross",20],["attempt","to",20],["be","most",20],["be","much",20],["before","it",20],["begin","to",20],["behind","them",20],["but","emma",20],["but","perhaps",20],["but","though",20],["can","get",20],["caught","the",20],["certainly","not",20],["conscious","of",20],["did","she",20],["difficulty","in",20],["dine","with",20],["done","in",20],["down","his",20],["elton","and",20],["endeavour","to",20],["enough","of",20],["feet","and",20],["for","fear",20],["for","two",20],["found","him",20],["found","in",20],["free","from",20],["friends","and",20],["from","mr",20],["gentleman","and",20],["give","a",20],["go","out",20],["good","sense",20],["got","the",20],["had","begun",20],["had","happened",20],["had","long",20],["had","reached",20],["he","tried",20],["her","attention",20],["her","daughters",20],["her","into",20],["herself","with",20],["his","big",20],["his","character",20],["his","good",20],["his","present",20],["history","of",20],["hope","i",20],["hope","to",20],["i","certainly",20],["in","life",20],["in","to",20],["is","going",20],["is","his",20],["is","impossible",20],["is","rather",20],["is","she",20],["it","before",20],["it","gave",20],["keep","the",20],["knew","how",20],["know","who",20],["last","and",20],["left","them",20],["little","girl",20],["little","to",20],["long","to",20],["lot","of",20],["loved","her",20],["make","his",20],["man","i",20],["mr","todhunter",20],["much","obliged",20],["near","her",20],["no","answer",20],["nobody","could",20],["not","find",20],["not","often",20],["not","wish",20],["not","without",20],["of","fortune",20],["of","half",20],["oh","dear",20],["oh","no",20],["on","you",20],["once","and",20],["one","man",20],["open","to",20],["other","day",20],["prospect","of",20],["put","an",20],["quite","the",20],["reason","for",20],["said","no",20],["say","so",20],["saying","to",20],["shadow","of",20],["shall","see",20],["she","walked",20],["sign","of",20],["sister","in",20],["smiled","and",20],["smiling","pool",20],["so","and",20],["so","kind",20],["so","they",20],["than","all",20],["than","it",20],["that","buster",20],["that","for",20],["that","harriet",20],["that","with",20],["the","blood",20],["the","cause",20],["the","centre",20],["the","eltons",20],["the","hand",20],["the","happiest",20],["the","instant",20],["the","large",20],["the","meaning",20],["the","modern",20],["the","object",20],["the","paper",20],["the","post",20],["the","shape",20],["the","thought",20],["the","valley",20],["the","value",20],["them","he",20],["these","words",20],["they","began",20],["think","me",20],["though","her",20],["thought","i",20],["thought","she",20],["till","they",20],["to","bear",20],["to","carry",20],["to","dine",20],["to","expect",20],["to","fall",20],["to","its",20],["to","marianne",20],["to","pass",20],["to","settle",20],["to","those",20],["to","throw",20],["to","use",20],["too","well",20],["took","up",20],["two","and",20],["understand","that",20],["very","sorry",20],["was","also",20],["was","full",20],["was","right",20],["was","what",20],["way","in",20],["well","my",20],["what","an",20],["when","his",20],["when","one",20],["where","you",20],["whether","the",20],["will","go",20],["wish","for",20],["with","pleasure",20],["with","whom",20],["woman","and",20],["yes","yes",20],["yet","i",20],["you","make",20],["you","or",20],["you","tell",20],["you","understand",20],["you","won",20],["your","mother",20],["a","book",19],["a","chance",19],["a","dark",19],["a","living",19],["a","nice",19],["a","queer",19],["after","this",19],["all","a",19],["always","the",19],["and","being",19],["and","gave",19],["and","macian",19],["and","tried",19],["are","always",19],["are","right",19],["as","my",19],["as","not",19],["as","such",19],["at","norland",19],["at","your",19],["be","sorry",19],["because","the",19],["been","made",19],["belonged","to",19],["but","after",19],["but","here",19],["by","saying",19],["can","give",19],["case","of",19],["come","into",19],["could","say",19],["covered","with",19],["did","i",19],["do","the",19],["dread","of",19],["earth","and",19],["elliot","was",19],["emma","felt",19],["emma","i",19],["even","more",19],["even","of",19],["evening","of",19],["ever","so",19],["except","the",19],["far","off",19],["find","out",19],["form","of",19],["forward","and",19],["gave","it",19],["gave","the",19],["go","away",19],["good","as",19],["great","pleasure",19],["grey","and",19],["had","spoken",19],["had","told",19],["had","you",19],["harriet","had",19],["has","he",19],["has","never",19],["have","gone",19],["have","suffered",19],["he","always",19],["he","remembered",19],["he","wore",19],["heart","of",19],["help","me",19],["her","children",19],["her","no",19],["her","son",19],["her","usual",19],["her","way",19],["here","he",19],["herself","as",19],["herself","she",19],["him","very",19],["his","old",19],["his","opinion",19],["his","two",19],["however","to",19],["i","hardly",19],["i","to",19],["idea","that",19],["in","favour",19],["in","return",19],["in","seeing",19],["in","them",19],["is","but",19],["it","over",19],["john","and",19],["know","and",19],["leave","her",19],["make","them",19],["me","he",19],["me","out",19],["mean","the",19],["men","and",19],["might","do",19],["miss","anne",19],["morning","to",19],["mouth","and",19],["nearer","to",19],["night","and",19],["no","man",19],["not","said",19],["nothing","can",19],["of","character",19],["of","giving",19],["of","honour",19],["of","jane",19],["of","london",19],["of","lucy",19],["of","science",19],["on","both",19],["on","purpose",19],["or","if",19],["other","two",19],["pain","of",19],["perhaps","i",19],["possession","of",19],["pretty","well",19],["put","off",19],["read","the",19],["said","but",19],["said","flambeau",19],["said","her",19],["saw","his",19],["say","a",19],["say","no",19],["secret","of",19],["see","any",19],["see","his",19],["see","me",19],["sensible","of",19],["set","out",19],["she","really",19],["she","turned",19],["sitting","on",19],["so","great",19],["something","very",19],["suddenly","and",19],["talked","to",19],["than","usual",19],["that","marianne",19],["the","acquaintance",19],["the","arrival",19],["the","consciousness",19],["the","danger",19],["the","fields",19],["the","jury",19],["the","match",19],["the","natural",19],["the","ordinary",19],["the","pain",19],["the","shadow",19],["the","tall",19],["their","mother",19],["there","i",19],["these","two",19],["thing","about",19],["this","point",19],["to","act",19],["to","appear",19],["to","draw",19],["to","grow",19],["to","lady",19],["to","remain",19],["to","suppose",19],["took","place",19],["up","by",19],["up","from",19],["very","small",19],["very","strong",19],["walk","to",19],["was","called",19],["was","done",19],["was","even",19],["was","talking",19],["we","know",19],["went","in",19],["were","gone",19],["which","no",19],["which","we",19],["will","think",19],["with","every",19],["with","miss",19],["with","regard",19],["wonder","at",19],["word","of",19],["world","and",19],["would","come",19],["yes","he",19],["yet","she",19],["you","but",19],["you","saw",19],["you","so",19],["you","what",19],["young","men",19],["a","chair",18],["a","deep",18],["a","delightful",18],["a","distance",18],["a","distant",18],["a","fool",18],["a","horse",18],["a","huge",18],["a","pair",18],["a","particular",18],["a","poor",18],["added","in",18],["added","to",18],["all","but",18],["and","alice",18],["and","always",18],["and","besides",18],["and","quite",18],["and","saying",18],["and","sometimes",18],["and","where",18],["and","white",18],["another","and",18],["are","really",18],["as","your",18],["at","hand",18],["at","length",18],["attention","and",18],["back","into",18],["bates","and",18],["be","glad",18],["been","for",18],["before","his",18],["before","you",18],["beginning","of",18],["believe","you",18],["believed","it",18],["between","him",18],["between","us",18],["both","of",18],["both","sides",18],["box","hill",18],["but","just",18],["but","so",18],["by","which",18],["called","on",18],["certain","of",18],["character","and",18],["comes","to",18],["company","with",18],["compared","with",18],["connected","with",18],["could","get",18],["day","before",18],["days","of",18],["dear","said",18],["difference","of",18],["do","and",18],["do","nothing",18],["do","so",18],["down","from",18],["easy","to",18],["elinor","who",18],["elliot","and",18],["evan","macian",18],["every","morning",18],["eye","and",18],["face","to",18],["feel","a",18],["feel","it",18],["feel","the",18],["first","and",18],["followed","by",18],["for","miss",18],["for","when",18],["found","out",18],["get","a",18],["get","the",18],["got","it",18],["grave","and",18],["great","a",18],["had","promised",18],["hand","in",18],["happen","to",18],["has","made",18],["has","to",18],["have","just",18],["have","only",18],["he","not",18],["he","wished",18],["health","and",18],["heard","her",18],["her","affection",18],["her","friends",18],["her","little",18],["here","said",18],["him","or",18],["his","having",18],["his","neck",18],["his","spirits",18],["hope","it",18],["i","find",18],["i","wanted",18],["if","only",18],["if","this",18],["if","to",18],["in","at",18],["in","sight",18],["in","two",18],["interested","in",18],["into","my",18],["jennings","was",18],["know","of",18],["know","said",18],["know","whether",18],["laughed","at",18],["left","behind",18],["let","them",18],["letter","to",18],["like","her",18],["like","you",18],["little","and",18],["ll","be",18],["looking","for",18],["macian","and",18],["man","a",18],["many","people",18],["me","by",18],["me","so",18],["meaning","of",18],["men","are",18],["miss","hawkins",18],["more","in",18],["mother","in",18],["much","less",18],["my","friends",18],["next","to",18],["no","indeed",18],["not","going",18],["not","seen",18],["not","she",18],["of","gold",18],["of","human",18],["of","not",18],["of","old",18],["of","others",18],["of","st",18],["off","for",18],["on","any",18],["on","in",18],["outside","the",18],["particulars","of",18],["people","to",18],["pleased","to",18],["poor","fellow",18],["poor","old",18],["put","down",18],["remember","that",18],["replied","with",18],["room","for",18],["room","was",18],["said","anne",18],["same","thing",18],["say","he",18],["see","if",18],["seeing","her",18],["shape","of",18],["she","got",18],["she","only",18],["short","time",18],["silent","and",18],["sitting","down",18],["something","about",18],["something","which",18],["still","be",18],["street","and",18],["suppose","it",18],["than","once",18],["that","by",18],["the","answer",18],["the","asylum",18],["the","beautiful",18],["the","circumstance",18],["the","giant",18],["the","heavy",18],["the","impression",18],["the","land",18],["the","left",18],["the","loss",18],["the","major",18],["the","manner",18],["the","means",18],["the","mother",18],["the","musgroves",18],["the","pail",18],["the","proper",18],["the","servants",18],["the","train",18],["them","out",18],["then","there",18],["they","looked",18],["they","may",18],["thing","like",18],["things","are",18],["things","to",18],["think","there",18],["this","day",18],["three","months",18],["three","times",18],["time","i",18],["time","with",18],["to","die",18],["to","escape",18],["to","like",18],["to","persuade",18],["to","run",18],["to","wish",18],["together","in",18],["truth","is",18],["turnbull","had",18],["turned","away",18],["until","the",18],["up","her",18],["value","of",18],["very","early",18],["very","fond",18],["very","handsome",18],["very","odd",18],["was","before",18],["was","exactly",18],["was","much",18],["was","this",18],["water","and",18],["we","might",18],["well","to",18],["wentworth","was",18],["were","of",18],["when","mr",18],["whether","i",18],["who","knew",18],["who","lived",18],["window","and",18],["woodhouse","was",18],["would","soon",18],["you","always",18],["you","any",18],["you","at",18],["you","call",18],["you","go",18],["you","hear",18],["you","it",18],["young","and",18],["a","blue",17],["a","charming",17],["a","cold",17],["a","common",17],["a","couple",17],["a","figure",17],["a","party",17],["a","policeman",17],["a","sigh",17],["a","somewhat",17],["a","window",17],["according","to",17],["acquaintance","and",17],["against","him",17],["alice","was",17],["all","its",17],["all","things",17],["all","very",17],["allow","me",17],["am","in",17],["an","anarchist",17],["an","early",17],["an","ordinary",17],["and","get",17],["and","many",17],["and","nobody",17],["and","turned",17],["anything","to",17],["around","him",17],["as","herself",17],["as","miss",17],["asked","him",17],["at","such",17],["away","by",17],["away","in",17],["back","from",17],["be","any",17],["be","nothing",17],["be","put",17],["be","there",17],["beauty","and",17],["bed","and",17],["been","no",17],["being","able",17],["being","of",17],["belonging","to",17],["brown","was",17],["but","never",17],["but","only",17],["but","yet",17],["by","miss",17],["by","what",17],["came","and",17],["can","make",17],["care","for",17],["centre","of",17],["could","i",17],["could","now",17],["could","possibly",17],["could","wish",17],["cried","turnbull",17],["dark","and",17],["day","the",17],["dear","mrs",17],["dear","sir",17],["distance","from",17],["down","into",17],["elinor","and",17],["enough","in",17],["even","a",17],["everything","that",17],["exactly","as",17],["family","of",17],["filled","with",17],["for","instance",17],["for","its",17],["from","behind",17],["from","home",17],["garden","of",17],["gone","through",17],["good","fortune",17],["had","died",17],["had","now",17],["half","the",17],["hand","to",17],["happy","with",17],["hartfield","and",17],["has","always",17],["have","all",17],["he","certainly",17],["he","ever",17],["he","suddenly",17],["her","not",17],["her","was",17],["here","to",17],["him","his",17],["him","if",17],["him","more",17],["his","little",17],["his","shoulders",17],["his","stick",17],["his","teeth",17],["his","time",17],["hole","in",17],["honour","of",17],["hours","of",17],["how","long",17],["how","many",17],["how","they",17],["however","and",17],["i","gave",17],["i","give",17],["i","thank",17],["i","took",17],["i","used",17],["in","good",17],["in","hand",17],["increase","of",17],["is","certainly",17],["is","coming",17],["it","happened",17],["it","isn",17],["it","never",17],["it","when",17],["kindness","and",17],["know","all",17],["laughed","and",17],["laughing","and",17],["little","nightingale",17],["living","in",17],["looked","back",17],["macian","had",17],["macian","said",17],["macian","was",17],["make","out",17],["man","that",17],["me","but",17],["men","were",17],["mind","that",17],["minute","or",17],["miss","marianne",17],["mistress","of",17],["moment","she",17],["moment","the",17],["mr","and",17],["much","that",17],["must","say",17],["my","soul",17],["myself","i",17],["next","moment",17],["no","it",17],["nobody","else",17],["not","always",17],["not","let",17],["not","more",17],["not","take",17],["of","hearing",17],["of","sicily",17],["of","society",17],["on","so",17],["one","another",17],["one","in",17],["other","in",17],["ought","not",17],["over","with",17],["passed","away",17],["period","of",17],["picked","up",17],["place","of",17],["professor","de",17],["proud","of",17],["purpose","to",17],["quite","well",17],["quitted","the",17],["ready","for",17],["really","a",17],["received","the",17],["remembrance","of",17],["rid","of",17],["said","a",17],["said","gregory",17],["said","this",17],["seat","and",17],["shall","go",17],["she","always",17],["she","continued",17],["should","i",17],["should","you",17],["sides","of",17],["so","near",17],["so","to",17],["stay","at",17],["still","and",17],["struck","the",17],["sun","and",17],["suppose","i",17],["sword","and",17],["table","with",17],["talking","about",17],["than","in",17],["than","what",17],["that","are",17],["that","little",17],["that","looked",17],["that","may",17],["that","must",17],["that","that",17],["the","chief",17],["the","daughter",17],["the","exact",17],["the","father",17],["the","full",17],["the","hole",17],["the","hotel",17],["the","hour",17],["the","late",17],["the","many",17],["the","middletons",17],["the","nightingale",17],["the","result",17],["the","sand",17],["the","scene",17],["the","servant",17],["the","ship",17],["the","stairs",17],["the","strongest",17],["the","swords",17],["the","trouble",17],["the","use",17],["the","west",17],["the","wild",17],["the","windows",17],["them","by",17],["then","a",17],["then","at",17],["then","came",17],["there","seemed",17],["there","the",17],["they","found",17],["they","met",17],["thing","which",17],["think","how",17],["though","his",17],["three","days",17],["time","they",17],["time","when",17],["to","engage",17],["to","offer",17],["to","save",17],["to","sea",17],["too","far",17],["too","little",17],["towards","him",17],["tree","and",17],["turnbull","said",17],["turned","and",17],["two","days",17],["two","years",17],["understand","it",17],["until","they",17],["ventured","to",17],["very","first",17],["very","like",17],["very","very",17],["walter","and",17],["was","delighted",17],["was","good",17],["was","left",17],["was","likely",17],["was","some",17],["way","he",17],["well","of",17],["well","well",17],["went","down",17],["went","up",17],["were","always",17],["what","her",17],["where","it",17],["which","are",17],["will","come",17],["wish","it",17],["word","and",17],["wore","a",17],["worst","of",17],["would","like",17],["wrong","in",17],["years","old",17],["you","knew",17],["you","miss",17],["you","of",17],["you","seem",17],["you","who",17],["you","with",17],["your","friends",17],["youth","and",17],["a","carriage",16],["a","case",16],["a","favourite",16],["a","garden",16],["a","home",16],["a","line",16],["a","sense",16],["a","ship",16],["a","silence",16],["a","something",16],["about","that",16],["added","with",16],["admiration","of",16],["after","dinner",16],["after","some",16],["after","their",16],["again","he",16],["against","it",16],["age","and",16],["all","on",16],["alone","in",16],["an","evening",16],["and","asked",16],["and","can",16],["and","certainly",16],["and","herself",16],["and","louisa",16],["and","manner",16],["and","sir",16],["and","till",16],["and","upon",16],["another","man",16],["at","liberty",16],["at","weymouth",16],["be","given",16],["be","going",16],["beard","and",16],["been","all",16],["been","always",16],["been","given",16],["behind","her",16],["being","very",16],["berkeley","street",16],["boy","and",16],["by","my",16],["called","the",16],["calling","on",16],["came","up",16],["can","say",16],["catch","him",16],["change","in",16],["character","of",16],["charge","of",16],["children","and",16],["city","mouse",16],["coming","in",16],["company","of",16],["confidence","in",16],["conversation","with",16],["convinced","of",16],["could","bear",16],["could","it",16],["cried","with",16],["dear","i",16],["deep","in",16],["different","from",16],["dining","room",16],["do","very",16],["does","he",16],["done","and",16],["done","with",16],["down","upon",16],["dr","hood",16],["early","in",16],["engaged","in",16],["entrance","of",16],["every","man",16],["expect","to",16],["expression","of",16],["father","was",16],["feelings","and",16],["find","her",16],["flying","ship",16],["for","not",16],["for","our",16],["for","which",16],["forward","with",16],["frock","coat",16],["from","what",16],["gentleman","with",16],["girl","and",16],["go","in",16],["good","opinion",16],["had","called",16],["had","often",16],["harley","street",16],["have","happened",16],["have","passed",16],["have","taken",16],["he","in",16],["he","kept",16],["he","lived",16],["he","meant",16],["he","started",16],["hear","him",16],["help","you",16],["her","all",16],["her","hands",16],["her","having",16],["her","home",16],["him","into",16],["him","there",16],["him","when",16],["himself","with",16],["his","horse",16],["hoped","to",16],["house","with",16],["how","is",16],["i","hear",16],["if","any",16],["if","that",16],["in","camden",16],["in","very",16],["indeed","you",16],["is","at",16],["is","like",16],["it","it",16],["join","the",16],["judge","of",16],["just","then",16],["kind","as",16],["knew","nothing",16],["know","nothing",16],["known","that",16],["letter","was",16],["like","some",16],["listening","to",16],["lit","up",16],["little","people",16],["ll","tell",16],["making","the",16],["man","like",16],["man","whom",16],["may","say",16],["me","you",16],["mean","by",16],["meet","him",16],["mother","to",16],["much","pleased",16],["my","dearest",16],["name","was",16],["neither","of",16],["never","thought",16],["no","difficulty",16],["no","farther",16],["no","sooner",16],["not","answer",16],["not","appear",16],["not","ask",16],["not","likely",16],["not","long",16],["not","now",16],["not","of",16],["of","everything",16],["of","finding",16],["of","frank",16],["of","happiness",16],["of","kellynch",16],["of","manner",16],["old","alligator",16],["on","all",16],["on","board",16],["on","by",16],["once","in",16],["one","end",16],["only","as",16],["opened","his",16],["place","for",16],["poor","mr",16],["promise","to",16],["put","up",16],["quarrel","with",16],["rather","to",16],["really","was",16],["red","and",16],["replied","emma",16],["room","in",16],["row","of",16],["saw","how",16],["seen","her",16],["sensible","man",16],["she","can",16],["she","then",16],["so","on",16],["so","said",16],["some","surprise",16],["speaking","to",16],["spent","in",16],["sprang","to",16],["stick","and",16],["stood","in",16],["stood","out",16],["struck","by",16],["suppose","said",16],["suppose","we",16],["supposed","that",16],["syme","and",16],["take","my",16],["take","place",16],["take","you",16],["that","even",16],["that","evening",16],["that","point",16],["the","balcony",16],["the","book",16],["the","cold",16],["the","colour",16],["the","concert",16],["the","conclusion",16],["the","daily",16],["the","doors",16],["the","expression",16],["the","fairy",16],["the","flying",16],["the","girls",16],["the","habit",16],["the","harvilles",16],["the","look",16],["the","misery",16],["the","opportunity",16],["the","path",16],["the","picture",16],["the","plan",16],["the","project",16],["the","public",16],["the","state",16],["the","sunset",16],["the","things",16],["the","upper",16],["the","whale",16],["them","up",16],["then","after",16],["there","may",16],["these","are",16],["thing","and",16],["thing","but",16],["things","and",16],["this","little",16],["this","must",16],["this","the",16],["three","years",16],["through","his",16],["time","it",16],["time","or",16],["to","acknowledge",16],["to","allow",16],["to","announce",16],["to","doubt",16],["to","love",16],["to","randalls",16],["told","the",16],["took","his",16],["up","again",16],["waited","for",16],["walter","elliot",16],["was","immediately",16],["was","neither",16],["was","once",16],["was","particularly",16],["was","persuaded",16],["well","know",16],["well","known",16],["were","just",16],["were","no",16],["what","has",16],["what","sort",16],["where","is",16],["whether","you",16],["whom","you",16],["why","the",16],["with","each",16],["wonder","if",16],["woodhouse","i",16],["word","i",16],["would","hardly",16],["you","got",16],["you","take",16],["you","was",16],["a","corner",15],["a","duel",15],["a","glance",15],["a","loss",15],["a","month",15],["a","perfect",15],["a","table",15],["about","to",15],["act","of",15],["affection","and",15],["after","another",15],["alice","and",15],["alone","with",15],["always","to",15],["am","now",15],["am","to",15],["an","angel",15],["an","open",15],["and","are",15],["and","come",15],["and","eat",15],["and","father",15],["and","happiness",15],["and","leave",15],["and","long",15],["and","much",15],["and","our",15],["and","out",15],["and","over",15],["and","seeing",15],["and","set",15],["and","smiled",15],["and","turnbull",15],["another","moment",15],["answer","to",15],["any","longer",15],["are","only",15],["as","before",15],["as","elinor",15],["ask","for",15],["at","night",15],["be","brought",15],["be","considered",15],["be","left",15],["be","out",15],["be","thought",15],["be","told",15],["believe","me",15],["besides","the",15],["best","to",15],["body","was",15],["broke","into",15],["broke","out",15],["brought","up",15],["but","an",15],["but","really",15],["by","herself",15],["by","himself",15],["called","to",15],["can","ever",15],["company","and",15],["continued","the",15],["conviction","of",15],["could","and",15],["country","mouse",15],["couple","of",15],["cried","mr",15],["dared","not",15],["dashwood","had",15],["dear","jane",15],["dear","madam",15],["desire","of",15],["do","but",15],["do","to",15],["do","without",15],["door","opened",15],["each","of",15],["edward","was",15],["even","with",15],["ever","had",15],["ever","was",15],["extremely","well",15],["fact","is",15],["fat","trout",15],["few","hours",15],["few","months",15],["few","weeks",15],["fight","for",15],["first","in",15],["followed","him",15],["for","at",15],["for","myself",15],["from","your",15],["gave","me",15],["get","into",15],["get","to",15],["give","it",15],["given","me",15],["giving","her",15],["glass","of",15],["going","away",15],["good","and",15],["good","nature",15],["gratitude","and",15],["green","meadows",15],["had","grown",15],["had","met",15],["had","really",15],["had","they",15],["had","walked",15],["half","way",15],["hardly","knew",15],["have","brought",15],["having","the",15],["he","cannot",15],["he","held",15],["he","still",15],["he","thinks",15],["he","to",15],["head","was",15],["heard","from",15],["her","out",15],["here","in",15],["here","was",15],["herself","for",15],["herself","from",15],["him","all",15],["him","before",15],["him","not",15],["him","than",15],["himself","as",15],["himself","from",15],["himself","on",15],["hint","of",15],["his","arm",15],["his","arms",15],["his","carriage",15],["his","chair",15],["his","coat",15],["his","countenance",15],["his","finger",15],["his","forehead",15],["his","large",15],["his","last",15],["his","lips",15],["his","pocket",15],["his","thoughts",15],["hoppity","kick",15],["hour","or",15],["how","did",15],["how","little",15],["however","the",15],["i","go",15],["i","haven",15],["i","rather",15],["i","won",15],["in","for",15],["introduced","to",15],["is","for",15],["is","much",15],["is","still",15],["is","why",15],["it","more",15],["james","turnbull",15],["joined","them",15],["just","to",15],["king","and",15],["knightley","was",15],["know","to",15],["know","why",15],["lazy","man",15],["learn","to",15],["left","him",15],["lifted","his",15],["looks","and",15],["louisa","musgrove",15],["love","to",15],["made","to",15],["make","no",15],["man","at",15],["man","said",15],["managed","to",15],["manners","and",15],["marianne","to",15],["may","well",15],["me","it",15],["meaning","to",15],["mentioned","it",15],["miles","from",15],["mind","which",15],["misery","of",15],["miss","morton",15],["more","about",15],["more","the",15],["morning","in",15],["most","extraordinary",15],["much","at",15],["much","longer",15],["must","give",15],["must","know",15],["my","first",15],["my","power",15],["natural","and",15],["nearer","and",15],["not","as",15],["not","immediately",15],["of","anne",15],["of","england",15],["of","living",15],["of","use",15],["of","yourself",15],["old","woman",15],["on","its",15],["on","what",15],["or","so",15],["or","some",15],["our","own",15],["out","as",15],["out","her",15],["out","on",15],["out","that",15],["own","and",15],["own","feelings",15],["own","room",15],["people","and",15],["people","are",15],["persuaded","to",15],["picture","of",15],["pleasure","and",15],["poor","harriet",15],["poor","miss",15],["quite","enough",15],["ran","out",15],["really","think",15],["remember","it",15],["right","in",15],["risk","of",15],["room","to",15],["room","with",15],["round","his",15],["said","of",15],["said","you",15],["sat","in",15],["saw","in",15],["say","for",15],["say","she",15],["saying","a",15],["seemed","a",15],["seemed","almost",15],["seen","it",15],["series","of",15],["shall","soon",15],["she","considered",15],["she","left",15],["she","remembered",15],["she","told",15],["shock","of",15],["sister","was",15],["sky","and",15],["smiling","and",15],["so","easily",15],["society","of",15],["soon","have",15],["speak","and",15],["spoke","of",15],["still","the",15],["surprised","at",15],["take","her",15],["take","them",15],["temper","and",15],["that","jane",15],["that","lady",15],["that","nobody",15],["the","bright",15],["the","british",15],["the","broken",15],["the","clock",15],["the","coles",15],["the","conviction",15],["the","darkness",15],["the","dining",15],["the","eldest",15],["the","few",15],["the","highlander",15],["the","key",15],["the","lazy",15],["the","line",15],["the","living",15],["the","meeting",15],["the","morrow",15],["the","north",15],["the","number",15],["the","pianoforte",15],["the","prospect",15],["the","silence",15],["the","simple",15],["the","spring",15],["the","strong",15],["the","woods",15],["their","first",15],["them","but",15],["them","from",15],["them","on",15],["them","was",15],["therefore","i",15],["they","entered",15],["they","got",15],["thing","as",15],["think","her",15],["this","one",15],["this","that",15],["though","there",15],["thought","to",15],["three","or",15],["to","attempt",15],["to","convince",15],["to","dinner",15],["to","edward",15],["to","enter",15],["to","express",15],["to","form",15],["to","night",15],["to","open",15],["to","place",15],["to","pull",15],["to","recommend",15],["to","sir",15],["to","spare",15],["too","and",15],["took","her",15],["took","it",15],["town","and",15],["understand","what",15],["us","in",15],["ve","been",15],["very","hard",15],["walked","on",15],["wall","and",15],["want","you",15],["was","about",15],["was","convinced",15],["was","given",15],["was","growing",15],["was","therefore",15],["was","walking",15],["well","have",15],["were","as",15],["were","going",15],["were","left",15],["were","only",15],["were","too",15],["were","two",15],["what","shall",15],["when","at",15],["when","mrs",15],["whenever","he",15],["whenever","i",15],["where","a",15],["which","at",15],["which","has",15],["which","will",15],["whole","party",15],["why","does",15],["why","it",15],["wife","and",15],["with","something",15],["without","knowing",15],["world","of",15],["would","only",15],["years","of",15],["yes","sir",15],["you","mr",15],["you","out",15],["you","suppose",15],["a","blow",14],["a","dog",14],["a","door",14],["a","dreadful",14],["a","faint",14],["a","god",14],["a","king",14],["a","mother",14],["a","proper",14],["a","red",14],["a","serious",14],["a","sword",14],["a","wild",14],["about","mr",14],["add","to",14],["addition","to",14],["admiral","croft",14],["after","it",14],["against","a",14],["all","alone",14],["all","be",14],["all","probability",14],["all","three",14],["all","you",14],["almost","a",14],["an","almost",14],["an","extraordinary",14],["an","object",14],["and","colonel",14],["and","fell",14],["and","give",14],["and","go",14],["and","heard",14],["and","henrietta",14],["and","making",14],["and","old",14],["and","once",14],["and","sisters",14],["and","talked",14],["and","those",14],["and","under",14],["angry","with",14],["any","man",14],["anything","that",14],["are","they",14],["arms","and",14],["assured","of",14],["at","ease",14],["at","times",14],["back","at",14],["back","on",14],["be","acquainted",14],["be","assured",14],["be","good",14],["be","possible",14],["bear","and",14],["bear","had",14],["been","an",14],["been","here",14],["before","we",14],["began","in",14],["behind","it",14],["being","at",14],["belongs","to",14],["beside","the",14],["beyond","a",14],["big","and",14],["bless","me",14],["body","and",14],["both","the",14],["both","to",14],["boy","had",14],["burst","out",14],["but","anne",14],["but","do",14],["but","have",14],["but","marianne",14],["but","upon",14],["by","god",14],["call","the",14],["came","down",14],["cannot","help",14],["care","about",14],["ceased","to",14],["charles","musgrove",14],["child","and",14],["circumstance","of",14],["circumstances","of",14],["close","by",14],["colonel","and",14],["colour","of",14],["come","along",14],["comrade","gregory",14],["confess","that",14],["confusion","of",14],["consent","to",14],["consider","it",14],["could","but",14],["course","the",14],["day","for",14],["day","when",14],["deal","too",14],["dear","little",14],["dear","me",14],["depended","on",14],["do","her",14],["doing","it",14],["down","down",14],["down","for",14],["elliot","had",14],["evan","in",14],["even","then",14],["ever","and",14],["ever","have",14],["ever","saw",14],["ever","seen",14],["every","respect",14],["every","year",14],["face","that",14],["fell","to",14],["for","there",14],["for","those",14],["friend","the",14],["front","door",14],["give","way",14],["given","up",14],["giving","the",14],["glad","of",14],["go","into",14],["good","bye",14],["great","house",14],["had","forgotten",14],["had","hardly",14],["had","then",14],["half","so",14],["has","any",14],["has","come",14],["has","done",14],["have","borne",14],["have","ever",14],["have","such",14],["have","very",14],["he","comes",14],["he","loved",14],["he","seems",14],["he","set",14],["hear","you",14],["her","aunt",14],["her","eye",14],["her","if",14],["her","up",14],["here","the",14],["high","and",14],["highbury","and",14],["him","about",14],["his","marriage",14],["his","usual",14],["hope","she",14],["house","to",14],["hurry","to",14],["husband","and",14],["i","guess",14],["ideas","of",14],["if","his",14],["imagine","that",14],["impatient","to",14],["in","particular",14],["influence","of",14],["interest","of",14],["into","an",14],["is","gone",14],["it","because",14],["it","doesn",14],["it","looks",14],["it","of",14],["it","without",14],["jack","rollaround",14],["join","them",14],["just","at",14],["just","going",14],["kept","his",14],["know","his",14],["knowing","what",14],["lady","and",14],["last","time",14],["laugh","at",14],["led","to",14],["let","her",14],["letter","of",14],["life","of",14],["little","girls",14],["little","time",14],["long","in",14],["longed","to",14],["looked","very",14],["man","he",14],["man","on",14],["man","or",14],["many","things",14],["marianne","had",14],["marianne","in",14],["marianne","who",14],["matter","with",14],["me","more",14],["me","now",14],["me","on",14],["me","what",14],["moment","a",14],["moment","i",14],["most","happy",14],["much","and",14],["much","i",14],["must","do",14],["my","time",14],["my","uncle",14],["not","all",14],["not","care",14],["not","consider",14],["not","having",14],["not","really",14],["not","sorry",14],["not","with",14],["now","if",14],["now","we",14],["of","anything",14],["of","bath",14],["of","doors",14],["of","hartfield",14],["of","health",14],["of","heaven",14],["of","love",14],["of","making",14],["of","many",14],["of","money",14],["of","nature",14],["of","stone",14],["of","temper",14],["of","uppercross",14],["of","willoughby",14],["off","a",14],["oh","you",14],["once","to",14],["one","cannot",14],["one","moment",14],["one","more",14],["or","four",14],["or","something",14],["or","twice",14],["over","again",14],["own","heart",14],["parts","of",14],["person","and",14],["plan","of",14],["prince","cherry",14],["promise","of",14],["put","a",14],["quite","in",14],["really","is",14],["remember","the",14],["respect","for",14],["result","of",14],["road","and",14],["round","to",14],["said","at",14],["satisfaction","in",14],["saw","them",14],["say","how",14],["say","in",14],["say","said",14],["says","he",14],["see","i",14],["see","nothing",14],["seemed","like",14],["seen","in",14],["self","command",14],["sent","to",14],["shall","always",14],["she","liked",14],["she","meant",14],["she","put",14],["she","ran",14],["she","replied",14],["she","took",14],["shut","up",14],["since","he",14],["since","she",14],["sir","claude",14],["situation","in",14],["so","large",14],["so","strong",14],["somebody","else",14],["something","or",14],["source","of",14],["spirits","and",14],["stand","up",14],["stood","a",14],["submit","to",14],["surprise","and",14],["surprised","to",14],["suspicion","of",14],["sweet","and",14],["swung","round",14],["take","me",14],["taken","a",14],["taste","for",14],["telling","you",14],["than","herself",14],["than","one",14],["than","their",14],["that","edward",14],["that","house",14],["that","seemed",14],["the","abbey",14],["the","bed",14],["the","bench",14],["the","blue",14],["the","cab",14],["the","churchills",14],["the","dagda",14],["the","dance",14],["the","dim",14],["the","enormous",14],["the","expectation",14],["the","flowers",14],["the","game",14],["the","hair",14],["the","happy",14],["the","history",14],["the","inn",14],["the","kindness",14],["the","lamp",14],["the","lane",14],["the","less",14],["the","machine",14],["the","mountains",14],["the","mud",14],["the","music",14],["the","parlour",14],["the","part",14],["the","particulars",14],["the","peace",14],["the","principal",14],["the","remembrance",14],["the","situation",14],["the","society",14],["the","square",14],["the","steps",14],["the","summer",14],["the","universe",14],["their","conversation",14],["their","faces",14],["themselves","and",14],["then","as",14],["they","don",14],["they","made",14],["they","never",14],["they","say",14],["this","letter",14],["thought","so",14],["three","of",14],["through","all",14],["through","it",14],["time","as",14],["tired","of",14],["to","assure",14],["to","death",14],["to","destroy",14],["to","donwell",14],["to","enjoy",14],["to","fancy",14],["to","jane",14],["to","judge",14],["to","kellynch",14],["to","learn",14],["to","pick",14],["to","quit",14],["to","remember",14],["to","sing",14],["to","yourself",14],["told","that",14],["too","large",14]],"characters":{"":[236013,45637,67497,124482,361829,63254,58838,185015,199127,4044,22716,122669,77416,200710,220413,45045,3600,167913,178999,260592,84229,28565,70747,4406,62736,1050,687136],"^":[78902,32790,26139,19005,16517,24388,11758,54718,48137,3028,4408,17575,33176,16698,39681,17389,2024,13008,57015,97349,6384,5380,49695,67,11849,56,0],"^^":[78902,32790,26139,19005,16517,24388,11758,54718,48137,3028,4408,17575,33176,16698,39681,17389,2024,13008,57015,97349,6384,5380,49695,67,11849,56,0],"^a":[0,2075,1538,1135,5,1727,1902,119,267,2,2,6684,2074,27619,3,1024,6,2832,7604,5331,262,131,835,6,50,0,15669],"^b":[2058,0,0,0,15154,0,0,0,629,0,0,1193,0,0,1893,0,0,2685,0,0,6460,0,0,0,2713,0,5],"^c":[6086,0,0,0,786,0,0,3160,522,0,0,1310,0,0,11760,0,0,1800,0,0,674,0,0,0,9,4,28],"^d":[2535,0,0,0,4093,0,0,0,4534,0,0,3,0,0,5641,0,0,1465,0,0,537,0,44,0,48,0,105],"^e":[1427,50,69,442,10,152,25,10,281,9,0,2227,1290,2682,0,57,250,79,400,52,32,3599,0,2634,698,16,26],"^f":[4318,0,0,0,2807,0,0,0,3182,0,0,948,0,0,8260,0,0,4262,0,2,601,0,0,0,0,0,8],"^g":[1049,0,0,0,1314,0,0,17,1300,0,0,710,0,2,3770,0,0,3230,0,0,359,0,1,0,1,0,5],"^h":[16032,0,0,0,21394,0,0,0,11411,1,0,0,1,0,4808,0,0,0,0,5,1021,0,0,0,42,0,3],"^i":[0,5,11,417,0,2082,58,0,20,0,0,253,1327,15857,1,0,0,234,5105,10646,0,16,0,8,0,0,12097],"^j":[583,0,0,0,357,0,0,0,22,0,0,0,0,0,800,0,0,0,0,0,1266,0,0,0,0,0,0],"^k":[2,0,0,0,599,0,0,0,1042,0,0,0,0,2752,2,0,0,2,0,0,0,0,0,0,0,0,9],"^l":[3140,0,0,0,3025,0,0,0,6112,0,0,205,0,0,4513,0,0,0,0,0,458,0,0,0,115,0,7],"^m":[8446,0,1,0,4754,0,0,0,4154,0,0,0,0,0,6034,0,0,3375,1,0,3261,0,0,0,2931,0,219],"^n":[961,0,0,0,3201,0,0,0,559,0,1,2,0,1,11814,0,0,0,0,1,152,0,0,0,0,0,6],"^o":[26,798,337,110,0,19649,4,537,6,0,1,711,42,7829,11,914,0,2555,18,1553,2505,935,1066,24,3,1,46],"^p":[3667,0,0,0,2525,0,1,175,702,0,0,2331,1,0,2450,0,0,4396,18,0,1115,0,0,0,5,0,3],"^q":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2024,0,0,0,0,0,0],"^r":[1728,0,0,1,7530,0,0,27,1170,0,0,0,0,0,1873,0,0,0,0,0,666,0,0,0,0,0,13],"^s":[7496,0,814,0,6123,0,0,10478,3700,0,255,639,1129,208,8133,2179,149,0,0,5570,5225,0,611,0,648,0,3658],"^t":[2243,0,0,0,1566,0,0,63101,2148,0,0,0,7,0,22093,0,0,2282,0,0,1366,0,1291,3,58,0,1191],"^u":[0,0,0,0,0,0,30,0,0,0,0,16,22,2686,0,2263,0,65,1211,91,0,0,0,0,0,0,0],"^v":[518,0,0,0,3352,0,0,0,896,0,0,0,0,0,574,0,0,0,0,0,31,0,0,0,0,0,9],"^w":[13973,0,0,0,7645,0,0,11645,10344,0,0,0,1,0,5459,0,0,616,0,0,0,0,2,0,1,0,9],"^x":[0,0,0,0,0,0,0,0,32,0,0,0,0,0,0,0,0,0,0,0,0,21,0,5,0,0,9],"^y":[104,0,0,0,1577,0,0,0,19,0,0,0,0,0,10149,0,0,0,0,0,0,0,0,0,0,0,0],"^z":[4,0,0,0,37,0,0,0,3,0,0,0,1,0,7,0,0,0,2,0,1,0,0,0,0,0,1],"a":[3,4947,7268,12694,106,2061,4468,212,10875,62,3143,17422,6180,48753,111,4293,10,22211,25071,29559,2419,6603,2167,288,6783,207,18097],"aa":[0,0,1,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"ab":[13,157,0,2,208,0,0,9,224,1,0,2277,13,7,1492,0,0,123,258,0,29,0,0,0,65,0,69],"ac":[32,0,607,1,1539,0,0,980,571,0,1437,84,0,20,37,0,333,250,2,1187,28,0,0,0,133,0,27],"ad":[70,1,0,407,1446,98,1,11,451,13,0,66,370,52,173,0,1,15,80,4,38,359,4,0,1036,0,7998],"ae":[1,0,1,0,0,0,1,0,1,0,0,78,0,0,0,0,0,0,13,0,3,1,0,0,0,0,7],"af":[2,0,0,0,189,529,1,0,1,0,0,3,0,1,32,0,0,210,0,1072,0,0,0,0,0,0,21],"ag":[1381,0,0,20,1783,0,162,1,401,0,0,14,11,67,196,1,0,298,21,0,65,0,0,0,1,0,46],"ah":[10,0,0,0,18,0,0,0,0,0,0,0,45,0,4,0,0,0,0,0,0,2,0,0,0,0,133],"ai":[0,0,12,4002,22,0,78,0,1,0,0,506,194,4146,0,0,0,1237,248,422,0,6,0,0,0,0,1],"aj":[2,0,0,0,27,0,0,0,0,0,0,0,0,0,33,0,0,0,0,0,0,0,0,0,0,0,0],"ak":[13,0,0,0,1962,81,0,0,505,0,0,6,0,19,1,0,0,0,31,0,0,0,5,0,9,0,511],"al":[203,4,84,47,409,461,1,11,926,0,1144,7807,736,5,464,22,0,256,373,558,124,14,675,0,39,0,3059],"am":[144,237,0,29,2376,0,0,0,703,0,0,5,118,37,286,316,0,0,42,3,119,0,0,0,13,0,1752],"an":[263,0,2238,23954,564,0,1307,4,632,0,682,21,0,2016,626,0,37,2,898,3147,16,8,16,174,2687,4,9457],"ao":[0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,96,6,1,3,0,0,0,0,0,3],"ap":[153,0,0,0,441,0,0,42,127,0,2,41,0,0,141,2102,0,24,428,621,1,0,0,0,0,0,170],"aq":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,10,0,0,0,0,0,0],"ar":[633,50,361,3158,3704,54,531,0,1416,0,640,757,839,281,194,127,71,1887,820,2834,1,126,5,0,812,0,2910],"as":[175,1,59,0,1113,0,1,658,459,0,777,38,30,57,330,76,6,0,1451,2180,367,0,0,0,172,0,17121],"at":[51,0,486,0,3399,11,0,2097,3503,0,1,56,40,10,108,0,0,94,112,1436,735,0,0,0,11,0,17409],"au":[0,4,20,54,1,15,790,0,0,0,0,117,3,128,0,1,0,37,664,410,0,4,0,11,0,1,159],"av":[88,0,0,0,5320,0,0,0,713,0,0,0,0,0,348,0,0,0,0,0,0,3,0,0,130,0,1],"aw":[746,17,0,6,27,49,1,2,108,0,66,82,0,136,9,0,0,1,40,0,0,0,0,0,14,0,863],"ax":[0,0,0,0,12,0,0,0,11,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,263],"ay":[2,6,0,1,176,14,0,0,328,0,0,88,8,2,7,0,0,0,1050,45,0,0,1,0,0,0,5055],"az":[17,0,0,0,109,0,0,0,37,0,0,3,0,0,2,0,1,0,0,0,0,0,0,0,34,4,0],"b":[2683,345,4,20,16734,0,1,12,1256,516,1,5156,72,8,4111,1,0,3046,640,429,7274,35,1,0,3035,0,257],"ba":[1,280,729,204,0,11,34,1,7,0,18,208,3,317,0,2,0,360,66,429,0,0,2,0,10,0,1],"bb":[10,0,0,0,95,0,0,0,121,0,0,43,0,0,29,0,0,2,0,0,0,0,0,0,31,0,14],"bc":[0,0,0,2,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0],"bd":[0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,17,0,0,0,1,0,0],"be":[967,0,647,277,2277,933,835,411,949,0,1,938,0,243,0,0,4,871,400,960,0,1,49,0,233,1,5737],"bg":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0],"bh":[1,0,0,0,0,0,0,0,0,0,0,0,0,0,11,0,0,0,0,0,0,0,0,0,0,0,0],"bi":[14,15,7,66,14,1,239,0,0,0,0,288,2,95,13,2,0,98,31,371,0,0,0,0,0,0,0],"bj":[0,0,0,0,516,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"bk":[0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"bl":[521,0,0,0,3095,0,0,0,604,0,0,4,0,0,236,0,0,0,0,0,241,0,0,0,455,0,0],"bm":[11,0,0,0,3,0,0,0,58,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"bn":[0,0,0,0,2,0,0,0,0,0,0,0,0,0,6,0,0,0,0,0,0,0,0,0,0,0,0],"bo":[154,11,0,702,0,0,2,3,31,0,0,79,38,67,225,0,0,188,25,443,1535,146,114,67,280,0,1],"bp":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0],"br":[455,0,0,0,545,0,0,0,482,0,0,0,0,0,1373,0,0,0,0,0,190,0,0,0,1,0,0],"bs":[0,0,15,0,323,0,0,0,11,0,0,0,0,0,84,0,0,0,0,76,41,0,0,0,0,0,90],"bt":[17,0,0,0,70,49,0,0,9,0,0,13,0,0,0,0,0,14,26,0,0,0,0,0,0,0,231],"bu":[0,11,12,9,0,7,6,0,100,0,4,736,7,29,5,0,0,357,551,5413,0,0,0,0,20,7,0],"bv":[0,0,0,0,1,0,0,0,34,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"bw":[0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"by":[0,0,0,1,27,0,0,0,2,0,0,0,0,0,0,0,0,13,9,0,0,0,0,0,0,1,2982],"c":[8126,0,1096,6,11493,0,0,11785,3454,0,3394,2111,0,24,13843,0,333,2941,97,5058,2170,0,0,0,670,4,892],"ca":[0,93,45,18,8,20,25,0,1,0,24,1090,1121,2032,0,630,0,1150,428,677,694,27,16,0,8,0,19],"cc":[139,0,0,0,308,0,0,0,72,0,0,4,0,0,343,0,0,2,0,0,228,0,0,0,0,0,0],"cd":[0,0,0,0,0,0,0,0,2,0,0,0,0,0,4,0,0,0,0,0,0,0,0,0,0,0,0],"ce":[169,0,4,630,206,28,0,0,394,0,0,289,119,443,0,385,0,933,892,9,1,0,0,0,0,0,6991],"ch":[1713,7,1,1,1105,10,1,0,1229,0,1,12,164,7,331,0,0,110,8,17,412,0,16,0,27,0,6613],"ci":[735,8,7,298,455,60,45,0,2,0,0,131,10,251,313,160,0,236,167,446,0,128,0,0,0,0,2],"ck":[96,11,1,0,476,0,13,6,128,0,0,147,15,132,28,0,0,3,117,3,0,1,31,0,105,0,2081],"cl":[546,0,0,0,597,0,0,0,272,0,0,0,0,0,505,0,0,0,0,0,189,0,0,0,2,0,0],"cn":[20,0,0,0,0,0,0,0,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"co":[176,22,35,6,4,16,34,4,40,0,0,993,3540,3708,136,61,0,397,54,166,4108,238,69,22,3,0,11],"cq":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,333,0,0,0,0,0,0],"cr":[268,0,0,0,773,0,0,0,867,0,0,0,0,0,771,0,0,0,0,0,189,0,0,0,69,0,4],"cs":[0,0,0,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,20,0,0,0,0,0,0,75],"ct":[214,0,0,0,673,24,0,0,1365,0,0,523,0,10,228,0,0,28,170,0,296,0,0,0,0,0,1527],"cu":[0,3,6,1,16,4,0,0,6,0,0,665,220,12,4,103,0,685,224,220,1,0,0,0,0,0,0],"cy":[0,0,3,0,0,0,0,0,21,0,0,2,0,5,0,1,0,0,0,0,0,0,0,0,0,0,638],"cz":[4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"d":[3415,5,4,1368,13284,135,684,377,7526,13,8,1199,418,599,6692,12,1,2020,2450,12,1194,359,360,0,1918,0,80429],"da":[0,37,9,2,0,2,43,0,71,0,1,152,99,376,0,7,0,534,343,128,222,54,38,0,1255,16,26],"db":[1,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,2,0,0],"dc":[0,0,0,0,0,0,0,2,0,0,0,1,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0],"dd":[61,0,0,0,636,0,0,2,131,0,0,246,0,0,1,0,0,94,4,0,0,0,0,0,36,0,157],"de":[1423,29,539,1337,668,181,130,3,7,7,0,517,100,1625,6,245,5,2603,998,280,15,172,16,4,1,0,2373],"df":[30,0,0,0,0,0,0,0,4,0,0,0,0,0,2,0,0,0,0,0,99,0,0,0,0,0,0],"dg":[15,0,0,0,535,0,0,0,58,0,0,1,74,0,0,0,0,0,0,0,0,0,1,0,0,0,0],"dh":[2,0,0,0,2,0,0,0,2,0,0,0,0,0,337,0,0,0,0,0,34,0,0,0,0,0,0],"di":[359,32,197,1485,381,693,134,0,0,0,0,111,50,1624,58,15,0,275,1610,317,11,117,0,49,0,8,0],"dj":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,12,0,0,0,0,0,1,0,0,0,0,0,0],"dk":[0,0,0,0,8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"dl":[16,0,0,0,396,0,0,0,39,0,0,0,0,0,9,0,0,0,0,0,0,0,0,0,739,0,0],"dm":[22,0,0,0,18,0,0,0,362,0,0,0,0,0,15,0,0,0,0,0,1,0,0,0,0,0,0],"dn":[2,0,0,0,259,0,0,0,49,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,289],"do":[8,0,140,29,406,0,63,0,164,0,0,30,152,1283,427,24,0,85,4,25,437,6,1305,19,0,13,2072],"dp":[4,0,0,0,7,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0],"dq":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0],"dr":[385,0,0,0,953,0,0,0,216,0,0,0,0,0,208,0,0,0,0,0,61,0,0,0,46,0,151],"ds":[0,0,20,0,0,0,0,96,3,0,0,2,6,0,134,0,0,0,0,51,6,0,2,0,0,0,2130],"dt":[1,0,0,0,0,0,0,9,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],"du":[53,39,512,0,137,1,5,0,11,0,36,127,17,10,5,7,0,116,38,80,0,0,0,0,0,0,0],"dv":[187,0,0,0,58,0,0,0,110,0,0,0,0,0,4,0,0,0,0,0,0,0,0,0,0,0,0],"dw":[283,0,0,0,31,0,0,0,35,0,0,0,0,0,4,0,0,7,0,0,0,0,0,0,0,0,0],"dy":[0,0,0,0,3,0,1,0,25,0,0,1,0,25,0,0,0,0,11,0,0,0,0,0,0,0,1852],"e":[18679,296,6518,27451,11472,2803,1889,700,4082,89,326,15133,7813,29508,667,2905,592,51919,19142,9726,129,7010,2158,3237,5184,64,132337],"ea":[0,179,587,2159,0,39,179,0,0,0,818,1453,297,1064,1,149,0,4860,2481,2574,405,711,9,0,0,6,708],"eb":[32,6,2,0,24,0,0,0,0,0,0,20,0,0,111,0,0,64,2,12,10,0,0,0,0,0,13],"ec":[586,0,22,3,688,0,0,118,493,0,173,187,0,0,728,0,0,231,20,3040,207,0,0,0,22,0,0],"ed":[7,0,2,60,171,1,340,0,621,0,0,194,1,37,29,0,0,26,84,3,91,0,280,0,28,0,25476],"ee":[148,19,88,1239,0,3,0,4,173,0,274,971,1066,3380,0,657,0,323,204,839,0,8,0,0,0,43,2033],"ef":[13,0,0,0,194,158,0,0,121,0,0,133,0,0,1161,0,0,35,1,444,325,0,0,0,16,0,202],"eg":[759,0,0,0,81,0,62,0,286,0,0,45,0,1,137,0,0,259,37,0,131,0,0,0,5,0,86],"eh":[150,0,0,0,156,0,0,0,259,0,0,0,0,0,120,0,0,0,0,0,3,0,0,0,0,0,12],"ei":[1,0,8,0,0,1,301,0,0,0,0,32,1,1175,0,4,0,1693,86,392,0,355,0,0,0,33,0],"ej":[8,0,0,0,16,0,0,0,0,0,0,0,0,0,45,0,0,0,0,0,20,0,0,0,0,0,0],"ek":[0,1,0,0,34,0,0,0,22,0,0,7,0,3,0,0,0,0,83,0,0,0,0,0,0,0,176],"el":[350,30,76,482,625,2315,0,0,2498,0,0,3589,30,0,225,296,0,1,428,976,32,308,0,0,1716,0,1156],"em":[705,493,0,0,1979,0,0,0,161,0,0,5,869,73,322,640,0,0,313,0,14,0,0,0,53,0,2186],"en":[172,34,2007,2603,1533,9,671,22,753,131,1,284,11,285,575,1,42,112,937,8245,53,37,73,0,56,9,10852],"eo":[0,0,1,1,0,0,4,0,2,0,0,7,3,61,0,447,0,43,1,0,69,22,0,0,0,0,6],"ep":[236,0,0,0,494,0,0,118,87,0,0,486,0,0,64,71,0,155,65,624,35,0,0,0,12,0,458],"eq":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,592,0,0,0,0,0,0],"er":[973,85,382,122,9140,670,125,415,1485,4,44,287,381,605,264,132,0,685,3755,1190,12,790,248,0,4762,0,25363],"es":[15,0,328,32,1206,0,0,127,553,0,13,1,8,50,276,499,28,0,4525,3646,143,0,0,0,11,0,7681],"et":[181,3,153,0,579,8,0,1507,471,0,0,79,2,19,184,0,0,124,215,1508,369,0,333,0,305,2,3684],"eu":[0,0,6,6,0,0,1,0,0,0,0,1,17,2,0,3,0,64,13,7,0,4,0,0,0,0,5],"ev":[212,0,0,0,6155,0,0,0,456,0,0,0,0,0,183,0,0,1,0,0,1,0,0,0,0,0,2],"ew":[45,0,1,18,101,0,0,137,111,0,2,7,0,29,21,0,0,2,178,8,0,0,0,0,0,0,1498],"ex":[327,0,793,0,173,0,0,29,183,0,0,0,15,0,3,916,34,0,0,696,19,0,0,0,0,0,49],"ey":[1,0,0,1,719,8,0,7,8,0,0,2,47,0,189,0,0,11,33,0,0,0,6,0,0,0,4152],"ez":[0,0,0,0,32,0,0,0,10,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,17,4],"f":[4967,0,0,0,5979,2687,1,0,4675,0,0,1329,0,1,10302,1,0,4546,41,2187,2106,0,1,0,136,0,24295],"fa":[0,22,888,25,0,0,6,0,656,0,3,267,387,371,0,0,0,673,293,858,67,195,2,241,0,0,13],"fe":[352,17,741,24,976,0,1,0,14,0,2,894,28,159,0,0,0,1218,369,79,19,31,371,0,1,0,683],"ff":[82,0,0,0,1367,0,0,0,397,0,0,69,0,0,101,0,0,21,17,0,12,0,0,0,5,0,616],"fg":[0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"fi":[15,0,604,112,559,47,384,0,0,0,0,194,0,1029,0,0,0,1114,191,141,0,139,0,145,0,1,0],"fl":[379,0,0,0,230,0,0,0,117,0,0,0,0,0,228,0,0,0,0,0,190,0,0,0,185,0,0],"fn":[0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"fo":[10,0,4,2,7,0,14,0,4,0,0,357,8,107,261,3,0,8690,2,0,766,0,6,61,0,0,0],"fp":[0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"fr":[557,0,0,0,414,0,0,0,987,0,0,0,0,0,2516,0,0,0,0,0,71,0,0,0,1,0,0],"fs":[3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,0,0,0,0,0,0,0,0,0,0,34],"ft":[3,0,0,0,1430,0,0,13,26,0,0,45,0,10,2,2,0,0,34,0,0,0,3,0,35,0,584],"fu":[0,0,0,0,0,0,8,0,0,0,0,1592,7,85,0,0,0,143,191,79,0,0,0,0,0,1,0],"fw":[1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"fy":[0,0,0,0,0,0,0,0,39,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,97],"g":[3982,2,0,40,7004,11,479,9157,2751,0,0,1413,107,512,4296,1,0,4298,1353,128,1129,0,7,0,107,2,22059],"ga":[0,14,12,3,7,0,344,0,1447,0,0,148,52,623,1,19,0,677,24,244,6,272,0,0,43,41,5],"gb":[0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0],"gd":[21,0,0,0,2,0,0,0,0,0,0,0,0,0,17,0,0,0,0,0,0,0,0,0,0,0,0],"ge":[25,0,0,827,3,1,0,12,0,0,0,66,273,932,72,0,0,1216,413,965,0,0,0,0,0,0,2199],"gf":[0,0,0,0,0,0,0,0,11,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"gg":[18,0,0,0,309,0,0,0,35,0,0,82,0,0,3,0,0,11,9,0,0,0,0,0,5,0,7],"gh":[13,451,0,0,222,9,0,0,124,0,0,159,2,2,26,0,0,0,11,6119,0,0,3,0,0,0,2016],"gi":[46,51,59,33,34,19,18,0,0,0,0,30,5,1033,59,13,0,261,48,91,0,941,0,0,0,10,0],"gl":[550,0,0,0,276,0,0,0,187,0,0,0,0,0,168,0,0,0,0,0,6,0,0,0,226,0,0],"gm":[16,0,0,0,89,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0],"gn":[108,0,0,0,82,0,0,0,139,0,0,0,0,0,70,1,0,0,29,0,0,0,0,0,0,0,83],"go":[10,12,0,335,54,0,43,0,488,0,0,185,4,396,1211,0,0,157,10,444,14,49,23,0,1,0,860],"gp":[0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"gr":[821,0,0,0,2368,0,0,0,206,0,0,0,0,0,692,0,0,0,0,0,64,0,0,0,144,0,3],"gs":[0,0,0,0,0,0,0,2,2,0,0,0,0,0,0,0,0,0,0,32,0,0,0,0,0,0,1317],"gt":[0,0,0,0,0,0,0,119,1,0,0,0,0,0,8,0,0,0,0,0,0,0,0,0,0,0,0],"gu":[87,1,0,0,284,2,0,0,198,0,0,131,37,95,6,0,0,204,47,35,0,1,0,0,1,0,0],"gw":[6,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"gy":[1,0,0,0,0,0,0,0,0,0,0,1,11,0,0,5,0,0,0,0,0,0,0,0,0,0,89],"gz":[2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"h":[32757,460,1,24,82522,48,1,3,25425,1,4,239,345,325,13745,7,5,1371,170,6153,1793,2,320,0,738,0,18556],"ha":[0,128,8,6152,50,4,9,2,397,0,103,1242,283,3057,7,1668,0,2221,1119,11441,57,4623,89,0,46,24,27],"hb":[2,0,0,0,1,0,0,0,4,0,0,0,0,0,109,0,0,0,0,0,125,0,0,0,219,0,0],"hc":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0],"hd":[8,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,15,0,0,0,0,0,0,0,0,0],"he":[2488,2,55,1213,289,3,1,1,1794,0,1,514,2233,3562,33,41,0,17705,910,276,5,3,146,0,3141,0,48106],"hf":[8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,40,0,0,0,0,0,0],"hg":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0],"hh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0],"hi":[7,17,2592,99,173,21,503,0,0,0,0,1393,4061,6093,91,249,0,291,9426,374,0,25,0,0,0,6,4],"hj":[0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"hk":[0,0,0,0,1,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"hl":[33,0,0,0,30,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,175,0,0],"hm":[25,0,0,0,257,0,0,0,45,0,0,0,0,0,14,0,0,0,0,0,1,0,0,0,0,0,3],"hn":[0,0,0,0,42,0,0,0,3,0,0,0,0,3,0,0,0,0,0,0,1,0,0,0,0,0,276],"ho":[23,8,99,43,68,0,16,0,42,0,20,872,864,298,320,678,0,837,770,142,5070,12,1975,0,0,0,1588],"hp":[0,0,0,0,0,0,0,0,6,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0],"hq":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,0,0,0,0,0,0],"hr":[34,0,0,0,475,0,0,0,180,0,0,0,0,0,623,0,0,0,1,0,56,0,0,0,2,0,0],"hs":[6,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,0,0,0,7,0,0,0,0,0,0,154],"ht":[2,0,0,0,604,157,0,4,105,0,0,461,17,16,6,0,0,1,191,4,0,0,0,0,33,0,4552],"hu":[0,0,21,22,6,7,58,6,0,0,0,8,360,280,0,0,0,618,310,97,0,0,0,0,0,0,0],"hv":[0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"hw":[29,0,0,0,0,0,0,0,1,0,0,0,0,0,290,0,0,0,0,0,0,0,0,0,0,0,0],"hy":[1,0,0,1,0,0,10,0,0,0,0,1,8,8,0,14,0,0,46,1,0,0,0,1,0,0,647],"i":[3064,1272,8567,9159,7630,4313,6622,12,99,1,2106,9686,8266,52551,8706,842,39,7454,23943,27912,78,3670,0,382,0,465,12288],"ia":[0,135,13,4,6,0,298,0,0,0,0,559,75,1372,3,0,0,100,35,375,0,0,0,0,0,0,89],"ib":[29,40,0,0,190,0,0,0,117,0,0,798,0,0,0,0,0,28,5,0,65,0,0,0,0,0,0],"ic":[755,0,10,0,1937,0,0,2638,553,0,849,39,0,4,14,0,0,3,72,359,514,0,0,0,23,0,797],"id":[67,0,0,285,2347,0,53,0,199,0,0,127,1,182,59,0,0,0,67,2,23,0,0,0,4,0,5743],"ie":[0,12,117,1896,0,234,3,0,0,0,21,300,0,1421,0,0,0,302,1238,1134,17,627,146,0,0,0,162],"if":[0,0,0,0,600,765,0,0,304,0,0,49,0,0,23,0,0,0,0,213,192,0,0,0,85,0,2082],"ig":[169,0,0,2,311,0,69,4886,225,0,0,1,7,386,23,0,0,12,25,0,231,0,5,0,5,2,263],"ih":[0,0,0,0,1,0,0,0,5,0,0,0,0,0,6,0,0,0,0,0,0,0,0,0,0,0,0],"ii":[0,0,0,0,0,0,0,0,30,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,69],"ij":[1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"ik":[0,0,0,0,2057,0,0,0,49,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"il":[60,10,0,682,1491,7,16,4,734,0,80,4575,88,1,133,0,0,2,104,112,8,71,20,0,851,0,637],"im":[493,89,1,0,1819,0,0,0,182,0,0,20,304,20,31,1058,0,2,769,0,12,0,0,0,3,0,3463],"in":[671,6,1292,3150,2396,416,21072,41,697,59,1756,344,11,451,751,0,140,4,1408,3376,603,310,5,1,70,0,13521],"io":[0,0,4,47,0,0,2,0,0,0,0,112,1,6823,0,1,0,186,118,339,1066,0,1,0,0,0,6],"ip":[91,0,0,0,49,0,0,9,22,0,0,86,5,0,8,124,0,5,80,56,3,0,6,0,0,0,298],"iq":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,39,0,0,0,0,0,0],"ir":[267,1,247,141,1220,241,22,0,416,0,5,321,110,0,91,0,0,175,1009,192,3,0,0,0,118,0,2875],"is":[476,9,325,22,1300,282,63,1682,662,0,82,123,145,58,144,340,4,38,1250,2603,51,0,2,0,15,0,14267],"it":[553,0,72,0,2238,5,0,7076,938,0,0,31,0,55,117,0,0,7,1092,2563,450,0,6,0,1551,0,11158],"iu":[0,0,0,0,0,0,0,0,0,0,0,0,60,0,0,0,0,0,18,0,0,0,0,0,0,0,0],"iv":[214,0,0,0,2750,0,0,0,658,0,0,0,0,0,26,0,0,0,0,0,1,0,0,0,5,0,16],"ix":[0,0,0,0,123,0,0,0,14,0,0,0,0,0,50,5,0,0,0,40,0,0,0,0,0,0,150],"iz":[143,0,0,0,276,0,0,0,14,0,0,0,0,0,15,0,0,0,0,0,4,0,0,0,0,13,0],"j":[598,0,1,0,1014,0,0,0,22,0,0,0,0,0,1023,0,0,0,0,0,1386,0,0,0,0,0,0],"ja":[0,1,139,0,1,0,2,3,4,0,0,0,66,319,0,2,0,19,0,0,1,0,16,0,25,0,0],"jc":[0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"je":[40,0,629,0,4,1,0,0,0,0,0,2,4,236,0,0,0,24,46,1,1,0,26,0,0,0,0],"ji":[0,0,0,0,0,2,1,0,0,0,0,1,7,4,0,0,0,0,6,0,0,0,0,0,0,0,1],"jo":[1,4,2,0,112,0,1,280,200,0,39,31,0,4,0,0,0,33,5,1,88,9,0,0,213,0,0],"ju":[1,0,0,230,0,0,8,0,3,0,0,12,91,30,0,1,0,83,926,0,0,1,0,0,0,0,0],"k":[181,14,2,0,7729,109,13,9,2987,0,0,250,32,2993,33,1,0,12,662,3,12,1,70,0,334,0,7269],"ka":[0,61,0,3,0,0,6,5,0,0,0,85,0,5,0,0,0,5,2,7,0,0,0,0,0,0,2],"kb":[2,0,0,0,8,0,0,0,1,0,0,0,0,0,2,0,0,0,0,0,1,0,0,0,0,0,0],"kc":[1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0],"ke":[0,0,0,2067,343,1,0,0,0,0,0,234,2,615,0,162,0,191,196,171,1,0,37,0,81,0,3628],"kf":[81,0,0,0,0,0,0,0,0,0,0,0,0,0,8,0,0,0,0,0,20,0,0,0,0,0,0],"kg":[3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,7,0,0,3,0,0,0,0,0,0],"kh":[0,0,0,0,8,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0],"ki":[0,0,41,31,9,0,0,0,0,0,0,163,1,2698,0,1,0,6,18,19,0,0,0,0,0,0,0],"kl":[5,0,0,0,91,0,0,0,60,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,94,0,0],"km":[18,0,0,0,14,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"kn":[12,0,0,0,534,0,0,0,444,0,0,0,0,0,2000,0,0,0,0,0,3,0,0,0,0,0,0],"ko":[0,0,0,0,0,0,0,0,0,0,0,0,0,22,2,1,0,5,0,1,2,0,0,0,0,0,0],"kp":[0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"kr":[6,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,1,0,0,3,0,0,0,0,0,0],"ks":[2,0,2,0,2,0,1,12,1,0,0,1,0,0,3,1,0,0,0,2,1,0,0,0,0,0,634],"kt":[0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"ku":[0,0,0,0,0,0,0,0,0,0,0,8,0,3,0,0,0,1,0,0,0,0,0,0,0,0,0],"kv":[0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"kw":[66,0,0,0,2,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0],"ky":[0,0,0,0,2,0,0,0,0,0,0,3,0,0,0,0,0,0,0,3,0,0,0,0,0,0,326],"l":[8664,67,170,9587,19408,2822,107,20,14703,0,1272,18406,859,191,8765,322,0,278,1437,2123,1702,549,699,0,11949,0,18569],"la":[0,106,1082,964,0,30,93,3,582,0,21,1,366,1123,0,50,0,1138,1024,833,425,26,177,4,445,52,119],"lb":[4,0,0,0,11,0,0,0,2,0,0,1,0,0,45,0,0,1,1,0,1,0,0,0,0,0,1],"lc":[6,0,0,0,2,0,0,3,0,0,0,0,0,0,118,0,0,4,0,0,37,0,0,0,0,0,0],"ld":[0,0,0,0,357,3,1,9,171,0,0,51,0,159,33,0,0,212,64,0,0,0,4,0,0,0,8523],"le":[2461,19,441,1679,139,443,277,1,69,0,0,20,425,1016,11,58,1,329,1844,1130,5,168,56,58,516,0,8242],"lf":[10,0,0,0,6,0,0,0,70,0,0,1,0,0,2,1,0,2,3,2,6,0,1,0,0,0,2718],"lg":[31,0,0,0,50,0,0,0,10,0,0,0,0,0,0,0,0,16,0,0,0,0,0,0,0,0,0],"lh":[6,0,0,0,1,0,0,0,0,0,0,0,0,0,13,0,0,0,0,0,0,0,0,0,0,0,0],"li":[313,131,1118,127,1199,496,1384,6,0,1,2028,11,226,2715,420,145,7,8,748,2856,0,575,0,0,0,179,10],"lk":[8,0,0,0,380,0,0,0,358,0,0,0,1,0,0,0,0,0,38,0,0,0,0,0,10,0,477],"ll":[334,0,4,1,1415,5,0,0,1037,0,0,0,0,52,1061,0,0,14,337,1,45,0,0,0,2070,0,12030],"lm":[13,0,0,0,133,0,0,0,10,0,0,31,0,27,507,0,0,0,7,0,0,0,0,0,0,0,131],"ln":[0,0,0,0,135,0,0,0,0,0,0,0,0,0,52,0,0,0,0,0,3,0,0,0,0,0,1],"lo":[77,29,177,67,0,7,163,0,11,0,0,0,23,1964,1996,63,22,346,536,168,912,610,1455,0,110,0,29],"lp":[8,0,0,0,28,1,0,11,15,0,0,20,2,0,3,0,0,0,1,0,0,0,0,0,0,0,233],"lr":[1,0,0,0,200,0,0,0,12,0,0,0,0,0,18,0,0,0,0,0,4,0,0,0,43,0,0],"ls":[25,0,1,0,351,0,0,1,21,0,0,0,0,0,220,0,0,0,0,19,0,0,0,0,1,0,798],"lt":[47,0,0,0,328,0,0,171,120,0,0,5,0,0,489,0,0,6,36,0,11,0,0,0,131,6,773],"lu":[30,23,344,117,326,5,10,0,3,0,0,1,125,232,1,0,0,23,171,260,0,0,0,29,0,0,2],"lv":[5,0,0,0,518,0,0,0,18,0,0,0,0,0,8,0,0,0,0,0,0,0,0,0,0,0,0],"lw":[695,0,0,0,1,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"ly":[0,0,0,0,0,0,1,4,129,0,0,1,80,75,2,9,0,4,14,13,0,0,1,0,0,1,11615],"m":[12379,1245,2,29,18654,347,0,4,7406,0,0,147,2017,209,8111,3410,0,3421,1601,49,3526,1,0,0,3127,0,11731],"ma":[0,24,571,1137,0,2,346,3,341,60,910,482,77,3747,0,42,0,1859,255,715,5,0,0,7,742,44,1010],"mb":[82,0,0,0,662,0,0,0,48,0,1,230,0,1,38,0,0,74,32,0,8,0,0,0,0,0,69],"mc":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0,0],"md":[0,0,0,0,29,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"me":[962,53,11,1580,261,9,0,78,0,0,0,255,338,3289,28,0,0,973,635,1020,0,0,134,2,0,0,9026],"mf":[0,0,0,0,0,0,0,0,3,0,0,0,0,0,344,0,0,0,0,0,0,0,0,0,0,0,0],"mh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,4,0,0,0,0,0,0,0,0,0,0,0,0],"mi":[84,0,92,347,45,1,1020,0,0,0,0,1105,11,2019,2,0,0,315,1792,512,0,0,0,53,0,0,8],"ml":[1,0,0,0,35,0,0,0,0,0,0,0,0,0,5,0,0,0,0,0,0,0,0,0,105,0,1],"mm":[979,0,0,0,492,0,0,0,64,0,0,0,0,0,323,0,0,0,0,0,84,0,0,0,71,0,4],"mn":[10,0,0,0,85,0,0,0,35,0,0,15,0,0,3,0,0,0,3,0,0,0,0,0,0,0,58],"mo":[6,22,76,198,0,0,0,2,3,0,55,3,619,1055,238,1,0,2686,1356,737,670,377,5,0,0,0,2],"mp":[656,77,0,0,366,0,0,67,80,0,1,833,0,1,410,2,0,342,44,350,55,0,0,0,4,0,122],"mr":[44,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,1543,0,0,0,0,0,0,0,1832],"ms":[0,0,0,0,864,0,0,1,0,0,0,0,0,0,23,2,0,0,0,169,0,0,0,0,11,0,531],"mt":[0,0,0,0,1,0,0,45,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],"mu":[0,0,1289,32,2,4,4,0,0,0,0,49,8,89,0,0,0,106,1880,61,0,0,0,0,0,2,0],"mv":[0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"my":[1,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,444,5,0,0,0,0,0,0,2676],"n":[3359,629,7012,33803,16845,984,26002,151,5198,259,2654,2355,86,3129,16815,111,266,224,5990,16804,920,889,262,175,3056,30,52702],"na":[0,260,68,13,4,16,83,17,38,0,28,503,427,176,0,43,0,399,28,1101,10,52,7,0,42,0,44],"nb":[1,0,0,0,51,0,0,0,6,0,0,2,0,0,7,0,0,10,0,0,552,0,0,0,0,0,0],"nc":[19,0,0,0,4821,0,0,398,505,0,2,267,0,0,401,0,0,137,0,146,39,0,0,0,270,0,7],"nd":[391,0,2,0,2801,32,0,3,936,0,8,208,44,122,605,5,0,161,1050,3,280,0,16,0,30,0,27106],"ne":[513,2,346,2243,387,31,78,1,252,0,0,397,117,86,31,26,20,1249,2086,106,3,1184,824,451,213,2,6197],"nf":[47,0,0,0,182,0,0,0,247,0,0,111,0,0,218,0,0,14,0,0,165,0,0,0,0,0,0],"ng":[386,2,0,17,1546,11,0,6,228,0,0,510,1,16,12,0,0,206,1231,128,211,0,0,0,7,0,21484],"nh":[105,0,0,0,21,0,0,0,3,0,0,0,0,0,9,0,0,0,0,0,13,0,0,0,0,0,0],"ni":[79,29,236,0,166,119,894,5,0,0,0,9,122,2173,390,16,10,0,431,400,17,66,0,1,0,33,2],"nj":[0,0,0,0,31,0,0,0,0,0,0,0,0,0,131,0,0,0,0,0,97,0,0,0,0,0,0],"nk":[8,0,0,0,145,28,0,1,299,0,0,63,6,46,0,0,0,2,117,0,0,0,0,0,3,0,1936],"nl":[13,0,0,0,82,0,0,0,128,0,0,0,0,0,13,0,0,0,0,0,13,0,0,0,2106,0,0],"nm":[21,0,0,0,43,0,0,0,16,0,0,0,0,0,6,0,0,0,0,0,0,0,0,0,0,0,0],"nn":[41,0,0,0,1879,0,0,0,492,0,8,0,0,0,515,0,0,0,6,0,28,0,0,0,108,0,52],"no":[4,229,108,55,12,29,2,0,141,0,1,11,23,207,39,5,0,1175,86,8099,801,42,3251,3,11,1,2480],"np":[16,0,0,0,10,0,0,0,2,0,0,56,0,0,7,0,0,20,0,0,0,0,0,0,0,0,0],"nq":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,266,0,0,0,0,0,0],"nr":[3,0,0,0,62,0,0,0,102,0,0,0,0,0,20,0,0,0,0,0,2,0,0,0,35,0,0],"ns":[103,0,202,1,716,20,5,103,823,0,0,2,4,0,133,77,0,0,0,1029,170,2,507,0,2,0,2091],"nt":[776,0,0,0,2219,3,0,238,1709,0,0,998,103,7,1156,0,0,685,736,0,156,0,222,0,192,0,7604],"nu":[86,1,3,0,224,1,8,0,55,0,0,2,92,9,12,0,0,67,34,325,0,0,0,0,0,1,0],"nv":[44,0,0,0,404,0,0,0,374,0,0,0,0,0,48,0,0,0,0,0,7,0,0,0,12,0,0],"nw":[26,0,0,0,80,0,0,20,109,0,0,0,0,0,27,0,0,0,0,0,0,0,0,0,0,0,0],"nx":[0,0,0,0,0,0,0,0,174,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],"ny":[5,65,0,0,0,1,0,23,16,0,0,0,4,0,47,0,0,0,1,246,0,0,47,0,0,0,2601],"nz":[2,0,0,0,19,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,7,0,0],"o":[993,1604,1557,4602,813,20318,833,840,2343,67,3135,5701,11825,29921,9368,3362,33,23009,5544,13113,33484,3063,11448,207,752,27,32451],"oa":[0,0,127,285,0,3,0,4,0,0,37,9,13,16,0,3,0,163,45,274,0,3,0,4,0,0,7],"ob":[246,80,0,1,175,0,1,3,24,220,0,303,0,0,168,0,0,3,287,31,3,34,1,0,0,0,24],"oc":[48,0,317,0,167,0,0,3,191,0,568,13,0,0,16,0,0,45,1,133,50,0,0,0,2,0,3],"od":[69,2,0,235,255,1,62,352,69,0,0,13,1,28,26,7,0,3,113,0,207,0,9,0,686,0,2464],"oe":[0,0,0,10,0,1,0,0,1,0,0,0,22,2,0,0,0,4,516,96,4,18,0,0,0,0,139],"of":[15,0,0,0,263,895,0,0,24,0,0,3,0,0,35,0,0,2,18,451,2,0,0,0,0,0,18610],"og":[46,0,0,0,378,0,12,0,77,0,0,4,9,38,38,0,0,54,27,0,17,0,0,0,40,0,93],"oh":[2,0,0,0,9,0,0,0,5,0,0,0,1,279,6,0,0,1,0,0,0,0,0,0,0,0,537],"oi":[1,1,564,95,2,0,4,0,0,0,0,97,0,1339,0,0,0,6,214,6,0,0,0,13,0,0,1],"oj":[0,0,0,0,67,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"ok":[5,0,1,0,1400,0,0,0,392,0,0,1,0,0,2,0,0,0,174,0,0,0,0,0,3,0,1157],"ol":[92,11,5,1617,946,16,2,2,682,0,12,804,3,12,608,0,0,2,44,42,270,153,0,0,71,0,307],"om":[515,137,0,0,5039,347,0,0,582,0,0,3,618,13,79,1093,0,44,92,1,0,0,0,0,22,0,3240],"on":[572,0,969,1335,4459,380,2111,2,247,45,59,1520,7,162,244,15,32,18,2407,964,9,529,53,0,130,16,13636],"oo":[0,0,0,2644,2,108,0,8,5,0,2423,361,655,950,0,52,0,870,96,319,0,0,0,0,0,0,875],"op":[9,0,0,0,1289,0,0,95,296,0,8,454,11,0,121,465,0,75,44,58,31,0,0,0,29,0,377],"oq":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,33,0,0,0,0,0,0],"or":[200,72,172,1473,3539,10,323,0,317,0,305,526,671,779,119,30,0,516,604,2553,19,0,174,0,538,0,10069],"os":[49,0,20,0,1945,0,1,6,476,0,0,0,12,0,62,130,1,0,1109,1648,50,0,0,0,6,0,29],"ot":[71,0,20,0,344,0,0,4156,441,1,0,16,21,0,55,19,0,3,106,435,2,0,7,0,8,0,7408],"ou":[0,526,136,258,3,1,3472,0,136,0,0,6471,0,2836,0,99,1,4603,3024,4076,0,1,1,0,0,0,7840],"ov":[42,0,0,0,2797,0,0,0,191,0,0,0,0,0,33,0,0,0,0,0,0,0,0,0,0,0,0],"ow":[357,1,0,83,1360,13,0,12,326,0,0,339,1,3145,0,5,0,3,358,4,0,0,0,0,8,0,5433],"ox":[0,0,7,0,19,18,0,0,16,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,146],"oy":[47,0,0,1,81,9,0,2,22,0,0,2,104,0,9,0,0,0,55,0,0,0,0,0,0,0,420],"oz":[0,0,0,0,24,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,1,0],"p":[5213,90,0,0,8823,1,1,635,2462,0,11,5031,21,5,5491,3462,0,6069,744,1894,1296,0,25,0,529,0,3242],"pa":[0,58,146,18,0,0,49,1,395,0,0,270,34,418,0,208,4,2066,728,502,129,18,30,0,91,0,48],"pb":[0,0,0,0,78,0,0,0,0,0,0,0,0,0,11,0,0,1,0,0,0,0,0,0,0,0,0],"pe":[1197,5,1003,681,162,5,10,0,0,0,0,87,3,1346,445,14,0,2945,131,149,0,0,11,1,7,0,621],"pf":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0],"pg":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],"ph":[110,0,0,0,162,0,0,0,147,0,0,1,0,0,73,0,0,29,4,0,0,0,0,0,62,0,47],"pi":[41,0,344,118,235,4,38,0,0,0,12,123,1,771,40,15,5,348,51,312,1,0,0,0,0,0,3],"pk":[0,0,0,0,8,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"pl":[1542,0,0,0,2294,0,0,0,666,0,0,0,0,0,196,0,0,0,0,0,65,0,0,0,268,0,0],"pm":[5,1,0,0,12,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,1,0,0,0,0,0,0],"pn":[0,0,0,0,2,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0],"po":[0,2,81,1,106,0,2,0,548,0,320,430,8,779,519,61,0,504,1672,119,104,13,221,0,0,0,1],"pp":[68,0,0,0,1305,0,0,1,388,0,0,175,0,0,819,0,0,257,0,0,0,0,0,0,448,0,1],"pr":[357,0,0,0,2097,0,0,0,1146,0,0,0,0,0,2376,0,0,0,0,0,90,0,0,0,3,0,0],"ps":[5,0,0,0,56,0,0,8,24,0,2,0,0,0,5,0,0,0,0,15,0,0,0,0,17,0,612],"pt":[375,0,0,0,312,0,0,3,302,0,0,62,1,6,25,0,0,8,21,0,75,0,0,0,59,0,645],"pu":[0,125,0,25,0,11,4,0,0,0,0,190,3,56,0,25,0,288,39,469,0,0,0,0,0,61,0],"pw":[19,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6,0,0,0,0,0,0,0,0,0],"py":[0,0,0,0,0,0,0,0,10,3,0,0,0,0,0,0,0,11,0,0,0,0,0,0,0,0,505],"q":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3593,0,0,0,0,0,7],"qu":[893,0,0,0,796,0,0,0,1894,0,0,0,0,0,7,0,0,0,0,0,0,0,0,0,3,0,0],"r":[9207,259,1568,5026,37551,998,1106,488,12280,4,999,1946,2032,3357,12669,718,72,3605,8906,7126,2370,966,427,0,7980,0,46253],"ra":[0,499,649,297,24,13,370,49,837,0,17,880,116,1952,96,239,0,226,273,1777,21,273,303,0,231,24,41],"rb":[44,0,0,0,47,0,0,0,52,0,0,7,0,0,26,0,0,42,6,0,8,0,0,0,1,0,26],"rc":[26,0,0,0,378,0,0,685,78,0,1,53,0,0,65,0,0,77,0,0,186,0,0,0,17,0,2],"rd":[96,2,0,0,679,0,0,0,309,0,0,264,1,17,89,0,0,2,953,0,1,0,1,0,12,0,2600],"re":[4689,31,1171,3163,1752,651,503,150,53,73,0,887,1032,1274,24,989,178,208,3688,1256,2,399,304,1,181,0,14892],"rf":[254,0,0,0,363,0,0,0,12,0,0,11,0,0,52,0,0,0,2,0,267,0,0,0,0,0,37],"rg":[94,0,0,0,637,0,0,0,112,0,0,15,0,0,112,0,0,5,0,0,52,0,0,0,43,0,36],"rh":[390,0,0,0,30,0,0,0,3,0,0,0,0,0,57,0,0,0,0,0,1,0,0,0,6,0,1],"ri":[1090,301,530,318,3152,111,919,1,0,0,66,189,209,1880,765,126,0,0,849,1024,44,537,0,0,0,118,51],"rj":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,2,0,0,0,0,0,0],"rk":[46,2,0,0,161,0,0,0,76,0,0,16,10,38,0,1,0,0,85,0,0,0,0,0,1,0,563],"rl":[102,8,0,450,282,0,0,0,74,0,0,0,0,0,102,3,0,0,76,0,1,0,3,0,643,0,202],"rm":[237,0,0,0,455,0,0,4,400,0,0,82,0,7,118,0,0,0,170,45,25,0,0,0,31,0,458],"rn":[149,550,0,0,965,24,0,4,706,0,0,14,17,1,33,1,0,0,81,40,3,0,5,0,0,0,764],"ro":[480,413,235,273,15,381,110,4,31,67,221,167,2604,807,816,617,11,179,759,454,1900,599,1367,3,97,12,47],"rp":[7,0,0,0,64,0,0,8,28,0,0,96,0,1,117,0,0,311,14,1,3,0,0,0,0,0,68],"rq":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,72,0,0,0,0,0,0],"rr":[378,0,0,0,429,0,0,1,1601,0,0,0,0,0,415,0,0,0,1,0,91,0,0,0,680,0,9],"rs":[183,0,30,29,1900,2,0,48,59,0,0,1,1,6,344,17,0,0,0,1447,244,0,1,0,0,0,4594],"rt":[950,0,0,0,476,169,1,921,990,0,0,209,26,69,171,0,0,34,156,0,420,0,3,0,450,5,2076],"ru":[17,63,188,120,274,16,82,0,71,0,0,95,142,348,9,231,0,3,525,185,0,0,0,1,0,0,0],"rv":[248,0,0,0,427,0,0,0,252,0,0,0,0,0,37,0,0,0,0,0,0,0,0,0,2,0,0],"rw":[337,0,0,0,2,0,0,6,77,0,0,0,0,0,5,0,0,0,0,0,0,0,0,0,0,0,0],"ry":[1,86,0,3,0,0,0,0,235,0,0,8,37,4,23,57,0,0,14,186,0,0,20,0,0,0,7306],"s":[9022,158,1877,85,20248,334,242,13567,9069,0,1143,1150,1383,489,10174,3583,189,38,8557,21666,6757,2,1127,0,958,0,67181],"sa":[1,118,72,121,0,182,190,0,3672,0,94,165,540,501,0,169,0,174,26,748,45,144,626,0,1283,0,151],"sb":[148,0,0,0,7,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0],"sc":[376,0,0,0,213,0,0,213,268,0,0,17,0,0,324,0,0,374,1,0,76,0,0,0,0,0,15],"sd":[76,0,0,0,0,0,0,0,0,0,0,0,0,0,9,0,0,0,0,0,0,0,0,0,0,0,0],"se":[581,12,540,1922,2797,47,1,17,34,0,27,2874,132,1684,0,85,134,1138,571,539,10,206,27,35,39,1,6795],"sf":[106,0,0,0,5,0,0,0,135,0,0,0,0,0,28,0,0,0,0,0,30,0,0,0,30,0,0],"sg":[0,0,0,0,1,0,0,0,1,0,0,0,0,0,1,0,0,195,0,0,44,0,0,0,0,0,0],"sh":[1346,1,0,0,7313,4,0,0,737,0,3,24,126,33,2262,2,0,107,0,12,107,0,289,0,27,0,1174],"si":[49,633,241,1172,65,2,414,0,0,0,0,623,253,1575,970,37,1,599,786,1303,0,180,0,109,0,56,1],"sk":[3,0,0,0,450,0,0,0,88,0,0,8,0,3,0,0,0,5,17,0,12,0,0,0,203,0,354],"sl":[129,0,0,0,176,0,0,0,282,0,0,0,0,0,199,0,0,0,0,0,23,0,0,0,340,0,1],"sm":[455,0,0,0,58,0,0,0,602,0,0,0,0,0,127,0,0,0,10,0,0,0,0,0,0,0,131],"sn":[72,0,0,0,146,0,0,0,11,0,0,0,0,0,87,0,0,0,0,0,9,0,0,0,0,0,164],"so":[10,41,187,3,5,125,0,2,11,0,0,660,2634,1121,750,77,0,821,0,0,362,2,4,0,0,0,3359],"sp":[260,1,0,0,1572,0,0,45,606,0,0,136,0,0,667,0,0,220,2,0,43,0,0,0,15,0,16],"sq":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,182,0,0,0,0,0,7],"sr":[23,0,0,0,15,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"ss":[329,0,1,0,1266,30,0,2,1509,0,0,47,30,29,266,2,0,0,0,0,275,0,1,0,14,0,4756],"st":[2977,5,23,0,2619,11,8,9,2168,0,0,249,54,27,1957,1,0,2043,245,0,338,0,8,0,163,0,8761],"su":[352,443,1552,338,63,249,100,0,152,0,0,142,249,395,0,768,0,1719,233,2,0,0,0,0,0,0,0],"sv":[1,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"sw":[77,0,0,0,695,0,0,0,99,0,0,0,0,0,215,0,0,0,0,0,41,0,0,0,0,0,0],"sy":[0,0,11,0,0,0,0,0,1,0,0,64,603,0,0,0,0,6,17,0,0,0,0,0,0,0,256],"t":[8930,19,771,1,20116,438,15,80370,15247,1,1,5183,307,250,26756,27,0,5672,3254,6209,4372,0,1898,3,3383,13,77356],"ta":[0,688,336,0,0,11,310,3,1398,0,1005,1095,42,1825,0,34,0,728,187,819,64,12,4,11,269,0,89],"tb":[0,0,0,0,0,0,0,0,5,0,0,0,0,0,3,0,0,8,0,0,3,0,0,0,0,0,0],"tc":[1,0,0,0,0,0,0,707,1,0,0,25,0,0,24,0,0,1,0,0,0,0,0,0,2,0,10],"td":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0],"te":[456,9,88,3692,361,77,12,1,5,0,0,1308,470,2160,14,153,0,6783,754,15,10,108,9,18,0,0,3613],"tf":[1,0,0,0,1,0,0,0,161,0,0,0,0,0,18,0,0,0,0,0,257,0,0,0,0,0,0],"tg":[9,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,5,0,0,0,0,0,0,0,0,0],"th":[10234,1,0,23,49143,25,0,3,8077,0,0,43,6,4,3162,5,5,1124,147,0,202,0,12,0,140,0,8014],"ti":[188,44,1271,36,623,415,127,0,0,0,0,1328,1756,2746,5108,37,16,367,401,264,5,487,0,0,0,20,8],"tj":[1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"tk":[0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"tl":[38,0,0,0,3427,0,0,0,108,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,1608,0,0],"tm":[82,0,0,0,149,0,0,0,7,0,0,1,0,0,61,0,0,0,0,0,0,0,0,0,0,0,7],"tn":[19,0,0,0,175,0,0,0,45,0,0,0,0,0,0,0,0,0,0,0,5,0,0,0,0,0,6],"to":[7,13,48,85,15,2,371,0,39,0,5,463,160,1662,1600,355,0,972,22,56,159,0,567,8,23,0,20124],"tp":[8,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,11,0,0,0,0,0,0,0,0,6],"tr":[1443,0,0,0,1268,0,0,0,803,0,0,0,0,0,812,0,0,0,0,0,845,0,0,0,501,0,0],"ts":[0,0,0,1,137,0,0,26,78,0,0,0,18,0,7,2,0,0,0,18,0,0,0,0,1,0,2966],"tt":[425,0,0,0,2511,0,0,0,457,0,0,2342,0,0,119,4,0,65,1,0,10,0,0,0,240,0,35],"tu":[423,19,35,254,91,22,16,0,9,0,3,52,95,392,29,45,0,2846,9,32,0,0,0,0,0,0,0],"tw":[41,0,0,0,503,0,0,1,184,0,0,0,0,0,1167,0,0,2,0,0,0,0,0,0,0,0,0],"tx":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0],"ty":[1,0,0,0,0,0,0,0,7,0,0,88,0,0,0,40,0,23,0,0,0,0,0,0,0,0,3224],"tz":[0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,10],"u":[1942,1260,4124,1466,2223,345,4602,6,2638,0,43,10472,1557,7758,78,3546,1,12061,10108,11842,1,11,1,41,24,73,8006],"ua":[0,31,0,133,0,0,36,2,301,0,9,811,0,20,0,0,0,336,36,208,0,2,0,0,17,0,0],"ub":[3,62,2,17,10,0,0,0,22,295,0,282,59,0,21,1,0,1,49,386,9,1,0,0,4,0,36],"uc":[51,0,140,0,243,0,0,2851,61,0,363,1,0,0,2,0,0,14,0,193,10,0,0,0,192,0,3],"ud":[10,0,0,381,440,0,227,0,99,0,0,21,0,1,1,0,0,8,30,0,0,0,2,0,36,0,210],"ue":[11,5,0,271,162,1,0,0,0,0,0,155,0,294,0,0,0,63,521,40,1,0,0,0,0,1,698],"uf":[0,0,0,0,1,340,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,1],"ug":[22,0,0,1,58,0,174,4246,7,0,0,31,5,2,0,0,0,0,3,0,15,0,0,0,0,0,38],"uh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6],"ui":[0,0,156,53,261,0,0,0,0,0,0,169,0,130,0,7,0,283,364,1187,0,20,0,1,0,0,7],"uk":[0,0,0,0,40,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3],"ul":[600,4,1,6308,80,18,88,3,93,0,36,1395,2,121,47,0,0,3,63,434,1,2,1,0,47,0,1125],"um":[181,259,0,0,255,0,0,0,59,0,0,0,107,29,106,218,0,0,197,0,8,1,0,0,1,0,136],"un":[262,36,432,2761,305,155,841,77,353,24,147,153,40,210,36,93,15,82,188,1031,35,5,97,0,2,1,377],"uo":[0,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,6,1,4,60,0,0,0,5,0,0],"up":[18,12,0,0,192,0,0,4,83,0,0,100,2,0,639,698,0,42,46,175,10,0,19,0,16,0,1490],"uq":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0],"ur":[588,51,406,129,2722,23,105,45,568,0,5,55,31,1692,46,429,1,341,1172,357,0,50,0,0,224,0,3021],"us":[154,148,58,0,2570,0,171,305,643,0,14,293,0,81,3,215,1,0,216,3015,181,0,3,0,56,0,1981],"ut":[42,11,17,1,617,1,6,458,469,0,0,94,36,21,25,1,0,19,110,262,127,0,25,0,141,0,9359],"uu":[0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"uv":[0,0,0,0,5,0,0,0,1,0,0,0,0,0,0,0,0,4,0,0,0,0,0,0,0,0,1],"uw":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],"ux":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,29,0,0,0,0,0,12],"uy":[0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,22],"uz":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,72,0],"v":[1559,0,0,0,21791,0,0,0,3720,0,0,0,0,0,1261,0,0,5,0,0,40,3,0,0,151,0,35],"va":[1,16,36,10,1,0,88,0,106,0,0,364,2,603,0,4,0,106,50,166,6,0,0,0,0,0,0],"ve":[21,0,1,1242,0,0,12,11,12,0,0,499,130,2098,0,0,0,9038,726,25,0,0,0,33,54,0,7889],"vi":[41,4,258,275,160,0,22,0,30,0,0,540,0,1254,274,1,0,73,464,250,0,60,0,0,0,1,13],"vo":[0,0,22,0,0,0,0,0,576,0,30,209,2,34,3,0,0,18,1,37,309,0,13,0,6,0,1],"vr":[0,0,0,0,2,0,0,0,2,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0],"vu":[0,0,0,0,0,0,0,0,0,0,0,40,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"vv":[0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0],"vy":[0,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,149],"w":[16706,18,1,107,10448,62,1,11884,11398,0,68,428,2,3310,7210,5,0,637,576,12,41,0,4,0,23,0,7806],"wa":[0,8,0,10,0,1,34,0,355,0,53,911,17,1194,0,0,0,1481,10017,324,0,60,0,15,2224,0,2],"wb":[8,0,0,0,10,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"wc":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0],"wd":[0,0,0,0,26,0,0,0,2,0,0,6,0,1,1,0,0,18,5,0,0,0,0,0,1,0,47],"we":[356,5,0,486,668,0,0,0,34,0,0,1512,0,912,0,33,0,3557,532,26,0,485,0,0,18,0,1824],"wf":[0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,61,0,0,0,0,0,0],"wg":[0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"wh":[2631,0,0,0,2936,0,0,0,3406,0,0,0,0,0,2477,0,0,0,0,0,0,0,0,0,434,0,0],"wi":[0,0,205,75,0,239,36,0,0,0,0,2385,22,1032,0,13,0,10,814,6555,0,12,0,0,0,0,0],"wk":[0,0,0,0,8,0,0,2,20,0,0,2,0,0,0,0,0,0,0,0,0,0,34,0,0,0,2],"wl":[5,0,0,0,238,0,0,0,41,0,0,0,0,0,0,0,0,0,12,0,0,0,0,0,88,0,44],"wm":[0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],"wn":[0,3,0,0,67,0,0,1,24,0,0,2,0,0,0,0,0,6,33,0,0,0,13,0,3,0,3158],"wo":[0,0,1,0,5,1,1,0,0,0,19,18,444,415,810,2,0,2140,2,0,2406,3,6,0,0,0,937],"wp":[0,0,0,0,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"wr":[26,0,0,0,86,0,0,0,278,0,0,0,0,0,244,0,0,0,0,0,2,0,0,0,1,0,0],"ws":[0,0,0,0,2,0,0,1,1,0,0,3,0,0,1,39,0,0,0,0,1,0,0,0,4,0,524],"wt":[0,0,0,0,7,0,0,3,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,1],"wu":[0,0,0,0,0,0,0,0,0,0,0,0,0,41,0,0,0,0,0,0,0,0,0,0,0,0,0],"ww":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,2],"wy":[0,0,0,0,14,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,8],"x":[327,0,800,0,327,18,0,29,434,0,0,0,15,0,53,921,34,0,0,739,48,21,2,5,1,0,632],"xa":[0,0,195,0,0,0,14,0,0,0,0,8,89,0,0,0,0,0,6,15,0,0,0,0,0,0,0],"xc":[0,0,0,0,410,0,0,16,139,0,0,107,0,0,7,0,0,1,0,0,120,0,0,0,0,0,0],"xe":[1,0,27,145,0,0,0,0,0,0,0,0,3,4,0,0,0,106,17,16,0,0,0,0,1,0,7],"xf":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,18,0,0,0,0,0,0,0,0,0,0,0,0],"xh":[12,0,0,0,0,0,0,0,17,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"xi":[1,1,14,0,55,0,1,0,16,0,0,1,8,16,201,0,0,0,77,24,0,6,0,3,0,0,10],"xm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,15,0,0,0,0,0,0,0,0,0,0,0,0],"xo":[0,0,0,0,0,0,0,0,0,0,0,0,0,49,0,0,0,2,0,2,0,0,0,0,0,0,0],"xp":[12,0,0,0,445,0,0,0,4,0,0,217,0,0,33,0,0,210,0,0,0,0,0,0,0,0,0],"xq":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,34,0,0,0,0,0,0],"xt":[1,0,0,0,80,0,0,1,10,0,0,0,0,0,8,0,0,259,3,0,17,0,0,0,6,0,354],"xu":[0,2,0,0,0,0,0,0,0,0,0,17,0,0,0,0,0,29,0,0,0,0,0,0,0,0,0],"xv":[0,0,0,0,0,0,0,0,15,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,6],"xw":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0],"xx":[0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2],"xy":[0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"y":[164,157,15,9,2599,32,13,36,865,3,0,261,902,119,10427,126,0,68,1694,499,0,0,75,1,0,2,44669],"ya":[0,4,17,0,0,0,5,0,0,0,0,32,0,22,0,0,0,70,1,0,0,0,13,0,0,0,0],"yb":[0,0,0,0,3,0,0,0,0,0,0,0,0,0,151,0,0,3,0,0,0,0,0,0,0,0,0],"yc":[0,0,0,0,1,0,0,11,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"yd":[4,0,0,0,1,0,0,0,0,0,0,0,0,0,3,0,0,1,0,0,0,0,0,0,0,0,0],"ye":[372,26,0,223,4,0,0,0,9,0,0,92,0,2,3,0,0,60,1019,542,0,0,2,0,0,0,245],"yf":[0,0,0,0,1,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,28,0,0,0,0,0,0],"yg":[0,0,0,0,1,0,0,0,10,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,0],"yh":[0,0,0,0,1,0,0,0,0,0,0,0,0,0,35,0,0,0,0,0,0,0,0,0,0,0,0],"yi":[0,0,0,0,18,0,0,0,0,0,0,0,0,831,0,0,0,0,16,0,0,0,0,0,0,0,0],"yj":[3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"yl":[5,0,0,0,106,0,0,0,28,0,0,27,0,0,51,1,0,0,0,0,36,1,0,0,6,0,0],"ym":[11,29,0,0,708,0,0,0,0,0,0,0,1,3,65,85,0,0,0,0,0,0,0,0,0,0,0],"yn":[25,0,74,0,13,0,0,0,5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2],"yo":[1,0,0,0,0,0,0,0,0,0,1,0,1,263,0,0,0,17,0,3,10138,0,0,0,0,0,3],"yp":[0,0,0,0,29,0,0,60,15,0,0,0,0,3,8,0,0,0,2,9,0,0,0,0,0,0,0],"yr":[17,0,0,2,9,0,0,0,26,0,0,0,0,0,9,0,0,0,1,0,1,0,0,0,0,0,3],"ys":[1,0,0,0,374,0,0,11,43,0,0,0,0,0,0,0,0,0,6,119,2,0,0,0,0,0,1138],"yt":[1,0,0,0,43,0,0,439,11,0,0,0,0,0,4,0,0,0,0,1,0,0,0,0,0,0,0],"yw":[5,0,0,0,0,0,0,61,0,0,0,0,0,0,9,0,0,0,0,0,0,0,0,0,0,0,0],"yx":[0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"yz":[1,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"z":[191,0,0,0,499,0,0,0,75,0,0,76,1,0,25,0,1,0,4,0,5,0,0,0,49,107,17],"za":[0,110,0,1,0,0,2,0,0,0,0,1,0,1,0,0,0,34,0,13,0,0,0,0,2,0,27],"ze":[19,0,0,162,3,1,0,0,0,0,0,17,26,43,0,0,0,1,23,0,0,0,0,0,0,0,204],"zi":[0,0,0,0,2,0,2,0,0,0,0,4,0,65,1,1,0,0,0,0,0,0,0,0,0,0,0],"zl":[0,0,0,0,62,0,0,0,14,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"zm":[0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"zo":[0,0,0,0,2,0,0,0,0,0,0,1,0,17,4,0,0,1,0,0,0,0,0,0,0,0,0],"zq":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0],"zs":[0,0,2,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0],"zu":[0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,4,0,0,0,0,0,0,0,0,0],"zy":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,49],"zz":[18,0,0,0,0,0,0,0,8,0,0,73,0,0,0,0,0,0,0,0,0,0,0,0,6,0,2]}}

return {groupModel}
})()

OB["groups"]=(()=>{
// Ambiguous letters are constraints. Looking up a word is optional. Losing
// every dictionary hypothesis never invalidates an entered group.
const {groupModel}=OB["group-model"]
const {insist,range}=OB["rewrite"]

const lettersByGroup=Object.freeze([...groupModel.groups])
const groupLimit=24
const groupOf=c=>lettersByGroup.findIndex(g=>g.includes(c))
const signature=word=>[...word].map(groupOf).join('')
const alphabet='abcdefghijklmnopqrstuvwxyz$'
const check=code=>typeof code==='string'&&code.length<=groupLimit&&!/[^0-3]/.test(code)
const contexts=new Map()
const column=c=>alphabet.indexOf(c)
function weights(history){
  const key=history.slice(-2)
  if(!contexts.has(key)){
    const counts=Object.hasOwn(groupModel.characters,key)?groupModel.characters[key]:null
    const prior=key?weights(key.slice(1)):range(27).map(()=>1/27)
    const strength=[27,24,9][key.length]
    const total=strength+(counts?counts.reduce((a,b)=>a+b,0):0)
    contexts.set(key,Object.freeze(prior.map((x,i)=>((counts?.[i]??0)+strength*x)/total)))
  }
  return contexts.get(key)
}
// Backwards sum over all suffixes compatible with the groups. A state is
// just the last two letters, so the number of states per step is bounded.
// Reuse this local table throughout one attempt. Nothing personal is cached.
function letterChoices(code,method='future',pins=''){
  insist(check(code)&&code&&['future','past','alphabet'].includes(method),'Choose letter groups first.')
  insist(typeof pins==='string'&&(!pins||pins.length===code.length&&[...pins].every((c,j)=>c==='.'||groupOf(c)===Number(code[j]))),'Check fixed letters.')
  const choices=[...code].map((i,j)=>!pins||pins[j]==='.'?lettersByGroup[i]:pins[j])
  const memo=choices.map(()=>new Map())
  function suffix(j,key){
    if(j===choices.length)return weights(key)[26]
    const cache=memo[j]
    if(!cache.has(key)){
      const row=weights(key)
      let total=0
      for(const c of choices[j])total+=row[column(c)]*suffix(j+1,key[1]+c)
      cache.set(key,total)
    }
    return cache.get(key)
  }
  return prefix=>{
    const j=prefix?.length
    insist(typeof prefix==='string'&&/^[a-z]*$/.test(prefix)&&j<code.length&&code.startsWith(signature(prefix))&&[...prefix].every((c,i)=>choices[i].includes(c)),'Check the letters already chosen.')
    const key=('^^'+prefix).slice(-2),row=weights(key)
    const masses=[...choices[j]].map(c=>[c,row[column(c)]*(method==='future'?suffix(j+1,key[1]+c):1)])
    const sum=masses.reduce((s,[,mass])=>s+mass,0)
    const result=masses.map(([letter,mass])=>({letter,probability:mass/sum,rank:Math.round(1e12*mass/sum)}))
    if(method!=='alphabet')result.sort((a,b)=>b.rank-a.rank)
    return result
  }
}
let dictionary
function index(){
  const lists=new Map(),edges=new Map()
  for(const [word,f] of groupModel.frequencies){
    const code=signature(word)
    for(let n=1;n<=code.length;n++){
      const key=code.slice(0,n)
      if(!lists.has(key))lists.set(key,[])
      lists.get(key).push([word,f])
    }
  }
  for(const [a,b,f] of groupModel.transitions){
    if(!edges.has(a))edges.set(a,new Map())
    edges.get(a).set(b,f)
  }
  return {lists,edges}
}
function vocabulary(library){
  const seen=new Map()
  for(const family of library)for(const row of family.rows){
    for(const word of row.join('').match(/[A-Za-z]+/g)??[]){
      // Never invent a lowercase variant of a saved spelling.
      if(word.length<=groupLimit&&/^[a-z]+$/.test(word))seen.set(word,(seen.get(word)??0)+1)
    }
  }
  return [...seen].map(([word,n])=>({word,n,code:signature(word)}))
}
function completeWord(code,previous='',personal=[],room=groupLimit){
  insist(check(code)&&code,'Choose up to 24 groups.')
  const {lists,edges}=dictionary??=index()
  const bigram=edges.get(previous.toLowerCase())
  const best=[]
  const offer=(word,score,local)=>{
    if(word.length>room)return
    const k=best.findIndex(x=>x.word===word)
    if(k>=0&&best[k].score>=score)return
    if(k>=0)best.splice(k,1)
    // Compare only three visible choices. Ties have stable lexical order.
    const before=best.findIndex(x=>x.score<score||x.score===score&&x.word>word)
    if(before<0&&best.length<3)best.push({word,score,local})
    if(before>=0)best.splice(before,0,{word,score,local})
    if(best.length>3)best.pop()
  }
  for(const [word,f] of lists.get(code)??[]){
    const score=(f+45*(bigram?.get(word)??0))*(code.length===word.length?4:1)
    if(best.length===3&&score<best[2].score)continue
    offer(word,score,false)
  }
  for(const {word,n,code:k} of personal){
    if(k.startsWith(code))offer(word,1000000000+(code===k?1000000:0)+n,true)
  }
  return best.map(({word,local})=>({word,local}))
}

return {lettersByGroup,groupLimit,groupOf,signature,letterChoices,vocabulary,completeWord}
})()

OB["group-entry"]=(()=>{
// Coarse choices, literal characters and an editable sequence all share
// one local draft. A guess only appears as an option with its exact effect.
const {wordTurns}=OB["word-turns"]
const {row,back}=OB["choice"]
const {lettersByGroup,completeWord,letterChoices,groupLimit,vocabulary}=OB["groups"]
const {plainWords,wordLimits}=OB["utterance"]

const glyph=g=>g[0]+'–'+g.at(-1)
const label=i=>glyph(lettersByGroup[i])
const splice=(s,i,n,t)=>s.slice(0,i)+t+s.slice(i+n)
const replace=(s,i,v)=>splice(s,i,1,v)
const rangeName=i=>lettersByGroup[i].split('').join('  ')
const empty=Object.freeze({text:'',code:'',pins:''})
const normal='future'
const modes={future:'Use other groups',past:'Use earlier letters',alphabet:'Alphabetical'}
function writeGroups(host,save,leave){
  let current=empty,prior=[],future=[],method=normal,own=null
  const capacity=()=>wordLimits.size-current.text.length
  const canAdd=()=>current.code.length<Math.min(groupLimit,capacity())
  const modify=next=>{
    if(prior.length===wordLimits.history)prior.shift()
    prior.push(current)
    current=Object.freeze(next)
    future=[]
  }
  const restored=reverse=>{
    const [from,to]=reverse?[prior,future]:[future,prior]
    to.push(current)
    current=from.pop()
    main()
  }
  const status=()=>{
    const {text,code,pins}=current
    const cells=[...code].map((i,j)=>pins[j]==='.'?label(i):pins[j])
    const tail=cells.length?cells.join(' · '):''
    return {proposed:text+(tail?'〔'+tail+'〕':'▏'),parts:null,groups:{text,cells,pins}}
  }
  const view=(key,title,note,items,details={})=>host.page(key,title,note,items,{...status(),...details})
  const groupRows=act=>lettersByGroup.map((g,i)=>row('band'+i,rangeName(i),'Letter in '+label(i),()=>act(String(i))))
  const insert=(pos,digit)=>{
    const {text,code,pins}=current
    modify({text,code:splice(code,pos,0,digit),pins:splice(pins,pos,0,'.')})
    main()
  }
  const append=digit=>insert(current.code.length,digit)
  function candidates(){
    const {code,pins,text}=current
    if(!code)return []
    if(!pins.includes('.'))return [{word:pins,exact:true}]
    if(/[^.]/.test(pins))return []
    const prev=text.match(/([a-z]+) $/i)?.[1]??''
    return completeWord(code,prev,own??[],capacity())
  }
  function use(word,next){
    const text=current.text+word+(next?' ':'')
    if(next){
      modify({...empty,text})
      main()
    }else save(text)
  }
  function acceptance(candidate,i=0){
    const {word,exact,local}=candidate
    const origin=exact?'Your letters':local?'Saved words':'Suggestion'
    const ids=i?String(i):''
    const after=current.text+word
    return [
      after.length<wordLimits.size-1&&row('nextWord'+ids,word+' ␣',origin+' · add a space',()=>use(word,true),{draft:after+'␣'}),
      row('endWord'+ids,word,origin+' · finish here',()=>use(word,false),{draft:after})
    ]
  }
  function main(){
    const {code,pins,text}=current
    const available=candidates()
    const fixed=code.length&&!pins.includes('.')
    const message=!code?'Choose the group for each letter. You can finish a word early, or spell it exactly.':
      fixed?'Your exact spelling. Choose the space to keep writing or finish here.':
      available.length?'Check the suggestion. Choose another group to narrow it down, or choose the exact letters.':
      'No matching suggestion. Keep choosing groups or use Exact letters. Every group is still here.'
    const menu=[
      ...(!fixed&&canAdd()?groupRows(append):[]),
      ...(available.length?acceptance(available[0]):[]),
      available.length>1&&row('others','More words',available.slice(1).map(x=>x.word).join(' · '),()=>{
        view('groupAlternatives','Other suggestions','Each guess needs your choice.',[
          ...available.slice(1).flatMap((x,i)=>acceptance(x,i+1)),back(main)
        ])
      }),
      !fixed&&code&&row('exact','Exact letters','Use the groups you chose',()=>spell()),
      code&&row('fixGroups','Fix a group','Change, insert or remove one',()=>repair()),
      !code&&text&&row('finish','Finish text','Keep the final space',()=>save(text)),
      prior.length&&row('undo','Undo','Go back one decision',()=>restored(true)),
      row('tools','Writing options','Order, saved words, symbols, cancel',()=>tools())
    ].filter(Boolean)
    const proposed=host.firstTurn&&/^\.+$/.test(pins)&&Object.hasOwn(wordTurns,code)?wordTurns[code]:null
    const i=proposed?menu.findIndex(r=>r.id===proposed):-1
    if(i>0)menu.unshift(...menu.splice(i,1))
    const title=code?code.length+' letter '+(code.length===1?'group':'groups'):'Write by group'
    view('groupsInput',title,i>0?'First choice moved forward. '+message:message,menu)
  }
  function spell(){
    const {code}=current
    const choices=letterChoices(code,method,current.pins)
    const ask=()=>{
      const {pins}=current
      const i=pins.indexOf('.')
      if(i<0)return main()
      const prefix=pins.slice(0,i)
      const exact=choices(prefix)
      const letter=c=>{
        modify({...current,pins:replace(pins,i,c)})
        ask()
      }
      const buttons=exact.map(({letter:c})=>row('letter'+c,c,'Letter '+(i+1),()=>letter(c),
        {draft:current.text+prefix+c+pins.slice(i+1).replaceAll('.','·')}))
      view('letters','Letter '+(i+1)+' of '+code.length+' · '+label(code[i]),
        modes[method]+'. All letters in this group are available.',[
          ...buttons,
          row('fixGroups','Fix a group','Keep your other letters',()=>repair()),
          back(main,'Keep these letters'),
          prior.length&&row('undo','Undo','Go back one decision',()=>restored(true))
        ],{groups:{...status().groups,position:i}})
    }
    ask()
  }
  function repair(){
    const {text,code,pins}=current
    const list=[...code].map((g,i)=>row('pos'+i,(i+1)+' · '+label(g),pins[i]==='.'?'Group':pins[i],()=>{
      const change=()=>view('oneGroup','Letter '+(i+1)+' · '+label(g),'The letters before and after this one stay in place.',[
        ...groupRows(digit=>{
          if(digit!==g||pins[i]!=='.')modify({text,code:replace(code,i,digit),pins:replace(pins,i,'.')})
          main()
        }),
        canAdd()&&row('insert','Insert before','Choose an extra group',()=>view('extraGroup','Insert before '+(i+1),
          'The rest moves one position to the right.',[...groupRows(digit=>insert(i,digit)),back(change)])),
        canAdd()&&i===code.length-1&&row('append','Add at the end','Choose the next group',()=>view('extraGroup','Add at the end',
          'Keep the letters already chosen.',[...groupRows(append),back(change)])),
        row('drop','Remove this group','Keep the others',()=>{
          modify({text,code:splice(code,i,1,''),pins:splice(pins,i,1,'')})
          main()
        }),back(repair)
      ],{groups:{...status().groups,position:i}})
      change()
    }))
    host.list('Fix a group','Choose its position. Undo is available.',list,main,status())
  }
  function tools(){
    const {text,code,pins}=current
    const cancel=()=>code||text?view('exitGroup','Leave this spelling?','Only this new text will be lost.',[
      back(main,'Keep writing'),row('discard','Leave spelling','Discard this attempt',leave)
    ],{review:true}):leave()
    const see=()=>view('groupOrder','Exact letter order','This changes the order inside a selected group. The four groups stay fixed.',[
      ...Object.entries(modes).map(([k,name])=>row(k,name,method===k?'Current order':'',()=>{method=k;main()})),back(tools)
    ])
    const consent=()=>view('localWords','Use words from saved messages?','Previously saved lowercase words can appear as guesses. They can be seen or heard. This ends when you leave this spelling.',[
      back(tools,'Cancel'),row('allow','Use saved words','Only for this spelling',()=>{own=vocabulary(host.library);main()})
    ],{review:true})
    const restart=()=>{modify({...current,pins:'.'.repeat(code.length)});main()}
    const manual=()=>host.spell('Letters & symbols',text+(code?pins:''),save,tools,false)
    view('groupOptions','Writing options','Choose how to spell or leave this draft.',[
      row('order','Exact letter order',modes[method],see),
      host.library.length&&row('personal',own?'Stop using saved words':'Use saved words',own?'Return to built-in suggestions':'This spelling only',own?()=>{own=null;main()}:consent),
      row('lead',host.firstTurn?'Keep groups first':'Offer an earlier choice',
        host.firstTurn?'Fixed group order':'Up to once per word',()=>{host.firstTurn=!host.firstTurn;main()}),
      !pins.includes('.')&&row('manual','Letters & symbols','Continue with the full keyboard',manual),
      pins.includes('.')&&row('exact','Exact letters','Resolve the groups before adding symbols',spell),
      /[^.]/.test(pins)&&row('restart','Clear exact letters','Keep the groups',restart),
      future.length&&row('redo','Redo','One decision',()=>restored(false)),
      (text||code)&&row('read','Review what I entered','Groups in order',()=>host.read(status().proposed,tools)),
      row('exit','Cancel spelling','Keep your earlier draft',cancel),back(main)
    ])
  }
  main()
}

return {writeGroups}
})()

OB["spelling"]=(()=>{
// A single, deterministic spelling route across the film editor, text
// workbench and native rewrite engine. Host callbacks only change a draft.
const letters=['abcdef','ghijkl','mnopqr','stuvwx','yz.,?!']
const other=['01234','56789',"'’:-/\"", '@+&()#','%*=<>_',',.;[]','{}~|\\','^$!+?']
const item=(id,label,hint,act)=>({id,label,hint,act,view:null})
const goBack=act=>item('back','Back','',act)
function spellText(host,validText,title,original,cap,save,leave,allowEmpty=false,view={}){
  let value=original,upper=false
  const past=[],future=[]
  const display=()=>({...view,writing:value,count:[...value].length,cap})
  const update=next=>{
    if(!validText(next,cap,true)){host.toast='Choose a printable character within the limit.';return main()}
    if(next!==value){past.push(value);future.length=0;value=next}
    main()
  }
  const insert=c=>update(value+c)
  const chars=(group,callback,cancel,heading=title)=>{
    host.show(heading,'Choose a character.',[...[...group].map((c,i)=>item('char'+i,c,'',()=>callback(c))),goBack(cancel)],display())
  }
  const symbols=()=>host.list('Numbers & symbols','Pick a group.',other.map((g,i)=>item('set'+i,g,'',()=>chars(g,insert,symbols))),more,display())
  const hex=s=>{
    const n=s?parseInt(s,16):0
    const ch=n<=0x10ffff?String.fromCodePoint(n):''
    const allowed=!!ch&&validText(ch,ch.length,true)
    host.show('Unicode · U+'+s,'Enter up to six hexadecimal digits. Control characters are excluded.',[
      allowed&&item('keep','Add '+ch,'U+'+s,()=>insert(ch)),
      ...(s.length===6?[]:['012345','6789ab','cdef'].map((g,i)=>item('hex'+i,g,'',()=>chars(g,c=>hex(s+c),()=>hex(s),'U+'+s)))),
      s&&item('erase','Erase digit','',()=>hex(s.slice(0,-1))),goBack(more)
    ],display())
  }
  const more=()=>host.show(title,'Editing & characters',[
    item('case',upper?'Lowercase':'Uppercase','',()=>{upper=!upper;main()}),
    item('symbols','Numbers & symbols','',symbols),
    item('unicode','Unicode character','By code point',()=>hex('')),
    past.length&&item('undo','Undo last change','',()=>{future.push(value);value=past.pop();main()}),
    future.length&&item('redo','Redo','',()=>{past.push(value);value=future.pop();main()}),
    value&&item('clear','Clear text','Undo available',()=>update('')),
    item('cancel','Cancel editing','Keep the original',leave),goBack(main)
  ],display())
  const main=()=>host.show(title,[...value].length+' / '+cap+' characters',[
    ...letters.map((g,i)=>{
      const row=upper?g.toUpperCase():g
      return item('letters'+i,[...row].join('  '),'',()=>chars(row,insert,main))
    }),
    item('space','Space','',()=>insert(' ')),
    value&&item('delete','Backspace','',()=>update([...value].slice(0,-1).join(''))),
    validText(value,cap,allowEmpty)&&item('done','Done','Use this text',()=>save(value)),
    item('more','Edit & more','Case, numbers, symbols, clear, cancel',more)
  ],display())
  main()
}

return {spellText}
})()

OB["scope"]=(()=>{
// A proposal always includes the selected position. The mask describes
// only the other occurrences in reading order, never hidden fields.
const {insist,range}=OB["rewrite"]
const inverse=bit=>bit==='1'?'0':'1'
const toggle=(proposal,i)=>proposal.slice(0,i)+inverse(proposal[i])+proposal.slice(i+1)
const valid=s=>typeof s==='string'&&s.length<=47&&!/[^01]/.test(s)

function paths(proposal){
  insist(valid(proposal)&&proposal,'Choose a nonempty group.')
  const n=proposal.length,all='1'.repeat(n),none='0'.repeat(n)
  const rows=[]
  const add=(id,bits)=>{if(!rows.some(r=>r.bits===bits))rows.push({id,bits})}
  add('suggested',proposal);add('only',none);add('all',all)
  if(n>1)rows.push({id:'choose'})
  if(n>=3)rows.push({id:'one'})
  return rows
}
// Bit pairs are deliberately displayed as concrete word positions.
// The response that agrees at both positions precedes the two nearby
// corrections. Reversing the pair is always reachable.
function pairChoices(bits){
  insist(valid(bits)&&[1,2].includes(bits.length),'Choose one or two occurrences.')
  return bits.length===1?[bits,inverse(bits)]:[bits,toggle(bits,0),toggle(bits,1),[...bits].map(inverse).join('')]
}
// Expose every correction even when it is also a direct shortcut.
// Hierarchical ranges keep each search page at six choices plus Back.
function sets(n){
  insist(Number.isInteger(n)&&n>=1&&n<=47,'Check the group size.')
  if(n<=6)return range(n).map(i=>[i])
  let span=6
  while(Math.ceil(n/span)>6)span*=6
  return range(Math.ceil(n/span)).map(i=>range(Math.min(span,n-i*span)).map(j=>i*span+j))
}

return {inverse,toggle,paths,pairChoices,sets}
})()

OB["messages"]=(()=>{
const {writeGroups}=OB["group-entry"]
const {ChoiceMenu,row,back}=OB["choice"]
const {wordLimits,plainWords,WordDraft,startFamily,checkFamily,partition,inspectLink,slotName,wordNumber,forgetExample,messages,readMessages}=OB["utterance"]
const {range,insist}=OB["rewrite"]
const {spellText}=OB["spelling"]
const {paths,pairChoices,toggle}=OB["scope"]

const sampleWords='Paint blue beside blue. Leave blue alone.'
const trim=(s,width=25)=>[...s].length<=width?s:[...s].slice(0,width-1).join('')+'…'
const literal=s=>s?s.replaceAll(' ','␣'):'〔empty〕'
const describe=(r,k)=>r.map((s,j)=>j===k?'〔'+(s||'…')+'〕':s).join('')
const valueName=s=>trim(literal(s))
const noteFor=row=>trim(row.join(''),30)
const address=list=>list.map(k=>wordNumber(k)).join(', ')
const asLabel=rows=>rows.length+' example'+(rows.length===1?'':'s')
const scopes=(d,k)=>d.scope(k)
const actions=['close','useWords','keepWords','forgetWords','exportWords','speakWords']

// This controller presents an individual message. It cannot speak, save,
// send, open another app, or receive a global keystroke. Those are separate
// decisions made in a trusted host after the corresponding visible review.
class WordSession extends ChoiceMenu{
  constructor({source='',library=[],limit=512,destination='',voice=false,portable=false,temporary=true,protected:locked=false,initial=null,repairs=true,groupsEnabled=true,firstTurn=false}={}){
    super(actions)
    insist(Number.isInteger(limit)&&limit>=1&&limit<=wordLimits.size,'Check the message limit.')
    this.limit=limit
    this.repairs=repairs
    this.individual=false
    this.firstTurn=firstTurn===true
    this.groupsEnabled=groupsEnabled
    this.source=plainWords(source,limit)?source:''
    this.destination=destination
    this.voice=voice
    this.portable=portable
    this.temporary=temporary
    this.locked=locked
    this.library=readMessages(messages(library))
    this.draft=null
    this.saved=-1
    if(initial)this.begin(checkFamily(initial))
    else this.home()
  }
  get text(){return this.draft?.text??''}
  page(key,title,note,items,opts={}){
    this.items=items.filter(Boolean)
    insist(this.items.length>=1&&this.items.length<=11&&new Set(this.items.map(i=>i.id)).size===this.items.length,'Invalid word menu.')
    const d=this.draft
    this.prompt={key,title,note:this.toast||note,line:0,maximum:1,review:!!opts.review,words:true,
      original:opts.original??d?.original??'',proposed:opts.proposed??this.text,emphasis:opts.emphasis??'',
      parts:opts.parts===undefined?d?.row??null:opts.parts,position:opts.position??null,selected:opts.selected??[],
      examples:d?.family.rows.length??0,history:d?.past.length??0,...(opts.groups?{groups:opts.groups}:{})}
    this.serial++
    this.toast=''
  }
  home(){
    this.draft=null
    this.saved=-1
    const again=()=>this.home()
    this.page('words','My words',this.locked?'Existing messages are protected. Write a temporary message.':
      'Changing one word can change others. You choose which follow. Saving your words is optional.',[
      this.source&&row('current','Edit current text',trim(this.source),()=>this.begin(this.source),{draft:this.source}),
      this.library.length&&row('saved','My messages',this.library.length+(this.library.length===1?' pattern':' patterns'),()=>this.savedList()),
      row('new','New message','Spell a line',()=>this.spell('New message','',s=>this.begin(s),again,false)),
      this.groupsEnabled&&row('bands','Write by group','Choose a group, then check guesses',()=>writeGroups(this,s=>this.begin(s),again)),
      row('example','Try a repeated word','An example about color',()=>this.begin(sampleWords),{draft:sampleWords}),
      row('privacy','Privacy & learning',this.temporary?'Temporary':'Local shelf',()=>this.page('privacy','What changes together?',
        'Matching words are a suggestion. Only a saved example teaches future messages. Saved examples include your full text.',[
          this.library.length&&row('manage','Read or forget','Choose an example',()=>this.savedList()),
          back(again)
        ])),
      row('exit','Close My words','Return without changing anything',()=>this.emit({kind:'close'},again))
    ],{proposed:'',parts:null})
  }
  savedList(){
    if(!this.library.length)return this.home()
    const options=this.library.map((f,i)=>row('saved'+i,(i+1)+' · '+noteFor(f.rows[0]),asLabel(f.rows),()=>this.showFamily(i),
      {draft:f.rows[0].join('')}))
    this.list('My messages','Choose a pattern. You can inspect and forget examples separately.',options,()=>this.home())
  }
  showFamily(i){
    const f=this.library[i]
    const again=()=>this.showFamily(i)
    const leave=()=>this.savedList()
    const inspect=j=>{
      const text=f.rows[j].join('')
      this.page('sample','Example '+(j+1),asLabel(f.rows)+'. Your other messages will not change.',[
        row('use','Use this example','Edit a copy',()=>this.begin(f,i,j)),
        row('read','Read in parts','Exact wording',()=>this.read(text,()=>inspect(j))),
        !this.locked&&row('remove','Forget this example','Review first',()=>this.removal(i,j,()=>inspect(j))),back(details)
      ],{proposed:text,parts:f.rows[j]})
    }
    const details=()=>this.list('Saved examples','Read, edit or forget an example.',f.rows.map((r,j)=>
      row('example'+j,(j+1)+' · '+noteFor(r),'',()=>inspect(j),{draft:r.join('')})),again)
    this.page('personal','Message '+(i+1),asLabel(f.rows)+'. Your examples are kept exactly as you saved them.',[
      row('use','Use first example','Make a copy to edit',()=>this.begin(f,i,0)),
      row('examples','Read examples','Inspect or forget one',details),
      this.portable&&row('export','Export this pattern','Contains message text',()=>this.export(f,again)),
      !this.locked&&row('remove','Forget this pattern','Remove all its examples',()=>this.removal(i,null,again)),
      back(leave)
    ],{proposed:f.rows[0].join(''),parts:f.rows[0]})
  }
  removal(i,j,leave){
    const current=this.library[i],remaining=j===null?null:forgetExample(current,j)
    const next=this.library.slice()
    if(remaining)next[i]=remaining
    else next.splice(i,1)
    const raw=messages(next)
    const selected=j===null?current.rows[0]:current.rows[j]
    const note=remaining?'Remove one saved example and recompute the links. Other copies and exports stay.':
      'Remove this pattern and all its saved wording. Copies and exports stay.'
    this.page('forget','Forget these words?',note,[
      back(leave,'Cancel'),
      row('forget','Forget permanently','No undo',()=>this.emit({kind:'forgetWords',library:raw},ok=>{
        if(!ok)return leave()
        this.library=readMessages(raw)
        this.toast='Saved wording removed.'
        this.savedList()
      }))
    ],{review:true,proposed:selected.join(''),parts:selected})
  }
  begin(input,saved=-1,at=0){
    this.draft=new WordDraft(input,at)
    this.saved=saved
    this.edit()
  }
  edit(){
    const d=this.draft
    const again=()=>this.edit()
    const history=backwards=>{d.history(backwards,d.generation);again()}
    const canSave=!this.locked&&
      (this.saved<0&&this.library.length<wordLimits.entries||this.saved>=0&&d.seen<0&&d.family.rows.length<wordLimits.examples)
    const note=(d.seen>=0?asLabel(d.family.rows):d.changed.length+' parts changed')+'. '+(this.text.length>this.limit?
      'Shorten this message to use it here.':'Only a saved example will affect future suggestions.')
    this.page('message','Your message',note,[
      this.repairs&&d.operations.at(-1)?.matches.length&&row('fix','Change that group','Keep the replacement word',()=>this.reopen(d.operations.length-1,again)),
      row('change','Change a word','Keep the rest of the sentence',()=>this.positions(false)),
      this.destination&&this.text.length<=this.limit&&row('use','Use this message',this.destination,()=>this.confirmText('useWords')),
      row('show','Show large text','Choose Close to return',()=>this.large(again)),
      this.voice&&row('speak','Speak aloud','Review first',()=>this.confirmText('speakWords')),
      canSave&&row('remember',this.saved>=0?'Teach this example':'Save a pattern','Contains your words',()=>this.keep()),
      d.past.length&&row('undo','Undo last change','Keep saved examples',()=>history(true)),
      d.future.length&&row('redo','Redo','',()=>history(false)),
      row('more','Edit & inspect','Gaps, links, exact text, new pattern',()=>this.more()),
      row('leave','Go back','Return to My words',()=>{
        if(this.saved>=0&&d.seen>=0)return this.home()
        this.page('leave','Leave this draft?','Unsaved changes disappear. Saved examples stay.',[
          back(again,'Keep editing'),row('leave','Leave this draft','',()=>this.home())
        ],{review:true})
      })
    ])
  }
  large(exit){
    const cells=[...this.text],count=Math.ceil(cells.length/54)
    const page=i=>this.page('large','Show message',(i+1)+' of '+count+' · Choose Close to return.',[
      i+1<count&&row('next','Next part','',()=>page(i+1)),
      i&&row('prev','Previous part','',()=>page(i-1)),
      row('hide','Close message','',exit)
    ],{proposed:cells.slice(54*i,54*(i+1)).join(''),parts:null})
    page(0)
  }
  more(){
    const again=()=>this.more()
    const d=this.draft
    const start=s=>this.begin(s)
    this.page('more','Edit & inspect','Every word and the spaces between them can change.',[
      this.repairs&&d.operations.length&&row('history','Earlier changes','Keep later decisions',()=>this.history(again)),
      this.repairs&&row('individual',this.individual?'Suggest groups':'Ask one at a time',this.individual?'Use compatible examples':'Fixed order for each word',()=>{
        this.individual=!this.individual
        this.toast=this.individual?'Each other occurrence will be asked separately.':'The first group reflects your examples.'
        again()
      }),
      row('read','Read exact text','In short parts',()=>this.read(this.text,again)),
      row('gaps','Spaces & punctuation','Also add text between words',()=>this.positions(true)),
      !this.documentMode&&row('links','Inspect word links','Where examples differ',()=>this.links(again)),
      row('continue','Continue writing','Append or erase characters',()=>this.spell('Continue writing',this.text,
        s=>this.reframe(s,start,again),again,false)),
      row('split','Split words again','Start a new pattern',()=>this.reframe(this.text,start,again)),
      this.portable&&row('export','Export current text','One personal example',()=>this.export(startFamily(this.text),again)),
      this.saved>=0&&d.seen<0&&this.library.length<wordLimits.entries&&row('separate','Save as new pattern','Start a separate copy',()=>this.keep(true)),
      back(()=>this.edit())
    ])
  }
  reframe(text,yes,no){
    this.page('reframe','Start a new pattern?','Separate the current words again. This clears draft history. Earlier saved examples stay.',[
      back(no,'Cancel'),row('new','Start a new pattern','This draft only',()=>yes(text))
    ],{proposed:text,review:true})
  }
  read(text,leave,title='Exact wording'){
    const cells=[...text.replaceAll(' ','␣')]
    const count=Math.max(1,Math.ceil(cells.length/26))
    const page=i=>{
      const value=cells.slice(26*i,26*(i+1)).join('')||'〔empty〕'
      this.page('read',title,(i+1)+' of '+count+' · ␣ marks a space.',[
        i+1<count&&row('next','Next part','',()=>page(i+1)),
        i&&row('prev','Previous part','',()=>page(i-1)),back(leave,'Close text')
      ],{proposed:value,emphasis:value,parts:null})
    }
    page(0)
  }
  confirmText(kind){
    const text=this.text,speak=kind==='speakWords'
    const leave=()=>this.edit()
    const check=()=>this.page('confirm',speak?'Speak these words?':'Use these words?',
      speak?'People nearby can hear this message. Press the switch again to stop.':
      'Put a copy in '+this.destination+'. This does not send it.',[
        back(leave,'Cancel'),
        row('read','Read the full text','',()=>this.read(text,check)),
        row('confirm',speak?'Speak now':'Use this wording',speak?'Local voice':this.destination,
          ()=>this.emit({kind,after:text},()=>leave()))
      ],{review:true})
    check()
  }
  keep(separate=false){
    const d=this.draft,existing=this.saved>=0&&!separate
    let f
    if(separate)f=startFamily(this.text)
    else if(existing)f=d.remember()
    else f=d.seen>=0?d.family:d.family.rows.length<wordLimits.examples?d.remember():startFamily(this.text)
    const next=this.library.slice()
    if(existing)next[this.saved]=f
    else next.unshift(f)
    let raw
    try{raw=messages(next)}
    catch{return this.page('full','Message shelf full','Forget an example or use this draft once.',[back(()=>this.edit())])}
    const place=this.temporary?'in memory until this session ends':'on this device in readable form'
    const save=()=>this.emit({kind:'keepWords',library:raw},ok=>{
      if(ok){
        this.library=readMessages(raw)
        if(!existing)this.saved=0
        if(separate)this.draft=new WordDraft(f)
        else{d.family=f;d.groups=partition(f)}
        this.toast='Saved '+asLabel(f.rows)+'. You can inspect or forget them in My messages.'
      }
      this.edit()
    })
    const read=()=>this.list('All examples','Every line shown here will be saved.',f.rows.map((r,i)=>
      row('part'+i,(i+1)+' · '+noteFor(r),'',()=>this.read(r.join(''),read))),check)
    const check=()=>this.page('save',existing?'Teach this example?':'Keep this pattern?',
      'Store '+asLabel(f.rows)+' including all words '+place+'. This may change which words are suggested together.',[
        back(()=>this.edit(),'Cancel'),row('read','Read all examples','',read),
        row('confirm',existing?'Teach this example':'Save these words','Full wording',save),
        !existing&&!separate&&f.rows.length>1&&row('onlyCurrent','Keep only this wording','Review a separate pattern',()=>this.keep(true))
      ],{review:true})
    check()
  }
  export(f,exit){
    this.page('export','Save a private file?',asLabel(f.rows)+' including the full wording. Anyone with the file can read it.',[
      back(exit,'Cancel'),row('export','Save this file','Personal JSON',()=>this.emit({kind:'exportWords',library:JSON.stringify(f)},exit))
    ],{review:true})
  }
  spell(title,original,save,exit,empty=true){
    const convert=items=>items.filter(Boolean).map(v=>row(v.id,v.label,v.hint,v.act))
    const temp={
      show:(heading,note,items,{writing})=>{
        this.page('writing',heading,temp.toast||note,convert(items),{proposed:writing+'▏',parts:null})
        temp.toast=''
      },
      list:(heading,note,items,back,{writing})=>this.list(heading,note,convert(items),back,{proposed:writing+'▏'}),
      toast:''
    }
    spellText(temp,plainWords,title,original,wordLimits.size,save,exit,empty)
  }
  positions(gaps){
    const d=this.draft
    const options=d.parts.filter(i=>gaps?i%2===0:i%2===1)
    const again=()=>this.positions(gaps)
    const items=options.map(k=>row('at'+k,gaps?slotName(k):wordNumber(k)+' · '+valueName(d.row[k]),
      gaps?valueName(d.row[k]):scopes(d,k).matches.length?'Repeated word':'',()=>this.position(k,again),
      {draft:describe(d.row,k)}))
    this.list(gaps?'Choose a gap':'Choose a word',gaps?'Edit text between the words.':'Choose a specific occurrence. Numbers count words from the start.',
      items,gaps?()=>this.more():()=>this.edit())
  }
  position(k,exit){
    const d=this.draft,value=d.row[k]
    const again=()=>this.position(k,exit)
    const change=x=>this.startScope(k,x,again)
    const options=d.otherValues(k).map((v,j)=>row('value'+j,valueName(v),'From an example',()=>change(v),{draft:describe(d.row.map((s,i)=>i===k?v:s),k)}))
    const borrowed=[...new Set(d.words.map(i=>d.row[i]).filter(v=>v&&v!==value))]
    this.page('position',slotName(k)+' · '+valueName(value),'Change one position, then decide which others follow.',[
      ...options.slice(0,2),
      row('spell','Spell new text','Keep later words',()=>this.spell('New text','',change,again,false)),
      this.groupsEnabled&&row('bands','Write by group','New text with suggestions',()=>writeGroups(this,change,again)),
      row('edit','Edit this part','Append or erase letters',()=>this.spell('Edit this part',value,change,again)),
      value&&row('remove','Remove this part','Leave other words in place',()=>change('')),
      borrowed.length&&row('borrow','Use another word','Already in this message',()=>this.list('Choose its new value','Words from this message.',borrowed.map((v,j)=>
        row('word'+j,valueName(v),'',()=>change(v))),again)),
      options.length>2&&row('values','All previous values',options.length+' available',()=>this.list('Values in examples','',options,again)),
      row('read','Read this part','',()=>this.read(value,again,slotName(k))),back(exit)
    ],{position:k,proposed:describe(d.row,k)})
  }
  links(exit){
    const d=this.draft
    const options=d.words.map(k=>{
      const q=d.scope(k),n=q.matches.length
      const select=()=>this.page('link',slotName(k)+' · '+valueName(d.row[k]),
        n?'A difference in any saved example keeps that occurrence separate. A match is only a suggestion.':'No identical words elsewhere in the current text.',[
          n&&row('inspect','Check each occurrence','',()=>this.list('Where they differ','Only saved examples count.',q.matches.map(j=>{
            const proof=inspectLink(d.family,k,j)
            const text=proof.contrast<0?'Agree in all examples':'Differ in example '+(proof.contrast+1)
            const source=d.family.rows[Math.max(0,proof.contrast)]
            return row('link'+j,slotName(j),text,()=>this.read(source.join(''),select,text))
          }),select)),
          row('change','Change this word','',()=>this.position(k,select)),back(again)
        ],{position:k,proposed:describe(d.row,k)})
      return row('at'+k,slotName(k)+' · '+valueName(d.row[k]),n?q.proposal.split('1').length+' together':'Only here',select)
    })
    const again=()=>this.links(exit)
    this.list('Word links','Choose a word to see the examples behind the suggestion.',options,exit)
  }
  history(exit){
    const d=this.draft
    const again=()=>this.history(exit)
    const records=d.operations.map((op,i)=>row('edit'+i,(i+1)+' · '+slotName(op.anchor),valueName(op.before)+' → '+valueName(op.value),()=>this.revision(i,again)))
    this.list('Earlier changes','Most recent first. Change one decision without replaying later ones.',records.reverse(),exit)
  }
  revision(i,exit){
    const d=this.draft,op=d.operations[i],g=d.generation
    const again=()=>this.revision(i,exit)
    const held=d.later(i)
    const fixed=[op.anchor,...op.matches].filter(j=>held.has(j)).length
    const note=fixed?fixed+' of these positions have later edits. Those later words stay.':'Keep every later edit. Undo restores this draft.'
    const replace=value=>{
      const p=d.previewRevision(i,op.mask,g,value)
      if(!p.allowed)return this.page('unchanged','No available change','Choose another value. Check later edits and total length.',[back(again)])
      const yes=()=>{d.revise(i,op.mask,g,value);this.edit()}
      const show=()=>this.page('check','Update this earlier change?',note,[
        back(again,'Cancel'),row('read','Read full result','',()=>this.read(p.text,show)),
        row('update','Use this wording','Only in this draft',yes)
      ],{review:true,original:d.text,proposed:p.text,parts:p.row})
      show()
    }
    this.page('revision','Change '+(i+1)+' · '+slotName(op.anchor),note,[
      op.matches.length&&row('where','Choose where again','Keep the replacement',()=>this.reopen(i,again)),
      row('spell','Change the replacement','Keep its group',()=>this.spell('Edit replacement',op.value,replace,again)),
      row('read','Read this change','Before and after',()=>this.read(literal(op.before)+' → '+literal(op.value),again)),
      back(exit)
    ],{selected:op.selected,position:op.anchor})
  }
  reopen(i,exit){
    const op=this.draft.operations[i]
    this.startScope(op.anchor,op.value,exit,i)
  }
  startScope(k,value,exit,revision=-1){
    const d=this.draft,editing=revision>=0
    const q=editing?d.operations[revision]:d.scope(k),at=d.generation
    const n=q.matches.length
    const variant=bits=>editing?d.previewRevision(revision,bits,at):d.preview(k,value,bits,at)
    const apply=bits=>{
      const p=variant(bits)
      if(editing&&bits===q.mask)return exit()
      if(!p.allowed)return this.page('invalid','Check this change','Check the 512-unit limit, empty wording and any later edits that take priority.',[back(exit)])
      if(editing)d.revise(revision,bits,at)
      else d.apply(k,value,bits,at)
      this.edit()
    }
    if(!n)return apply('')
    const note=editing?'Revise where '+valueName(value)+' goes. Any later edits take priority.':
      'Change '+valueName(d.row[k])+' to '+valueName(value)+'. The preview includes the selected word.'
    const titleFor=bits=>bits===q.proposal&&bits.includes('1')&&bits.includes('0')?'Likely group':
      !bits.includes('1')?'Only here':!bits.includes('0')?'All matches':'Selected words'
    const opt=(bits,id)=>{
      const p=variant(bits)
      return row(id,titleFor(bits),'Words '+address(p.selected),()=>apply(bits),{draft:p.text})
    }
    const invert=[...q.proposal].map(b=>b==='1'?'0':'1').join('')
    const inverseOffered=this.repairs&&q.proposal.includes('0')&&q.proposal.includes('1')
    const again=()=>this.page('scope',editing?'Change where?':'Which words follow?',note,[
      ...paths(q.proposal).map(r=>r.id==='choose'?row('choose','Choose each','Every combination',()=>pairs('')):
        r.id==='one'?row('one','One exception','Flip a single suggestion',single):opt(r.bits,r.id)),
      inverseOffered&&row('opposite','Reverse the others','Keep the selected word',()=>apply(invert),{draft:variant(invert).text}),
      row('read','Read suggestion','Preview only',()=>this.read(variant(q.proposal).text,again,'Proposed wording')),
      back(exit)
    ],{proposed:variant(q.proposal).text,position:k,selected:variant(q.proposal).selected})
    const single=()=>this.list('Which one is different?','Toggle an occurrence in the suggested group.',q.matches.map((j,i)=>{
      const bits=toggle(q.proposal,i)
      return row('flip'+i,slotName(j),bits[i]==='1'?'Also change':'Leave alone',()=>apply(bits),{draft:variant(bits).text})
    }),again)
    const individual=prefix=>{
      if(prefix.length===n)return apply(prefix)
      const j=prefix.length,pos=q.matches[j]
      const options=['0','1'].map(bit=>{
        const newBits=prefix+bit
        const shown=newBits.padEnd(n,'0')
        return row('bit'+bit,bit==='1'?'Change this word':'Leave it alone',slotName(pos),()=>individual(newBits),{draft:variant(shown).text})
      })
      this.page('individual',slotName(pos)+' · '+(j+1)+' of '+n,'Words not reached yet stay as written in this preview.',[
        ...options,j&&row('undo','Previous word','',()=>individual(prefix.slice(0,-1))),back(exit,'Cancel')
      ],{position:pos,proposed:variant(prefix.padEnd(n,'0')).text})
    }
    const pairs=prefix=>{
      if(prefix.length===n)return apply(prefix)
      const j=prefix.length
      const positions=q.matches.slice(j,j+2),shown=address(positions)
      const options=pairChoices(q.proposal.slice(j,j+2)).map((bits,i)=>{
        const current=prefix+bits,full=current+q.proposal.slice(current.length)
        const change=positions.filter((_,m)=>bits[m]==='1')
        const label=change.length?'Change '+address(change):'Keep as written'
        return row('pair'+i,label,'Decide '+shown,()=>pairs(current),{draft:variant(full).text})
      })
      const preview=variant(prefix+q.proposal.slice(prefix.length))
      this.page('pair','Words '+shown,'Choose these positions. Later ones still show the suggestion.',[
        ...options,
        j&&row('undo','Previous pair','',()=>pairs(prefix.slice(0,-2))),
        back(again,'Restart scope')
      ],{original:d.text,proposed:preview.text,position:k,selected:positions})
    }
    if(this.individual)individual('')
    else again()
  }
}

return {sampleWords,WordSession}
})()

OB["passage"]=(()=>{
// Divide a selection once. Reconstruct by addresses in the unmodified
// selection, so a length change can never shift another edit's target.
const {insist,readable,limits}=OB["rewrite"]
const {WordDraft,wordLimits,plainWords}=OB["utterance"]
const {row,back}=OB["choice"]
const {WordSession}=OB["messages"]

function segments(text){
  insist(readable(text),'Read at most 4,096 units of selected text.')
  const parts=[]
  let line=1,field=0
  for(const hit of text.matchAll(/\r\n|[\n\r\t]|[^\t\r\n]+/gu)){
    const s=hit[0]
    if(s.includes('\n')||s==='\r'){line++;field=0;continue}
    if(s==='\t')continue
    let from=0
    while(from<s.length){
      let end=Math.min(s.length,from+wordLimits.size)
      if(end<s.length){
        const gap=s.lastIndexOf(' ',end-1)
        if(gap>=from+wordLimits.size/2)end=gap+1
        else if(/[\ud800-\udbff]/.test(s[end-1]))end--
      }
      const original=s.slice(from,end)
      if(plainWords(original)){
        field++
        parts.push(Object.freeze({start:hit.index+from,original,line,field}))
      }
      from=end
    }
  }
  insist(parts.length,'Choose some ordinary text. Line endings and tabs stay in place.')
  return Object.freeze(parts)
}
function replaceParts(text,parts,drafts){
  let at=0,after=''
  const lines=new Set()
  for(const [i,p] of parts.entries()){
    const d=drafts.get(i)
    if(!d||p.original===d.text)continue
    insist(p.start>=at&&text.slice(p.start,p.start+p.original.length)===p.original,'The selected text changed.')
    after+=text.slice(at,p.start)+d.text
    at=p.start+p.original.length
    lines.add(p.line)
  }
  after+=text.slice(at)
  return {after,changed:lines.size,allowed:after!==text&&readable(after)}
}
const label=p=>'Line '+p.line+(p.field>1?' · part '+p.field:'')
const cut=s=>[...s].length<=28?s:[...s].slice(0,27).join('')+'…'

// No personal examples, saving, speech synthesis or document access.
// This is the same anchored read / approve / check / replace sequence as
// Rewrite. Review is only a proposal to a separate host.
class PassageSession extends WordSession{
  constructor(text){
    super({protected:true})
    this.effects=['review','close']
    this.documentMode=true
    this.input=text
    this.parts=segments(text)
    this.drafts=new Map()
    if(this.parts.length===1)this.openPart(0)
    else this.directory()
  }
  openPart(i){
    const p=this.parts[i]
    this.at=i
    this.draft=this.drafts.get(i)??new WordDraft(p.original)
    this.edit()
  }
  result(){return replaceParts(this.input,this.parts,this.drafts)}
  directory(){
    const entries=this.parts.map((p,i)=>{
      const text=this.drafts.get(i)?.text??p.original
      return row('part'+i,label(p)+(p.original!==text?' · edited':''),cut(text),()=>this.openPart(i),{draft:text})
    })
    this.draft=null
    this.list('Which part?','Line endings and tabs stay in place. Every edit stays in a draft until review.',entries,()=>this.overview())
  }
  overview(){
    this.draft=null
    const again=()=>this.overview(),r=this.result()
    const changes=r.changed
    this.page('passage','Selected text',this.status(r),[
      row('choose','Choose a part','Keep other edits',()=>this.directory()),
      r.allowed&&row('review','Review replacement',changes+' changed lines',()=>this.approval(again)),
      ...this.readers(r,again),row('exit','Close','Keep the original',()=>this.exit(again))
    ],{proposed:cut(r.after),parts:null})
  }
  status(r){
    return r.after.length>limits.units?'Over the limit by '+(r.after.length-limits.units)+' units. Shorten or undo an edit.':
      !r.changed?'The original stays in place until you approve a replacement.':
      r.changed+(r.changed===1?' line changed. ':' lines changed. ')+'Only in this draft.'
  }
  readers(r,again){
    const marked=s=>s.replaceAll('\r','␍').replaceAll('\n','␊').replaceAll('\t','⇥')
    return [
      row('before','Read original','Complete selection',()=>this.read(marked(this.input),again,'Original selection')),
      r.changed&&row('after','Read all changes','Complete result',()=>this.read(marked(r.after),again,'Proposed replacement'))
    ]
  }
  edit(){
    const d=this.draft
    this.drafts.set(this.at,d)
    const r=this.result(),p=this.parts[this.at]
    const again=()=>this.edit()
    const move=undo=>{d.history(undo,d.generation);again()}
    this.page('section',label(p),this.status(r),[
      d.operations.at(-1)?.matches.length&&row('fix','Change that group','Keep the replacement word',()=>this.reopen(d.operations.length-1,again)),
      row('change','Change a word','Preserve the rest',()=>this.positions(false)),
      this.parts.length>1&&row('another','Choose another part','Keep this edit',()=>this.directory()),
      r.allowed&&row('review','Review replacement','Entire selection',()=>this.approval(again)),
      d.past.length&&row('undo','Undo in this part','',()=>move(true)),
      d.future.length&&row('redo','Redo in this part','',()=>move(false)),
      row('more','Edit & inspect','Earlier changes, punctuation, exact text',()=>this.more()),
      row('all','Read the selection','Original and proposal',()=>this.overview()),
      d.text!==p.original&&row('reset','Reset this part','Keep other parts',()=>this.page('reset','Restore this part?',
        'Forget edits and history for this part. Other parts stay as written.',[back(again,'Cancel'),row('reset','Reset this part','',()=>{
          this.drafts.delete(this.at);this.openPart(this.at)
        })],{review:true,proposed:p.original,parts:null})),
      row('exit','Close','Keep original selection',()=>this.exit(again))
    ],{original:p.original})
  }
  approval(backToEdit){
    const r=this.result()
    insist(r.allowed,'Change some wording and check the length first.')
    this.emit({kind:'review',after:r.after,changed:r.changed,missing:0},backToEdit)
  }
  exit(cancel){
    const close=()=>this.emit({kind:'close'},cancel)
    if(!this.result().changed)return close()
    this.page('discard','Discard all edits?','Leave this selection as it was. Edits in this draft will be lost.',[
      back(cancel,'Continue editing'),row('discard','Discard the draft','Keep original',close)
    ],{review:true})
  }
}

return {segments,replaceParts,PassageSession}
})()

OB["probes"]=(()=>{
// Examples are a fixed public vocabulary independent of the source, saved
// library, earlier choices and future document. No example is ever inserted.
const {parseLine,edges,limits,decision,insist,validSlot,range}=OB["rewrite"]

const words='Bay Sun Fir Fox Cove Glen Ivy Oak Ray Elm Ink Sky Reed Dawn Oak Fern Peak Vale Tea Wind Pine West Holly Fern Iris Palm Zinc Tide Dune Rail Plum Ash'.split(' ')
function token(digit,i){
  return digit?String(i+1).padStart(2,'0'):words[i]
}
function examples(){
  const lines=new Set()
  for(const digit of [false,true]){
    const one=token(digit,0),other=token(!digit,0)
    for(let n=1;n<=limits.fields;n++){
      const block=range(n).map(i=>token(digit,i))
      lines.add(block.join(' '))
      if(n>1){
        lines.add([other,...block.slice(1)].join(' '))
        lines.add([...block.slice(0,-1),other].join(' '))
      }
    }
    for(const p of edges){
      lines.add(p+' '+one);lines.add(one+' '+p)
      // Short mixed cases are often easier to answer than absence.
      lines.add(one+' '+p+' '+other)
      lines.add(one+' '+p+' '+token(digit,1))
    }
  }
  for(let n=2;n<=5;n++){
    for(let mask=1;mask<(1<<n)-1;mask++){
      const w=range(n).map(i=>token(!!(mask&(1<<i)),i))
      lines.add(w.join(' '))
      if(n<=4)for(let j=1;j<n;j++)lines.add(w.slice(0,j).join(' ')+' / '+w.slice(j).join(' '))
    }
  }
  return Object.freeze([...lines].sort((a,b)=>a.length-b.length).map(parseLine))
}
let rows
function probeLines(){return rows??=examples()}
function probeFor(atom,mode='time',step=1600){
  insist(validSlot(atom),'Check the chosen output part.')
  if(atom.via.length<2)return null
  const examples=probeLines()
  const q=decision(atom,examples,range(examples.length),mode,step)
  return q?{...q,example:examples[q.row].value}:null
}
function nextProbe(rule,mode='time',step=1600){
  for(const [slot,a] of rule.atoms.entries()){
    if(a.via.length<2)continue
    const q=probeFor(a,mode,step)
    if(q)return {...q,slot}
  }
  return null
}

return {probeLines,probeFor,nextProbe}
})()

OB["session"]=(()=>{
// Shared interaction engine. Both hosts present the same visible options.
// There is no clipboard, filesystem, application or network interface here.
const {ChoiceMenu,row,back}=OB["choice"]
const {nextProbe}=OB["probes"]
const {spellText}=OB["spelling"]
const {Rewrite,readable,forms,separators,limits,range,parseSelection,recipe,demonstrate,separator,validRecipe,meaning,shape,describeAtom,evaluate,resolve,literals,insist,spaceSize}=OB["rewrite"]

const effects=['close','review','remember','forget','export']
const styles={raw:'As written',upper:'UPPER CASE',lower:'lower case',initial:'Initial',number:'No leading zeroes'}
const demonstrations=[
  {name:'Production credits',text:'Mina Park / 007\nTheo Lane / 011\nJune Ana Reed / 042\nAri Dawn Lake / 052'},
  {name:'Scene list',text:'River Mist / 02\nWinter Sun / 14\nThe High Tide / 03\nFalling Star / 21'},
  {name:'Code labels',text:'Render Light 1\nRebuild Shader Cache 7\nDraw Moving Line 22\nSet Focus 3'},
  {name:'A missing field',text:'Sol Vale / 08\nElle Nord\nJean Rose / 06\nLane / 12'},
  {name:'Different scripts',text:'Leila Noor / 11\n一樹 森 / 12\nMariam صافي / 13\nSofía Sol / 14'}
]
const captureFormat='one-button.rewrites/1'
function visibleLine(line){
  if(line.status==='missing'||line.status==='kept')return line.before
  if(line.status==='open')return line.parts.map(v=>v===null?'∅':v===undefined?'…':v).join('')
  return line.after
}
function collection(values){
  insist(Array.isArray(values)&&values.length<=12&&range(values.length).every(i=>validRecipe(values[i])),'Unknown saved rewrite.')
  return JSON.stringify({format:captureFormat,recipes:values.map(r=>recipe(r.atoms))})
}
function loadCollection(raw){
  insist(typeof raw==='string'&&raw.length<=65536,'Rewrite library is too large.')
  const v=JSON.parse(raw)
  insist(v&&v.format===captureFormat&&Object.keys(v).length===2,'Unknown rewrite library.')
  return JSON.parse(collection(v.recipes)).recipes
}
const preview=s=>[...s].length<=25?s:[...s].slice(0,24).join('')+'…'
const human=v=>v===null?'No match':literals(v)
const symbol=form=>form==='space'?'Space':form==='tab'?'Tab':separators[form].trim()
const description=rule=>rule.atoms.map(a=>a.via.length?styles[a.form]:symbol(a.form)).join(' ')
function guessFor(row,atom){
  const variants=evaluate(row,atom)
  if(variants.length>1)return '〔?〕'
  return variants[0].value??'〔missing〕'
}
function display(rule,row){return rule.atoms.map(a=>guessFor(row,a)).join('')}
function segments(text,width=24){
  const values=[...text]
  return values.length?range(Math.ceil(values.length/width)).map(i=>values.slice(i*width,i*width+width).join('')):['']
}
class Session extends ChoiceMenu{
  constructor(text,{step=1600,mode='time',library=[],exports=true}={}){
    super(effects)
    this.lines=parseSelection(text)
    this.source=text
    insist(Number.isSafeInteger(step)&&step>=800&&step<=12000&&['first','time','depth'].includes(mode),'Invalid scan settings.')
    this.step=step
    this.mode=mode
    this.library=loadCollection(collection(library))
    this.exports=exports===true
    this.index=this.lines.findIndex(r=>r.tokens.length)
    this.atoms=[]
    this.lesson=null
    this.start()
  }
  get current(){return this.lines[this.index]}
  get parts(){return this.atoms.map(a=>guessFor(this.current,a)).join('')}
  page(key,title,note,items,options={}){
    this.items=items.filter(Boolean)
    if(key!=='ask')this.predictions=null
    insist(this.items.length>=1&&this.items.length<=11&&new Set(this.items.map(i=>i.id)).size===this.items.length,'Invalid display.')
    const i=options.line??this.index
    const view=this.lesson?.preview()
    this.prompt={key,title,note:this.toast||note,line:i,maximum:this.lines.length,original:options.original??this.lines[i].value,
      proposed:options.proposed??(view?(view.report[i].status==='open'?'〔?〕':view.report[i].after):this.parts),
      changed:view?.changed||0,remaining:this.lesson?.count??0,table:options.table??null,emphasis:options.emphasis??'',
      status:options.status??(view?.report[i].status||''),review:!!options.review}
    this.toast=''
    this.serial++
  }
  exit(){
    if(!this.atoms.length&&!this.lesson)return this.emit({kind:'close'},()=>this.start())
    const p=this.prompt,items=this.items
    this.page('exit','Leave this draft?','The source stays untouched. Stored rewrites are separate.',[
      row('keep','Keep working','',()=>{this.prompt=p;this.items=items;this.serial++}),
      row('leave','Discard draft','',()=>this.emit({kind:'close'},()=>this.start()))
    ],{review:true})
  }
  start(){
    this.lesson=null
    const c=this.current
    const again=()=>this.start()
    const options=this.lines.flatMap((entry,i)=>entry.tokens.length?[row('line'+i,'Line '+(i+1),preview(entry.value),()=>{this.index=i;this.atoms=[];again()} )]:[])
    this.page('start','Teach a rewrite','Use line '+(this.index+1)+' as an example. Build one result, then test it on all '+this.lines.length+' lines.',[
      row('build',this.atoms.length?'Resume example':'Build an example','Choose fields in output order',()=>this.compose()),
      this.library.length&&row('library','Saved rewrites',this.library.length+' available',()=>this.libraryMenu()),
      row('sample','Try a pattern','Start with an editable example',()=>this.samples()),
      options.length>1&&row('select','Another line','Starts a new example',()=>this.list('Teaching line','Choose a representative line.',options,again)),
      row('read','Read this line','Full text',()=>this.read(this.index,false,again)),
      row('mode','Question order',this.mode==='time'?'Limit worst wait':this.mode==='depth'?'Limit question count':'First difference',()=>this.modes(again)),
      row('exit','Close','Use original text',()=>this.exit())
    ])
  }
  modes(exit){
    this.page('mode','When meanings differ','Choose how to find the next useful question. All options remain available.',[
      ...[['time','Limit worst wait','For the visual scan clock'],['depth','Limit question count','For each output field'],['first','First difference','First line in order']].map(([key,title,note])=>
        row(key,title,note,()=>{this.mode=key;if(this.lesson){this.lesson.mode=key;this.lesson.cached=null}exit()})),
      back(exit)
    ])
  }
  libraryMenu(){
    const exit=()=>this.start()
    if(!this.library.length)return exit()
    const items=this.library.map((p,i)=>row('saved'+i,(i+1)+' · '+preview(display(p,this.current)),preview(description(p)),()=>this.saved(i),{glimpse:display(p,this.current)}))
    this.list('Saved rewrites','A question mark means there are several possible interpretations.',items,exit)
  }
  saved(i){
    const input=this.library[i]
    const again=()=>this.saved(i)
    const leave=()=>this.libraryMenu()
    const proposal=display(input,this.current)
    this.page('saved','Rewrite '+(i+1),input.atoms.length+' parts · '+spaceSize(input)+' possible meanings. No source text stored.',[
      row('use','Use on these lines','Ask when the results differ',()=>this.begin(input)),
      row('inspect','Inspect meanings','',()=>this.inspect(input,again,false)),
      this.exports&&row('export','Export technique','Structural JSON only',()=>this.emit({kind:'export',recipe:input},again)),
      row('forget','Forget this copy','Review removal',()=>{
        const next=this.library.filter((_,j)=>j!==i)
        this.emit({kind:'forget',library:collection(next),number:i+1},ok=>{
          if(ok){this.library=next;this.toast='Removed one saved rewrite.';leave()}else again()
        })
      }),back(leave)
    ],{proposed:proposal})
  }
  samples(){
    const c=this.current
    const nums=c.tokens.flatMap((t,i)=>t.kind==='digit'?[i]:[])
    const words=c.tokens.flatMap((t,i)=>t.kind==='word'?[i]:[])
    const s=separator
    const f=(i,style)=>demonstrate(c,i,style)
    const suggestions=[]
    const add=(key,title,atoms)=>{
      const q=recipe(atoms)
      const result=display(q,c)
      suggestions.push(row(key,title,preview(result),()=>{this.atoms=atoms;this.compose()},{glimpse:result}))
    }
    if(words.length>=2&&shape(c.tokens[words[0]].value,'initial')){
      const parts=[f(words.at(-1)),s('comma'),f(words[0],'initial'),s('dot')]
      if(nums.length)parts.push(s('dash'),f(nums[0]))
      add('credit','End word & initial',parts)
    }
    if(words.length>=2){
      add('reverse','Last word first',[f(words.at(-1)),s('space'),f(words[0])])
      add('identifier','Code label',[f(words.at(-1),'lower'),s('under'),f(words[0],'lower'),...(nums.length?[s('under'),f(nums.at(-1),'number')]:[])])
    }
    if(nums.length&&words.length)add('list','Number & word',[f(nums[0],'number'),s('colon'),f(words.at(-1),'upper')])
    add('box','First field in brackets',[s('bracket'),f(0),s('end')])
    this.page('samples','Start with a pattern','Pick an example and edit the parts. Your original text has not changed.',[...suggestions,back(()=>this.start())])
  }
  compose(){
    const again=()=>this.compose(),n=this.atoms.length
    const add=a=>{this.atoms.push(a);again()}
    const ready=this.atoms.some(a=>a.via.length)
    const field=()=>this.fields(this.index,'Choose a field',i=>this.style(i,add,field),again)
    const joints=Object.keys(separators).map(k=>row('sep'+k,symbol(k),k,()=>add(separator(k)),{glimpse:this.parts+separators[k]}))
    this.page('compose','Your example','Choose a field or punctuation to append to the new line. '+n+' of '+limits.atoms+' parts.',[
      n<limits.atoms&&row('field','Add a field','Choose a word or number',field),
      n<limits.atoms&&row('join','Add punctuation','Spaces, separators and more',()=>this.list('Punctuation','Includes any spaces shown.',joints,again)),
      ready&&row('test','Try on every line','Check differences',()=>this.begin(recipe(this.atoms))),
      n&&row('undo','Remove last part','',()=>{this.atoms.pop();again()}),
      n&&row('parts','Edit any part','Move, restyle or remove',()=>this.editParts()),
      row('read','Read the line','Full input and output',()=>this.read(this.index,true,again)),
      back(()=>this.start())
    ])
  }
  fields(line,title,select,exit){
    this.list(title,'Line '+(line+1)+' · Select an occurrence. The operation can learn its position.',this.lines[line].tokens.map((t,i)=>
      row('field'+i,(i+1)+' · '+preview(t.value),t.kind==='digit'?'Number':'Word',()=>select(i),{glimpse:t.value})),exit,{line})
  }
  style(i,callback,exit){
    const c=this.current,t=c.tokens[i]
    const choices=forms.flatMap(k=>{
      const value=shape(t.value,k)
      if(value===null)return []
      return [row(k,preview(value),styles[k],()=>callback(demonstrate(c,i,k)),{glimpse:this.parts+value})]
    })
    this.page('style','Choose its form','Capitalization changes ASCII letters. Initial needs an ASCII word.',[...choices,back(exit)])
  }
  editParts(){
    const again=()=>this.editParts()
    const open=i=>{
      const change=(...replacement)=>{this.atoms.splice(i,1,...replacement);this.compose()}
      const shift=j=>{const a=this.atoms.splice(i,1)[0];this.atoms.splice(j,0,a);this.compose()}
      const choose=()=>this.fields(this.index,'Replacement field',j=>this.style(j,change,choose),again)
      this.page('part','Part '+(i+1),describeAtom(this.atoms[i]),[
        row('replace','Choose another field','',choose),
        i&&row('left','Move earlier','',()=>shift(i-1)),
        i+1<this.atoms.length&&row('right','Move later','',()=>shift(i+1)),
        row('remove','Remove this part','',()=>change()),back(again)
      ])
    }
    this.list('Your parts','Choose which part to change.',this.atoms.map((a,i)=>row('part'+i,(i+1)+' · '+preview(guessFor(this.current,a)),describeAtom(a),()=>open(i))),()=>this.compose())
  }
  begin(r){
    this.lesson=new Rewrite(this.source,r,this.mode,this.step)
    this.continue()
  }
  undo(){
    if(!this.lesson?.undo())return this.compose()
    this.continue()
  }
  continue(){
    const r=this.lesson,p=r.plan(),q=p.first
    if(!q)return this.review()
    const i=q.row,k=q.slot
    const again=()=>this.continue()
    const views=q.options.map((o,j)=>r.previewAnswer(j,p.generation))
    this.predictions=views
    const choices=q.options.map((o,j)=>{
      const phrase=o.value===null?'No match':preview(human(o.value))
      return row('reply'+j,phrase,o.via.length===1?meaning(o.via[0]):o.via.length+' meanings fit',()=>{
        r.answer(j,p.generation);again()
      },{glimpse:o.value===null?'Keep original line':o.value,draft:visibleLine(views[j].report[i])})
    })
    const note='Which value belongs here? Highlight an answer to see its effect. Dots mark open parts.'
    this.page('ask','Line '+(i+1)+' · Part '+(k+1),note,[
      ...choices,
      row('except','Just this line','Use a different field or keep the line',()=>this.exception(i,k,again)),
      r.history.length&&row('undo','Undo last answer','',()=>this.undo()),
      row('details','Read & inspect','Other meanings and full text',()=>this.alternatives(q,again)),
      row('tools','More','New example, question order or exit',()=>this.tools())
    ],{line:i,emphasis:'Part '+(k+1),proposed:q.options.map(o=>human(o.value)).join('   /   ')})
  }
  alternatives(q,exit){
    const again=()=>this.alternatives(q,exit)
    const details=j=>{
      const o=q.options[j]
      this.page('candidate','Choice '+(j+1),o.via.map(meaning).join(' · '),[
        row('read','Read the full choice','',()=>this.readText(human(o.value),'Full choice',()=>details(j),q.row)),
        back(again)
      ],{line:q.row,proposed:human(o.value)})
    }
    this.page('details','The possible meanings','The same demonstration supports every choice shown.',[
      row('read','Read original line','',()=>this.read(q.row,false,again)),
      ...q.options.map((v,j)=>row('choice'+j,(j+1)+' · '+preview(human(v.value)),v.via.length+' meanings',()=>details(j))),
      row('meaning','Select a specific rule','Use only the meaning you choose',()=>this.selectMeaning(q.slot,again)),
      back(exit)
    ],{line:q.row})
  }
  tools(){
    const exit=()=>this.continue()
    this.page('tools','This rewrite','Corrections stay with this selection. Saved techniques retain field meanings only.',[
      row('parts','Inspect meanings','',()=>this.inspect(this.lesson.rule,exit,true)),
      row('lines','Inspect all lines','Protect individual lines',()=>this.allLines(exit)),
      row('mode','Question order','',()=>this.modes(exit)),
      row('new','New example','Reset this draft',()=>this.reset(exit)),
      row('exit','Leave','',()=>this.exit()),back(exit)
    ])
  }
  reset(exit){
    this.page('reset','Start again?','Lose just these decisions. The original text and saved techniques remain.',[
      back(exit,'Cancel'),
      row('new','Discard answers','',()=>{this.lesson=null;this.start()})
    ],{review:true})
  }
  inspect(ruleValue,exit,editable=true){
    const again=()=>this.inspect(ruleValue,exit,editable)
    const select=k=>{
      const a=ruleValue.atoms[k]
      const read=()=>this.readText(describeAtom(a),'Part '+(k+1),()=>select(k))
      const backup=id=>{this.lesson.backup(k,id,this.lesson.generation);this.continue()}
      this.page('inspect','Part '+(k+1),describeAtom(a),[
        row('detail','Read all meanings','',read),
        editable&&a.via.length>1&&row('restrict','Choose one meaning','Apply to all lines',()=>this.selectMeaning(k,()=>select(k))),
        editable&&a.via.length&&row('teach','Teach this part again','Change its meaning on every line',()=>this.teachAgain(k,()=>select(k))),
        editable&&a.via.length&&row('backup','If missing','Teach a backup meaning',()=>this.fallback(k,()=>select(k))),
        editable&&a.backup&&row('drop','Remove backup','',()=>backup(null)),back(again)
      ])
    }
    this.list('Parts & meanings','Open a part to see what it depends on.',ruleValue.atoms.map((a,i)=>row('part'+i,'Part '+(i+1)+' · '+(styles[a.form]||a.form),
      preview(describeAtom(a)),()=>select(i))),exit)
  }
  teachAgain(k,exit){
    const r=this.lesson,at=r.generation
    const options=i=>this.lines[i].tokens.flatMap((t,j)=>{
      const value=shape(t.value,r.rule.atoms[k].form)
      if(value===null)return []
      return [row('token'+j,(j+1)+' · '+preview(value),'New example',()=>{
        this.page('new-meaning','Teach part '+(k+1)+' again?','Replace its previous meanings and backup. Other parts and one-off exceptions stay.',[
          back(()=>fields(i),'Cancel'),
          row('teach','Try this example','Undo available',()=>{r.teachAgain(i,k,j,at);this.continue()})
        ],{line:i,proposed:value,review:true})
      },{glimpse:value})]
    })
    const fields=i=>this.list('Which field?','The style stays the same.',options(i),lines,{line:i})
    const lines=()=>this.list('Choose an example','Teach a new meaning for part '+(k+1)+' in this draft.',candidates,exit)
    const candidates=this.lines.flatMap((l,i)=>options(i).length?[row('line'+i,'Line '+(i+1),preview(l.value),()=>fields(i))]:[])
    if(candidates.length)lines()
    else this.page('unavailable','No matching fields','Try building a new example with a different style.',[back(exit)])
  }
  selectMeaning(k,exit){
    const r=this.lesson,atom=r.rule.atoms[k],g=r.generation
    this.list('Meaning for part '+(k+1),'Choose an explicit position. Other meanings for this part will be removed.',atom.via.map((v,i)=>
      row('via'+i,meaning(v),human(resolve(this.current,v,atom.form)),()=>{r.restrict(k,v,g);this.continue()})),exit)
  }
  fallback(k,exit){
    const r=this.lesson,atom=r.rule.atoms[k],g=r.generation
    const add=id=>{r.backup(k,id,g);this.continue()}
    const options=['w0','n0','W0','N0','F0','E0']
    const from=i=>this.list('If part '+(k+1)+' is missing','Use only when the original meaning has no value.',
      demonstrate(this.current,i).via.map((id,j)=>row('field'+j,meaning(id),'',()=>add(id))),exit)
    this.page('backup','If part '+(k+1)+' is missing','Keep every successful match. The backup uses the same style.',[
      ...options.map(id=>row('or'+id,meaning(id),human(resolve(this.current,id,atom.form)),()=>add(id))),
      row('choose','From an example field','Select a specific position',()=>this.fields(this.index,'Choose a position',from,exit)),
      atom.backup&&row('drop','Remove backup','',()=>add(null)),back(exit)
    ])
  }
  spellOnce(i,k,exit){
    const r=this.lesson,at=r.generation
    const previous=r.changes.get(r.key(i,k))
    const draft=typeof previous==='string'?previous:''
    const valid=(v,n,empty)=>typeof v==='string'&&(empty||!!v.trim())&&v.length<=n&&(!v||readable(v))&&!/[\r\n\t]/.test(v)
    const choose=items=>items.filter(Boolean).map(v=>row(v.id,v.label,v.hint,v.act))
    const port={
      show:(title,note,items,{writing})=>this.page('writing',title,port.toast||note,choose(items),{line:i,proposed:writing+'▏',emphasis:'Only this line'}),
      list:(title,note,items,back,{writing})=>this.list(title,note,choose(items),back,{line:i,proposed:writing+'▏'}),
      toast:''
    }
    spellText(port,valid,'Only line '+(i+1)+' · Part '+(k+1),draft,limits.token,value=>{
      r.writeOnce(i,k,value,at)
      this.continue()
    },exit,true)
  }
  exception(i,k,exit){
    const r=this.lesson,at=r.generation
    const compatible=this.lines[i].tokens.flatMap((t,j)=>{
      const value=shape(t.value,r.rule.atoms[k].form)
      return value===null?[]:[row('token'+j,(j+1)+' · '+preview(value),'This occurrence only',()=>{r.override(i,k,j,at);this.continue()})]
    })
    const again=()=>this.exception(i,k,exit)
    this.page('exception','Only line '+(i+1),'Override part '+(k+1)+' here without teaching a general rule.',[
      compatible.length&&row('field','Choose another field','Local exception',()=>this.list('Choose the substitute','Part '+(k+1),compatible,again,{line:i})),
      row('spell','Spell my own value','Just here, in place of any rule',()=>this.spellOnce(i,k,again)),
      r.changes.has(r.key(i,k))&&row('undo','Release this exception','',()=>{r.override(i,k,null,at);this.continue()}),
      row('protect','Keep this whole line','Protect the original',()=>{r.protect(i,at);this.continue()}),
      row('read','Read original','',()=>this.read(i,false,again)),back(exit)
    ],{line:i})
  }
  line(i,exit){
    const r=this.lesson,v=r.preview(),current=v.report[i]
    const again=()=>this.line(i,exit)
    const parts=r.rule.atoms.flatMap((a,k)=>a.via.length?[row('part'+k,'Part '+(k+1),human(current.parts[k]===undefined?'?':current.parts[k]),()=>this.exception(i,k,again))]:[])
    const skipped=r.protected.has(i)
    this.page('line','Line '+(i+1),skipped?'Kept by you.':current.status==='missing'?'A required field is missing. The entire line stays unchanged.':'Compare the visible result.',[
      row('read','Read full text','Original and result',()=>this.read(i,true,again)),
      this.lines[i].tokens.length&&!skipped&&row('except','Change one part','This line only',()=>this.list('Which part?','Choose a field.',parts,again,{line:i})),
      this.lines[i].tokens.length&&row('protect',skipped?'Use my rule again':'Keep this line','',()=>{r.protect(i,v.generation);this.continue()}),
      current.status==='missing'&&row('backup','Teach a backup','At missing positions only',()=>this.fallback(current.parts.indexOf(null),again)),
      i+1<this.lines.length&&row('next','Next line','',()=>this.line(i+1,exit)),
      i>0&&row('previous','Previous line','',()=>this.line(i-1,exit)),
      back(exit)
    ],{line:i})
  }
  allLines(exit){
    const report=this.lesson.preview().report
    const again=()=>this.allLines(exit)
    this.list('Every line','Select one to read it, keep it or change just one part.',report.map(r=>
      row('line'+r.i,(r.i+1)+' · '+(preview(r.before)||'Empty'),r.status==='missing'?'Missing · held':r.status==='open'?'Undecided':r.after===r.before?'Unchanged':preview(r.after),()=>this.line(r.i,exit),{glimpse:r.after})),exit)
  }
  remember(exit){
    const r=this.lesson.rule
    insist(this.library.length<12,'No room for another saved rewrite.')
    const next=[r,...this.library]
    this.emit({kind:'remember',library:collection(next),recipe:r,parts:r.atoms.length,remaining:spaceSize(r)},ok=>{
      if(ok){this.library=next;this.toast='Saved a separate technique. No input text included.'}
      exit()
    })
  }
  challenge(q,number=0){
    const r=this.lesson,at=r.generation
    if(!q){
      this.toast='No more disagreements in the invented examples.'
      return this.review()
    }
    const again=()=>this.challenge(q,number)
    const leave=()=>this.review()
    const answer=o=>{
      r.narrow(q.slot,o.via,at)
      this.challenge(nextProbe(r.rule,this.mode,this.step),number+1)
    }
    const options=q.options.map((o,j)=>row('answer'+j,human(o.value),o.via.length===1?meaning(o.via[0]):o.via.length+' meanings',()=>answer(o),
      {glimpse:o.value===null?'No matching field':o.value}))
    const more=j=>this.readText(q.options[j].via.map(meaning).join(' or '),'Choice '+(j+1),again)
    this.page('probe','Invented example · Part '+(q.slot+1),'What would you want here? This test can narrow the rule. It never changes your current lines.',[
      ...options,
      row('skip','Keep the alternatives','Stop testing',leave),
      number&&row('undo','Undo last test','',()=>{r.undo();this.challenge(nextProbe(r.rule,this.mode,this.step),number-1)}),
      row('read','Read the whole example','Invented text only',()=>this.readText(q.example,'Invented line',again)),
      row('why','See the rules','What each answer means',()=>this.list('Possible meanings','Read an answer’s rules.',q.options.map((o,j)=>
        row('answer'+j,human(o.value),o.via.length+' meanings',()=>more(j))),again))
    ],{original:q.example,proposed:q.options.map(o=>human(o.value)).join('   /   '),emphasis:'Invented line',status:'invented'})
  }
  review(){
    const r=this.lesson
    const v=r.preview()
    if(v.pending)return this.continue()
    const again=()=>this.review()
    const i=v.report.findIndex(x=>x.after!==x.before)
    const first=i<0?this.index:i
    const miss=v.report.findIndex(x=>x.status==='missing')
    const note=detail(v.changed+' of '+this.lines.length+' lines change.',v.missing?v.missing+' kept because a field is missing.':
      v.changed&&!v.allowed?'Result too long for this editor.':'Check the result before replacing.')
    const probe=nextProbe(r.rule,this.mode,this.step)
    const table=v.report.map(x=>({before:x.before,after:x.after,status:x.status,override:x.override}))
    this.page('ready','Check the rewrite',note,[
      v.allowed&&row('review','Review replacement','One more check',()=>this.emit({kind:'review',after:r.output(v.generation),changed:v.changed,missing:v.missing},again)),
      row('lines','Inspect every line','Keep originals or make exceptions',()=>this.allLines(again)),
      miss>=0&&row('missing','Review a missing field','Line '+(miss+1),()=>this.line(miss,again)),
      this.library.length<12&&!this.library.some(p=>JSON.stringify(p)===JSON.stringify(r.rule))&&row('remember','Save this rewrite','Only the field rules',()=>this.remember(again)),
      row('meaning','Inspect meanings',r.count+' possible programs',()=>this.inspect(r.rule,again)),
      probe&&row('probe','What if?','Test an invented line before reuse',()=>this.challenge(probe)),
      this.exports&&row('export','Export technique','JSON · No original text',()=>this.emit({kind:'export',recipe:r.rule},again)),
      r.history.length&&row('undo','Undo last answer','',()=>this.undo()),
      row('tools','More','Question order, new example or exit',()=>this.tools()),
      row('exit','Leave unchanged','',()=>this.exit())
    ],{line:first,table})
  }
  readText(text,title,done,line=this.index){
    const chunks=segments(text)
    const show=i=>this.page('read',title,(i+1)+' of '+chunks.length+' · Dots show spaces, arrows show tabs.',[
      i+1<chunks.length&&row('next','Next','',()=>show(i+1)),
      i>0&&row('previous','Previous','',()=>show(i-1)),back(done,'Close text')
    ],{line,proposed:literals(chunks[i]),emphasis:literals(chunks[i])||'〔Empty〕'})
    show(0)
  }
  read(i,both,exit){
    const before=this.lines[i].value
    const after=this.lesson?.preview().report[i].after??this.parts
    this.readText(before,'Line '+(i+1)+' original',both?()=>this.readText(after,'Line '+(i+1)+' draft',exit,i):exit,i)
  }
}
function detail(a,b){return a+' '+b}

return {demonstrations,captureFormat,visibleLine,collection,loadCollection,Session}
})()

OB["mac"]=(()=>{
// One synchronous data port. The Mac loads this function from its bundled
// source and passes inputs as JSON arguments. User data never becomes code.
const {QuickMenu}=OB["quick-menu"]
const {quickChoice,appendQuick}=OB["quick"]
const {ToolBook,ToolSession}=OB["tool-session"]
const {PassageSession}=OB["passage"]
const {WordSession}=OB["messages"]
const {readMessages,messages}=OB["utterance"]
const {Session,collection,loadCollection,demonstrations}=OB["session"]
const {describeAtom}=OB["rewrite"]
function createReader(){
  let session=null
  return raw=>{
    try{
      if(typeof raw!=='string'||raw.length>620000)throw Error('Bad packet')
      const m=JSON.parse(raw)
      if(m.op==='clear'){session=null;return '{"ok":true}'}
      if(m.op==='messages')return JSON.stringify({ok:true,library:messages(readMessages(m.library))})
      if(m.op==='canonical')return JSON.stringify({ok:true,library:collection(loadCollection(m.library))})
      if(m.op==='catalog'){
        const saved=loadCollection(m.library)
        return JSON.stringify({ok:true,catalog:saved.map(r=>r.atoms.map(describeAtom))})
      }
      if(m.op==='remove'){
        const saved=loadCollection(m.library)
        if(!Number.isInteger(m.index)||m.index<0||m.index>=saved.length)throw Error('Missing entry')
        return JSON.stringify({ok:true,library:collection(saved.filter((_,i)=>i!==m.index))})
      }
      if(m.op==='sample')return JSON.stringify({ok:true,text:demonstrations[0].text})
      if(m.op==='hint')return JSON.stringify({ok:true,hint:quickChoice(m.quick,m.labels,m.paths,m.slots,m.step,m.earliest)})
      if(m.op==='observed')return JSON.stringify({ok:true,quick:appendQuick(m.quick,m.label)})
      if(m.op==='quick'){
        session=null
        session=new QuickMenu(m.quick??null)
      }else if(m.op==='tools'){
        session=null
        session=new ToolSession(m.labels,{book:new ToolBook(m.library??null),partial:m.partial===true})
      }else if(m.op==='passage'){
        session=null
        session=new PassageSession(m.text)
      }else if(m.op==='words'){
        session=null
        session=new WordSession({source:m.text,library:readMessages(m.library),destination:m.writing?'the writing draft':'',
          temporary:m.temporary===true,protected:m.protected===true,voice:m.voice===true,portable:false})
      }else if(m.op==='open'){
        session=null
        const library=loadCollection(m.library)
        session=new Session(m.text,{library,step:m.step,mode:m.mode,exports:false})
      }else if(m.op==='select')session.choose(m.id,m.serial)
      else if(m.op==='finish')session.resume(m.serial,m.ok)
      else throw Error('Unsupported call')
      return JSON.stringify({ok:true,frame:session.state})
    }catch{
      // Error messages from a parser can include private source material.
      session=null
      return '{"ok":false}'
    }
  }
}

return {createReader}
})()

return OB.mac.createReader()
})()
