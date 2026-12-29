import {guidedScan} from './order.js'
import {alphabetRows,symbolRows,capacityFor,charge,initialCredit,schedule,personalOverlay,distribution,slot,runCost} from './spelling.js'
import {menu,option as o,plural} from './items.js'
import {blank,makeClip,maxText,maxProjects} from './domain.js'

export function startBoard(e,writer=null,policy=null){
  const {prefs}=e.book
  const w={writer,content:writer?.content||'',limit:writer?.limit||maxText,upper:!!writer?.upper,
    symbols:false,policy:policy||(prefs.linear?'fixed':'joint'),personal:null,
    credit:initialCredit(prefs),pace:prefs.step+'/'+prefs.extra,history:[]}
  e.go('board',{w})
  return w
}

export function leaveBoard(e){
  const w=e.route.w
  if(w.writer){
    w.writer.content=w.content
    w.writer.upper=w.upper
    e.stack.pop()
  }else if(w.content.length){
    e.confirm('Discard this draft?','Unsaved words will be lost. Your saved phrases and projects stay.','Discard draft',()=>e.home('Draft discarded'),'Trash2')
  }else e.home()
}
function last(w){return w.history.at(-1)?.insert||''}
function remove(w,whole){
  const step=w.history.at(-1)
  if(step&&whole){
    w.history.pop()
    w.content=w.content.slice(0,-step.insert.length)
    w.credit=step.credit
    w.upper=step.upper
  }else{
    w.content=[...w.content].slice(0,-1).join('')
    w.history=[]
    w.credit=0
  }
}
function add(e,w,insert,count,index=-1,plan=null){
  if(insert.length+w.content.length>w.limit){e.notify('No more space in this draft.');return}
  const {prefs}=e.book
  const before={insert,credit:w.credit,upper:w.upper}
  if(!w.symbols){
    const actual=plan?(index>=0?slot(index,prefs):plan.costs[insert.toLowerCase()]):0
    const next=plan?Math.min(60*prefs.step,w.credit+11*runCost(insert,prefs).ms-10*actual):charge(w.credit,insert,prefs,count,index)
    if((plan||w.policy==='limited')&&!(next>=0))throw Error('Cannot account for this shortcut.')
    w.credit=next
  }
  w.history.push(before)
  w.content+=insert
  w.upper=false
  w.symbols=false
}

