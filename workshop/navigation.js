import {range,requireThat} from './core.js'
import {validText,copy,compareWorks} from './project.js'

const letters=['abcdef','ghijkl','mnopqr','stuvwx','yz.,?!']
const other=['01234','56789',"'’:-/\"", '@+&()#','%*=<>_',',.;[]','{}~|\\','^$!+?']
export const light=v=>v==='1'?'On':v==='0'?'Off':'Open'
export const pad=n=>String(n).padStart(2,'0')
export const dots=s=>[...s].map(c=>c==='1'?'●':c==='0'?'·':'○').join(' ')
export const item=(id,label,hint,act,view=null)=>({id,label,hint,act,view})
export const goBack=(act,label='Back')=>item('back',label,'',act)
export const detail=(a,b)=>[a,b].filter(Boolean).join(' · ')

// The renderer receives a closed set of possible actions and a description of
// what would change. A selection is meaningful only on the displayed page.
// The same interface is used for simulation, pointer and switch activation.
export class Navigation{
  constructor(archive,model,io={}){
    this.archive=archive
    this.model=model
    this.io=io
    this.serial=0
    this.page=null
    this.toast=''
  }
  get state(){return this.archive.state}
  get work(){return this.archive.project}
  get prefs(){return this.state.preferences}
  get scene(){return this.archive.scene}
  get index(){return this.state.scene}
  show(title,lead,rows,view={}){
    const items=rows.filter(Boolean)
    requireThat(items.length>0&&items.length<12&&items.every(i=>i.id&&i.label&&typeof i.act==='function')&&
      new Set(items.map(i=>i.id)).size===items.length,'Invalid choices on '+title)
    this.page={id:++this.serial,version:this.archive.version,title,lead,items,view,toast:this.toast}
    this.toast=''
    this.io.changed?.(this.page)
    return this.page
  }
  choose(id,serial=this.page.id){
    if(this.page.id!==serial)return false
    const row=this.page.items.find(i=>i.id===id)
    if(!row)return false
    if(this.page.version!==this.archive.version){
      this.toast='The project changed. Review it before continuing.'
      this.home()
      return false
    }
    try{row.act();return true}
    catch(e){this.problem(e);return false}
  }
  problem(e){
    const p=this.page
    const valid=p&&p.version===this.archive.version
    this.show('Could not finish',String(e.message||'Check this choice.'),[
      valid&&item('resume','Return to this step','Keep the draft',()=>this.restore(p)),
      item('home','Back to the project','Leave this draft',()=>this.home())],p?.view)
  }
  restore(p){
    if(p.version!==this.archive.version)return this.home()
    return this.show(p.title,p.lead,p.items,p.view)
  }
  effect(name,data,done){
    requireThat(typeof this.io[name]==='function','This output is unavailable in this environment.')
    return this.io[name](data,done)
  }
  confirm(title,note,label,yes,no,view={},cancel='Cancel'){
    return this.show(title,note,[
      item('cancel',cancel,'Leave everything as it is',no),
      item('confirm',label,'',yes)
    ],{...view,review:true})
  }
  // Range menus retain stable grouping. They contain no hidden defaults.
  list(title,note,rows,back,view={},group=5,prefix='range'){
    requireThat(rows.length>0,'No available choices')
    if(rows.length<=group)return this.show(title,note,[...rows,goBack(back)],view)
    const groups=[]
    let span=group
    while(Math.ceil(rows.length/span)>group)span*=group
    for(let i=0;i<rows.length;i+=span){
      const subset=rows.slice(i,i+span)
      groups.push(item(prefix+i,subset.length===1?subset[0].label:subset[0].label+' – '+subset.at(-1).label,
        subset.length+' choices',()=>this.list(title,note,subset,()=>this.list(title,note,rows,back,view,group,prefix),view,group,prefix)))
    }
    return this.list(title,note,groups,back,view,group,prefix+'-')
  }
  number(title,note,first,last,select,back,view={},describe=i=>String(i),glimpse=i=>null){
    return this.list(title,note,range(last-first+1).map(j=>{
      const i=j+first
      return item('n'+i,describe(i),'',()=>select(i),glimpse(i))
    }),back,view)
  }
  edit(change,done,notice='',options={}){
    const changed=this.archive.edit(change,{expected:this.page.version,...options})
    if(changed)this.toast=notice
    done()
  }
  alter(fn,done,notice=''){
    this.edit(s=>fn(s.projects[s.active],s.scene,s),done,notice)
  }
  put(next,done,i=this.index,notice='Saved. Undo is available.'){
    this.alter((w,j,s)=>{s.projects[s.active]=copy(next);s.scene=i},done,notice)
  }
  review(next,title,back,then=()=>this.home(),note='',i=this.index,view={}){
    const delta=compareWorks(this.work,next)
    const summary=detail(delta.changed+' changed cells',detail(delta.locked+' pins kept',
      delta.unresolved?delta.unresolved+' cells still open':''))
    const preview={work:next,index:i,...view,review:true,summary,labels:delta.labels}
    const refresh=()=>this.review(next,title,back,then,note,i,view)
    return this.show(title,note||summary,[
      item('apply','Keep this version',summary,()=>this.put(next,then,i)),
      item('compare','Compare with original',delta.labels.length+' scenes listed',()=>this.compare(next,i,refresh)),
      item('cancel','Leave unchanged','Return to the previous step',back)
    ],preview)
  }
  compare(next,i,back){
    const before=this.work
    const delta=compareWorks(before,next)
    const view={work:next,index:i,edit:true,compare:before,labels:delta.labels}
    const change=(alt,j)=>{
      const current=alt?next:before
      const returning=()=>change(alt,j)
      this.show(alt?'Proposed':'Original',current.scenes[j]?.name||'No scene here',[
        item('flip',alt?'Show original':'Show proposal','Same scene number',()=>change(!alt,j)),
        next.scenes.length>1&&item('choose','Another scene','',()=>this.number('Compare scene','Choose the same position in both timelines.',1,next.scenes.length,n=>change(alt,n-1),returning,view)),
        goBack(back,'Back to review')
      ],{...view,work:current,index:j,compare:alt?before:next})
    }
    change(true,i)
  }
  spell(title,original,cap,save,leave,allowEmpty=false,view={}){
    let value=original,upper=false
    const past=[],future=[]
    const display=()=>({...view,writing:value,count:[...value].length,cap})
    const update=next=>{
      if(!validText(next,cap,true)){this.toast='Choose a printable character within the limit.';return main()}
      if(next!==value){past.push(value);future.length=0;value=next}
      main()
    }
    const insert=c=>update(value+c)
    const chars=(group,callback,cancel,heading=title)=>{
      this.show(heading,'Choose a character.',[...[...group].map((c,i)=>item('char'+i,c,'',()=>callback(c))),goBack(cancel)],display())
    }
    const symbols=()=>this.list('Numbers & symbols','Pick a group.',other.map((g,i)=>item('set'+i,g,'',()=>chars(g,insert,symbols))),more,display())
    const hex=s=>{
      const n=s?parseInt(s,16):0
      const ch=n<=0x10ffff?String.fromCodePoint(n):''
      const allowed=!!ch&&validText(ch,1,true)
      this.show('Unicode · U+'+s,'Enter up to six hexadecimal digits. Control characters are excluded.',[
        allowed&&item('keep','Add '+ch,'U+'+s,()=>insert(ch)),
        ...(s.length===6?[]:['012345','6789ab','cdef'].map((g,i)=>item('hex'+i,g,'',()=>chars(g,c=>hex(s+c),()=>hex(s),'U+'+s)))),
        s&&item('erase','Erase digit','',()=>hex(s.slice(0,-1))),goBack(more)
      ],display())
    }
    const more=()=>this.show(title,'Editing & characters',[
      item('case',upper?'Lowercase':'Uppercase','',()=>{upper=!upper;main()}),
      item('symbols','Numbers & symbols','',symbols),
      item('unicode','Unicode character','By code point',()=>hex('')),
      past.length&&item('undo','Undo last change','',()=>{future.push(value);value=past.pop();main()}),
      future.length&&item('redo','Redo','',()=>{past.push(value);value=future.pop();main()}),
      value&&item('clear','Clear text','Undo available',()=>update('')),
      item('cancel','Cancel editing','Keep the original',leave),goBack(main)
    ],display())
    const main=()=>this.show(title,[...value].length+' / '+cap+' characters',[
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
}
