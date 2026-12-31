// A single, deterministic spelling route across the film editor, text
// workbench and native rewrite engine. Host callbacks only change a draft.
const letters=['abcdef','ghijkl','mnopqr','stuvwx','yz.,?!']
const other=['01234','56789',"'’:-/\"", '@+&()#','%*=<>_',',.;[]','{}~|\\','^$!+?']
const item=(id,label,hint,act)=>({id,label,hint,act,view:null})
const goBack=act=>item('back','Back','',act)
export function spellText(host,validText,title,original,cap,save,leave,allowEmpty=false,view={}){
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
    const allowed=!!ch&&validText(ch,ch.length,true)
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
