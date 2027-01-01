import {Station,linesOf} from './station.js'
import {Pad,Shelf} from './pad.js'
import {demonstrations,visibleLine} from './session.js'
import {Conductor} from '../workshop/conductor.js'

const by=id=>document.getElementById(id)
const text=(id,v)=>{by(id).textContent=v}
const now=()=>performance.now()
function element(tag,value,css){
  const n=document.createElement(tag)
  if(value!==undefined)n.textContent=value
  if(css)n.className=css
  return n
}
function reveal(scroller,box){
  // Scroll inside the list, never move the switch under the user's hand.
  if(!box||!box.getBoundingClientRect)return
  const outer=scroller.getBoundingClientRect(),inner=box.getBoundingClientRect()
  if(inner.top<outer.top||inner.bottom>outer.bottom){
    scroller.scrollTop+=inner.top-outer.top-Math.max(0,(outer.height-inner.height)/2)
  }
}
function localVoice(){
  const choices=window.speechSynthesis?.getVoices()?.filter(v=>v.localService)??[]
  return choices.find(v=>v.lang.startsWith('en'))??choices[0]
}
function silence(){window.speechSynthesis?.cancel()}
function speak(words){
  const v=localVoice()
  if(!v)return
  const line=new SpeechSynthesisUtterance(words)
  line.voice=v;line.lang=v.lang
  window.speechSynthesis.speak(line)
}
function save(data,name,type){
  const url=URL.createObjectURL(new Blob([data],{type}))
  const a=document.createElement('a')
  a.href=url;a.download=name;document.body.append(a)
  try{a.click()}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
}

export function preview(pad,p,lit){
  const v=p.view,f=v.frame,sample=lit?.view?.sample
  if(v.message){
    const f=v.message
    const future=lit?.view?.draft
    const updated=future??f.proposed
    const base=f.parts?f.parts.join(''):f.original
    const editing=['writing','read','large'].includes(f.key)||!!f.groups
    const shown=editing?f.proposed:base||updated||'Your words will appear here.'
    const original=f.original&&f.original!==base&&(!updated||updated===base)
    return {name:v.section?'Selection draft':'My words',rows:[{before:shown}],split:false,line:undefined,word:f,shown,
      label:f.groups?(future?'If you choose this':'Letter groups in order'):editing?f.title:future!==undefined?'If you choose '+lit.label:original?'Original wording':updated&&updated!==base?'Proposed wording':f.key==='words'?'Private display':'Your wording',
      left:f.groups?future??f.note:editing?'':future??(updated&&base!==updated?updated:original?f.original:'Choose a word to change it.'),
      right:'',count:0}
  }
  let line=lit?.view?.line??v.line??f?.line
  const invented=f?.key==='probe'
  const before=sample?.text??v.incoming??pad.current.text
  let rows=sample?null:(lit?.view?.forecast??v.table)
  if(invented){
    rows=[{before:f.original}]
    line=0
  }else if(!rows)rows=linesOf(before).map(r=>({before:r.value}))
  const split=!!rows[0]&&rows[0].after!==undefined&&!sample
  let label='',left='',right=''
  const value=lit?.view?.glimpse
  if(v.passage!==undefined){label='Exact text';left=v.passage}
  else if(v.writing!==undefined){label='Writing';left=v.writing+'▏'}
  else if(sample){label='Example';left=sample.name}
  else if(v.preview){({before:left,after:right,label}=v.preview)}
  else if(f){
    const focus=f.key==='ask'||invented
    label=invented?'Invented · never inserted':f.key==='writing'?'Just this line':f.key==='read'?'Reading':
      f.key==='ready'?'Before and after':f.emphasis||'Line '+(f.line+1)
    left=f.key==='read'?f.emphasis:f.original
    right=f.key==='read'?'':lit?.view?.draft??value??f.proposed
    if(focus&&!invented)label='Line '+(f.line+1)+' · '+f.emphasis
    if(lit?.view?.draft!==undefined)label='If you choose '+lit.label
    if(v.approval)label='Check both versions'
    if(f.key==='writing'){left=f.proposed;right=''}
  }else if(typeof line==='number'){
    label='Line '+(line+1);left=rows[line]?.before||'〔Empty〕'
  }else if(v.incoming){label='Proposed input';left='Check these lines first.'}
  else if(v.home){
    label=pad.past.length?'On this pad':'One switch'
    left=pad.past.length?'Undo is available.':'Start with any line.'
  }else{
    label='On this pad';left=pad.current.name
  }
  return {rows,split,line,label,left,right,invented,forecast:!!lit?.view?.forecast,count:f?.remaining||0,name:invented?'What if?':sample?.name??(v.incoming?'New text':pad.current.name)}
}

