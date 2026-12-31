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
        ()=>this.list(title,note,subset,again,options)))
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
  constructor({source='',library=[],limit=512,destination='',voice=false,portable=false,temporary=true,protected:locked=false,initial=null,repairs=true}={}){
    super(actions)
    insist(Number.isInteger(limit)&&limit>=1&&limit<=wordLimits.size,'Check the message limit.')
    this.limit=limit
    this.repairs=repairs
    this.individual=false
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
      examples:d?.family.rows.length??0,history:d?.past.length??0}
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
      this.library.length&&row('saved','My messages',this.library.length+' patterns',()=>this.savedList()),
      row('new','New message','Spell a line',()=>this.spell('New message','',s=>this.begin(s),again,false)),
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
      row('links','Inspect word links','Where examples differ',()=>this.links(again)),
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
        row('confirm',existing?'Teach this example':'Save these words','Full wording',save)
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
      if(m.op==='words'){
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
