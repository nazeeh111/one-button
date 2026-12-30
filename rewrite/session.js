// Shared interaction engine. Both hosts present the same visible options.
// There is no clipboard, filesystem, application or network interface here.
import {nextProbe} from '../protocol/probes.js'
import {spellText} from '../protocol/spelling.js'
import {Rewrite,readable,forms,separators,limits,range,parseSelection,recipe,demonstrate,separator,validRecipe,meaning,shape,describeAtom,evaluate,resolve,literals,insist,spaceSize} from '../protocol/rewrite.js'

const effects=['close','review','remember','forget','export']
const styles={raw:'As written',upper:'UPPER CASE',lower:'lower case',initial:'Initial',number:'No leading zeroes'}
export const demonstrations=[
  {name:'Production credits',text:'Mina Park / 007\nTheo Lane / 011\nJune Ana Reed / 042\nAri Dawn Lake / 052'},
  {name:'Scene list',text:'River Mist / 02\nWinter Sun / 14\nThe High Tide / 03\nFalling Star / 21'},
  {name:'Code labels',text:'Render Light 1\nRebuild Shader Cache 7\nDraw Moving Line 22\nSet Focus 3'},
  {name:'A missing field',text:'Sol Vale / 08\nElle Nord\nJean Rose / 06\nLane / 12'},
  {name:'Different scripts',text:'Leila Noor / 11\n一樹 森 / 12\nMariam صافي / 13\nSofía Sol / 14'}
]
export const captureFormat='one-button.rewrites/1'
export function visibleLine(line){
  if(line.status==='missing'||line.status==='kept')return line.before
  if(line.status==='open')return line.parts.map(v=>v===null?'∅':v===undefined?'…':v).join('')
  return line.after
}
export function collection(values){
  insist(Array.isArray(values)&&values.length<=12&&range(values.length).every(i=>validRecipe(values[i])),'Unknown saved rewrite.')
  return JSON.stringify({format:captureFormat,recipes:values.map(r=>recipe(r.atoms))})
}
export function loadCollection(raw){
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
export class Session{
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
