// Explicitly scoped. Read visible action labels only. Do not read values,
// selectors from remote scripts, editable content, forms or nested documents.
const selector='button,a[href],summary,[role="button"]'
const excluded='form,input,textarea,select,[contenteditable]:not([contenteditable="false"]),[inert],[hidden],[aria-hidden="true"],[aria-disabled="true"],[data-one-button-skip]'
const blocked=/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u

function accessibleName(el){
  const name=String(el.getAttribute('aria-label')||el.innerText||el.getAttribute('title')||'').trim().replace(/\s+/gu,' ')
  if(!name||name.length>100||blocked.test(name))return null
  return name
}

export function inspectElement(el,doc){
  if(!el?.isConnected||typeof el.click!=='function'||el.ownerDocument!==doc||!el.matches(selector)||el.closest(excluded)||
     el.matches(':disabled,[disabled],[form],[download]')||el.isContentEditable||
     el.querySelector('input,textarea,select,[contenteditable],iframe,object,embed'))return null
  const win=doc.defaultView,tag=el.localName
  if(!['a','summary','button'].includes(tag)&&el.getAttribute('role')!=='button')return null
  if(el.checkVisibility&&!el.checkVisibility({opacityProperty:true,visibilityProperty:true,contentVisibilityAuto:true}))return null
  const b=el.getBoundingClientRect()
  if(!(b.width>=5&&b.height>=5))return null
  const x=Math.floor(b.left+b.width/2),y=Math.floor(b.top+b.height/2)
  if(x<0||x>=win.innerWidth||y<0||y>=win.innerHeight)return null
  const hit=doc.elementFromPoint(x,y)
  if(!hit||hit.closest(selector)!==el)return null
  let href='',host=''
  if(tag==='a'){
    let link
    try{link=new URL(el.getAttribute('href'),el.baseURI)}catch{return null}
    if(!/^https?:$/.test(link.protocol)||link.username||link.password||!['','_self','_blank'].includes(el.target))return null
    href=link.href;host=link.host
  }
  const name=accessibleName(el)
  if(!name)return null
  const descriptor=[tag,name,href,el.target||'',el.getAttribute('role'),el.getAttribute('aria-expanded'),
    el.getAttribute('aria-pressed'),el.getAttribute('aria-checked'),el.getAttribute('title'),el.getAttribute('type'),
    tag==='summary'?el.parentElement?.open:null,b.left,b.top,b.width,b.height]
  return {element:el,name,host,x,y,frame:[b.left,b.top,b.width,b.height],signature:JSON.stringify(descriptor)}
}

function environment(doc){
  const w=doc.defaultView
  return JSON.stringify([doc.location.href,w.innerWidth,w.innerHeight,w.scrollX,w.scrollY,w.devicePixelRatio])
}

export function capturePage(doc,limit=256){
  const rows=[],before=environment(doc)
  const list=doc.querySelectorAll(selector)
  const end=Math.min(4000,list.length)
  let i=0
  for(;i<end&&rows.length<limit;i++){
    const row=inspectElement(list[i],doc)
    if(row)rows.push(row)
  }
  rows.sort((a,b)=>a.y-b.y||a.x-b.x)
  if(environment(doc)!==before)return {rows:[],before,partial:true}
  return {rows,before,partial:i<list.length}
}

export function clusters(rows){
  const spots=[]
  for(const row of rows) {
    let nearest=null,distance=42**2
    for(const group of spots){
      const d=(row.x-group.x)**2+(row.y-group.y)**2
      if(d<distance){nearest=group;distance=d}
    }
    if(nearest)nearest.items.push(row)
    else spots.push({x:row.x,y:row.y,items:[row]})
  }
  return spots
}

export function sameView(doc,snapshot){
  return environment(doc)===snapshot.before
}

export function sameDestination(doc,snapshot,row){
  if(doc.visibilityState!=='visible'||!doc.hasFocus()||!snapshot.rows.includes(row)||!sameView(doc,snapshot))return false
  const current=inspectElement(row.element,doc)
  return current!==null&&current.signature===row.signature&&current.element===row.element
}

export function sections(rows){
  const n=Math.min(5,rows.length)
  if(!n)return []
  const count=Math.floor(rows.length/n),tail=rows.length%n
  const edge=i=>count*i+Math.min(i,tail)
  return Array.from({length:n},(_,i)=>rows.slice(edge(i),edge(i+1)))
}
