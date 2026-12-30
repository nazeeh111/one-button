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
    const allowed=!!ch&&validText(ch,1,true)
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

OB["session"]=(()=>{
// Shared interaction engine. Both hosts present the same visible options.
// There is no clipboard, filesystem, application or network interface here.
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
const row=(id,title,detail,act,extra={})=>({id,title,detail,act,...extra})
const back=(act,label='Back')=>row('back',label,'',act)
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
class Session{
  constructor(text,{step=1600,mode='time',library=[],exports=true}={}){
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
    this.pending=null
    this.serial=0
    this.items=[]
    this.prompt=null
    this.toast=''
    this.start()
  }
  get current(){return this.lines[this.index]}
  get parts(){return this.atoms.map(a=>guessFor(this.current,a)).join('')}
  get state(){
    const {prompt,serial,items,pending}=this
    return {serial,...prompt,items:items.map(({id,title,detail,glimpse,draft})=>({id,title,detail,...(glimpse!==undefined?{glimpse}:{}),...(draft!==undefined?{draft}:{})})),
      effect:pending?.effect??null}
  }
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
    insist(effects.includes(effect.kind)&&!this.pending,'Unknown host request.')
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
const {Session,collection,loadCollection,demonstrations}=OB["session"]
const {describeAtom}=OB["rewrite"]
function createReader(){
  let session=null
  return raw=>{
    try{
      if(typeof raw!=='string'||raw.length>122880)throw Error('Bad packet')
      const m=JSON.parse(raw)
      if(m.op==='clear'){session=null;return '{"ok":true}'}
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
      if(m.op==='open'){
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