export function mount(){
  let store=null
  const params=new URLSearchParams(location.search)
  const switchApps=typeof globalThis.oneButtonSwitchApps==='function'?globalThis.oneButtonSwitchApps:null
  const ephemeral=!!switchApps||params.has('trial')||params.has('words')
  if(!ephemeral)try{store=window.localStorage}catch{}
  const pad=new Pad(demonstrations[0],new Shelf(store))
  const buttons=[]
  let previous=-1,request=0,drive,tabbing=false,reading=false,speaking=null
  const held=new Set()
  const editor=new Station(pad,{
    switchApps,
    changed:page=>drive.open(page),
    pause:()=>drive.rest(),
    speech:()=>!!localVoice(),
    retime:()=>{drive.stepFloor=0},
    personalFile:body=>save(body+'\n','My-words.message.json','application/json'),
    speakMessage:(message,done)=>{
      const v=localVoice()
      if(!v)return done(false)
      drive.rest('ready')
      const utterance=new SpeechSynthesisUtterance(message)
      utterance.voice=v;utterance.lang=v.lang
      const seat={done,start:now()}
      speaking=seat
      utterance.onend=()=>{if(speaking===seat)stopVoice(true)}
      utterance.onerror=()=>{if(speaking===seat)stopVoice(false)}
      by('speaking').hidden=false
      text('said',message)
      try{window.speechSynthesis.speak(utterance)}catch{stopVoice(false)}
    },
    save
  })
  function stopVoice(ok=false){
    if(!speaking)return
    const last=speaking
    speaking=null
    if(!ok)silence()
    by('speaking').hidden=true
    text('said','')
    drive.scan.last=now()
    last.done(ok)
  }
  function documentView(p,lit){
    const view=preview(pad,p,lit)
    text('name',view.name)
    const words=view.word
    document.body.classList.toggle('word-view',!!words)
    document.body.classList.toggle('full-message',words?.key==='large')
    text('place',p.view.section?'Edit':words?'Messages':'Rewrite')
    text('size',words?(words.examples?words.examples+(words.examples===1?' example':' examples'):'One switch'):view.rows.length===1?'1 line':view.rows.length+' lines')
    text('label',view.label)
    text('original',view.left)
    text('proposed',view.right)
    by('original').hidden=!view.left
    by('arrow').hidden=!view.right||!view.left
    by('proposed').hidden=!view.right
    text('count',view.count>1?view.count.toLocaleString('en')+' meanings':'')
    const scroller=by('rows')
    by('paper').classList.toggle('split',view.split)
    by('paper').classList.toggle('invented',view.invented)
    by('columns').lastElementChild.textContent=view.forecast?'If you choose this':'Proposed'
    by('columns').hidden=!view.split
    const oldTop=scroller.scrollTop
    const entries=view.rows.map((r,i)=>{
      const n=element('div',undefined,'row'+(i===view.line?' active':''))
      n.append(element('span',String(i+1).padStart(2,'0'),'index'),element('bdi',r.before||' '))
      if(view.split){
        const waiting=r.status==='open'
        const after=element('bdi',waiting?visibleLine(r):r.after||' ')
        if(r.status==='missing')after.append(element('em','Kept · missing field'))
        else if(r.status==='kept')after.append(element('em','Kept'))
        else if(r.override)after.append(element('em','Only here'))
        n.append(after)
      }
      return n
    })
    if(words){
      const body=element('div',undefined,'message')
      let activePart
      if(words.groups){
        const {cells,pins,position,text:base}=words.groups
        body.append(element('bdi',base,'written'))
        const sequence=element('div',undefined,'letter-strip')
        cells.forEach((s,k)=>{
          const chip=element('span',s,'letter-place'+(pins[k]!=='.'?' chosen':'')+(k===position?' marked':''))
          if(k===position)activePart=chip
          chip.dataset.number=String(k+1)
          sequence.append(chip)
        })
        const empty=element('span','Choose a group for your first letter.','letter-hint')
        body.append(cells.length?sequence:base?element('span','▏'):empty)
      }else if(words.parts&&words.key!=='large'&&words.key!=='read'&&words.key!=='writing'){
        words.parts.forEach((s,k)=>{
          const token=element('span',s||'')
          if(k%2===1){
            token.className='term'
            token.dataset.number=String((k+1)/2)
            if(!s)token.textContent='∅'
          }
          if(words.selected.includes(k)||words.position===k)token.classList.toggle('marked',true)
          if(words.position===k)activePart=token
          body.append(token)
        })
      }else body.textContent=view.shown
      scroller.replaceChildren(body)
      scroller.scrollTop=words.key==='writing'||words.groups?scroller.scrollHeight:oldTop
      if(activePart)reveal(scroller,activePart)
    }else scroller.replaceChildren(...entries)
    if(!words)scroller.scrollTop=oldTop
    if(view.line!==undefined)reveal(scroller,entries[view.line])
    const compare=by('compare')
    compare.scrollTop=p.view.writing!==undefined||p.view.frame?.key==='writing'?compare.scrollHeight:0
  }
  function change(kind){
    const {scan,page:p}=drive,serial=drive.serial
    const running=scan.running
    const lit=running?p.items[scan.index]:null
    if(reading){silence();reading=false}
    if(kind==='page'||previous!==serial){
      previous=serial
      document.body.classList.toggle('large',editor.prefs.large)
      by('open').disabled=!p.view.home||!!drive.layer
      by('settings').disabled=!!drive.layer
      by('question').scrollTop=0
      by('rows').scrollTop=0
      text('mode',drive.layer==='recover'?'Rest & resume':drive.layer==='clarify'?'Check your choice':
        p.view.review?'Review':p.view.frame?.key==='probe'?'Optional test':p.view.frame?.key==='ask'?'Your decision':
        p.view.frame?.key==='ready'?'Preview':p.view.home?'One switch':p.view.section?'Selected text':p.view.message?'My words':'Rewrite')
      text('title',p.title)
      text('lead',p.toast||p.lead)
      buttons.length=0
      p.items.forEach((v,i)=>{
        const b=element('button',undefined,'choice')
        b.type='button';b.dataset.choice=v.id
        const idx=element('span',String(i+1).padStart(2,'0'),'num')
        idx.setAttribute('aria-hidden','true')
        const x=element('span')
        x.append(element('bdi',v.label))
        if(v.hint)x.append(element('small',v.hint))
        const arrow=element('span','→','pointer')
        arrow.setAttribute('aria-hidden','true')
        b.append(idx,x,arrow)
        b.addEventListener('click',()=>{if(!document.hidden)drive.direct(i,serial)})
        buttons.push(b)
      })
      by('list').replaceChildren(...buttons)
      by('list').scrollTop=0
    }
    buttons.forEach((b,i)=>{
      const active=running&&i===scan.index
      b.classList.toggle('chosen',active)
      if(active)b.setAttribute('aria-current','true')
      else b.removeAttribute('aria-current')
    })
    if(running)reveal(by('list'),buttons[scan.index])
    documentView(p,lit)
    const rest=scan.phase==='rest'||scan.phase==='blur'
    const caption=running?'Choose highlighted':rest?'Resume':'Start highlight'
    by('switch').classList.toggle('running',running)
    by('switch').setAttribute('aria-label',running?'Choose '+lit.label:caption)
    text('verb',caption)
    text('position',running?(scan.index+1)+' / '+p.items.length:p.items.length+(p.items.length===1?' choice':' choices'))
    text('hint',running?'Press Space to choose. Wait '+editor.prefs.cycles+(editor.prefs.cycles===1?' round':' rounds')+' to rest.':
      rest?'Paused. Press once for slower options.':'Press Space or the button to start. Press again to choose.')
    text('privacy',pad.shelf.protected?'Saved library protected':pad.shelf.store?'Text stays in this tab · Saved rules stay in this browser':'Text and rules stay in this tab')
    if(editor.prefs.click)text('hint',running?'Click anywhere to choose. Wait to rest.':'Click anywhere to start or resume.')
    if(p.view.message)text('privacy',p.view.protected?'Saved words protected':p.view.temporary?'Messages in this tab only':'Saved messages contain full wording')
    if(p.view.section)text('privacy','Local draft · No personal examples opened')
    const full=[p.title,p.toast||p.lead,p.view.passage,p.view.message?.proposed,p.view.frame?.original,p.view.frame?.proposed].filter(Boolean).join('. ').replace(/([.?!])\. /g,'$1 ')
    const spoken=lit?[lit.label,lit.hint].filter(Boolean).join('. '):rest?'Paused. Press once to resume.':''
    text('notice',[kind==='page'?full:'',spoken].filter(Boolean).join('. '))
    if(editor.prefs.read&&spoken){
      reading=true
      speak(spoken)
    }
    if(!running)by('fill').style.transform='scaleX(0)'
  }
  drive=new Conductor(editor,now,change)
  function frame(){
    request=0
    if(!drive.scan.running)return
    drive.tick()
    if(drive.scan.running){
      by('fill').style.transform='scaleX('+drive.scan.progress(now())+')'
      schedule()
    }
  }
  function schedule(){if(!request&&drive.scan.running)request=requestAnimationFrame(frame)}
  function pulse(){
    if(document.hidden||!drive.page)return
    if(speaking){if(now()-speaking.start>=editor.prefs.guard)stopVoice(false);return}
    drive.press()
    schedule()
  }
  function pause(){
    held.clear()
    if(speaking)stopVoice(false)
    if(reading){silence();reading=false}
    if(drive.scan.running)drive.rest('blur')
  }
  function chooseFile(raw,isRule,serial){
    if(serial!==drive.serial||!editor.page.view.home)return
    try{editor.receive(raw,isRule)}
    catch(e){editor.home(isRule?'Check this rewrite file. No changes made.':e.message)}
  }
  window.addEventListener('keydown',e=>{
    if(e.key==='Tab'){tabbing=true;return}
    if(e.key==='Escape'){if(speaking)stopVoice(false);else drive.rest();return}
    if(![' ','1','Enter','F13'].includes(e.key)||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return
    if(tabbing&&e.key==='Enter'&&e.target?.localName==='button')return
    tabbing=false
    e.preventDefault()
    const key=e.code||e.key
    if(e.repeat||held.has(key))return
    held.add(key)
    pulse()
  },true)
  window.addEventListener('keyup',e=>held.delete(e.code||e.key),true)
  window.addEventListener('blur',pause)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  document.addEventListener('click',e=>{
    if(speaking){e.stopImmediatePropagation();e.preventDefault();pulse();return}
    if(!editor.prefs.click||e.target===by('file')||e.target.closest?.('a[download]'))return
    e.stopImmediatePropagation();e.preventDefault()
    pulse()
  },true)
  by('switch').addEventListener('click',pulse)
  by('pause').addEventListener('click',()=>drive.rest())
  by('settings').addEventListener('click',()=>{
    if(drive.layer)return
    const page=editor.page
    drive.scan.pause('ready')
    editor.access(()=>editor.restore(page))
  })
  by('open').addEventListener('click',()=>{
    if(!editor.page.view.home||drive.layer)return
    pause()
    const file=by('file'),serial=drive.serial
    file.value=''
    file.onchange=async()=>{
      const selected=file.files?.[0]
      file.value=''
      if(!selected||serial!==drive.serial)return
      try{
        if(selected.size>66000)throw Error('too large')
        const value=new TextDecoder('utf-8',{fatal:true}).decode(await selected.arrayBuffer())
        chooseFile(value,/\.json$/i.test(selected.name),serial)
      }catch{if(serial===drive.serial)editor.home('Choose a small UTF-8 text or rewrite file.')}
    }
    file.click()
  })
  window.addEventListener('paste',e=>{
    if(!editor.page.view.home||drive.layer||!e.clipboardData||document.hidden)return
    e.preventDefault()
    pause()
    chooseFile(e.clipboardData.getData('text/plain'),false,drive.serial)
  })
  if(switchApps||params.has('words')||params.has('messages'))editor.words()
  else editor.home(pad.shelf.protected?'Existing library protected. Your text remains available.':'')
  if(location.protocol==='https:'&&location.hostname==='nazeeh111.github.io'&&location.pathname==='/one-button/rewrite.html'){
    const l=element('link')
    l.rel='manifest';l.href='./manifest.webmanifest';document.head.append(l)
    navigator.serviceWorker?.register('./sw.js').catch(()=>{})
  }
}