function offer(w,prefs){
  if(w.symbols||w.policy==='fixed'||w.policy==='ranked')return []
  const capacity=w.policy==='limited'?capacityFor(w.credit,prefs):2
  return schedule(w.content,w.limit-w.content.length,w.upper,prefs,w.personal,capacity)
}
function newCard(e,text){
  const books=e.book.s.projects
  let i=1
  while(books.some(p=>p.title===blank('message',i).title))i++
  const card=blank('message',i)
  card.clips[0].caption=text
  e.book.addProject(card)
  e.home('Added a message card')
}
function surface(w,rows,extra={}){
  return {keyboard:{text:w.content,limit:w.limit,rows,personal:!!w.personal,policy:w.policy,...extra},draft:w.content}
}
export function keyboardMenu(e,f){
  if(!['board','board-group','board-tools','board-style','board-review'].includes(f.id))return null
  const {w}=f,b=e.book,prefs=b.prefs
  const current=prefs.step+'/'+prefs.extra
  if(w.pace!==current){w.pace=current;w.credit=initialCredit(prefs);w.history=[]}
  if(f.id==='board-group'&&f.pace!==current){
    return menu('Pace changed','Return to all rows to choose a character at your new pace.',[],{...surface(w,null),backLabel:'All rows'})
  }
  const rows=(w.symbols?symbolRows:alphabetRows).map(r=>w.upper?r.toUpperCase():r)
  const guided=!w.symbols&&['joint','order'].includes(w.policy)
  const styles={fixed:'Fixed order',limited:'Fixed + shortcuts',order:'Guided order',joint:'Guided + shortcuts'}
  const right=w.personal?'Saved words on':styles[w.policy]
  if(f.id==='board'){
    const room=w.content.length<w.limit
    const plan=!w.symbols&&room&&['joint','order'].includes(w.policy)?
      guidedScan(w.content,w.limit-w.content.length,w.upper,prefs,w.personal,w.credit,w.policy):null
    const hints=plan?plan.hints:offer(w,prefs),n=hints.length
    const normal=rows.map((row,i)=>o('row-'+i,[...row].join(' '),()=>e.go('board-group',{w,i,n,plan,pace:current}),'Type'))
    const space=o('pad-space','Space',()=>add(e,w,' ',n,-1,plan),'Plus')
    const quick=hints.map((s,i)=>o('offer-'+i,s,()=>add(e,w,s,n,i,plan),'Sparkles'))
    const keys=plan?[...quick,...plan.order.map(entry=>[space,...normal][entry.row])]:[space,...quick,...normal]
    // Ranked is a research-only comparator with free knowledge of the scan order.
    if(w.policy==='ranked'&&!w.symbols){
      const q=distribution(w.content)
      const mass=id=>id==='pad-space'?q[' ']:[...rows[Number(id.split('-')[1])].toLowerCase()].reduce((v,k)=>v+q[k],0)
      keys.sort((a,b)=>mass(b.id)-mass(a.id))
    }
    const multi=last(w).length>1
    const note=room?(guided?'Select a row, then a letter. Small numbers show the scan order. A plus adds the letters shown.':'Choose a row, then a character. A shortcut adds exactly what it shows.'):'This draft is full. Finish or delete a character.'
    return menu(w.writer?.title||'Write a message',note,[
      ...(room?keys:[]),
      w.content.length&&o('erase',multi?'Undo shortcut':'Delete last',()=>remove(w,true),'Delete',multi?last(w):''),
      o('done','Done',()=>w.writer?w.writer.commit(w.content):w.content.trim()?e.go('board-review',{w}):e.notify('Write a message first.'),'Check'),
      room&&o('capital',w.upper?'Lowercase':'Capital next',()=>{w.symbols=false;w.upper=!w.upper},'CaseSensitive'),
      room&&o('symbols',w.symbols?'Letters':'Numbers & symbols',()=>{w.symbols=!w.symbols;w.upper=false},'Hash'),
      o('board-tools','Writing options',()=>e.go('board-tools',{w}),'SlidersHorizontal',right),
      o('exit',w.writer?'Return to writer':'Close draft',()=>leaveBoard(e),'ArrowLeft')
    ],{...surface(w,rows,{hints,room,guided}),all:true,noBack:true})
  }
  if(f.id==='board-group'){
    const keys=[...rows[f.i]].map((ch,i)=>o('key-'+i,ch,()=>{
      add(e,w,ch,f.n,-1,f.plan)
      e.back()
    },'Type'))
    if(f.plan){
      const ranks=f.plan.order.find(entry=>entry.row===f.i+1).columns
      keys.sort((a,b)=>ranks.indexOf(Number(a.id.slice(4)))-ranks.indexOf(Number(b.id.slice(4))))
    }else if(w.policy==='ranked'&&!w.symbols){
      const q=distribution(w.content)
      keys.sort((a,b)=>q[b.label.toLowerCase()]-q[a.label.toLowerCase()])
    }
    return menu('Choose a character','Only this row is active. Pick a character or go back to all rows.',keys,
      {...surface(w,rows,{activeRow:f.i,hints:[],room:true,guided}),all:true,backLabel:'All rows'})
  }
  if(f.id==='board-style'){
    return menu('Scan order','Guided order visits likely keys sooner. Fixed order runs from the top row down. Shortcuts offer letters and word endings. This setting lasts for this draft.',[
      ...Object.entries(styles).map(([policy,name])=>o('style-'+policy,name,()=>{
        w.policy=policy
        if(policy==='fixed')w.personal=null
        e.back()
        e.back()
      },w.policy===policy?'Check':'Circle',w.policy===policy?'Current':''))
    ],surface(w,null))
  }
  if(f.id==='board-tools'){
    const active=w.policy!=='fixed'
    const phrases=b.s.phrases
    return menu('Writing options','Scan order and saved words apply to this draft. With saved words on, suggestions may appear on screen and be spoken aloud.',[
      o('mode','Scan order',()=>e.go('board-style',{w}),'SlidersHorizontal',styles[w.policy]),
      active&&phrases.length&&o('personal',w.personal?'Stop using saved words':'Use my saved words',()=>{
        w.personal=w.personal?null:personalOverlay(phrases)
        e.back()
      },'BookOpen',plural(phrases.length,'phrase')),
      o('speed','Change pace',()=>e.go('pref',{key:'step'}),'Timer'),
      w.content.length&&o('letter','Delete one character',()=>{remove(w,false);e.back()},'Delete'),
      w.content.length&&o('clear','Clear draft',()=>e.confirm('Clear the draft?','All the text in this draft will be removed.','Clear draft',()=>{
        w.content='';w.history=[];w.credit=0;e.back()
      },'Eraser'),'Eraser')
    ],{...surface(w,null),backLabel:'Back to writing'})
  }
  const text=w.content
  const clip=makeClip({caption:text,lens:'Wide',place:'Orbit',size:'Medium',action:'Stay'})
  return menu('Your message','Check the exact text. Nothing is spoken, copied or saved until you choose it.',[
    o('show','Show full screen',()=>e.effect('show',{clip,kind:'message'}),'Maximize2'),
    o('edit','Keep writing',()=>e.back(),'PencilLine'),
    o('speak','Speak aloud',()=>e.effect('speak',{text}),'Volume2','Device voice'),
    o('copy','Copy text',()=>e.effect('copy',{text}),'Copy'),
    b.s.projects.length<maxProjects&&o('card','Save as a new card',()=>newCard(e,text),'MessageSquare'),
    b.s.phrases.length<64&&!b.s.phrases.includes(text)&&o('remember','Save phrase',()=>e.confirm('Save this phrase?','The exact text will be available in Messages and in opt-in word suggestions on this device.','Save phrase',()=>{
      b.change('save phrase',s=>s.phrases.unshift(text))
      e.notify('Phrase saved')
    },'Bookmark'),'Bookmark')
  ],{...surface(w,null),all:true,backLabel:'Back to draft'})
}
