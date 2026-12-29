import { copy, maxText } from './domain.js'
import { option as o, menu, plural, shortening } from './items.js'
import { guesses, nextLetters } from './letters.js'
import { completion } from '../models/completion.js'
import {startBoard} from './keyboard.js'

export const phraseBoard={
  'In conversation':['Yes.','No.','Please wait.','I am still thinking.','Please ask me again.','That was a mistake.','I want to finish my thought.','I changed my mind.','Please give me more time.','Thank you for listening.'],
  'I want':['I need a break.','I want to try again.','I want to do this myself.','Can you help me?','Please stop.','I want to go home.','Let’s keep going.','Something else.'],
  'Directing':['Can I show you something?','I made this for you.','I have another idea.','Keep that part.','Let’s try the opposite.','Start again.','I want a different ending.','What do you think?'],
  'Feelings':['I love you.','I miss you.','That made me laugh.','I am glad you are here.','I feel angry.','I feel sad.','I am excited.','I am tired.'],
  'Tell a story':['Once upon a time','I remember','What if','the ocean','a whale','the moon','a little light','looked up','came home','took flight','was waiting','in the end','forever.']
}
const groups=['abcdef','ghijkl','mnopqr','stuvwx','yz.,?!',"'’:-/\"",'01234','56789','@+&()#','%*=<>_']
const previewText=(b,text)=>b.kind==='message'?{...b.clip,caption:text}:{...b.clip,caption:text}
const labelFor=g=>g.slice(0,3)+'   '+g.slice(3)
function capitalize(v,upper){return upper?v.toUpperCase():v}
export function typeText(e,page,v) {
  if((page.content+v).length>page.limit){e.notify('No room for that choice');return}
  page.content+=v
  page.upper=false
  page.page=0
}
export function textMenu(e,f){
  const b=e.book,c=b.clip,s=b.s
  const locked=s.locks.includes('caption')
  if(f.id==='phrases') {
    const board={...phraseBoard}
    if(s.phrases.length)board.Saved=s.phrases
    return menu('Choose a phrase',locked?'Your message is locked.':'Build a message without spelling it out.',locked?[o('locks','Release a lock',()=>e.go('locks'),'Lock')]:
      Object.keys(board).sort((a,z)=>Number(z==='Saved')-Number(a==='Saved')).map((group,i)=>o('group-'+i,group,()=>e.go('phrase-list',{group,phrases:board[group]}),'MessageSquare',String(board[group].length))))
  }
  if(f.id==='phrase-list')return menu(f.group,'Choose a phrase to preview.',f.phrases.map((v,i)=>o('phrase-'+i,v,()=>e.go('phrase',{v,saved:f.group==='Saved'}),'MessageSquare')))
  if(f.id==='phrase'){
    const append=(c.caption.trim()+' '+f.v).trim()
    const use=str=>{b.edit({...c,caption:str},'message');e.home('Message ready')}
    return menu('Use this phrase?',f.v,[
      append.length<=maxText&&o('add',c.caption?'Add to message':'Use phrase',()=>use(append),'Plus'),
      c.caption&&o('replace','Replace message',()=>use(f.v),'RefreshCw'),
      f.saved&&o('forget','Forget saved phrase',()=>e.confirm('Remove saved phrase?','This does not change your current card.','Remove phrase',()=>{
        b.change('remove phrase',z=>{z.phrases=z.phrases.filter(v=>v!==f.v)})
        e.home()
      }),'Trash2')
    ],{clip:{...c,caption:append.length<=maxText?append:f.v},caption:'Preview'})
  }
  if(f.id==='present')return menu('Show or speak','Only the exact words on your card will be used.',[
    o('show','Show full screen',()=>e.effect('show',{clip:c,kind:'message'}),'Maximize2'),
    o('say','Speak aloud',()=>e.effect('speak',{text:c.caption}),'Volume2','Device voice'),
    o('play','Play all cards',()=>e.play(),'Play'),
    o('copy','Copy text',()=>e.effect('copy',{text:c.caption}),'Copy'),
    s.phrases.length<64&&!s.phrases.includes(c.caption)&&o('save','Save phrase',()=>{
      b.change('save phrase',z=>{z.phrases.unshift(c.caption)})
      e.home('Saved in Choose a phrase')
    },'Bookmark'),
    !locked&&o('clear','Clear this card',()=>e.confirm('Clear this card?','You can undo this during this session.','Clear text',()=>{
      b.edit({...c,caption:''},'clear text');e.home()
    },'Eraser'),'Eraser')
  ])
  if(f.id==='write'){
    const v=f.content
    const choice=(id,label,run,icon,hint)=>o(id,label,run,icon,hint)
    const room=v.length<f.limit
    const remove=()=>{f.content=[...v].slice(0,-1).join('')}
    const suggested=guesses(completion,v).filter(g=>(v+g.append).length<=f.limit)
    return menu(f.title,v.length+' of '+f.limit+' · Letter groups always stay in the same place.',[
      room&&choice('letters','Letters',()=>e.go('letters',{writer:f}),'Type',f.upper?'Uppercase':'Lowercase'),
      room&&choice('space','Space',()=>typeText(e,f,' '),'Space'),
      v.length&&choice('delete','Delete last',remove,'Delete'),
      room&&suggested.length&&choice('predict','Complete word',()=>e.go('completion',{writer:f,suggested}),'Lightbulb',shortening(suggested.map(g=>g.label).join(' · '),28)),
      room&&choice('case',f.upper?'Lowercase':'Capital next',()=>{f.upper=!f.upper},'CaseSensitive'),
      choice('done','Done',()=>f.commit(v),'Check'),
      v.length&&choice('clear','Clear draft',()=>e.confirm('Clear draft?','Only this draft will be erased.','Clear draft',()=>{f.content='';e.back()}),'Eraser'),
      choice('keyboard','Open keyboard',()=>startBoard(e,f),'Type','Scan by row')
    ],{all:true,draft:v,clip:previewText(b,v),caption:'Draft',backLabel:'Discard draft'})
  }
  if(f.id==='completion')return menu('Complete word','Adds only the remaining letters and a space.',f.suggested.map((g,i)=>o('complete-'+i,g.label,()=>{typeText(e,f.writer,g.append);e.back()},'Plus')),{draft:f.writer.content})
  if(f.id==='letters'){
    const w=f.writer
    const alphabet='abcdefghijklmnopqrstuvwxyz'
    const top=nextLetters(completion,w.content,alphabet).slice(0,5)
    const groupItems=groups.map((g,i)=>o('letters-'+i,labelFor(capitalize(g,w.upper)),()=>e.go('glyphs',{group:g,writer:w}),'Type'))
    return menu('Letters','Choose a group, then a character.',[
      ...groupItems.slice(0,5),
      o('symbols','More symbols',()=>e.go('symbols',{writer:w}),'Hash'),
      !b.prefs.linear&&o('likely','Likely letters',()=>e.go('glyphs',{writer:w,group:top.join('')}),'Lightbulb',top.join(' '))
    ],{all:true,draft:w.content})
  }
  if(f.id==='symbols')return menu('Numbers & punctuation','Choose a group.',groups.slice(5).map((g,i)=>o('symbols-'+i,labelFor(g),()=>e.go('glyphs',{writer:f.writer,group:g}),'Hash')),{draft:f.writer.content})
  if(f.id==='glyphs'){
    const w=f.writer
    return menu('Add a character','Choose one character.',[...f.group].map((ch,i)=>{
      const v=capitalize(ch,w.upper)
      return o('glyph-'+i,v,()=>{typeText(e,w,v);while(e.route!==w&&e.stack.length>1)e.back()},'Plus')
    }),{draft:w.content})
  }
}
