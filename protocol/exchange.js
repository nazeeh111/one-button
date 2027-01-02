// Learn a conserved two-place edit by contrast. The input has no media,
// text, app handles or executable code. Every interpretation stays explicit
// until the person approves more evidence. A blocked reading stays visible.
const maxItems=96,maximum=108000,cap=150
const ranking=['start','end','long','short']
const bases=['units','clock','giver','receiver','total','space']
const ok=(test,msg='Check the transfer lesson.')=>{if(!test)throw Error(msg)}
const int=(n,max=maximum)=>Number.isSafeInteger(n)&&n>=1&&n<=max
const sum=xs=>xs.reduce((a,b)=>a+b,0)
const gcd=(a,b)=>b?gcd(b,a%b):a
function ratio(name,num,den=1){
  const g=gcd(num,den)
  return [name,num/g,den/g]
}
function role(r){
  if(!Array.isArray(r))return false
  const [kind,a,b]=r
  if(ranking.includes(kind))return r.length===2&&int(a,maxItems)
  return kind==='phase'&&r.length===3&&int(a,2*maxItems)&&int(b,2*maxItems)&&a<b&&gcd(a,b)===1
}
function validMove(m){
  if(!Array.isArray(m)||m.length!==3||!role(m[0])||!role(m[1]))return false
  if(!Array.isArray(m[2])||m[2].length!==3)return false
  const [name,a,b]=m[2]
  if(!bases.includes(name)||!int(a,name==='clock'?maximum*1001:maximum)||!int(b)||gcd(a,b)!==1)return false
  if(name==='giver'||name==='total')return a<b
  if(name==='space')return a<=b
  return name!=='units'||b===1
}
function validate(state){
  const {values,limits,rate=null}=state
  ok(Array.isArray(values)&&Array.isArray(limits)&&values.length===limits.length&&int(values.length,maxItems)&&
    Array.from(limits).every((m,i)=>int(m)&&(values[i]===0||int(values[i],m)))&&sum(limits)<=maximum,
    'Check the ordered values and their capacities.')
  ok(rate===null||Array.isArray(rate)&&rate.length===2&&int(rate[0],60000)&&int(rate[1],1001),
    'Check the time unit.')
}
function mapRole(values,selector){
  const [type,a,b]=selector,n=values.length
  if(type==='phase')return Math.floor(n*a/b)
  if(a>n)return -1
  if(type==='start')return a-1
  if(type==='end')return n-a
  const sign=type==='long'?-1:1
  return values.map((_,i)=>i).sort((i,j)=>sign*(values[i]-values[j])||i-j)[a-1]
}
function roles(values,i){
  const n=values.length
  const rank=key=>['long','short'].includes(key)?
    1+values.filter((v,j)=>v===values[i]?j<i:key==='long'?v>values[i]:v<values[i]).length:
    key==='start'?i+1:n-i
  return [...ranking.map(name=>[name,rank(name)]),ratio('phase',2*i+1,2*n)]
}
function base(state,i,j,type){
  const {values,limits,rate}=state
  if(type==='clock')return rate||null
  if(type==='units')return [1,1]
  if(type==='total')return [sum(values),1]
  if(type==='space')return [limits[j]-values[j],1]
  return [values[type==='giver'?i:j],1]
}
function apply(state,m){
  const {values,limits}=state
  const i=mapRole(values,m[0]),j=mapRole(values,m[1])
  if(i<0||j<0)return {blocked:'That position is missing.'}
  if(i===j)return {blocked:'Both roles point to the same place.'}
  if(!values[i]||!values[j])return {blocked:'One of the items is omitted.'}
  const [type,a,b]=m[2],unit=base(state,i,j,type)
  if(!unit)return {blocked:'This project has no clock.'}
  const div=b*unit[1],n=a*unit[0]
  // Integer, nearest whole unit, halves upward. No silent clipping.
  const amount=Math.floor((2*n+div)/(2*div))
  if(!amount)return {blocked:'The amount rounds to zero.'}
  if(values[i]<=amount)return {blocked:'The giver would be empty.'}
  if(values[j]+amount>limits[j])return {blocked:'The receiver has too little room.'}
  const after=values.slice()
  after[i]-=amount;after[j]+=amount
  return {i,j,amount,after}
}

