// Unresolved is a real value. A forecast never fills an entry in an
// authored table unless the caller requests a distinct speculative copy.
export const unknown='?'
export const emptyLaw='?'.repeat(64)
export const featureNames=['left','center','right','before','edge','odd beat']
export const range=n=>Array.from({length:n},(_,i)=>i)
export function requireThat(test,why){if(!test)throw new Error(why)}
export function integer(value,min,max){return Number.isSafeInteger(value)&&min<=value&&value<=max}
export function exactKeys(object,keys){
  return object!==null&&typeof object==='object'&&!Array.isArray(object)&&
    Object.keys(object).length===keys.length&&keys.every(k=>Object.hasOwn(object,k))
}
export function validLaw(law){
  return typeof law==='string'&&law.length===64&&!/[^01?]/.test(law)
}
export function known(law){return [...law].filter(v=>v!==unknown).length}
export function replaceChar(text,i,value){
  requireThat(integer(i,0,text.length-1)&&typeof value==='string'&&value.length===1,'Invalid character change')
  return text.slice(0,i)+value+text.slice(i+1)
}
export function stage(width=9,height=12){
  requireThat(integer(width,1,16)&&integer(height,2,24),'Invalid stage')
  return {width,height,wrap:false,seed:'0'.repeat(width),pins:'?'.repeat((height-1)*width)}
}
export function validStage(s){
  return exactKeys(s,['width','height','wrap','seed','pins'])&&integer(s.width,1,16)&&integer(s.height,2,24)&&
    typeof s.wrap==='boolean'&&typeof s.seed==='string'&&s.seed.length===s.width&&!/[^01]/.test(s.seed)&&
    typeof s.pins==='string'&&s.pins.length===(s.height-1)*s.width&&!/[^01?]/.test(s.pins)
}
export function changeSize(s,width,height){
  requireThat(validStage(s),'Invalid stage')
  const next=stage(width,height)
  next.wrap=s.wrap
  next.seed=s.seed.slice(0,width).padEnd(width,'0')
  for(let y=1;y<Math.min(s.height,height);y++){
    const old=s.pins.slice((y-1)*s.width,y*s.width).slice(0,width)
    const start=(y-1)*width
    next.pins=next.pins.slice(0,start)+old+next.pins.slice(start+old.length)
  }
  return next
}
export function cellEdit(s,x,y,value){
  requireThat(validStage(s)&&integer(x,0,s.width-1)&&integer(y,0,s.height-1),'Invalid position')
  requireThat(value==='0'||value==='1'||(y>0&&value==='?'),'Invalid cell')
  return y===0 ? {...s,seed:replaceChar(s.seed,x,value)}:
    {...s,pins:replaceChar(s.pins,(y-1)*s.width+x,value)}
}
export function patternAt(last,before,x,y,wrap){
  const w=last.length
  const bit=k=>k>=0&&k<w?Number(last[k]):wrap?Number(last[(k+w)%w]):0
  return bit(x-1)+2*bit(x)+4*bit(x+1)+8*Number(before[x])+16*Number(x===0||x===w-1)+32*(y%2)
}
export function parts(code){
  requireThat(integer(code,0,63),'Invalid situation')
  return featureNames.map((_,i)=>code>>i&1)
}
export function neighborhood(code){
  const [l,c,r,b,e,o]=parts(code)
  return {row:[l,c,r].map(n=>n?'●':'○').join(' '),before:!!b,edge:!!e,odd:!!o}
}
export function situation(code){
  const state=neighborhood(code)
  return [state.row,state.before?'lit before':'dark before',state.edge?'edge':'inside',state.odd?'odd':'even'].join('  ·  ')
}
// Entries can be variables in different techniques. A strip of technique
// indices lets a later scene switch rules without changing earlier evidence.
export function interpret(s,laws,schedule=null){
  requireThat(validStage(s),'Invalid stage')
  if(typeof laws==='string')laws=[laws]
  requireThat(Array.isArray(laws)&&integer(laws.length,1,8)&&range(laws.length).every(i=>validLaw(laws[i])),'Invalid technique')
  const order=schedule??'0'.repeat(s.height-1)
  requireThat(typeof order==='string'&&order.length===s.height-1&&[...order].every(c=>/^[0-7]$/.test(c)&&Number(c)<laws.length),'Invalid sequence')
  const rows=[s.seed],facts=[...s.seed].map(()=>({source:'seed'})),uses=new Map()
  let earlier='0'.repeat(s.width)
  for(let y=1;y<s.height;y++){
    const last=rows[y-1],bank=Number(order[y-1]),law=laws[bank]
    let row=''
    const pending=new Map()
    for(let x=0;x<s.width;x++){
      const pin=s.pins[(y-1)*s.width+x]
      const code=patternAt(last,earlier,x,y,s.wrap)
      const value=pin==='?'?law[code]:pin
      const source=pin==='?'?'rule':'pin'
      row+=value
      facts.push({source,code,bank})
      if(source==='pin')continue
      const index=64*bank+code
      if(value==='?'){
        if(!pending.has(index))pending.set(index,{code,x,y,bank,columns:[]})
        pending.get(index).columns.push(x)
      }else{
        uses.set(index,(uses.get(index)||0)+1)
      }
    }
    rows.push(row)
    if(pending.size){
      const questions=Array.from(pending.values())
      return {complete:false,rows,uses,facts,ask:questions[0],questions}
    }
    earlier=last
  }
  return {complete:true,rows,uses,facts,ask:null,questions:[]}
}

