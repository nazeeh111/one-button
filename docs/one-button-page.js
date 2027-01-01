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

OB["surface"]=(()=>{
// Explicitly scoped. Read visible action labels only. Do not read values,
// selectors from remote scripts, editable content, forms or nested documents.
const selector='button,a[href],summary,[role="button"]'
const excluded='form,input,textarea,select,[contenteditable]:not([contenteditable="false"]),[inert],[hidden],[aria-hidden="true"],[aria-disabled="true"],[data-one-button-skip]'
const blocked=/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u

function accessibleName(el){
  const name=String(el.getAttribute('aria-label')||el.innerText||el.getAttribute('title')||'').trim().replace(/\s+/gu,' ')
  if(!name||name.length>100||blocked.test(name))return null
  return name
}

function inspectElement(el,doc){
  if(!el?.isConnected||typeof el.click!=='function'||el.ownerDocument!==doc||!el.matches(selector)||el.closest(excluded)||
     el.matches(':disabled,[disabled],[form],[download]')||el.isContentEditable||
     el.querySelector('input,textarea,select,[contenteditable],iframe,object,embed'))return null
  const win=doc.defaultView,tag=el.localName
  if(!['a','summary','button'].includes(tag)&&el.getAttribute('role')!=='button')return null
  if(el.checkVisibility&&!el.checkVisibility({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true}))return null
  const b=el.getBoundingClientRect()
  if(!(b.width>=5&&b.height>=5))return null
  const x=Math.floor(b.left+b.width/2),y=Math.floor(b.top+b.height/2)
  if(x<0||x>=win.innerWidth||y<0||y>=win.innerHeight)return null
  const hit=doc.elementFromPoint(x,y)
  if(!hit||hit.closest(selector)!==el)return null
  let href='',host=''
  if(tag==='a'){
    let link
    try{link=new URL(el.getAttribute('href'),el.baseURI)}catch{return null}
    if(!/^https?:$/.test(link.protocol)||link.username||link.password||!['','_self','_blank'].includes(el.target))return null
    href=link.href;host=link.host
  }
  const name=accessibleName(el)
  if(!name)return null
  const descriptor=[tag,name,href,el.target||'',el.getAttribute('role'),el.getAttribute('aria-expanded'),
    el.getAttribute('aria-pressed'),el.getAttribute('aria-checked'),el.getAttribute('title'),el.getAttribute('type'),
    tag==='summary'?el.parentElement?.open:null,b.left,b.top,b.width,b.height]
  return {element:el,name,host,x,y,frame:[b.left,b.top,b.width,b.height],signature:JSON.stringify(descriptor)}
}

function environment(doc){
  const w=doc.defaultView
  return JSON.stringify([doc.location.href,w.innerWidth,w.innerHeight,w.scrollX,w.scrollY,w.devicePixelRatio])
}

function capturePage(doc,limit=256){
  const rows=[],before=environment(doc)
  const list=doc.querySelectorAll(selector)
  const end=Math.min(4000,list.length)
  let i=0
  for(;i<end&&rows.length<limit;i++){
    const row=inspectElement(list[i],doc)
    if(row)rows.push(row)
  }
  rows.sort((a,b)=>a.y-b.y||a.x-b.x)
  if(environment(doc)!==before)return {rows:[],before,partial:true}
  return {rows,before,partial:i<list.length}
}

function clusters(rows){
  const spots=[]
  for(const row of rows) {
    let nearest=null,distance=42**2
    for(const group of spots){
      const d=(row.x-group.x)**2+(row.y-group.y)**2
      if(d<distance){nearest=group;distance=d}
    }
    if(nearest)nearest.items.push(row)
    else spots.push({x:row.x,y:row.y,items:[row]})
  }
  return spots
}

function sameView(doc,snapshot){
  return environment(doc)===snapshot.before
}

function sameDestination(doc,snapshot,row){
  if(doc.visibilityState!=='visible'||!doc.hasFocus()||!snapshot.rows.includes(row)||!sameView(doc,snapshot))return false
  const current=inspectElement(row.element,doc)
  return current!==null&&current.signature===row.signature&&current.element===row.element
}

function sections(rows){
  const n=Math.min(5,rows.length)
  if(!n)return []
  const count=Math.floor(rows.length/n),tail=rows.length%n
  const edge=i=>count*i+Math.min(i,tail)
  return Array.from({length:n},(_,i)=>rows.slice(edge(i),edge(i+1)))
}

return {inspectElement,capturePage,clusters,sameView,sameDestination,sections}
})()