export function demonstrate(state,after){
  validate(state);validate({...state,values:after})
  const {values}=state
  const changed=values.map((x,i)=>x===after[i]?-1:i).filter(i=>i>=0)
  ok(changed.length===2&&sum(values)===sum(after)&&changed.every(i=>values[i]&&after[i]),
    'Move some of one item to exactly one other. Keep both nonempty.')
  const [i,j]=changed.sort((u,v)=>(values[v]-after[v])-(values[u]-after[u]))
  const count=values[i]-after[i],moves=[]
  for(const left of roles(values,i))for(const right of roles(values,j))for(const name of bases){
    const unit=base(state,i,j,name)
    if(unit){
      const m=[left,right,ratio(name,count*unit[1],unit[0])]
      ok(validMove(m))
      const actual=apply(state,m)
      ok(actual.after?.every((v,i)=>v===after[i]),'This reading fails the demonstration.')
      moves.push(m)
    }
  }
  return moves
}

export function lessons(programs){
  ok(Array.isArray(programs)&&int(programs.length,cap)&&Array.from(programs).every(validMove))
  ok(new Set(programs.map(m=>JSON.stringify(m))).size===programs.length,'Repeated reading.')
  return structuredClone(programs)
}
export function exportMoves(programs){
  return JSON.stringify({format:'OneButton/exchange-1',programs:lessons(programs)})+'\n'
}
export function importMoves(text){
  ok(typeof text==='string'&&text.length<65536)
  const obj=JSON.parse(text)
  ok(obj?.format==='OneButton/exchange-1'&&Object.keys(obj).length===2)
  return lessons(obj.programs)
}
export function predict(state,m){
  validate(state);ok(validMove(m))
  return apply(state,m)
}
export function transfer(state,programs,allows=()=>true){
  validate(state)
  const outcomes=new Map(),blocked=new Map()
  const note=(why,m)=>{
    if(!blocked.has(why))blocked.set(why,[])
    blocked.get(why).push(m)
  }
  for(const m of lessons(programs)){
    const change=apply(state,m)
    if(change.blocked){note(change.blocked,m);continue}
    const {i,j,amount}=change,key=[i,j,amount].join('/')
    if(!outcomes.has(key))outcomes.set(key,{...change,programs:[]})
    outcomes.get(key).programs.push(m)
  }
  const viable=[]
  for(const result of outcomes.values()){
    if(allows(result.after.slice())===true)viable.push(result)
    else for(const m of result.programs)note('The project rules prevent this transfer.',m)
  }
  const reasons=Array.from(blocked,([why,programs])=>({why,programs}))
  return {viable,reasons,unanimous:viable.length===1&&!reasons.length}
}

// Ask about a visible property of the resulting work. Minimize worst-case
// remaining uncertainty between distinct outcomes, breaking ties by sum of
// squares then a fixed field order. The number of syntactic aliases of an
// outcome does not give it more votes.
export function distinguish(outcomes){
  ok(outcomes.length>=2,'Choose two or more different outcomes.')
  let best=null
  for(const key of ['i','j','amount']){
    const bins=new Map()
    for(const v of outcomes){
      if(!bins.has(v[key]))bins.set(v[key],[])
      bins.get(v[key]).push(v)
    }
    if(bins.size<2)continue
    const groups=Array.from(bins,([value,items])=>({value,items})).sort((a,b)=>a.value-b.value)
    const sizes=groups.map(group=>group.items.length)
    const cost=[Math.max(...sizes),sum(sizes.map(i=>i*i)),groups.length]
    if(!best||cost.some((x,i)=>x<best.cost[i]&&cost.slice(0,i).every((v,k)=>v===best.cost[k])))best={key,groups,cost}
  }
  ok(best)
  return best
}
export function nameTerm([key,a,b]){
  const fraction=b===1?String(a):a+'/'+b
  switch(key){
    case 'start':return a===1?'First':'Number '+a+' from start'
    case 'end':return a===1?'Last':'Number '+a+' from end'
    case 'long':return a===1?'Longest':'Rank '+a+' by length'
    case 'short':return a===1?'Shortest':'Rank '+a+' by brevity'
    case 'phase':return fraction+' along the sequence'
    case 'units':return a+' '+(a===1?'unit':'units')
    case 'clock':return fraction+' '+(a===1&&b===1?'second':'seconds')
    case 'space':return fraction+' of free room'
    case 'total':return fraction+' of the total'
    case 'giver':return fraction+' of the giver'
    case 'receiver':return fraction+' of the receiver'
    default:throw Error('Unknown part of the lesson.')
  }
}
