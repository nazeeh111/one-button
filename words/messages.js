import {writeGroups} from './group-entry.js'
import {ChoiceMenu,row,back} from '../protocol/choice.js'
import {wordLimits,plainWords,WordDraft,startFamily,checkFamily,partition,inspectLink,slotName,wordNumber,forgetExample,messages,readMessages} from '../protocol/utterance.js'
import {range,insist} from '../protocol/rewrite.js'
import {spellText} from '../protocol/spelling.js'
import {paths,pairChoices,toggle} from './scope.js'

export const sampleWords='Paint blue beside blue. Leave blue alone.'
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
export class WordSession extends ChoiceMenu{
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
