import {row,back} from '../protocol/choice.js'
import {TradeMenu} from './trade-menu.js'
import {setupKite,takeOver,nextProject} from './kite.js'
import {CutBook,atShot,describeRule} from './cutbook.js'
import {check,sum,duration,lengths,hold,limits} from './timing.js'
import {time,units,fps,label,title,studioCut,secondCut,cardCut,parts,freshCut,sourceAt,splitSource} from './reel.js'
import {dialogue} from './dialogue.js'
import {suggest,teach} from './phrasing.js'
import {preferenceLabel} from '../src/scan.js'

const sign=n=>(n>0?'+':'')+n+' f'
const more=(v,a,b)=>v===1?a:b
const dim=(x,n=49)=>[...x].length<=n?x:[...x].slice(0,n-1).join('')+'…'
const frameRange=(a,b)=>a===b?'Frame '+a:'Frames '+a+' – '+b
const limitsOf=(a,b)=>a===b?String(a):a+' – '+b
const range=c=>duration(c)?'f'+c.from+'–'+(c.to-1):'omitted'
const labelOf=(s,i)=>(i+1)+' · '+dim(label(s,i),28)
const pace=[800,1100,1600,2200,3000,4500,6500,9000,12000]
const initial=()=>({step:1600,guard:280,boundary:240,extra:650,cycles:3,read:false,click:false})
const cancel=act=>back(act,'Cancel')
const pick=(id,name,hint,action,source)=>row(id,name,hint,action,{source})
const idList=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const clean=xs=>xs.filter(Boolean)

