// Coarse choices, literal characters and an editable sequence all share
// one local draft. A guess only appears as an option with its exact effect.
import {wordTurns} from '../models/word-turns.js'
import {row,back} from '../protocol/choice.js'
import {lettersByGroup,completeWord,letterChoices,groupLimit,vocabulary} from '../protocol/groups.js'
import {plainWords,wordLimits} from '../protocol/utterance.js'

const glyph=g=>g[0]+'–'+g.at(-1)
const label=i=>glyph(lettersByGroup[i])
const splice=(s,i,n,t)=>s.slice(0,i)+t+s.slice(i+n)
const replace=(s,i,v)=>splice(s,i,1,v)
const rangeName=i=>lettersByGroup[i].split('').join('  ')
const empty=Object.freeze({text:'',code:'',pins:''})
const normal='future'
const modes={future:'Use other groups',past:'Use earlier letters',alphabet:'Alphabetical'}
export function writeGroups(host,save,leave){
  let current=empty,prior=[],future=[],method=normal,own=null
  const capacity=()=>wordLimits.size-current.text.length
  const canAdd=()=>current.code.length<Math.min(groupLimit,capacity())
  const modify=next=>{
    if(prior.length===wordLimits.history)prior.shift()
    prior.push(current)
    current=Object.freeze(next)
    future=[]
  }
  const restored=reverse=>{
    const [from,to]=reverse?[prior,future]:[future,prior]
    to.push(current)
    current=from.pop()
    main()
  }
  const status=()=>{
    const {text,code,pins}=current
    const cells=[...code].map((i,j)=>pins[j]==='.'?label(i):pins[j])
    const tail=cells.length?cells.join(' · '):''
    return {proposed:text+(tail?'〔'+tail+'〕':'▏'),parts:null,groups:{text,cells,pins}}
  }
  const view=(key,title,note,items,details={})=>host.page(key,title,note,items,{...status(),...details})
  const groupRows=act=>lettersByGroup.map((g,i)=>row('band'+i,rangeName(i),'Letter in '+label(i),()=>act(String(i))))
  const insert=(pos,digit)=>{
    const {text,code,pins}=current
    modify({text,code:splice(code,pos,0,digit),pins:splice(pins,pos,0,'.')})
    main()
  }
  const append=digit=>insert(current.code.length,digit)
  function candidates(){
    const {code,pins,text}=current
    if(!code)return []
    if(!pins.includes('.'))return [{word:pins,exact:true}]
    if(/[^.]/.test(pins))return []
    const prev=text.match(/([a-z]+) $/i)?.[1]??''
    return completeWord(code,prev,own??[],capacity())
  }
  function use(word,next){
    const text=current.text+word+(next?' ':'')
    if(next){
      modify({...empty,text})
      main()
    }else save(text)
  }
  function acceptance(candidate,i=0){
    const {word,exact,local}=candidate
    const origin=exact?'Your letters':local?'Saved words':'Suggestion'
    const ids=i?String(i):''
    const after=current.text+word
    return [
      after.length<wordLimits.size-1&&row('nextWord'+ids,word+' ␣',origin+' · add a space',()=>use(word,true),{draft:after+'␣'}),
      row('endWord'+ids,word,origin+' · finish here',()=>use(word,false),{draft:after})
    ]
  }
  function main(){
    const {code,pins,text}=current
    const available=candidates()
    const fixed=code.length&&!pins.includes('.')
    const message=!code?'Choose the group for each letter. You can finish a word early, or spell it exactly.':
      fixed?'Your exact spelling. Choose the space to keep writing or finish here.':
      available.length?'Check the suggestion. Choose another group to narrow it down, or choose the exact letters.':
      'No matching suggestion. Keep choosing groups or use Exact letters. Every group is still here.'
    const menu=[
      ...(!fixed&&canAdd()?groupRows(append):[]),
      ...(available.length?acceptance(available[0]):[]),
      available.length>1&&row('others','More words',available.slice(1).map(x=>x.word).join(' · '),()=>{
        view('groupAlternatives','Other suggestions','Each guess needs your choice.',[
          ...available.slice(1).flatMap((x,i)=>acceptance(x,i+1)),back(main)
        ])
      }),
      !fixed&&code&&row('exact','Exact letters','Use the groups you chose',()=>spell()),
      code&&row('fixGroups','Fix a group','Change, insert or remove one',()=>repair()),
      !code&&text&&row('finish','Finish text','Keep the final space',()=>save(text)),
      prior.length&&row('undo','Undo','Go back one decision',()=>restored(true)),
      row('tools','Writing options','Order, saved words, symbols, cancel',()=>tools())
    ].filter(Boolean)
    const proposed=host.firstTurn&&/^\.+$/.test(pins)&&Object.hasOwn(wordTurns,code)?wordTurns[code]:null
    const i=proposed?menu.findIndex(r=>r.id===proposed):-1
    if(i>0)menu.unshift(...menu.splice(i,1))
    const title=code?code.length+' letter '+(code.length===1?'group':'groups'):'Write by group'
    view('groupsInput',title,i>0?'First choice moved forward. '+message:message,menu)
  }
  function spell(){
    const {code}=current
    const choices=letterChoices(code,method,current.pins)
    const ask=()=>{
      const {pins}=current
      const i=pins.indexOf('.')
      if(i<0)return main()
      const prefix=pins.slice(0,i)
      const exact=choices(prefix)
      const letter=c=>{
        modify({...current,pins:replace(pins,i,c)})
        ask()
      }
      const buttons=exact.map(({letter:c})=>row('letter'+c,c,'Letter '+(i+1),()=>letter(c),
        {draft:current.text+prefix+c+pins.slice(i+1).replaceAll('.','·')}))
      view('letters','Letter '+(i+1)+' of '+code.length+' · '+label(code[i]),
        modes[method]+'. All letters in this group are available.',[
          ...buttons,
          row('fixGroups','Fix a group','Keep your other letters',()=>repair()),
          back(main,'Keep these letters'),
          prior.length&&row('undo','Undo','Go back one decision',()=>restored(true))
        ],{groups:{...status().groups,position:i}})
    }
    ask()
  }
  function repair(){
    const {text,code,pins}=current
    const list=[...code].map((g,i)=>row('pos'+i,(i+1)+' · '+label(g),pins[i]==='.'?'Group':pins[i],()=>{
      const change=()=>view('oneGroup','Letter '+(i+1)+' · '+label(g),'The letters before and after this one stay in place.',[
        ...groupRows(digit=>{
          if(digit!==g||pins[i]!=='.')modify({text,code:replace(code,i,digit),pins:replace(pins,i,'.')})
          main()
        }),
        canAdd()&&row('insert','Insert before','Choose an extra group',()=>view('extraGroup','Insert before '+(i+1),
          'The rest moves one position to the right.',[...groupRows(digit=>insert(i,digit)),back(change)])),
        canAdd()&&i===code.length-1&&row('append','Add at the end','Choose the next group',()=>view('extraGroup','Add at the end',
          'Keep the letters already chosen.',[...groupRows(append),back(change)])),
        row('drop','Remove this group','Keep the others',()=>{
          modify({text,code:splice(code,i,1,''),pins:splice(pins,i,1,'')})
          main()
        }),back(repair)
      ],{groups:{...status().groups,position:i}})
      change()
    }))
    host.list('Fix a group','Choose its position. Undo is available.',list,main,status())
  }
  function tools(){
    const {text,code,pins}=current
    const cancel=()=>code||text?view('exitGroup','Leave this spelling?','Only this new text will be lost.',[
      back(main,'Keep writing'),row('discard','Leave spelling','Discard this attempt',leave)
    ],{review:true}):leave()
    const see=()=>view('groupOrder','Exact letter order','This changes the order inside a selected group. The four groups stay fixed.',[
      ...Object.entries(modes).map(([k,name])=>row(k,name,method===k?'Current order':'',()=>{method=k;main()})),back(tools)
    ])
    const consent=()=>view('localWords','Use words from saved messages?','Previously saved lowercase words can appear as guesses. They can be seen or heard. This ends when you leave this spelling.',[
      back(tools,'Cancel'),row('allow','Use saved words','Only for this spelling',()=>{own=vocabulary(host.library);main()})
    ],{review:true})
    const restart=()=>{modify({...current,pins:'.'.repeat(code.length)});main()}
    const manual=()=>host.spell('Letters & symbols',text+(code?pins:''),save,tools,false)
    view('groupOptions','Writing options','Choose how to spell or leave this draft.',[
      row('order','Exact letter order',modes[method],see),
      host.library.length&&row('personal',own?'Stop using saved words':'Use saved words',own?'Return to built-in suggestions':'This spelling only',own?()=>{own=null;main()}:consent),
      row('lead',host.firstTurn?'Keep groups first':'Offer an earlier choice',
        host.firstTurn?'Fixed group order':'Up to once per word',()=>{host.firstTurn=!host.firstTurn;main()}),
      !pins.includes('.')&&row('manual','Letters & symbols','Continue with the full keyboard',manual),
      pins.includes('.')&&row('exact','Exact letters','Resolve the groups before adding symbols',spell),
      /[^.]/.test(pins)&&row('restart','Clear exact letters','Keep the groups',restart),
      future.length&&row('redo','Redo','One decision',()=>restored(false)),
      (text||code)&&row('read','Review what I entered','Groups in order',()=>host.read(status().proposed,tools)),
      row('exit','Cancel spelling','Keep your earlier draft',cancel),back(main)
    ])
  }
  main()
}
