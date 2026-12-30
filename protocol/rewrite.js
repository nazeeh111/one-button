// Teach a rewrite by choosing fields in one example. The saved operation
// remembers only structural alternatives and explicit fixed punctuation.
// It is never a text snapshot, an application binding or write authority.
export const forms=Object.freeze(['raw','upper','lower','initial','number'])
export const separators=Object.freeze({space:' ',comma:', ',dash:' — ',dot:'.',slash:' / ',under:'_',hyphen:'-',colon:': ',
  bar:' | ',open:'(',close:')',bracket:'[',end:']',hash:'#',tab:'\t',quote:'"',plus:' + ',arrow:' → '})
export const edges=',.;:/|_-#()[]{}=+~\\—–'
export const rewriteFormat='one-button.rewrite/1'
export const limits=Object.freeze({lines:64,units:4096,line:256,token:64,fields:32,atoms:16,candidates:6})
export function insist(value,why){if(!value)throw Error(why)}
export const range=n=>Array.from({length:n},(_,j)=>j)
const number=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<max
const record=(r,keys)=>!!r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).length===keys.length&&keys.every(k=>Object.hasOwn(r,k))
export function readable(s){
  return typeof s==='string'&&s.length>0&&s.length<=limits.units&&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069\ud800-\udfff]/u.test(s)
}
export function parseLine(value){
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
export function parseSelection(source){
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
export function selector(id){
  if(typeof id!=='string'||id.length<2)return false
  if(id[0]==='<'||id[0]==='>')return id.length===2&&edges.includes(id[1])
  return /^[FEWwNn](0|[1-9]|[12][0-9]|3[01])$/.test(id)
}
export function meaning(id){
  insist(selector(id),'Unknown selector.')
  const k=id[0]
  if(k==='>'||k==='<')return (k==='>'?'After ':'Before ')+id[1]
  const label=k==='F'||k==='E'?'Field':k==='W'||k==='w'?'Word':'Number'
  return label+' '+(+id.slice(1)+1)+(['E','w','n'].includes(k)?' from end':' from start')
}
export function validSlot(s){
  return (record(s,['form','via'])||record(s,['form','via','backup'])&&forms.includes(s.form)&&selector(s.backup))&&Array.isArray(s.via)&&
    (forms.includes(s.form)?s.via.length>0&&s.via.length<=limits.candidates&&
      new Set(s.via).size===s.via.length&&range(s.via.length).every(i=>selector(s.via[i])):
      typeof s.form==='string'&&Object.hasOwn(separators,s.form)&&s.via.length===0)
}
export function validRecipe(r){
  return record(r,['format','atoms'])&&r.format===rewriteFormat&&
    Array.isArray(r.atoms)&&r.atoms.length>=1&&r.atoms.length<=limits.atoms&&range(r.atoms.length).every(i=>validSlot(r.atoms[i]))&&
    r.atoms.some(s=>s.via.length>0)
}
export function recipe(atoms){
  insist(validRecipe({format:rewriteFormat,atoms}),'Invalid rewrite. Choose at least one field and up to 16 parts.')
  return Object.freeze({format:rewriteFormat,atoms:Object.freeze(atoms.map(a=>Object.freeze({form:a.form,via:Object.freeze([...a.via]),...(a.backup?{backup:a.backup}:{})})))})
}
export function loadRecipe(raw){
  insist(typeof raw==='string'&&raw.length<=16384,'Choose a small rewrite JSON file.')
  const data=JSON.parse(raw)
  insist(validRecipe(data),'Unsupported rewrite data.')
  return recipe(data.atoms)
}
export function shape(value,form){
  if(form==='raw')return value
  if(form==='upper')return value.replace(/[a-z]/g,c=>c.toUpperCase())
  if(form==='lower')return value.replace(/[A-Z]/g,c=>c.toLowerCase())
  if(form==='number')return /^[0-9]+$/.test(value)?value.replace(/^0+(?=[0-9])/,''):null
  if(form==='initial')return /^[A-Za-z][\x20-\x7e]*$/.test(value)?value[0].toUpperCase():null
  return null
}
export function demonstrate(row,index,form='raw'){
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
export function separator(form){
  insist(typeof form==='string'&&Object.hasOwn(separators,form),'Choose a supported separator.')
  return {form,via:[]}
}
export function resolve(row,id,form){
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
export function outputAt(row,id,atom){
  const v=resolve(row,id,atom.form)
  return v===null&&atom.backup?resolve(row,atom.backup,atom.form):v
}
export function evaluate(row,atom){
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
export function opportunity(i,step=1600){
  return i===0?(step+650)/2:(i+.5)*step+650
}
// Solve the full remaining finite question game for one independently
// variable field. Partition by rendered output, including a missing field.
// An answer may leave several interpretations alive on future documents.
export function decision(atom,rows,indices,mode='time',step=1600){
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
export function spaceSize(r){
  insist(validRecipe(r),'Invalid rewrite.')
  return r.atoms.reduce((n,atom)=>n*Math.max(1,atom.via.length),1)
}
export function describeAtom(atom){
  if(!atom.via.length)return atom.form
  return atom.form+' · '+atom.via.map(meaning).join(' or ')+(atom.backup?' · If missing, '+meaning(atom.backup):'')
}
export function literals(s){
  return s===null?'No match':s.replaceAll('\t','⇥').replaceAll(' ','·')
}
export class Rewrite{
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