export class Director extends TradeMenu{
  constructor({book=new CutBook(),prefs={},kite=false,leave='',voice=false,encode=false,saveHere=false,hasSave=false}={}){
    super(['play','download','open','pause','leave','store','clear'])
    this.book=kite?new CutBook(setupKite()):book
    this.method='priced'
    this.prefs={...initial(),...prefs}
    this.returns=new WeakMap()
    this.timings=new WeakSet()
    this.leave=leave;this.voice=voice;this.encode=encode
    this.saveHere=saveHere;this.hasSave=hasSave
    if(kite)takeOver(this)
    else this.home()
  }
  get s(){return this.book.current}
  get m(){return this.s.media}
  get full(){return this.s.spec.target===sum(this.s.spec.spans)&&!this.s.spec.rules.length}
  page(key,title,note,items,view={}){
    this.view={s:this.s,...view}
    this.items=clean(items)
    this.prompt={title,note,key,review:!!view.review,main:this.items.length}
    if(key!=='home')this.items.push(row('home','Home','Leave this choice',()=>this.home()))
    if(key!=='access')this.items.push(row('access','Switch setup','Pace and input',()=>this.access()))
    this.items.push(row('pause','Pause','Press to resume',()=>this.emit({kind:'pause'},()=>{})))
    if(this.leave)this.items.push(row('leave',this.leave,'',()=>this.emit({kind:'leave'},()=>{})))
    this.serial++
  }
  list(title,note,items,exit,view={}){
    if(items.length<=8)return this.page('list',title,note,[...items,back(exit)],view)
    const groups=Math.min(6,Math.ceil(items.length/7)),n=items.length
    const again=()=>this.list(title,note,items,exit,view)
    const rows=idList(groups,i=>{
      const a=Math.floor(i*n/groups),end=Math.floor((i+1)*n/groups),part=items.slice(a,end)
      return row('set'+a,(a+1)+' – '+end,dim(part[0].title,16)+' … '+dim(part.at(-1).title,16),
        ()=>this.list(title,note,part,again,view))
    })
    this.page('groups',title,note,[...rows,back(exit)],view)
  }
  home(note=''){
    this.savedMenu=null
    const b=this.book,s=this.s
    const demo=this.full&&b.sea
    this.page('home',demo?'Keep the ending':dim(title(s),43),
      note||(demo?'Can you fit 34 seconds into 20? Keep the last six intact. Land the kite at 13 seconds.':
        b.summary+' · '+s.spec.spans.length+' '+more(s.spec.spans.length,'shot','shots')+'. Every edit opens in preview.'),
      [b.timing&&row('resume-timing','Resume timing',b.timing.query().answers+' answers kept',()=>this.ask(b.timing)),
       this.guided&&b.exchange&&row('next-film','Try another project','Test the lesson',()=>nextProject(this)),
       demo&&row('example','Try the 20-second cut','Preview first',()=>this.review(b.example())),
       row('play',this.full?'Play original':'Play my cut',time(s.spec.target,this.m),()=>this.play(s)),
       row('length','Running time','Fit a duration',()=>this.length()),
       row('shots','Edit a shot','Keep, trim or sync',()=>this.shots()),
       row('direct','Direct the rhythm',b.lesson||b.exchange?'Use my lessons':'Teach or trade time',()=>this.rhythm()),
       row('rules','Promises & history',s.spec.rules.length+' promises',()=>this.history()),
       row('save','Export','Keep this cut',()=>this.export()),
       row('reels','Change film','Open or import',()=>this.reels())],
      {source:demo?76:undefined})
  }
  play(s,at=0,until=s.spec.target){
    this.emit({kind:'play',s,at,until},ok=>{if(!ok)this.notice('Could not play that source.')})
  }
  notice(note){this.prompt={...this.prompt,note};this.serial++}
  access(){
    const p=this.prefs,change=(k,n)=>{p[k]=n;this.access()}
    const choose=(id,caption,values)=>row(id,caption,preferenceLabel(id,p[id]),()=>
      this.list(caption,'Current setting · '+preferenceLabel(id,p[id]),values.map((x,i)=>
        row('set-'+i,preferenceLabel(id,x),x===p[id]?'Current':'',()=>change(id,x))),()=>this.access()))
    this.page('access','Switch setup','Space, Enter, F13 or 1. Press once to scan, again to choose. Waiting never accepts a choice.',[
      choose('step','Time per choice',pace),choose('guard','Ignore quick repeats',[0,120,280,500,750,1000]),
      choose('boundary','Guard near changes',[0,240,420,650]),
      choose('extra','First choice extra',[0,650,1200,2200]),choose('cycles','Rest after',[1,2,3,5,0]),
      this.voice&&row('speak','Read choices locally',p.read?'On':'Off',()=>change('read',!p.read)),
      row('click','Use any click as switch',p.click?'On':'Off',()=>change('click',!p.click)),
      row('resume','Resume my menu','Return',()=>this.restoreAccess())
    ])
  }
  choose(id,serial){
    if(id==='access'&&serial===this.serial&&!this.pending)this.savedMenu={prompt:this.prompt,items:this.items,view:this.view}
    return super.choose(id,serial)
  }
  restoreAccess(){
    if(!this.savedMenu)return this.home()
    const {prompt,items,view}=this.savedMenu
    this.prompt=prompt;this.items=items;this.view=view;this.savedMenu=null;this.serial++
  }
  // Every integer can be named by successive, contiguous ranges. Preview
  // frames are midpoints, never the only values an interval can select.
  number(name,note,lo,hi,done,exit,options={}){
    check(Number.isSafeInteger(lo)&&Number.isSafeInteger(hi)&&lo<=hi)
    const {format=limitsOf,preview,view={},hint}=options
    const items=[],n=hi-lo+1,k=Math.min(n,6)
    const again=()=>this.number(name,note,lo,hi,done,exit,options)
    for(let j=0;j<k;j++){
      const a=lo+Math.floor(n*j/k),b=lo+Math.floor(n*(j+1)/k)-1,m=Math.floor((a+b)/2)
      items.push(pick('n'+a,format(a,b),hint?hint(a,b):a===b?'Select':'Narrow down',a===b?()=>done(a):
        ()=>this.number(name,note,a,b,done,again,options),preview?.(m)))
    }
    this.page('number',name,note,[...items,back(exit)],{...view,grid:!!preview})
  }
  duration(name,lo,hi,done,exit,note='Choose an exact number of frames.'){
    const preview=(a,b)=>a===b?units(a,this.m):a+' – '+b+' frames'
    this.number(name,note,lo,hi,done,exit,{format:preview,hint:(a,b)=>a===b?'Use this':time(a,this.m)+' – '+time(b,this.m)})
  }
  length(){
    const {spec}=this.s,m=this.m,total=sum(spec.spans),now=spec.target,allowed=lengths(spec)
    const times=[...new Set([Math.round(now-fps(m)),Math.round(now+fps(m)),...([20,15,10,30,60].map(x=>Math.round(x*fps(m)))),Math.round(total*.5)])]
      .filter(x=>x>=1&&x<=total&&x!==now).slice(0,5)
    const set=n=>this.review(this.book.propose({spec:{...spec,target:n},reason:'Fit '+time(n,m),mode:this.full?'compose':'pace'}))
    this.page('length','Running time',time(now,m)+' now. With these promises you can use '+limitsOf(allowed.lo,allowed.hi)+' frames.',[
      ...times.map(t=>row('time'+t,time(t,m),t+' frames',()=>set(t))),
      row('exact','Choose any length','One frame at a time',()=>this.duration('Running time',1,total,set,()=>this.length())),
      back(()=>this.home())
    ])
  }
  shots(){
    const s=this.s
    this.list('Edit a shot','The numbers refer to source frames inside each shot. The first frame is zero.',
      s.cut.map((c,i)=>pick('shot'+i,labelOf(s,i),duration(c)?time(duration(c),this.m)+' · '+range(c):'Omitted',
        ()=>this.shot(i),atShot(s,i))),()=>this.home(),{grid:true})
  }
  frame(i,done,exit){
    const s=this.s,m=s.spec.spans[i],start=sourceAt(s.spec.spans,i)
    this.number('Pick a frame','Shot '+(i+1)+' · Choose a range, then narrow it to the exact image.',0,m-1,
      done,exit,{format:frameRange,preview:f=>start+f,view:{focus:i},hint:(a,b)=>a===b?time(a,this.m):'Look closer'})
  }
  shot(i){
    const s=this.s,{spans,target}=s.spec,c=s.cut[i],m=spans[i],d=duration(c)
    const quit=()=>this.shot(i)
    const set=rule=>this.add({...rule,i})
    const match=f=>this.moment(i,f)
    this.page('shot',labelOf(s,i),'Source '+m+' f · '+(d?range(c)+' plays at '+units(c.at,this.m):'Omitted in this version.'),[
      row('frame','Find an image','Keep it or time it',()=>this.frame(i,match,quit)),
      row('duration','Set exact length',units(d,this.m),()=>this.duration('Length of shot '+(i+1),1,m,
        n=>set({kind:'span',lo:n,hi:n}),quit)),
      row('crop','Set in and out','Choose both frames',()=>this.frame(i,f=>this.crop(i,f),quit)),
      d>0&&row('lock','Keep these frames',range(c),()=>this.add(hold(i,c))),
      row('end','End at a cue','Output frame',()=>this.duration('End of shot '+(i+1),1,target,at=>set({kind:'cut',at}),quit,'The next shot begins at this output frame.')),
      row('other','More options','Split, omit, set a minimum',()=>this.otherShot(i)),
      back(()=>this.shots())
    ],{focus:i,source:atShot(s,i)})
  }
  otherShot(i){
    const s=this.s,m=s.spec.spans[i],exit=()=>this.shot(i)
    this.page('other',labelOf(s,i),'Each shot keeps at least one frame unless you explicitly omit it.',[
      row('min','Minimum length','At least this long',()=>this.duration('Minimum length',1,m,n=>this.add({kind:'span',i,lo:n,hi:m}),exit)),
      row('max','Maximum length','At most this long',()=>this.duration('Maximum length',1,m,n=>this.add({kind:'span',i,lo:1,hi:n}),exit)),
      row('all','Keep entire shot',time(m,this.m),()=>this.add({kind:'hold',i,from:0,to:m})),
      this.full&&m>1&&s.spec.spans.length<limits.shots&&row('split','Split here','Choose the next start',()=>
        this.number('Start the next shot','Choose its first frame. No frames will be removed.',1,m-1,n=>
          this.open(splitSource(s,i,n),'Split shot '+(i+1),this.book.file),exit,
          {format:frameRange,preview:x=>sourceAt(s.spec.spans,i)+x})),
      s.spec.spans.length>1&&row('skip','Omit this shot','Adjust the target too',()=>this.skip(i)),
      back(exit)
    ],{focus:i,source:atShot(s,i)})
  }
  skip(i){
    const s=this.s,d=duration(s.cut[i]),n=s.spec.target-d
    const rule={kind:'skip',i}
    this.page('skip','Omit shot '+(i+1)+'?','Choose what to do with the time.',[
      cancel(()=>this.shot(i)),n>0&&row('shorter','Close the gap',time(n,this.m),()=>this.add(rule,n)),
      row('same','Keep running time','Try other shots',()=>this.add(rule))
    ],{focus:i,review:true})
  }
  moment(i,f){
    const s=this.s,c=s.cut[i],t=c.at+f-c.from
    const stay=()=>this.moment(i,f)
    this.page('frame','Shot '+(i+1)+' · Frame '+f,'Choose where this image belongs. Output frames start at zero.',[
      row('keep','Keep this image','Anywhere in the shot',()=>this.add({kind:'keep',i,from:f,to:f+1})),
      row('pin','Land at a time','Exact output frame',()=>this.duration('Time for this image',0,s.spec.target-1,
        at=>this.add({kind:'pin',i,frame:f,at}),stay,'Pick a frame on the edited timeline.')),
      f>=c.from&&f<c.to&&row('stay','Stay right here',units(t,this.m),()=>this.add({kind:'pin',i,frame:f,at:t})),
      row('in','Use as first image','Choose the last image',()=>this.crop(i,f)),
      f>0&&row('prev','Previous frame',String(f-1),()=>this.moment(i,f-1)),
      f<s.spec.spans[i]-1&&row('next','Next frame',String(f+1),()=>this.moment(i,f+1)),
      back(()=>this.shot(i))
    ],{focus:i,source:sourceAt(s.spec.spans,i)+f})
  }
  crop(i,from){
    const s=this.s
    this.number('Last image','The first and last images are both included.',from,s.spec.spans[i]-1,
      x=>this.add({kind:'hold',i,from,to:x+1}),()=>this.shot(i),
      {format:frameRange,preview:x=>sourceAt(s.spec.spans,i)+x,view:{focus:i}})
  }
  add(rule,target=this.s.spec.target){
    const spec=this.s.spec
    const rules=[...spec.rules.filter(r=>JSON.stringify(r)!==JSON.stringify(rule)),rule]
    this.review(this.book.propose({reason:describeRule(this.s,rule),spec:{...spec,target,rules}}))
  }
  history(){
    const b=this.book,n=this.s.spec.rules.length
    this.page('history','Promises & history',b.summary+'. Undo includes changing films. Lessons are separate.',[
      n>0&&row('list','Inspect promises','Keep or remove each',()=>this.rules()),
      b.past.length>0&&row('undo','Undo',dim(b.past.at(-1).reason),()=>this.home('Undid · '+b.back())),
      b.future.length>0&&row('redo','Redo',dim(b.future.at(-1).reason),()=>this.home('Restored · '+b.back(true))),
      row('original','From the original','New edit with no promises',()=>this.open(freshCut(this.m,this.s.spec.spans),'Return to the original',b.file)),
      back(()=>this.home())])
  }
  rules(){
    const s=this.s,spec=s.spec
    this.list('My promises','Choose one to review or remove it. The current frames can stay.',
      spec.rules.map((r,k)=>row('rule'+k,describeRule(s,r),'Review',()=>{
        this.page('rule','Remove this promise?',describeRule(s,r),[
          cancel(()=>this.rules()),row('drop','Preview without it','Release this promise',()=>this.review(
            this.book.propose({reason:'Release · '+describeRule(s,r),spec:{...spec,rules:spec.rules.filter((_,j)=>j!==k)}})))
        ],{source:sourceAt(spec.spans,r.i)+(r.from??r.frame??0),focus:r.i,review:true})
      })),()=>this.history())
  }
  review(d,leave=null){
    if(leave)this.returns.set(d,leave)
    if(!d.after)return this.blocked(d)
    const {before,after:s,report:r}=d
    const change=d.mode==='open',length=time(s.spec.target,s.media)
    const summary=change?title(s)+' · '+length+' · '+s.spec.spans.length+' shots':
      r.changed+' of '+s.cut.length+' shots edited. '+(r.brief?r.brief+' under half a second.':'Shortest shot · '+time(r.shortest,s.media)+'.')
    const focus=change?0:d.spec.rules.at(-1)?.i??r.changes.find(x=>x.changed)?.i??0
    const rule=d.spec?.rules.at(-1)
    const source=rule&&rule.kind==='pin'?sourceAt(d.spec.spans,rule.i)+rule.frame:atShot(s,focus)
    this.page('review',change?'Open this version?':'Preview · '+length,d.reason+'. '+summary,[
      row('preview','Play preview',length,()=>this.play(s)),
      row('apply',change?'Open version':d.support?'Use once':'Use this cut',d.support?'Keep all readings':'Undo available',()=>{
        if(this.timings.has(d))this.book.parkTiming(null)
        this.book.apply(d);this.home('Kept · '+d.reason+'. Export before closing.')
      }),
      cancel(this.returns.get(d)??(()=>this.home('Preview closed. Your cut is unchanged.'))),
      d.support&&d.support.length<this.book.exchange.length&&row('refine','Keep cut & teach',d.support.length+' readings agree',()=>
        this.confirmNarrow(d.support,d,()=>this.review(d))),
      !change&&row('compare','What moved?','Minimum '+r.minimum+' '+more(r.minimum,'edit','edits'),()=>this.changes(d)),
      !change&&row('promises','Check promises',d.spec.rules.length+' in this preview',()=>this.draftRules(d)),
      !change&&row('alternate','Compare rhythms',d.mode==='pace'?'Pace protected':d.mode==='repair'?'Fewest edits':
        d.mode==='direct'?'Directed':'Proportional',()=>this.alternates(d)),
      row('before','Play previous',time(before.spec.target,before.media),()=>this.play(before))
    ],{s,d,focus,source,review:true})
  }
  alternates(d){
    const s=d.after,items=[],seen=new Set()
    const consider=(name,mode,threshold=null)=>{
      const a=mode?this.book.propose({mode,threshold,spec:d.spec,reason:name}):d
      const key=JSON.stringify(a.after.cut)
      if(seen.has(key))return
      seen.add(key)
      const {changed,shortest}=a.report
      const detail=changed+' '+more(changed,'edit','edits')+' · '+shortest+' f'
      items.push(row('version'+items.length,name,detail,()=>a===d?this.review(d):this.review(a,()=>this.review(d)),{example:a.after,suggestion:a,
        source:atShot(a.after,a.after.cut.findIndex(c=>duration(c)===shortest))}))
    }
    consider('This preview',null)
    consider('Fewest edits','repair')
    for(const seconds of [.5,1,2])consider('Aim for '+seconds+' s','pace',Math.round(seconds*fps(s.media)))
    consider('Spread the change','compose')
    this.page('alternate','Compare rhythms','Edited shots and shortest length. Each version honors every promise. A cue can force a shorter shot.',[
      ...items,row('exact','Set my own pace','Choose a floor',()=>this.duration('Minimum to aim for',1,Math.max(...d.spec.spans),
        n=>this.review(this.book.propose({mode:'pace',threshold:n,spec:d.spec,reason:'Aim for '+n+' f'})),()=>this.alternates(d),
        'Protect up to this many frames per shot, within earlier choices and legal lengths.')),
      back(()=>this.review(d))
    ],{s,d})
  }
  draftRules(d){
    const s=d.after
    if(!d.spec.rules.length)return this.page('claims','No promises','Only order, source bounds and total length are fixed.',[back(()=>this.review(d))],{s,d})
    this.list('Preview promises','These survive future edits until you remove them.',d.spec.rules.map((r,i)=>row('check'+i,describeRule(s,r),
      'See frame',()=>this.page('protected','Promise '+(i+1),describeRule(s,r),[back(()=>this.draftRules(d)),row('return','Back to preview','',()=>this.review(d))],
        {s,d,focus:r.i,source:sourceAt(s.spec.spans,r.i)+(r.frame??r.from??s.cut[r.i].from)}))),()=>this.review(d),{s,d})
  }
  changes(d){
    const r=d.report
    this.list('What moved?',r.changed+' shots edited, '+r.moved+' starts moved. At least '+r.minimum+' '+more(r.minimum,'edit is','edits are')+
      ' needed. You can trade one change for another.',
      r.changes.map(x=>pick('delta'+x.i,labelOf(d.after,x.i),
        x.changed?(x.source==='forced'?'Must change':'Can keep')+' · '+sign(x.delta):
          x.moved?'Same frames · moved '+sign(x.shift):'Unchanged',()=>this.compare(d,x.i),atShot(d.after,x.i))),
      ()=>this.review(d),{s:d.after,d,grid:true})
  }
  compare(d,i){
    const x=d.report.changes[i],s=d.after,c=s.cut[i],old=d.before.cut[i],at=atShot(s,i)
    const info='Source '+range(old)+' → '+range(c)+'. Start '+old.at+' → '+c.at+' f. '+
      (x.changed&&x.source==='forced'?'No legal cut keeps these frames.':'Legal lengths '+limitsOf(x.min,x.max)+' f.')
    this.page('difference',labelOf(s,i),info,[
      duration(c)>0&&row('after','Play new shot',time(duration(c),this.m),()=>this.play(s,c.at,c.at+duration(c))),
      duration(old)>0&&row('old','Play old shot',time(duration(old),this.m),()=>this.play(d.before,old.at,old.at+duration(old))),
      x.changed&&x.source==='optional'&&row('spare','Keep old frames too','Recalculate and review',()=>this.review(this.book.saveRange(d,i),()=>this.review(d))),
      x.moved&&i&&x.start==='optional'&&row('stay','Keep old start too',units(old.at,this.m),()=>this.review(this.book.saveStart(d,i),()=>this.review(d))),
      back(()=>this.changes(d)),row('preview','Back to preview','',()=>this.review(d))
    ],{s,d,focus:i,source:at})
  }
  blocked(d){
    const {targets,release,core}=d.conflict,{spec}=d
    const near=targets?Math.max(targets.lo,Math.min(targets.hi,spec.target)):null
    const note=targets?'With these promises the length must be '+limitsOf(targets.lo,targets.hi)+' f.':
      'These promises cannot coexist at any length.'
    const retry=s=>this.review(this.book.propose({spec:s,reason:'Revised preview',mode:d.mode}))
    this.page('blocked','That won’t fit',note+' Your cut is unchanged.',[
      cancel(()=>this.home()),
      targets&&row('nearest','Try '+time(near,this.m),Math.abs(near-spec.target)+' f away',()=>retry({...spec,target:near})),
      release.length>0&&row('resolve','Release one promise','See all single fixes',()=>this.list('Try a different promise',
        'Each option removes only the named promise. Preview before keeping.',
        release.map(i=>row('release'+i,describeRule(this.s,spec.rules[i]),'Remove in preview',()=>
          retry({...spec,rules:spec.rules.filter((_,j)=>i!==j)}))),()=>this.blocked(d))),
      core.length>0&&row('why','Why it fails',core.length+' in one conflict',()=>this.list('One conflict',
        'These promises alone cannot fit the requested time. Other conflicts may exist.',
        core.map(i=>row('core'+i,describeRule(this.s,spec.rules[i]),'Back to conflict',()=>this.blocked(d))),()=>this.blocked(d))),
      row('return','Edit current promises','Discard preview',()=>this.history())
    ],{review:true})
  }
rhythm(){
    const lesson=this.book.lesson
    this.page('rhythm','Direct the rhythm',lesson?'My rhythm · '+lesson.join(' / '):
      'Teach the pattern of long and short shots. It can travel to a different film or a message.',[
      lesson&&row('use','Use my rhythm','Stretch, repeat, reverse',()=>this.variation()),
      row('ask','Choose every length',this.method==='priced'?'2 or 3 ranges':'Two ranges at a time',()=>this.begin()),
      row('method','Question style',this.method==='priced'?'Balance waiting and presses':this.method==='binary'?'Two choices':'Equal ranges',()=>this.methods()),
      row('teach','Learn this cut','Review the pattern',()=>this.lesson(teach(this.s.spec.spans,this.s.cut),'Learn this rhythm?')),
      lesson&&row('manage','My rhythm','Inspect, edit or forget',()=>this.manage()),
      row('trade','Move time',this.book.exchange?'Use my move':'Teach a change',()=>this.trades()),
      row('load','Open rhythm file','Preview before using',()=>this.import('lesson')),
      back(()=>this.home())
    ])
  }
  lesson(beats,question){
    const b=this.book
    this.page('lesson',question,'Only relative lengths stay in this tab. '+(b.lesson?'Replacing also clears pending answers guided by this rhythm.':'Export it to keep it.'),[
      cancel(()=>this.rhythm()),
      row('learn','Keep rhythm',beats.length+' beats',()=>{b.learn(beats);this.rhythm()}),
      row('edit','Change a beat','Edit the numbers',()=>this.beats(beats))
    ],{review:true,beats})
  }
  beats(beats){
    this.list('Choose a beat','Each weight is a share of the whole phrase.',beats.map((v,i)=>row('beat'+i,
      'Beat '+(i+1),String(v),()=>this.number('New weight','Give this beat a new share.',1,Math.max(100,v),
        n=>this.lesson(beats.map((x,j)=>j===i?n:x),'Save this rhythm?'),()=>this.beats(beats)))),
      ()=>this.rhythm(),{beats})
  }
  manage(){
    const b=this.book,beats=b.lesson
    this.page('manage','My rhythm','Only these weights are learned. A longer bar asks for more time.',[
      row('edit','Change a beat','Review before replacing',()=>this.beats(beats)),
      row('file','Export rhythm','Weights only',()=>this.download('rhythm')),
      row('forget','Forget it','Clear this tab’s lesson',()=>this.page('forget','Forget my rhythm?',
        'Cuts and files you saved separately will stay. Pending answers guided by this rhythm will clear too.',[
          cancel(()=>this.manage()),row('clear','Forget rhythm','This cannot be undone',()=>{b.learn(null);this.home('Rhythm forgotten.')})
        ],{review:true,beats})),
      back(()=>this.rhythm())
    ],{beats})
  }
  variation(){
    const s=this.s,b=this.book
    const tryMode=mode=>this.review(b.propose({mode:'direct',cut:suggest(s.spec,b.lesson,mode,s.cut),reason:'My rhythm · '+mode}))
    this.page('variation','Use my rhythm','All existing promises stay. Set a shorter running time first if every shot is full length.',[
      row('stretch','Stretch','Fit the whole phrase',()=>tryMode('stretch')),
      row('repeat','Repeat','Loop from the start',()=>tryMode('repeat')),
      row('reverse','Reverse','Read it backwards',()=>tryMode('reverse')),
      row('exact','Answer for myself','Guide the questions',()=>this.begin(true,'priced')),
      row('length','Set running time',time(s.spec.target,this.m),()=>this.length()),
      back(()=>this.rhythm())
    ],{beats:b.lesson})
  }
  methods(){
    const set=method=>{this.method=method;this.rhythm()}
    this.page('methods','Question style','Choose how to narrow each shot to a single length. Promises and available lengths stay the same.',[
      row('priced','Balance time and effort','Two or three choices',()=>set('priced')),
      row('binary','Two choices','Use likely lengths',()=>set('binary')),
      row('even','Equal ranges','Ignore my rhythm',()=>set('even')),
      back(()=>this.rhythm())
    ])
  }
  dropTiming(tree,after){
    if(!tree.query().answers)return after()
    this.page('discard','Discard timing answers?',tree.query().answers+' answers are waiting on this version. Your approved cut is unchanged.',[
      row('resume-timing','Keep answering','Return to my place',()=>this.ask(tree)),
      row('discard','Discard answers','Start over',()=>{this.book.parkTiming(null);after()})
    ],{review:true})
  }
  begin(personal=!!this.book.lesson,style=this.method){
    if(this.book.timing)return this.dropTiming(this.book.timing,()=>this.begin(personal,style))
    const balanced=style==='even',s=this.s,idea=!balanced&&personal?suggest(s.spec,this.book.lesson):null
    const {step,extra}=this.prefs
    const clock=style==='priced'?{step,extra,action:1200}:null
    const tree=dialogue(s.spec,idea,{balanced,clock,framing:s.cut})
    this.ask(tree)
  }
  ask(tree){
    const q=tree.query(),s=this.s,b=this.book
    b.parkTiming(tree)
    const preview=()=>{
      const draft=b.propose({cut:tree.witness(),mode:'direct',reason:'My timing · '+q.answers+' answers'})
      this.timings.add(draft)
      this.review(draft,()=>this.ask(tree))
    }
    const undo=q.answers>0&&row('undo','One answer back','Restore both choices',()=>{tree.undo(q.serial);this.ask(tree)})
    const quit=cancel(()=>this.dropTiming(tree,()=>this.rhythm()))
    const witness={media:s.media,spec:s.spec,cut:tree.witness()}
    if(q.done){
      this.page('done','One timing left',q.answers?q.answers+' answers. The remaining times follow from your promises.':
        'The total and promises already determine every length. Try a shorter running time to create room.',[
        row('inspect','Review the cut','Nothing changes yet',preview),undo,
        !q.answers&&row('length','Change running time','Choose a different budget',()=>this.length()),quit
      ],{s:witness})
      return
    }
    const describe=(a,z)=>a===z?units(a,this.m):limitsOf(a,z)+' f'
    const choose=which=>{
      const [a,z]=q.bins?q.bins[which]:which?[q.edge+1,q.high]:[q.low,q.edge]
      const example={...s,cut:tree.witness(which)}
      const answer=()=>{tree.answer(which,q.serial);this.ask(tree)}
      return row(q.bins?'part'+which:which?'longer':'shorter',describe(a,z),a===z?'This length':time(a,this.m)+' – '+time(z,this.m),answer,
        {example,source:atShot(example,q.i)})
    }
    const order=q.bins?q.bins.map((_,i)=>i):[q.first,1-q.first]
    this.page('ask','Length of shot '+(q.i+1),label(s,q.i)+' · '+(tree.personalized?'My rhythm':q.remaining===null?'Equal ranges':'Open choice')+
      '. Each range has a complete possible cut.',[
      ...order.map(choose),undo,
      row('rest','Preview remaining idea','Review this whole cut',preview),
      row('audition','Compare ranges','See each transition',()=>{
        this.page('audition','Compare the transition','Watch each example through the next cut. Playing never chooses a length.',[
          ...order.map(k=>{
            const a=choose(k),c=a.example.cut[q.i],end=c.at+duration(c)
            const lead=Math.round(fps(s.media)*.75)
            return row('show'+k,a.title,'Try '+time(duration(c),s.media),
              ()=>this.play(a.example,Math.max(0,c.at-lead),Math.min(s.spec.target,end+lead)),
              {example:a.example,source:atShot(a.example,q.i)})
          }),back(()=>this.ask(tree))],{s:witness,focus:q.i})
      }),
      !q.answers&&(tree.personalized||q.remaining!==null)&&row('ignore','Use equal ranges','Ignore predictions',()=>this.begin(false,'even')),
      quit
    ],{s:witness,focus:q.i,source:atShot(witness,q.i),q})
  }
  open(s,reason,file=null){this.review(this.book.open(s,reason,file))}
  reels(){
    this.page('reels','Change film','Your current cut stays in history. The rhythm in this tab travels with you.',[
      row('sea','When the Sea Looked Up','34 s · 7 shots',()=>this.open(studioCut(),'Open the original')),
      row('wing','A Question Takes Wing','22 s · 5 shots',()=>this.open(secondCut(),'Try another film')),
      row('cards','Give me a moment','24 s · 4 message cards',()=>this.open(cardCut(),'Try a message')),
      row('kite','Keep the kite','Try a guided edit',()=>this.openKite()),
      row('import','Open an edit','Studio or Recut file',()=>this.import('project')),
      row('video','Use local footage','MP4 or MOV',()=>this.import('video')),
      this.saveHere&&this.hasSave&&row('saved','Saved on this device','Review before opening',()=>this.import('saved')),
      back(()=>this.home())])
  }
  openKite(){
    const d=this.book.open(setupKite(),'Take over a cut')
    this.page('kite-open','Take over a simulated edit?','Try changing an earlier shot. Your current edit stays in history.',[
      cancel(()=>this.reels()),row('take','Take over','Use the first cut',()=>{this.book.apply(d);takeOver(this)})
    ],{s:d.after,d,focus:5,source:636,review:true})
  }
  import(type){
    this.incoming=null
    this.emit({kind:'open',type},ok=>{
      const data=this.incoming
      this.incoming=null
      if(!ok||!data)return
      if(type==='lesson')return this.lesson(data,'Use this rhythm?')
      if(type==='trade')return this.importTrade(data,true)
      if(type==='video')return this.divide(data.s,data.file)
      if(type==='subtitles')return this.subtitles(data)
      this.open(data.s,'Review the incoming edit',data.file)
    })
  }
  receive(serial,data){
    check(this.pending?.effect.kind==='open'&&serial===this.serial,'That file request has expired.')
    this.incoming=data
    this.resume(serial,true)
  }
  divide(s,file){
    const {frames,rate,sound}=s.media
    const limit=Math.min(limits.shots,frames,Math.floor(limits.cells/frames))
    const set=n=>this.open(freshCut(s.media,parts(frames,n)),'Use '+n+' source '+more(n,'section','sections'),file)
    this.page('divide','Divide local footage',frames+' f · '+rate+' fps · '+(sound?'with sound':'silent')+
      '. Choose equal sections. Split further before trimming. Browser preview uses approximate seeks.',[
      ...[1,4,6,8].filter(i=>i<=limit).map(i=>row('part'+i,i===1?'Single shot':i+' sections',time(Math.floor(frames/i),s.media)+' each',()=>set(i))),
      row('exact','Choose count','Up to '+limit,()=>this.number('How many sections?','Sections stay in source order.',1,limit,set,()=>this.divide(s,file))),
      cancel(()=>this.reels())
    ])
  }
  subtitles(data){
    this.page('captions','Review caption timing',data.count+' cues remain. '+data.trimmed+' trimmed. '+data.omitted+
      ' removed. Review wording and reading time before sharing.',[
        cancel(()=>this.export()),data.count>0&&row('get','Export captions','Plain WebVTT',()=>this.download('captions',data.text))
      ],{review:true})
  }
  export(){
    const video=this.m.type==='video'
    this.page('export','Export this cut',video?'Export the timeline or an assembly for the offline renderer. Relink the original movie.':
      'The edit file includes the complete source project. A video contains the chosen frames.',[
      !video&&row('player','Offline player','Includes whole source',()=>this.download('player')),
      !video&&this.encode&&row('webm','Render movie','Silent WebM · 720p',()=>this.download('webm')),
      row('edit','Save editable cut',video?'Time map only':'Includes whole source',()=>this.download('edit')),
      row('otio','OpenTimelineIO','Relink source.mp4',()=>this.download('otio')),
      row('assembly','Assembly for renderer','Frame ranges only',()=>this.download('assembly')),
      row('captions','Retime captions','Open VTT or SRT',()=>this.import('subtitles')),
      this.saveHere&&(!video||this.hasSave)&&row('local','On this device',this.hasSave?'Review saved cut':'Save one cut',()=>this.storage()),
      back(()=>this.home())
    ])
  }
  download(type,text){
    const labels={trade:'Export move',player:'Save player',webm:'Render movie',edit:'Save editable cut',otio:'Export timeline',assembly:'Export assembly',rhythm:'Export rhythm',captions:'Export captions'}
    const note=(type==='edit'||type==='player')&&this.m.type==='studio'?'Includes the entire Studio source, even omitted images and words.':
      type==='webm'?'This makes a silent 24 fps WebM of the approved frames. Press once while rendering to cancel.':
        'This asks your browser to save one file. Nothing is sent to a service.'
    this.page('download',labels[type]+'?',note,[
      cancel(()=>type==='rhythm'?this.manage():type==='trade'?this.explain():this.export()),
      row('confirm',labels[type],'Save a local file',()=>this.emit({kind:'download',type,text},ok=>
        this.home(ok?'Download requested. Check the file before closing.':'No download requested.')))
    ],{review:true})
  }
  storage(){
    this.page('storage','On this device',this.hasSave?'One saved edit. Loading it never replaces your current cut without review.':
      'Save this edit and the full Studio source here. Anyone with access to this browser profile could open it. Export a backup too.',[
      cancel(()=>this.export()),
      this.hasSave&&row('load','Open saved cut','Preview',()=>this.import('saved')),
      !this.hasSave&&this.m.type==='studio'&&row('store','Save to this browser','One copy',()=>this.emit({kind:'store'},ok=>{
        if(ok)this.hasSave=true
        this.home(ok?'Saved on this device.':'No changes saved.')
      })),
      this.hasSave&&row('delete','Delete saved copy','Review first',()=>this.page('clear','Delete saved cut?',
        'This removes only the saved copy. Undo cannot restore it.',[
          cancel(()=>this.storage()),row('clear','Delete saved copy','Leave open edits alone',()=>this.emit({kind:'clear'},ok=>{
            if(ok)this.hasSave=false
            this.home(ok?'Saved copy deleted.':'Saved copy unchanged.')
          }))
        ],{review:true}))
    ],{review:true})
  }
}