export function answer(law,code,value,{revise=false}={}){
  requireThat(validLaw(law)&&integer(code,0,63)&&['0','1','?'].includes(value),'Invalid answer')
  requireThat(revise||law[code]==='?'||law[code]===value,'Existing instruction needs explicit revision')
  return replaceChar(law,code,value)
}
export function withReply(laws,question,value){
  const copy=laws.slice()
  requireThat(integer(question.bank,0,copy.length-1),'Unknown technique')
  copy[question.bank]=answer(copy[question.bank],question.code,value)
  return copy
}
export function gridFor(result,s){
  return result.rows.join('').padEnd(s.height*s.width,'?')
}
export function difference(first,second){
  requireThat(first.length===second.length,'Different dimensions')
  let changed=0,lit=0,dark=0,uncertain=0
  for(let i=0;i<first.length;i++){
    if(first[i]===second[i])continue
    changed++
    if(second[i]==='?')uncertain++
    else if(second[i]==='1')lit++
    else dark++
  }
  return {changed,lit,dark,uncertain}
}
export function cert(s,law){
  const result=interpret(s,law)
  requireThat(result.complete,'An answer is missing')
  return Array.from(result.uses.keys()).map(code=>[code,law[code]])
}
export function learnFromGrid(s,grid){
  requireThat(validStage(s)&&typeof grid==='string'&&grid.length===s.height*s.width&&!/[^01]/.test(grid)&&grid.startsWith(s.seed),'Supply a complete grid with this first row')
  let law=emptyLaw
  const conflicts=[]
  for(let y=1;y<s.height;y++){
    const prev=grid.slice((y-1)*s.width,y*s.width)
    const old=y===1?'0'.repeat(s.width):grid.slice((y-2)*s.width,(y-1)*s.width)
    for(let x=0;x<s.width;x++){
      const i=y*s.width+x,v=grid[i],pin=s.pins[i-s.width]
      if(pin!=='?'){
        requireThat(pin===v,'A locked cell cannot change')
        continue
      }
      const code=patternAt(prev,old,x,y,s.wrap)
      if(law[code]!=='?'&&law[code]!==v)conflicts.push({x,y,code,value:v})
      else law=answer(law,code,v)
    }
  }
  return {law,conflicts}
}
// For any target sheet use the majority value of each repeated situation
// and pin only minority occurrences. This minimizes pin count exactly for
// the given target. No other combination can beat the per-context minima.
export function synthesize(s,grid){
  requireThat(validStage(s)&&typeof grid==='string'&&grid.length===s.width*s.height&&!/[^01]/.test(grid)&&grid.startsWith(s.seed),'Invalid target')
  const slots=range(64).map(()=>[[],[]])
  for(let y=1;y<s.height;y++){
    const prev=grid.slice((y-1)*s.width,y*s.width)
    const old=y===1?'0'.repeat(s.width):grid.slice((y-2)*s.width,(y-1)*s.width)
    for(let x=0;x<s.width;x++){
      const i=y*s.width+x,bit=grid[i],pin=s.pins[i-s.width]
      if(pin!=='?'){requireThat(pin===bit,'A pin conflicts with the example');continue}
      slots[patternAt(prev,old,x,y,s.wrap)][Number(bit)].push(i-s.width)
    }
  }
  let law=emptyLaw,pins=s.pins,count=0
  for(let code=0;code<64;code++){
    const [off,on]=slots[code]
    if(off.length+on.length===0)continue
    const value=Number(on.length>off.length)
    law=answer(law,code,String(value))
    for(const i of slots[code][1-value]){
      pins=replaceChar(pins,i,String(1-value))
      count++
    }
  }
  const next={...s,pins}
  const run=interpret(next,law)
  requireThat(run.complete&&gridFor(run,next)===grid,'No exact replay')
  return {law,stage:next,count}
}
// An effect-free projection. Different applications decide what an active
// cell means. No raw code or remote actions can be represented by a law.
export function projectRows(result,items,values=[false,true]){
  requireThat(result.complete&&Array.isArray(items)&&items.length===result.rows[0].length&&Array.isArray(values)&&values.length===2,'Incomplete projection')
  return result.rows.map((row,beat)=>items.map((item,i)=>({beat,item,value:values[Number(row[i])]})))
}
