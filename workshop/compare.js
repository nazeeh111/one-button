import {Scenes} from './scenes.js'
import {item,goBack} from './navigation.js'
import {validText} from './project.js'
import {align,readWording,Wording,verifyWording,exampleWording} from '../protocol/wording.js'

const abbreviated=(text,n=38)=>[...text].length>n?[...text].slice(0,n-1).join('')+'…':text
export const exactWords=text=>text?text.replaceAll('\n','↵').replaceAll('\t','⇥').replace(/^ +| +$/g,v=>'·'.repeat(v.length)):'∅'
const labelFor=(line,bit)=>line.ordinal+' '+(bit==='0'?'A':'B')
const readable=(line,bit)=>line.ordinal+', '+(bit==='0'?'original, ':'revision, ')+
  ((bit==='0'?line.original:line.alternative)||'leave empty')
const peek=(r,plan,token)=>({
  draftRows:plan.lines,wordBits:token,
  spoken:[...token].map((v,i)=>readable(plan.lines[i],v)).join('. '),
  partial:r.preview
})
function slices(text){
  let cut=[],line='',n=0
  for(const c of text){
    line+=c
    if(c==='\n')n++
    if(n===3||[...line].length===96){cut.push(line);line='';n=0}
  }
  if(line||!cut.length)cut.push(line)
  return cut
}
export class Compare extends Scenes{
  wording(){
    const back=()=>this.wording()
    const first=this.scene?.caption||''
    const begin=original=>this.spell('Second draft','',160,alternative=>this.wordStart(align(original,alternative),back),back,true)
    const options=first?this.work.scenes.flatMap((s,i)=>i===this.index||s.caption===first?[]:[
      item('alt'+i,(i+1)+' · '+s.name,s.caption||'Empty caption',()=>this.wordStart(align(first,s.caption),back))
    ]):[]
    this.show('Two drafts','Keep your words, choose suggested changes or write something neither draft contained.',[
      item('sample','Try an example','A message about a walk',()=>this.wordStart(exampleWording(),back)),
      item('write','Write two drafts','Use the switch alphabet',()=>this.spell('First draft','',160,begin,back,true)),
      first&&item('revise','Revise this caption',abbreviated(first),()=>begin(first)),
      options.length&&item('other','Compare two captions','Choose another scene',()=>this.list('Use as the second draft','The other scene stays unchanged.',options,back)),
      item('file','Open two drafts','Local wording JSON',()=>this.effect('open',null,text=>text?this.wordStart(readWording(JSON.parse(text)),back):back())),
      goBack(()=>this.home())
    ],{writing:first||'Which words would you keep?'})
  }
  wordStart(request,leave=()=>this.wording()){
    const review=new Wording(request,this.prefs)
    const again=()=>this.wordStart(request,leave)
    const read=(single=false)=>this.wordMenu(new Wording(request,{...this.prefs,single,fixed:!this.prefs.assist}),again)
    const full=value=>{
      const r=new Wording(request,this.prefs)
      if(!r.done)r.allRemaining(value,r.generation)
      this.wordReview(r,again)
    }
    const inspect=(text,title)=>this.wordRead(text,title,again)
    const intro=review.open.length+' differences. Only you can choose to copy, present or apply the result.'
    const view={texts:[review.before,review.after]}
    this.show('Which wording?',intro,[
      !review.done&&this.prefs.assist&&item('group','Choose in groups','Up to four differences at once',()=>read(false)),
      !review.done&&item('single','One at a time',this.prefs.assist?'One difference per choice':'Suggestions off. A comes first.',()=>read(true)),
      item('original','Keep all of A','Review the original',()=>full('0')),
      !review.done&&item('edited','Take all of B','Review the proposal',()=>full('1')),
      item('a','Read A in full','Original draft',()=>inspect(review.before,'Original draft')),
      item('b','Read B in full','Proposed revision',()=>inspect(review.after,'Proposed revision')),
      goBack(leave)
    ],view)
  }
  wordRead(text,title,back,at=0){
    const pages=slices(text)
    this.show(title,'Page '+(at+1)+' of '+pages.length,[
      at+1<pages.length&&item('next','Continue reading','',()=>this.wordRead(text,title,back,at+1)),
      at>0&&item('previous','Previous page','',()=>this.wordRead(text,title,back,at-1)),
      goBack(back,'Close text')
    ],{writing:pages[at]||'〔Empty〕'})
  }
  wordMenu(r,leave){
    const again=()=>this.wordMenu(r,leave)
    if(r.done)return this.wordReview(r,leave)
    const plan=r.choices(),g=plan.generation
    const select=leaf=>{r.choose(leaf.bits,g);again()}
    const view={draftRows:plan.lines,partial:r.preview}
    const choices=plan.leaves.map(leaf=>{
      const label=[...leaf.bits].map((v,i)=>labelFor(plan.lines[i],v)).join('  ·  ')
      const detail=[...leaf.bits].map((v,i)=>exactWords(v==='0'?plan.lines[i].original:plan.lines[i].alternative)).join('   ·   ')
      return item('words'+leaf.bits,label,detail,()=>select(leaf),peek(r,plan,leaf.bits))
    })
    const current=plan.lines[0]
    const write=()=>this.spell('Replace difference '+current.ordinal,'',160,text=>{
      r.write(text,g)
      again()
    },again,true)
    const more=()=>this.show('Your draft','Dots at the ends stand for spaces. An empty set symbol means leave the spot empty.',[
      item('read','Read decisions so far','An ellipsis marks each gap',()=>this.wordRead(r.preview,'Work in progress',more)),
      item('a','Original here','Read in full',()=>this.wordRead(current.original,'A · '+current.ordinal,more)),
      item('b','Revision here','Read in full',()=>this.wordRead(current.alternative,'B · '+current.ordinal,more)),
      item('first','Finish with A','Keep your earlier answers',()=>{r.allRemaining('0',g);again()}),
      item('second','Finish with B','Keep your earlier answers',()=>{r.allRemaining('1',g);again()}),
      item('cancel','Discard this draft','Return to the two originals',()=>this.confirm('Discard this draft?',r.used+' answers will be lost.','Discard answers',leave,more,view)),
      goBack(again)
    ],view)
    this.show('Difference '+current.ordinal+' of '+r.open.length,'A keeps the original. B takes the revision. Each choice affects only the numbered words it names.',[
      ...choices,
      item('own','Write my own','Replace difference '+current.ordinal,write),
      r.steps.length&&item('undo','Undo last choice','',()=>{r.undo();again()}),
      item('more','Read, finish or leave','See the whole draft',more)
    ],view)
  }
  wordReview(r,leave){
    const source={format:'one-button.wording/1',pairs:r.pairs}
    const report=r.result()
    const text=verifyWording(source,report,{...r.clock,cost:r.cost,single:r.single,fixed:r.fixed})
    const back=()=>this.wordReview(r,leave)
    const files=()=>this.show('Save these words','Choose exactly what to keep.',[
      item('text','Finished text only','Plain UTF-8 file',()=>this.exportReview('words',text,back)),
      item('record','Choices & both drafts','Private decision record',()=>this.exportReview('reading',report,back)),
      this.io.copyText&&text&&item('copy','Copy exact text','Available to other apps',()=>this.confirm('Copy to the clipboard?',text.length+' UTF-16 units. Other apps may read the clipboard.','Copy words',()=>this.effect('copyText',text,note=>{this.toast=note;back()}),files,{writing:text})),
      goBack(back)
    ],{writing:text||'〔Empty〕'})
    const speak=()=>this.confirm('Speak aloud?','An installed local voice will read the finished draft. A switch press stops speech.','Speak these words',()=>this.effect('say',text,back),back,{writing:text})
    const eligible=!!this.scene&&validText(text,160,true)
    const apply=()=>this.confirm('Replace this caption?',this.scene.name+' · Undo is available during this session.','Use my words',()=>{
      this.updateScene(c=>{c.caption=text},()=>this.home(),'Caption updated.')
    },back,{writing:text||'〔Empty〕'})
    this.show('Your words',[...text].length+' characters. Your original work is unchanged.',[
      item('read','Read the whole result','',()=>this.wordRead(text,'Your words',back)),
      eligible&&item('apply','Use as a caption',this.scene.name,apply),
      text&&this.io.say&&item('voice','Speak these words','Local voice only',speak),
      item('save','Save or copy','Choose what to share',files),
      r.steps.length&&item('undo','Undo last choice','',()=>{r.undo();this.wordMenu(r,leave)}),
      item('restart','Return to the originals','Review again',leave),
      goBack(()=>this.confirm('Close this draft?','Save a copy first if you want to keep the words.','Close the draft',()=>this.home(),back,{writing:text}),'Close without applying')
    ],{writing:text||'〔Empty〕'})
  }
}
