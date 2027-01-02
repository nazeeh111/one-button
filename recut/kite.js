// Directed checkpoints reconstructed with ordinary production operations.
// The setup is disclosed. The fork does not replay any of the demo's file
// requests, initialize personal storage, or learn on behalf of a visitor.
import {row,back} from '../protocol/choice.js'
import {studioCut,secondCut,cardCut} from './reel.js'
import {atShot,CutBook} from './cutbook.js'
import {realize,duration,check} from './timing.js'
import {suggest,teach} from './phrasing.js'
import {readings} from './trades.js'

export function setupKite(){
  const b=new CutBook(studioCut())
  const spec=b.example().spec
  return {media:b.current.media,spec,cut:realize(spec,[72,32,64,24,96,48,144])}
}
export function openingDraft(b){
  const {spec}=b.current
  return b.propose({spec:{...spec,rules:[...spec.rules,{kind:'span',i:0,lo:96,hi:96}]},reason:'One more second for the opening'})
}
export function transferExample(cards=false){
  const b=new CutBook(setupKite())
  const approved=b.saveRange(openingDraft(b),2).after
  const rhythm=teach(approved.spec.spans,approved.cut)
  const s=cards?cardCut():secondCut()
  s.spec.target=cards?360:288
  s.cut=suggest(s.spec,rhythm)
  return s
}
export function takeOver(menu){
  const b=menu.book,d=openingDraft(b)
  const original=b.current
  const watch=(s,name,tag)=>row(tag,name,'20 seconds',()=>menu.play(s))
  const review=(draft,exit)=>{
    const next=draft.after
    const spared=duration(next.cut[2])===64
    const focus=spared?4:2
    const place=spared?'orbit':'the jellyfish'
    const preview=()=>review(draft,exit)
    menu.page('kite-preview',spared?'The jellyfish stays':'Borrow from the jellyfish?',
      'The opening gets one second from '+place+'. Both the kite and the last six seconds stay on cue.',[
        watch(next,'Watch this version','watch'),
        !spared&&row('spare','Keep the jellyfish too','Take time from orbit',()=>review(b.saveRange(draft,2),preview)),
        row('apply','Use this cut','Undo available',()=>{b.apply(draft);explain()}),
        row('other','Choose another way','All editing controls',()=>menu.review(draft)),
        back(exit)
      ],{d:draft,s:next,source:atShot(next,focus),focus,review:true})
  }
  const explain=()=>{
    const learned=readings(original,b.current)
    menu.page('kite-learning','What should it learn?',
      'You moved 24 frames. Did you mean one second, a fraction of the shot, or something else? Try the move on another film.',[
        row('teach','Teach the change','Inspect possible rules',()=>menu.importTrade(learned,false,()=>{
          menu.guided=true
          nextProject(menu)
        },explain)),
        watch(b.current,'Watch my version','play'),
        row('undo','Undo this edit','Go back to the first cut',()=>{b.back();takeOver(menu)}),
        row('free','Keep editing','Open all controls',()=>menu.home())
      ],{source:atShot(b.current,0)})
  }
  menu.page('kite','One more second',
    'Take over a simulated 20-second edit. Give the opening a fourth second. Keep the kite at 13 seconds and the ending intact.',[
      row('longer','Try the longer opening','Preview the cost',()=>review(d,()=>takeOver(menu))),
      watch(original,'Play the first cut','old'),
      row('free','Direct it myself','Open all controls',()=>menu.home())
    ],{source:636,focus:5})
}

export function nextProject(menu){
  const b=menu.book
  check(b.exchange,'Teach a move before carrying it to another project.')
  const preview=cards=>{
    const s=transferExample(cards),d=b.open(s,'Open a demonstration cut')
    menu.page('kite-next',cards?'Try four message cards':'Try a five-shot film',
      'This example already has a shorter running time. Open it to see the different ways your move could work. Your previous cut stays in history.',[
        row('apply','Open and compare','Keep all readings',()=>{b.apply(d);menu.reuse()}),
        row('play','Watch before changing',cards?'15 seconds':'12 seconds',()=>menu.play(d.after)),
        back(()=>nextProject(menu))
      ],{d,s:d.after,review:true})
  }
  menu.page('kite-next','Test your meaning',
    'Choose a different project. You can use a move once, teach it a more specific meaning, or reject it entirely.',[
      row('wing','A Question Takes Wing','5 shots',()=>preview(false)),
      row('cards','Give me a moment','4 message cards',()=>preview(true)),
      row('free','Keep editing','Open all controls',()=>menu.home())
    ])
}