OB["shortcut"]=(()=>{
const {sections}=OB["surface"]
const {quickChoice}=OB["quick"]

// First-cycle position timing. The switch is assumed to respond 500 ms
// into a row. Use only the ordinary list tree, before any insertion.
function pageSchedule(size,step=1600){
  const paths=Array(size)
  const price=i=>500+(i?650+i*step:0)
  const groups=sections(Array.from({length:size},(_,i)=>i))
  function visit(part,first,time){
    if(part.length===1)paths[part[0]]=[first,time]
    else sections(part).forEach((section,i)=>visit(section,first,time+price(i)))
  }
  groups.forEach((part,j)=>visit(part,j,price(j)))
  return {paths,slots:groups.map((_,i)=>price(i+1)),step}
}
function pageChoice(raw,labels,step){
  if(raw===null||labels.length<=5)return null
  const {paths,slots}=pageSchedule(labels.length,step)
  return quickChoice(raw,labels,paths,slots,step)
}

return {pageSchedule,pageChoice}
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

OB["rings"]=(()=>{
// Contact timing is a proposal channel. This module has no DOM, OS or
// network interfaces. The caller owns display, fresh target checks and review.
function checkBook(book){
  if(!book || book.version!==1 || book.spacing!==440 || book.tolerance!==160 ||
    book.lead!==1200 || book.tail!==2400 || !Array.isArray(book.codes) || book.codes.length!==64)return false
  for(let i=0;i<64;i++){
    const row=book.codes[i], p=i%8,q=i>>3
    if(!Array.isArray(row) || row.length!==8 || row[0]!==p || row[1]!==7-p || row[2]!==q || row[3]!==7-q ||
       !Array.from(row).every(x=>Number.isInteger(x) && x>=0 && x<8))return false
  }
  return true
}

// At any fixed slope, compatible intercept intervals must overlap.
// Intersect all the exact rational slope constraints by cross multiplication.
function possible(offsets,error,skip=-1){
  let low=-1e9,ld=1,high=1e9,hd=1
  for(let i=0;i<offsets.length;i++)if(i!==skip){
    for(let j=i+1;j<offsets.length;j++)if(j!==skip){
      const d=offsets[j]-offsets[i],den=j-i
      const u=d+2*error,v=d-2*error
      if(v*ld>low*den){low=v;ld=den}
      if(u*hd<high*den){high=u;hd=den}
      if(low*hd>high*ld)return false
    }
  }
  return true
}
function compatibleTimes(offsets,error,protectedMode) {
  if(possible(offsets,error))return true
  if(protectedMode){
    for(let i=0;i<offsets.length;i++)if(possible(offsets,error,i))return true
  }
  return false
}

// A fresh clock after an explicit correction. The same visible objects keep
// their original IDs. Only the contact times of surviving objects change.
function repairMarks(count,i,scale=1){
  if(!Number.isInteger(count)||count<2||count>64||!Number.isInteger(i)||i<0||i>=count||![1,2,3].includes(scale))throw Error('Bad correction')
  let waits
  if(count<=10){
    const c=330*(2*i-count+1)
    waits=[Math.max(c,0),Math.max(-c,0),Math.max(c,0)]
  }else{
    const across=Math.ceil(Math.sqrt(count)),down=Math.ceil(count/across)
    const x=i%across,y=Math.floor(i/across)
    waits=[x,across-1-x,y,down-1-y].map(v=>440*v)
  }
  return waits.map(t=>(1200+t)*scale)
}

class Contact {
  constructor(book,count,{protect=true,scale=1}={}){
    if(!checkBook(book) || !Number.isInteger(count) || count<2 || count>64 ||
       ![1,2,3].includes(scale) || typeof protect!=='boolean')throw Error('Invalid ring configuration')
    this.codes=book.codes.slice(0,count).map(row=>row.map(slot=>(book.lead+slot*book.spacing)*scale))
    this.error=book.tolerance*scale
    this.limit=(book.lead+7*book.spacing+book.tail)*scale
    this.scale=scale
    this.protect=protect
    this.budget=protect?8:4
    this.taps=[]
    this.restarted=0
    this.left=this.codes.map((_,i)=>i)
    this.done=false
  }
  press(ms){
    if(this.done)throw Error('A new selection is required')
    if(!Number.isSafeInteger(ms) || ms<0 || ms>this.limit){
      this.done=true
      return {kind:'interrupted'}
    }
    this.taps.push(ms)
    return this.decide()
  }
  reconsider(excluding=null){
    if(!this.done||this.protect||!this.taps.length||this.taps.length>4)throw Error('No quick attempt to reconsider')
    this.protect=true
    this.budget=8
    this.done=false
    this.left=this.codes.map((_,i)=>i).filter(i=>i!==excluding)
    const available=this.decide()
    if(available.kind!=='more')return available
    // A truthful rejection or an empty Quick set means the one outlier
    // was already in the prefix. Rebind only the surviving hypotheses.
    this.restarted=this.taps.length
    this.left.forEach((index,rank)=>{
      const next=repairMarks(this.left.length,rank,this.scale)
      this.codes[index]=this.codes[index].slice(0,this.restarted).concat(next)
      this.budget=this.restarted+next.length
    })
    return available
  }
  decide(){
    if(this.taps.length-this.restarted>=3){
      this.left=this.left.filter(i=>compatibleTimes(this.taps.map((t,j)=>t-this.codes[i][j]).slice(this.restarted),this.error,this.protect&&!this.restarted))
    }
    if(this.left.length===1){
      this.done=true
      return {kind:'review',index:this.left[0]}
    }
    if(this.left.length===0 || this.taps.length===this.budget){
      this.done=true
      return {kind:'none'}
    }
    return {kind:'more',count:this.left.length}
  }
}

return {checkBook,possible,compatibleTimes,repairMarks,Contact}
})()

OB["overlay"]=(()=>{
const {QuickMenu}=OB["quick-menu"]
const {appendQuick}=OB["quick"]
const {pageChoice}=OB["shortcut"]
const {ToolBook,ToolSession}=OB["tool-session"]
const {Contact}=OB["rings"]
const {capturePage,clusters,sameDestination,sameView,sections,inspectElement}=OB["surface"]

// Runs in a site's own explicitly installed script or the extension's
// isolated world. No host API, receives no messages and has no storage.
function connect(doc,book,css,release=()=>{},script=doc.currentScript){
  const win=doc.defaultView
  const workspace=script?.hasAttribute('data-ob-desk')===true&&typeof win?.oneButtonSwitchApps==='function'
  if(!win||win.top!==win&&!workspace||!doc.body)return
  const root=doc.createElement('div')
  // A first-party page can expose its own open UI tree to accessibility
  // tooling. In an extension's isolated world, keep the document out.
  const embedded=script?.hasAttribute('data-ob-embedded')===true
  const desk=embedded&&script?.hasAttribute('data-ob-desk')===true
  const shadow=root.attachShadow({mode:embedded?'open':'closed'})
  const make=(name,parent)=>{const el=doc.createElement(name);parent.append(el);return el}
  make('style',shadow).textContent=css
  const canvas=make('canvas',shadow),ctx=canvas.getContext('2d')
  canvas.setAttribute('aria-hidden','true')
  const bar=make('aside',shadow)
  bar.setAttribute('aria-label','One Button page controls')
  const head=make('header',bar),heading=make('strong',head),state=make('span',head)
  state.setAttribute('role','status')
  const note=make('p',bar),strip=make('section',bar)
  root.setAttribute('role','group')
  root.setAttribute('aria-label','One Button page controls')
  root.setAttribute('aria-keyshortcuts','Space Enter F13 1')
  doc.body.append(root)
  const tools=new ToolBook()
  let quick=null
  const abort=new AbortController()
  const now=()=>Math.floor(win.performance.now())
  const row=(text,fn,marker=null)=>({text,fn,marker})
  const listen=(el,name,fn)=>el.addEventListener(name,fn,{capture:true,signal:abort.signal})
  let phase='off',entries=[],focus=-1,started=0,turns=0,down=false,last=-10000
  let snapshot=null,spots=[],current=null,active=null,offset=0,stamp=0,previous=0,raf=0
  let speed=1600,slow=1,top=false,version=0,closed=false,buttons=[],locked=false
  function close(){
    if(closed)return
    closed=true
    tools.clear();quick=null
    abort.abort()
    win.cancelAnimationFrame(raf)
    snapshot=null;current=null;active=null;spots=[];entries=[];buttons=[]
    root.remove();release()
  }
  function alive(){
    if(closed)return false
    if(!root.isConnected||root.ownerDocument!==doc){close();return false}
    return true
  }
  if(win.getComputedStyle(root).position!=='fixed'||win.getComputedStyle(bar).pointerEvents!=='auto'){
    close();return
  }
  const rowHome=()=>row('Home',()=>home())
  const rowEnd=()=>workspace?row('Switch apps',()=>{halt('Paused. Press to resume.');win.oneButtonSwitchApps()}):row('Release switch',close)
  function seenWithoutBar(fn){
    const value=bar.hidden
    bar.hidden=true
    try{return fn()}finally{bar.hidden=value}
  }
  function plane(){
    const scale=Math.min(2,win.devicePixelRatio||1)
    const width=Math.round(win.innerWidth*scale),height=Math.round(win.innerHeight*scale)
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    ctx.setTransform(scale,0,0,scale,0,0)
    ctx.clearRect(0,0,win.innerWidth,win.innerHeight)
  }
  function loop(x,y,r,w,c){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()
  }
  function paint(t){
    plane()
    const mark=entries[focus]?.marker||active
    let up=top
    if(mark){
      const [x,y,w,h]=mark.frame
      for(const [weight,color] of [[7,'#101010'],[3,'#ffbd70']]){
        ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.strokeRect(x-3,y-3,w+6,h+6)
      }
      up=mark.y>win.innerHeight/2
    }
    const members=entries[focus]?.members
    if(members?.length){
      for(const item of members){
        const [x,y,w,h]=item.frame
        ctx.strokeStyle='#121212';ctx.lineWidth=5;ctx.strokeRect(x-2,y-2,w+4,h+4)
        ctx.strokeStyle='#ffbd70';ctx.lineWidth=2.5;ctx.strokeRect(x-2,y-2,w+4,h+4)
      }
      up=members.filter(item=>item.y>win.innerHeight/2).length>members.length/2
    }
    bar.classList.toggle('top',up)
    if(phase!=='rings'&&phase!=='round')return
    const group=spots.slice(offset,offset+64)
    for(let i=0;i<group.length;i++){
      if(current&&!current.left.includes(i))continue
      const {x,y}=group[i]
      const distance=current?(current.codes[i][current.taps.length]-(t-stamp))/current.scale:1200
      const radius=7+11*Math.max(0,Math.min(1,distance/1200))
      loop(x,y,7,5,'#0c0c0c');loop(x,y,7,2,'white')
      loop(x,y,radius,5,'#0c0c0c');loop(x,y,radius,3,'#ffbf72')
      if(distance<=0)loop(x,y,3,6,'#ffbf72')
    }
  }
  function highlight(){
    for(let i=0;i<buttons.length;i++) {
      if(i===focus)buttons[i].setAttribute('aria-current','true')
      else buttons[i].removeAttribute('aria-current')
    }
    state.textContent=focus<0?'Space · Start scanning':'Space · '+entries[focus].text
    // Never reflect taught words into an attribute readable by the host site.
    if(embedded)root.setAttribute('aria-label',['One Button page controls',heading.textContent,state.textContent,
      note.textContent,entries.map(r=>r.text).join(', ')].join('. '))
    paint(now())
    if(focus>=0){
      const b=buttons[focus].getBoundingClientRect(),v=bar.getBoundingClientRect()
      if(b.bottom>v.bottom||b.top<v.top)bar.scrollTop+=b.top-v.top-8
    }
  }
  function page(type,title,explanation,rows,options={}){
    const scan=focus>=0
    phase=type;version++
    current=null;active=options.mark??null
    entries=rows;turns=0;started=now()
    focus=scan?0:-1
    heading.textContent=title
    note.textContent=explanation
    bar.hidden=false;bar.scrollTop=0
    strip.replaceChildren()
    strip.style.setProperty('--n',String(rows.length<=6||rows.length===7&&win.innerWidth>=1140?rows.length:Math.ceil(rows.length/2)))
    const rendered=version
    buttons=rows.map(r=>{
      const b=make('button',strip)
      b.type='button';b.textContent=r.text
      if(r.detail)make('small',b).textContent=r.detail
      b.addEventListener('click',ev=>{
        if(!ev.isTrusted||rendered!==version||closed||locked)return
        focus=-1
        r.fn()
      })
      return b
    })
    highlight()
  }
  function halt(message){
    focus=-1;current=null
    home(message)
  }
  function home(msg=workspace?'List controls to edit. Switch apps keeps both prints in this tab.':'Choose visible controls or move down the page. Escape releases the switch.'){
    snapshot=null;spots=[];offset=0
    page('home',desk?'One Button · Switch controls':'One Button · '+win.location.host,(quick!==null?'Quick choice on. ':'')+msg,[
      row('List controls',()=>read(false)),row('My tools',openTools),row('Choose by ring',()=>read(true)),
      row('Page down',()=>scroll(1)),row('Page up',()=>scroll(-1)),
      row('Pace and learning',settings),rowEnd()
    ])
  }
  function openTools(){
    snapshot=seenWithoutBar(()=>capturePage(doc))
    const observed=snapshot
    const session=new ToolSession(snapshot.rows.map(r=>r.name),{book:tools,partial:snapshot.partial})
    function render(f){
      if(f.effect){
        if(f.effect.kind==='inspectControl')review(observed.rows[f.effect.index])
        else home()
        return
      }
      const actions=f.items.map(item=>{
        const control=observed.rows[item.control]
        return {...row(item.title,()=>{
          if(observed!==snapshot||!sameView(doc,observed)){
            halt('The page changed. Open My tools again.');return
          }
          // Recheck what was demonstrated before accepting an example. A
          // later activation will require two further host identity checks.
          if(['yes','no','keep'].includes(item.id)){
            const index=item.control
            if(!observed.rows[index]||!valid(observed.rows[index])){
              halt('Control changed. No example kept. Open My tools again.');return
            }
          }
          try{render(session.choose(item.id,f.serial))}
          catch{halt('Could not read these tools. Choose again.')}
        },control),detail:item.detail,members:item.members?.map(i=>observed.rows[i])}
      })
      const note=[f.proposed,f.note,f.key==='tools'?'Release switch clears these lessons.':''].filter(Boolean).join(' · ')
      page('tools',f.title,note,actions)
    }
    render(session.state)
  }
  function scroll(side){
    const amount=Math.max(80,Math.floor((win.innerHeight-bar.offsetHeight)*.78))
    win.scrollBy({top:amount*side,behavior:'instant'})
    home('Page moved. Choose a control or scroll again.')
  }
  function preferences(){
    const menu=new QuickMenu(quick)
    function render(frame){
      quick=frame.quick
      if(frame.effect){
        halt(quick===null?'Quick choice is off.':'Quick choice on for this connection. Use List controls.');return
      }
      const choices=frame.items.map(item=>({...row(item.title,()=>{
        try{render(menu.choose(item.id,frame.serial))}
        catch{halt('Open Quick choice again.')}
      }),detail:item.detail}))
      page('settings',frame.title,[frame.proposed,frame.note].filter(Boolean).join(' · '),choices)
    }
    render(menu.state)
  }
  function settings(){
    page('settings','Pace and learning','Adjust scanning and position. Quick choice is optional.',[
      row(quick===null?'Quick choice':'Quick choice · on',preferences),
      row('Slower · '+speed/1000+' s',()=>{speed=Math.min(12000,Math.round(speed*1.5));settings()}),
      row('Faster',()=>{speed=Math.max(800,Math.round(speed*2/3));settings()}),
      row('Rings · '+(slow===1?'standard':'slower'),()=>{slow=slow===1?2:1;settings()}),
      row(top?'Move to bottom':'Move to top',()=>{top=!top;settings()}),
      row('Rest',()=>halt('Resting. Press to resume.')),rowHome()
    ])
  }
  function read(rings){
    snapshot=seenWithoutBar(()=>capturePage(doc))
    if(!snapshot.rows.length){halt('No available buttons or links here. Try another part of the page.');return}
    spots=clusters(snapshot.rows);offset=0
    if(rings&&spots.length>1)ringsPage()
    else list(snapshot.rows)
  }
  function list(rows){
    const actions=sections(rows).map(part=>{
      if(part.length===1){
        const item=part[0]
        return row(item.name,()=>review(item),item)
      }
      const first=part[0].name.slice(0,18),last=part.at(-1).name.slice(0,18)
      return {...row(first+' … '+last+' ('+part.length+')',()=>list(part)),members:part}
    })
    if(rows!==snapshot.rows)actions.push(row('All controls',()=>list(snapshot.rows)))
    else if(quick!==null){
      const hint=pageChoice(quick,rows.map(r=>r.name),speed)
      if(hint){
        const item=rows[hint.index]
        actions.splice(hint.slot,0,{...row('Quick · '+item.name,()=>review(item,null,null,hint),item),detail:hint.reason})
      }
    }
    const prefix=snapshot.partial?'Partial result. ':''
    page('list',rows.length+' visible choices',prefix+'Choose an item to inspect. Pressing a group opens a shorter list.',[...actions,rowHome()])
  }
  function ringsPage(){
    const n=Math.min(64,spots.length-offset)
    const actions=[]
    for(const [text,protect] of [['Allow one slip',true],['Quick',false]]) {
      if(n>=2)actions.push(row(text,()=>begin(new Contact(book,n,{protect,scale:slow}))))
    }
    if(n===1)actions.push(row('One marker',()=>list(spots[offset].items)))
    if(spots.length>64)actions.push(row('Next set',()=>{offset=offset+n<spots.length?offset+n:0;ringsPage()}))
    page('rings',n+' rings on this page','Watch one ring. Press each time it closes. Wait out a round to stop. Check the result before acting.',[
      ...actions,row('All controls',()=>list(snapshot.rows)),rowHome(),rowEnd()
    ])
  }
  function begin(contact){
    if(!snapshot||doc.visibilityState!=='visible'||!doc.hasFocus()){halt('Return to this page and choose again.');return}
    version++;phase='round';focus=-1;active=null
    current=contact;bar.hidden=true
    root.setAttribute('aria-label','One Button page controls. Press when the ring closes. Round '+(contact.taps.length+1))
    stamp=previous=now()
    paint(stamp)
  }
  function answer(contact,result){
    if(result.kind==='more'){begin(contact);return}
    focus=0
    if(result.kind==='review'){
      const group=spots[offset+result.index]
      if(group.items.length===1)review(group.items[0],contact,result.index)
      else list(group.items)
      return
    }
    if(result.kind==='none'&&!contact.protect){
      page('repair','No match','Allow one mistimed press and keep the measurements already made.',[
        row('Reuse presses',()=>answer(contact,contact.reconsider())),row('All controls',()=>list(snapshot.rows)),rowHome()
      ])
    }else halt('Nothing selected. Try the list or another pace.')
  }
  const valid=item=>snapshot&&seenWithoutBar(()=>sameDestination(doc,snapshot,item))
  function review(item,contact=null,proposed=null,hint=null){
    if(!valid(item)){halt('The page or control changed. Scan again.');return}
    const rows=[row('Cancel',()=>home()),row('Activate',()=>apply(item))]
    if(contact&&!contact.protect)rows.push(row('Wrong ring',()=>answer(contact,contact.reconsider(proposed))))
    rows.push(row('All controls',()=>list(snapshot.rows)),rowHome(),rowEnd())
    const description=desk?(item.element.id==='save'?'Request a local SVG containing both prints.':'Change this local artwork. You can undo edits.'):
      item.host?'Link to '+item.host+'. Destination and redirects depend on this site.':
      'This site controls the effect. Activation can change or send data.'
    const learning=quick!==null?' Quick choice keeps words from approved actions.':''
    page('review','Activate “'+item.name+'”?',description+' Check the outlined control.'+learning+
      (hint?' Suggestion from earlier choices. '+hint.reason:''),rows,{mark:item})
  }
  function apply(item){
    if(locked||phase!=='review'||item!==active||!alive())return
    locked=true
    try{
      if(!valid(item)){halt('No request. The destination changed.');return}
      phase='submitted';version++
      // No stored action can be replayed by an event triggered by the page.
      snapshot=null;active=null;current=null
      item.element.click()
      if(alive()){
        if(quick!==null)quick=appendQuick(quick,item.name)
        halt('Activation requested. Check the page before trying again.')
      }
    }catch{if(alive())halt('Could not confirm the outcome. Check the page.')}
    finally{locked=false}
  }
  function press(t){
    if(locked||t-last<280||!alive())return
    last=t
    if(phase==='round'){
      if(t-previous>300){halt('Timing interrupted.');return}
      const c=current
      answer(c,c.press(t-stamp))
    }else if(focus<0){started=t;turns=0;focus=0;highlight()}
    else entries[focus].fn()
  }
  function editable(el){
    return el?.isContentEditable||el?.matches?.('input,textarea,select,[role="textbox"],[role="searchbox"],[role="combobox"]')
  }
  function keyboard(e){
    if(!e.isTrusted||!alive()||e.isComposing)return
    if(e.type==='keyup'&&[' ','F13','Enter','1'].includes(e.key))down=false
    if(e.key==='Escape'&&e.type==='keydown'){e.preventDefault();e.stopImmediatePropagation();if(workspace)halt('Paused. Press to resume.');else close();return}
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||![' ','F13','Enter','1'].includes(e.key))return
    if(editable(doc.activeElement)||editable(e.target)){close();return}
    if(e.key==='Enter'&&shadow.activeElement?.matches(':focus-visible'))return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(e.type==='keyup')return
    if(e.repeat||down)return
    down=true
    press(now())
  }
  function frame(){
    if(!alive())return
    const t=now()
    if(phase==='round'){
      if(t-previous>300||t-stamp>current.limit)halt('Timed selection stopped. No request sent.')
      else {previous=t;paint(t)}
    }else if(focus>=0&&t-started>=speed+(focus===0?650:0)){
      started=t;focus=(focus+1)%entries.length
      if(focus===0&&++turns>=3)focus=-1
      highlight()
    }
    raf=win.requestAnimationFrame(frame)
  }
  function changed(){
    // Browser and nested scroll views can deliver no-op geometry events.
    // Check actual coordinates and referenced objects, including nested panes.
    if(closed||!snapshot||phase==='home'||phase==='settings')return
    if(!sameView(doc,snapshot)){
      halt('Window or scroll position changed. Choose again.')
      return
    }
    const unchanged=seenWithoutBar(()=>{
      const relevant=active?[active]:snapshot.rows
      return relevant.every(row=>inspectElement(row.element,doc)?.signature===row.signature)
    })
    if(!unchanged)halt('A control moved, changed or was covered. Choose again.')
  }
  listen(win,'keydown',keyboard)
  listen(win,'keyup',keyboard)
  listen(win,'blur',e=>{
    // Removing a focused tile also emits a captured blur. Only losing
    // the browser window itself is a signal to discard the snapshot.
    if(e.target!==win)return
    down=false
    halt('Page paused. No selection has been retained.')
  })
  listen(doc,'visibilitychange',()=>{if(doc.hidden){down=false;halt('Page paused. Press to start over.')}})
  listen(win,'resize',changed)
  listen(win,'scroll',e=>{if(e.target!==root&&e.target!==bar)changed()})
  listen(win,'pagehide',close)
  if(desk){
    // A first-party demo lets a direct visitor test the exact same review
    // and teaching flow. Never intercept clicks on extension host sites.
    listen(win,'click',event=>{
      if(!event.isTrusted||locked||!alive()||event.composedPath().includes(root))return
      const button=event.target?.closest?.('button')
      if(!button||button.hasAttribute('data-one-button-skip'))return
      event.preventDefault();event.stopImmediatePropagation()
      focus=-1
      snapshot=seenWithoutBar(()=>capturePage(doc))
      const item=snapshot.rows.find(r=>r.element===button)
      if(!item){halt('Choose a visible control.');return}
      review(item)
    })
  }else listen(win,'pointerdown',e=>{if(e.isTrusted&&!e.composedPath().includes(root))close()})
  home()
  raf=win.requestAnimationFrame(frame)
  return close
}

return {connect}
})()

const key=Symbol.for('one-button.page.v1')
if(typeof window[key]==='function'){window[key]();return}
const script=document.currentScript
const link=script?.hasAttribute('data-ob-desk')?document.getElementById('reconnect'):null
const release=()=>{delete window[key];if(link){link.hidden=false;link.focus({preventScroll:true})}}
const hook=()=>{const drop=OB.overlay.connect(document,{"version":1,"spacing":440,"tolerance":160,"lead":1200,"tail":2400,"codes":[[0,7,0,7,0,0,0,0],[1,6,0,7,2,0,0,2],[2,5,0,7,0,0,2,1],[3,4,0,7,0,2,0,1],[4,3,0,7,2,0,0,0],[5,2,0,7,0,0,0,2],[6,1,0,7,0,2,1,0],[7,0,0,7,1,0,3,0],[0,7,1,6,0,2,2,0],[1,6,1,6,0,0,4,0],[2,5,1,6,2,2,0,0],[3,4,1,6,0,0,0,5],[4,3,1,6,0,1,3,0],[5,2,1,6,0,4,0,0],[6,1,1,6,4,0,0,0],[7,0,1,6,0,2,0,1],[0,7,2,5,2,0,0,0],[1,6,2,5,0,0,0,2],[2,5,2,5,1,0,2,0],[3,4,2,5,1,3,0,0],[4,3,2,5,0,0,0,7],[5,2,2,5,0,0,4,0],[6,1,2,5,0,0,2,3],[7,0,2,5,2,0,0,3],[0,7,3,4,0,2,0,2],[1,6,3,4,0,4,0,0],[2,5,3,4,4,0,0,0],[3,4,3,4,0,1,0,4],[4,3,3,4,0,1,2,1],[5,2,3,4,2,1,0,1],[6,1,3,4,0,3,3,0],[7,0,3,4,0,0,0,1],[0,7,4,3,0,0,3,0],[1,6,4,3,2,1,1,0],[2,5,4,3,0,0,0,2],[3,4,4,3,1,0,2,0],[4,3,4,3,2,0,0,3],[5,2,4,3,0,2,1,0],[6,1,4,3,0,0,0,4],[7,0,4,3,1,3,0,0],[0,7,5,2,0,2,0,0],[1,6,5,2,0,0,3,3],[2,5,5,2,2,1,0,1],[3,4,5,2,0,2,3,0],[4,3,5,2,0,2,0,3],[5,2,5,2,3,0,1,0],[6,1,5,2,1,0,3,0],[7,0,5,2,0,0,0,6],[0,7,6,1,1,0,2,0],[1,6,6,1,3,0,0,0],[2,5,6,1,0,0,0,4],[3,4,6,1,0,4,0,0],[4,3,6,1,0,0,5,0],[5,2,6,1,0,0,3,3],[6,1,6,1,0,1,0,1],[7,0,6,1,2,2,0,0],[0,7,7,0,2,0,0,2],[1,6,7,0,0,2,0,0],[2,5,7,0,3,0,2,0],[3,4,7,0,0,1,4,0],[4,3,7,0,0,0,1,2],[5,2,7,0,2,1,1,0],[6,1,7,0,0,4,1,0],[7,0,7,0,0,0,0,4]]},":host{all:initial!important;position:fixed!important;display:block!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;visibility:visible!important;opacity:1!important;color-scheme:dark!important}\n*{box-sizing:border-box;font:500 16px/1.35 -apple-system,BlinkMacSystemFont,\"Segoe UI\",sans-serif}\ncanvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}\naside{position:absolute;pointer-events:auto;bottom:12px;left:50%;transform:translateX(-50%);width:min(1160px,calc(100% - 24px));max-height:calc(100% - 24px);overflow:auto;border:2px solid #868686;color:white;background:#101010;border-radius:18px;padding:14px 16px}\naside.top{bottom:auto;top:12px}\n[hidden]{display:none!important}\nheader{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}\nstrong{font-size:18px;font-weight:650;overflow-wrap:anywhere}\nspan{color:#ffcd8f;font-size:14px;text-align:right}\np{margin:0 0 12px;color:#ddd;font-size:15px;overflow-wrap:anywhere}\nsection{display:grid;gap:6px;grid-template-columns:repeat(var(--n),minmax(0,1fr))}\nbutton{display:block;background:#292929;color:white;text-align:center;padding:10px 8px;min-height:50px;font-size:15px;font-weight:600;border-radius:10px;border:1px solid #505050;cursor:pointer;touch-action:manipulation;overflow-wrap:anywhere}\nbutton small{display:block;font-size:13px;line-height:1.25;font-weight:450;opacity:.88;margin-top:3px;overflow-wrap:anywhere}\nbutton:hover{background:#3c3c3c}\nbutton[aria-current=true]{background:white;color:black;box-shadow:inset 0 0 0 3px #ffbd70}\nbutton:focus-visible{outline:3px solid #ffbd70;outline-offset:1px}\n@media(max-width:1140px){aside{max-height:min(calc(100% - 24px),58svh)}}\n@media(max-width:860px){section{grid-template-columns:repeat(min(3,var(--n)),minmax(0,1fr))}button{min-height:44px}}\n@media(max-width:520px){section{grid-template-columns:repeat(2,minmax(0,1fr))}aside{padding:12px}*{font-size:14px}header{flex-wrap:wrap}}\n",release,script)
if(drop)window[key]=drop}
if(link)link.onclick=e=>{if(e.isTrusted&&!window[key]){link.hidden=true;hook()}}
hook()
})()
