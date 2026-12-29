// Keep the printed grid stationary. The same HTML buttons serve switch,
// keyboard, touch and pointer access. No invisible controls are activated.
function node(tag,cls,text=''){
  const n=document.createElement(tag)
  n.className=cls
  n.textContent=text
  return n
}
export function keyView(panel,info,buttons){
  const used=new Set()
  const target=(id,cls)=>{
    const key=buttons.find(x=>x.dataset.command===id)
    if(!key)return null
    key.classList.add(cls)
    if(info.guided)key.dataset.order=String(buttons.indexOf(key)+1)
    used.add(key)
    return key
  }
  const header=node('div','key-header')
  const name=node('h1','brand','One Button')
  name.prepend(document.querySelector('.brand svg').cloneNode(true))
  header.append(name,node('span','key-count',info.text.length+' / '+info.limit))
  const draft=node('div','key-draft')
  draft.setAttribute('role','status')
  draft.setAttribute('aria-label','Draft')
  const text=node('p',info.text?'':'empty',info.text||'Your words here')
  if(info.text&&info.rows)text.append(node('span','insertion'))
  draft.append(text)
  panel.replaceChildren(header,draft)
  panel.classList.toggle('reading',!info.rows)
  panel.classList.toggle('guided',!!info.guided)
  if(!info.rows){draft.scrollTop=draft.scrollHeight;return used}
  const typing=info.activeRow===undefined
  const top=node('div','key-bar')
  const space=target('pad-space','key-space')
  if(space){
    space.textContent='Space'
    space.setAttribute('aria-label','Add a space')
    top.append(space)
  }
  if(typing&&info.hints.length){
    for(const [i,token] of info.hints.entries()){
      const button=target('offer-'+i,'key-offer')
      button.setAttribute('aria-label','Add '+token)
      button.replaceChildren(node('span','add','+'),node('span','suffix',token))
      top.append(button)
    }
  }else{
    const hint=typing?(info.room?'Select a row below':'No space left'):'Select a character in the lit row'
    top.append(node('span','key-hint',hint))
  }
  panel.append(top)
  const group=node('div','key-grid')
  for(const [i,chars] of info.rows.entries()){
    const selectable=target('row-'+i,'key-row')
    const row=selectable||node('div','key-row')
    const active=i===info.activeRow
    row.classList.toggle('active-row',active)
    row.classList.toggle('muted-row',!selectable&&!active)
    row.replaceChildren()
    if(selectable)row.setAttribute('aria-label','Row '+[...chars].join(' '))
    for(const [j,ch] of [...chars].entries()){
      const slot=active?target('key-'+j,'key-letter'):node('span','key-cap')
      slot.textContent=ch
      if(active)slot.setAttribute('aria-label','Add '+ch)
      row.append(slot)
    }
    group.append(row)
  }
  panel.append(group)
  const foot=node('div','key-foot')
  const mode={joint:'Guided order · Shortcuts',order:'Guided order',limited:'Fixed order · Shortcuts',fixed:'Fixed order'}
  const next=node('span','up-next','Draft only')
  next.id='next-choice'
  foot.append(node('span','',info.personal?'Using saved words':mode[info.policy]),next)
  panel.append(foot)
  draft.scrollTop=draft.scrollHeight
  return used
}
