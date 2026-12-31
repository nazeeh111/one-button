import {Navigation,item,goBack} from '../workshop/navigation.js'
import {preferenceLabel} from '../src/scan.js'
import {PassageSession} from '../words/passage.js'
import {useMessages,receivedFamily} from '../words/host.js'
import {Session,demonstrations} from './session.js'
import {parseSelection,loadRecipe,describeAtom,limits,insist} from '../protocol/rewrite.js'

function short(s){return [...s].length<=26?s:[...s].slice(0,25).join('')+'…'}
const steps=[800,1100,1600,2200,3000,4500,6500,9000,12000]
export function linesOf(text){
  const lines=[],tokens=text.split(/(\r\n|\n|\r)/)
  for(let i=0;i<tokens.length;i+=2){
    if(!tokens[i]&&i+1===tokens.length)break
    lines.push({value:tokens[i],ending:tokens[i+1]||''})
  }
  return lines
}
function join(lines){return lines.map(l=>l.value+l.ending).join('')}
function table(text,after=text){
  const to=linesOf(after)
  return linesOf(text).map((l,i)=>({before:l.value,after:to[i]?.value??''}))
}
const clock=ms=>ms/1000+' s'
const homeDemo=demonstrations[0]
const homeCredit='Park, M. — 007'

// The ordinary browser application has one in-memory text pad. A session
// proposes actions. Only a separate, visible review can change the pad,
// write a library entry or download anything.
export class Station extends Navigation{
  constructor(archive,io){
    super(archive,null,io)
    this.session=null
  }
  get pad(){return this.archive}
  get shelf(){return this.pad.shelf}
  get text(){return this.pad.current.text}
  home(message=''){
    this.session=null
    this.pad.gate.close()
    this.toast=message||this.toast
    const library=this.shelf.recipes.length
    const first=this.text===homeDemo.text
    const undo=back=>{
      if(this.pad.move(back))this.home(back?'Restored the previous text.':'Reapplied the change.')
    }
    const preview=first?{before:homeDemo.text.split('\n')[0],after:homeCredit,label:'Example'}:null
    this.show(first?'Teach by example':'Your text',
      first?'Try a credit style, then decide what to do with an extra name.':'Choose one line as an example. Change the order, formatting or meaning of each part.',[
      first&&item('credits','Try the credits',homeCredit,()=>this.begin('credits')),
      item('words','My words','Speak, revise or save messages',()=>this.words()),
      library&&item('library','Use a saved rewrite',library+' available',()=>this.begin('library')),
      item('teach','Teach a rewrite','Choose the fields yourself',()=>this.begin()),
      this.pad.past.length&&item('undo','Undo','Restore previous text',()=>undo(true)),
      this.pad.future.length&&item('redo','Redo','Reapply the change',()=>undo(false)),
      item('examples','Another example','Scenes, code, missing fields',()=>this.samples()),
      item('write','Write & edit','Spell a line with one switch',()=>this.writing()),
      item('output','Keep or clear text','Download, read or clear',()=>this.outputs()),
      item('access','Access settings',clock(this.prefs.step)+' per choice',()=>this.access(()=>this.home())),
      item('rest','Pause','Resume when ready',()=>this.io.pause?.())
    ],{home:true,preview})
  }
  words(initial=null){
    const pad=this.pad,first=pad.current
    const close=()=>this.home()
    return useMessages(this,{source:this.text,destination:'this text pad',store:pad.shelf.store,initial,close,apply:(text,version,back)=>{
      if(version!==pad.version||first!==pad.current)return this.home('This pad changed. No message applied.')
      if(text===first.text)return this.home('The wording is already on the pad.')
      return this.confirm('Replace the pad?','This changes only your text here. Undo is available.','Replace pad',()=>{
        if(pad.version!==version||pad.current!==first)return this.home('The source changed.')
        pad.set({name:'My message',text})
        this.home('Wording on the pad. Undo is available.')
      },back,{preview:{before:short(first.text),after:short(text),label:'On this pad'},incoming:text})
    }})
  }
  repair(){
    const text=this.pad.gate.read()
    try{
      this.session=new PassageSession(text)
      return this.present(this.session.state)
    }catch{
      this.pad.gate.close()
      this.session=null
      return this.show('Choose some text','Choose a word or a line to edit. Tabs and line endings are preserved.',[goBack(()=>this.writing())])
    }
  }
  begin(kind=''){
    const text=this.pad.gate.read()
    try{
      const s=this.session=new Session(text,{step:this.prefs.step,library:this.shelf.recipes})
      let frame=s.state
      const actions=kind==='credits'?['sample','credit','test']:kind==='library'?['library']:[]
      for(const key of actions)frame=s.choose(key,frame.serial)
      return this.present(frame)
    }catch(e){
      this.pad.gate.close()
      this.session=null
      return this.show('Check this text',e.message,[
        item('edit','Edit text','Shorten a line or change the example',()=>this.writing()),
        item('read','Read in parts','Check the current text',()=>this.read(this.text,'Current text',()=>this.home())),
        goBack(()=>this.home())
      ])
    }
  }
  present(frame){
    const s=this.session
    const rows=s.lesson?.preview().report.map(r=>({before:r.before,after:r.after,status:r.status,override:r.override,parts:r.parts}))
    const view=frame.words&&!frame.effect?{message:frame,writing:frame.proposed,review:frame.review,temporary:true,section:true}:
      {frame,table:frame.table||rows,review:frame.review}
    if(frame.words&&frame.effect?.kind==='review')view.table=table(this.text,frame.effect.after)
    const call=fn=>{try{return this.present(fn())}catch(e){this.home('The choices changed. No further request sent.')}}
    if(!frame.effect){
      return this.show(frame.title,frame.note,frame.items.map((v,i)=>item(v.id,v.title,v.detail,()=>call(()=>s.choose(v.id,frame.serial)),{glimpse:v.glimpse,draft:v.draft,forecast:s.predictions?.[i]?.report})),view)
    }
    const fx=frame.effect
    const done=ok=>call(()=>s.resume(frame.serial,ok))
    const cancel=()=>done(false)
    if(fx.kind==='close')return this.home()
    if(fx.kind==='review'){
      const gate=this.pad.gate
      const review=gate.prepare(fx.after)
      const cancelReview=()=>{gate.cancel();cancel()}
      const commit=()=>{
        const receipt=gate.approve(review)
        return this.home(receipt==='confirmed'?fx.changed+' lines changed. Undo is available.':
          receipt==='refused'?'The original changed. Nothing was sent.':'The result is uncertain. Check it before continuing.')
      }
      const back=()=>this.show('Replace this text?',fx.changed+' lines change. '+(fx.missing?fx.missing+' missing a field stay as they are. ':'')+'Only this pad changes. Undo is available.',[
        item('cancel','Cancel','Keep working on the draft',cancelReview),
        item('replace','Replace text','In this pad only',commit),
        item('before','Read original','Exact lines and spaces',()=>this.read(review.before,'Original',back)),
        item('after','Read replacement','Exact lines and spaces',()=>this.read(review.after,'Replacement',back))
      ],{...view,review:true,approval:true})
      return back()
    }
    if(fx.kind==='export'){
      return this.confirm('Download this technique?','The file includes structural rules and punctuation. It leaves out your words and one-off corrections.','Download JSON',()=>{
        this.io.save(JSON.stringify(fx.recipe,null,2)+'\n','One-Button-Rewrite.json','application/json')
        done(true)
      },cancel,view)
    }
    if(fx.kind==='remember'||fx.kind==='forget'){
      if(this.shelf.protected)return this.show('Library protected','The saved data could not be verified. It will be left alone.',[goBack(cancel)],view)
      const remove=fx.kind==='forget'
      const where=this.shelf.store?'on this browser':'in this tab until it closes'
      return this.confirm(remove?'Forget rewrite '+fx.number+'?':'Remember this rewrite?',
        remove?'Remove this saved version. This cannot be undone.':fx.parts+' parts, '+fx.remaining+' possible meanings. Keep the rules '+where+'. No text or one-off exceptions.',
        remove?'Forget':'Save rewrite',()=>{
          try{this.shelf.update(fx.library)}
          catch(e){return this.show('Save not confirmed',e.message,[goBack(cancel)],view)}
          done(true)
        },cancel,view)
    }
    return this.home('Unknown request. Text kept.')
  }
  read(text,title,back){
    const encoded=text.replaceAll(' ','␣').replaceAll('\r','␍').replaceAll('\n','␊').replaceAll('\t','⇥')
    const chunks=[...encoded],count=Math.max(1,Math.ceil(chunks.length/24))
    const open=i=>{
      const passage=chunks.slice(i*24,24*(i+1)).join('')||'〔Empty〕'
      this.show(title,(i+1)+' of '+count+' · ␣ is a space, ⇥ a tab, ␍ and ␊ mark line endings.',[
        i+1<count&&item('next','Next part','',()=>open(i+1)),
        i&&item('previous','Previous part','',()=>open(i-1)),
        goBack(back,'Close text')
      ],{passage})
    }
    open(0)
  }
  samples(){
    this.show('Try another set','Each one opens on this pad. Undo brings your previous text back.',[
      ...demonstrations.map((d,i)=>item('demo'+i,d.name,short(d.text.split('\n')[0]),()=>{this.pad.load(d);this.home()},{sample:d})),
      goBack(()=>this.home())
    ])
  }
  writing(){
    const again=()=>this.writing()
    const rows=linesOf(this.text)
    const save=lines=>{
      const text=join(lines)
      if(!text.trim())return this.show('No text yet','Keep a word or use Clear text to start over.',[goBack(again)])
      this.pad.set({name:'My text',text});this.home('Kept in this tab. Undo is available.')
    }
    const line=(i,back)=>{
      const position=rows[i],text=position.value
      const edit=value=>{const next=linesOf(this.text);next[i].value=value;save(next)}
      const remove=()=>{const next=linesOf(this.text);next.splice(i,1);save(next)}
      const shift=k=>{
        const next=linesOf(this.text)
        next[i].value=next[k].value;next[k].value=text
        save(next)
      }
      this.show('Line '+(i+1),'Choose a change or read the full line.',[
        item('spell','Edit this line','Erase or add characters',()=>this.spell('Edit line',text,limits.line,edit,()=>line(i,back),true)),
        item('replace','Write it again','Start with an empty line',()=>this.spell('Replace line','',limits.line,edit,()=>line(i,back))),
        item('read','Read this line','',()=>this.read(text,'Line '+(i+1),()=>line(i,back))),
        i&&item('up','Move up','',()=>shift(i-1)),
        i+1<rows.length&&item('down','Move down','',()=>shift(i+1)),
        rows.length>1&&item('remove','Remove line','Undo available',remove),goBack(back)
      ],{line:i})
    }
    const list=()=>this.list('Choose a line','Select an existing line.',rows.map((r,i)=>item('line'+i,(i+1)+' · '+(short(r.value)||'Empty'),'',()=>line(i,list),{line:i})),again)
    this.show('Write & edit','Choose letters, numbers and symbols or enter a Unicode character by code point.',[
      item('repair','Fix selected wording','Change words without losing other lines',()=>this.repair()),
      item('new','Start new text','Spell the first line',()=>this.spell('First line','',limits.line,s=>save([{value:s,ending:''}]),again)),
      rows.length<limits.lines&&item('add','Add a line','Keep existing lines',()=>this.spell('Next line','',limits.line,value=>{
        const next=linesOf(this.text)
        if(next.length&&!next.at(-1).ending)next.at(-1).ending='\n'
        next.push({value,ending:''});save(next)
      },again)),
      rows.length&&item('line','Edit a line','Spell, move or remove it',list),
      goBack(()=>this.home())
    ])
  }
  outputs(){
    const back=()=>this.outputs()
    this.show('Keep or clear text','This text and Undo history are in memory. Only saved techniques can stay after you close the tab.',[
      item('read','Read the text','Exact lines and spaces',()=>this.read(this.text,'Current text',back)),
      item('download','Download text','A local plain-text file',()=>this.confirm('Download this text?','The file contains your exact words. Other people with access to the file can read them.','Download text',()=>{
        this.io.save(this.text,'One-Button-Text.txt','text/plain')
        this.home('Download requested.')
      },back)),
      item('clear','Clear private text','Also clear Undo and Redo',()=>this.confirm('Clear this pad?','Forget all text and undo history in this tab and reopen the example. Your saved techniques stay.','Clear text',()=>{
        this.pad.clear(homeDemo);this.home('Reopened the example.')
      },back)),goBack(()=>this.home())
    ])
  }
  receive(raw,asRecipe=false){
    insist(this.page?.view.home,'Finish or leave this draft first.')
    const exit=()=>this.home()
    if(asRecipe){
      let value
      const personal=receivedFamily(raw)
      if(personal)return this.confirm('Open a personal pattern?',personal.rows.length+' examples. The full wording will be visible. Nothing is saved automatically.','Inspect pattern',()=>this.words(personal),exit)
      try{value=loadRecipe(raw)}catch{throw Error('Choose a One Button rewrite or personal pattern.')}
      const parts=value.atoms.map((a,i)=>item('part'+i,'Part '+(i+1),short(describeAtom(a)),()=>this.read(describeAtom(a),'Part '+(i+1),inspect)))
      const inspect=()=>this.list('Inspect technique','Read any part.',parts,open)
      const open=()=>this.show('Use this technique?',parts.length+' parts. It can only propose changes on this pad.',[
        item('cancel','Cancel','Use current text',exit),
        item('inspect','Read the rules','Choose a part',inspect),
        item('try','Try on this pad','No new library entry',()=>{
          const text=this.pad.gate.read()
          const s=this.session=new Session(text,{step:this.prefs.step,library:this.shelf.recipes})
          s.begin(value)
          this.present(s.state)
        })
      ],{review:true})
      return open()
    }
    parseSelection(raw)
    return this.confirm('Open this text?',linesOf(raw).length+' lines. Only this tab changes. Undo is available.','Use these lines',()=>{
      this.pad.load({name:'My text',text:raw});this.home()
    },exit,{incoming:raw,table:table(raw)})
  }
  access(back){
    const again=()=>this.access(back)
    const change=(key,value)=>{this.state.preferences={...this.prefs,[key]:value};this.io.retime?.();again()}
    const set=(key,label,values)=>item(key,label,preferenceLabel(key,this.prefs[key]),()=>this.list(label,'Changes apply to this tab.',values.map(v=>item('v'+v,preferenceLabel(key,v),this.prefs[key]===v?'Current':'',()=>change(key,v))),again))
    this.show('Access settings','Two quiet rounds offer a slower way back. Waiting never makes a choice.',[
      set('step','Time per choice',steps),
      set('boundary','Check a late press',[0,180,220,380]),
      set('guard','Ignore bounce',[150,280,420,600]),
      set('cycles','Rounds before rest',[1,2,3,4]),
      item('large','Larger labels',this.prefs.large?'On':'Off',()=>change('large',!this.prefs.large)),
      this.io.speech?.()&&item('speech','Read choices aloud',this.prefs.read?'On':'Local voice',()=>this.prefs.read?change('read',false):this.confirm('Speak your choices?','Text from this pad can be heard by people nearby. A local voice will read each choice.','Use local voice',()=>change('read',true),again)),
      item('click','Click anywhere',this.prefs.click?'On · turn off':'For a mouse switch',()=>this.prefs.click?change('click',false):this.confirm('Use every click?','A click anywhere will press the switch. To turn this off, scan to Access settings.','Use every click',()=>change('click',true),again)),
      goBack(back,'Done')
    ])
  }
}
