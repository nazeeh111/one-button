// Standard-shaped deterministic event delivery to the *packaged* app.
// The canvas records calls, not pixels. No DOM layout, browser performance,
// physical input timing or accessibility evaluation is inferred from this.
import {Script,createContext} from 'node:vm'
import assert from 'node:assert/strict'
export function directorFixture(html,{prepare=false,query=''}={}){
  let serial=1,t=10000,presses=0
  const queued=new Map(),nodes={},files=[],trace=[],labels=[],blobs=new Map()
  const g=new Proxy({measureText:text=>({width:[...text].length*16})},{get(o,k){
    if(k in o)return o[k]
    if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop(){}})
    return ()=>{}
  }})
  function node(tag){
    const children=[],attrs={},handlers={}
    return {localName:tag,children,attrs,handlers,dataset:{},hidden:false,style:{setProperty(){}},textContent:'',
      replaceChildren(...ns){children.splice(0,children.length,...ns)},append(...ns){children.push(...ns)},
      addEventListener(k,f){handlers[k]=f},removeEventListener(k){delete handlers[k]},pause(){},focus(){},
      setAttribute(k,v){attrs[k]=v},removeAttribute(k){delete attrs[k]},getContext(){return g},scrollIntoView(){},
      querySelector:sel=>get(sel),remove(){},click(){if(tag==='a')files.push(blobs.get(this.href))},
      classList:{add(){},toggle(){},remove(){}}}
  }
  function get(id){return nodes[id]??=node(id)}
  const document=Object.assign(node('document'),{
    getElementById:get,createElement:node,createElementNS:(_,tag)=>node(tag),body:node('body'),
    fonts:{ready:Promise.resolve()},hidden:false
  })
  get('choices').parentElement=node('section')
  get('busy').hidden=/<div id="busy" hidden>/.test(html)
  const setup=html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1]
  get('engine').textContent=setup
  get('licenses').textContent='"MIT"'
  const context=createContext({window:node('window'),document,navigator:{},location:{search:query},URLSearchParams,performance:{now:()=>t},Intl,
    Blob,TextEncoder,structuredClone,AbortController,Path2D:class{addPath(){} lineTo(){} moveTo(){} closePath(){} arc(){} ellipse(){} rect(){} bezierCurveTo(){} quadraticCurveTo(){}},setTimeout(){},clearTimeout(){},
    requestAnimationFrame:f=>{queued.set(++serial,f);return serial},cancelAnimationFrame:i=>queued.delete(i),
    URL:{createObjectURL:b=>{blobs.set(String(++serial),b);return String(serial)},revokeObjectURL:id=>blobs.delete(id)}})
  if(prepare)return {context}
  new Script(setup).runInContext(context)
  new Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]).runInContext(context)
  const title=()=>get('question').textContent
  const busy=()=>!get('busy').hidden
  const rows=()=>[...get('choices').children,...get('utilities').children].map(x=>({
    id:x.dataset.choice,selected:x.attrs['aria-current']==='true',title:x.children.find(v=>v.localName==='strong').textContent
  }))
  const selected=()=>rows().find(b=>b.selected)?.id
  const advance=ms=>{
    const end=t+ms
    while(t<end){
      t=Math.min(end,t+50)
      const f=[...queued.values()]
      queued.clear();for(const cb of f)cb(t)
    }
  }
  const pulse=(trusted=true,repeat=false)=>{
    const event={key:' ',isTrusted:trusted,repeat,preventDefault(){}}
    if(trusted&&!repeat){
      labels.push(rows().map(x=>({id:x.id,title:x.title})))
      trace.push({t:t-10000,menu:title(),choice:busy()?'stop':selected()??'start'})
      presses++
    }
    document.handlers.keydown(event)
    document.handlers.keyup(event)
  }
  function pick(...ids){
    for(const id of ids){
      const options=rows()
      assert.ok(options.some(b=>b.id===id),title()+' missing '+id+' in '+options.map(o=>o.id))
      advance(400)
      if(!selected()){pulse();advance(400)}
      for(let step=0;step<2500&&selected()!==id;step++)advance(50)
      assert.equal(selected(),id)
      if(rows()[0]?.id!==id)advance(400)
      assert.equal(selected(),id)
      pulse()
    }
  }
  return {title,selected,rows,pulse,pick,trace,labels,files,busy,advance,
    blur:()=>context.window.handlers.blur(),
    down:repeat=>document.handlers.keydown({isTrusted:true,repeat,key:' ',preventDefault(){}}),
    up:()=>document.handlers.keyup({isTrusted:true,key:' '}),
    text:id=>get(id).textContent,
    frame:()=>get('frame-label').textContent,ready:()=>new Promise(resolve=>setImmediate(resolve)),
    stats:()=>({presses,ms:t-10000})}
}
