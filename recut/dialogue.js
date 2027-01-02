import {scanner} from './scan-tree.js'
import {feasible,check,integer,satisfies,duration,fit,sum,realize} from './timing.js'

// A timing language over every feasible DURATION vector. The source crop
// is a separate decision. Use bounded linear storage for very large reels.
export const exactCells=320000
const factor=m=>2*m
function bands(slot,d){
  const m=slot.m
  return [[slot.lo,slot.hi,1],[d-Math.floor(m/5),d+Math.floor(m/5),8],
    [d-Math.floor(m/20),d+Math.floor(m/20),48],[d,d,factor(m)]]
    .map(([a,b,k])=>[Math.max(a,slot.lo),Math.min(b,slot.hi),BigInt(k)])
    .filter(([a,b])=>a<=b)
}
function weight(bands,d){
  let result=0n
  for(const [a,b,k] of bands)if(d>=a&&d<=b)result+=k
  return result
}

// Exact suffix counts by convolution with a few flat intervals. Each row
// is indexed only over reachable absolute boundaries. BigInt preserves
// low-probability tails, including when a project has >2^53 legal cuts.
function table(r,terms){
  const n=r.slots.length,rows=new Array(n+1)
  rows[n]=[1n]
  for(let i=n-1;i>=0;i--){
    const a=r.edges[i],b=r.edges[i+1],next=rows[i+1],pre=new Array(next.length+1)
    pre[0]=0n
    for(let j=0;j<next.length;j++)pre[j+1]=pre[j]+next[j]
    const slots=terms[i],row=new Array(a.hi-a.lo+1)
    for(let t=a.lo;t<=a.hi;t++){
      let value=0n
      for(const [l,h,k] of slots){
        const low=Math.max(0,t+l-b.lo),high=Math.min(next.length,t+h-b.lo+1)
        if(high>low)value+=k*(pre[high]-pre[low])
      }
      row[t-a.lo]=value
    }
    rows[i]=row
  }
  return rows
}
const width=edge=>edge.hi-edge.lo+1
export function count(spec){
  const r=feasible(spec)
  if(!r)return 0n
  if(sum(r.edges.map(width))>exactCells)return null
  return table(r,r.slots.map(s=>[[s.lo,s.hi,1n]]))[0][0]
}
function interval(r,i,t){
  const a=r.slots[i],b=r.edges[i+1]
  return [Math.max(a.lo,b.lo-t),Math.min(a.hi,b.hi-t)]
}

// Alphabetic midpoint code with unary edges removed. Every leaf is reached
// within ceil(log2(1/p))+1 binary answers for its conditional mass p.
// Use integer comparisons even when the personal odds are extreme.
function split(pre,first,last){
  const den=2n*pre.at(-1),mid=j=>pre[j]+pre[j+1]
  const l=mid(first),h=mid(last)
  let scale=2n
  while(l*scale/den===h*scale/den)scale<<=1n
  const boundary=(l*scale/den+1n)*den
  let a=first,b=last
  while(a+1<b){
    const j=(a+b)>>1
    if(mid(j)*scale<boundary)a=j
    else b=j
  }
  return a
}

// The personal channel and a UNIFORM DISTRIBUTION OVER WHOLE LEGAL CUTS
// each receive half the prior. The posterior mixture is reweighted at
// every answer. A rejected source rhythm cannot exclude any legal vector.
export function dialogue(raw,idea=null,{balanced=false,clock=null,framing=null}={}){
  const spec=structuredClone(raw),r=feasible(spec)
  check(r,'Resolve conflicting promises first.')
  if(idea)check(satisfies(spec,idea),'Start with a feasible suggestion.')
  const n=spec.spans.length
  const want=idea?.map(duration)??spec.spans.map(m=>Math.round(m*spec.target/sum(spec.spans)))
  const exact=!balanced&&sum(r.edges.map(width))<=exactCells
  const terms=r.slots.map((s,i)=>bands(s,want[i]))
  const unif=exact?table(r,terms.map(x=>[x[0]])):null
  const model=exact&&idea?table(r,terms):null
  const total=unif?.[0][0]??null,prior=model?.[0][0]??1n
  const stack=[]
  let cached=null,serial=0
  let state={ds:[],at:0,mult:1n,low:0,high:Infinity}
  function normalize(){
    while(state.ds.length<n){
      const i=state.ds.length,[lo,hi]=interval(r,i,state.at)
      state.low=Math.max(state.low,lo);state.high=Math.min(state.high,hi)
      if(state.low!==state.high)break
      const d=state.low
      state.ds.push(d);state.at+=d
      if(model)state.mult*=weight(terms[i],d)
      state.low=0;state.high=Infinity
    }
  }
  function query(){
    const {ds,at,low,high,mult}=state,i=ds.length
    if(i===n)return {serial,done:true,ds:ds.slice(),answers:stack.length,remaining:1n}
    if(!exact)return {serial,done:false,i,at,low,high,edge:Math.floor((low+high)/2),remaining:null,
      first:0,answers:stack.length}
    if(!cached||cached.i!==i||cached.at!==at||cached.mult!==mult){
      const [l,h]=interval(r,i,at),pre=[0n],numbers=[0n]
      for(let d=l;d<=h;d++){
        const j=at+d-r.edges[i+1].lo,u=unif[i+1][j]
        const m=model?model[i+1][j]*weight(terms[i],d)*mult:0n
        const v=prior*u+(model?total*m:0n)
        pre.push(pre.at(-1)+v);numbers.push(numbers.at(-1)+u)
      }
      cached={i,at,mult,l,pre,numbers,scan:clock?scanner(pre,clock):null}
    }
    const {pre,l,numbers}=cached,left=low-l,right=high-l
    if(cached.scan){
      const bins=cached.scan(left,right).map(([a,b])=>[l+a,l+b])
      return {serial,done:false,i,at,low,high,bins,remaining:numbers[right+1]-numbers[left],answers:stack.length}
    }
    const edge=split(pre,left,right)+l
    const first=pre[edge-l+1]-pre[left]>=pre[right+1]-pre[edge-l+1]?0:1
    return {serial,done:false,i,at,low,high,edge,first,remaining:numbers[right+1]-numbers[left],answers:stack.length}
  }
  function answer(which,id){
    const q=query()
    check(!q.done&&integer(which,0,q.bins?q.bins.length-1:1)&&id===serial,'Review the current timing question.')
    stack.push({...state,ds:state.ds.slice()})
    if(q.bins){state.low=q.bins[which][0];state.high=q.bins[which][1]}
    else if(which===0)state.high=q.edge
    else state.low=q.edge+1
    serial++
    normalize()
    return query()
  }
  function undo(id){
    check(id===serial&&stack.length,'No earlier answer.')
    state=stack.pop();serial++
    return query()
  }
  // Complete an admissible witness without making that choice on behalf
  // of the user. Either branch can be rehearsed before answering.
  const base=framing||idea?structuredClone(framing??idea):null
  function witness(which=null){
    const q=query()
    check(which===null||!q.done&&integer(which,0,q.bins?q.bins.length-1:1))
    const ds=state.ds.slice()
    let t=state.at
    for(let i=ds.length;i<n;i++){
      let [lo,hi]=interval(r,i,t)
      if(i===q.i){
        if(q.bins&&which!==null){lo=q.bins[which][0];hi=q.bins[which][1]}
        else{
          lo=which===1?q.edge+1:q.low
          hi=which===0?q.edge:q.high
        }
      }
      const d=fit(want[i],lo,hi)
      ds.push(d);t+=d
    }
    return realize(spec,ds,base,true)
  }
  normalize()
  return Object.freeze({query,answer,undo,witness,total,personalized:!!model})
}
