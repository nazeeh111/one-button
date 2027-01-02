// Integer frames, half-open ranges. Source numbers are LOCAL to one slot.
// The planner never reads media, project names, user history or a clock.
export const limits=Object.freeze({shots:96,frames:108000,cells:2400000,rules:512})
export const sum=values=>values.reduce((a,b)=>a+b,0)
export const fit=(x,a,b)=>Math.max(a,Math.min(b,x))
export const check=(ok,reason='Check the timing values.')=>{if(!ok)throw Error(reason)}
export const integer=(x,l,h)=>Number.isSafeInteger(x)&&x>=l&&x<=h
export const shape=(o,fields)=>o&&typeof o==='object'&&!Array.isArray(o)&&
  Object.keys(o).length===fields.length&&fields.every(f=>Object.hasOwn(o,f))

const variants={
  keep:['from','to'],hold:['from','to'],pin:['frame','at'],cut:['at'],span:['lo','hi'],skip:[]
}
function validate(spec){
  check(shape(spec,['spans','target','rules']),'Expected source lengths, a target and promises.')
  const {spans,target,rules}=spec
  check(Array.isArray(spans)&&integer(spans.length,1,limits.shots)&&
    Array.from(spans).every(m=>integer(m,1,limits.frames)),'Check the number and size of the shots.')
  const total=sum(spans),n=spans.length
  check(total<=limits.frames&&n*total<=limits.cells,'This reel is too long. Work in shorter sections.')
  check(integer(target,1,total),'Choose a length between one frame and the full source.')
  check(Array.isArray(rules)&&rules.length<=limits.rules,'Too many promises for one reel.')
  for(const r of rules){
    check(r&&typeof r.kind==='string'&&Object.hasOwn(variants,r.kind)&&
      shape(r,['kind','i',...variants[r.kind]])&&integer(r.i,0,n-1),'Unknown editing instruction.')
    const m=spans[r.i]
    if('from' in r)check(integer(r.from,0,m-1)&&integer(r.to,r.from+1,m),'Check the source range.')
    if('at' in r)check(integer(r.at,0,total),'Check the output time.')
    if(r.kind==='pin')check(integer(r.frame,0,m-1)&&r.at<total,'Check the matching frame.')
    if(r.kind==='span')check(integer(r.lo,1,m)&&integer(r.hi,r.lo,m),'Check the shot length.')
  }
  return total
}

// A pin maps local frame f to time t. All visible frames play at unit speed,
// so source in = start + f - t. The constraints on both ends become
// intervals on two adjacent boundaries. No search over source coordinates.
function ranges(spec,fixed=true,floors=null){
  const {spans,target,rules}=spec,n=spans.length,total=sum(spans)
  const edges=Array.from({length:n+1},()=>({lo:0,hi:total}))
  const slots=spans.map(m=>({m,lo:1,hi:m,p:m,q:0,offset:null,skip:false,bounded:false}))
  edges[0].hi=0
  if(fixed)edges[n].lo=edges[n].hi=target
  function bound(i,lo,hi){
    const b=edges[i]
    b.lo=Math.max(b.lo,lo);b.hi=Math.min(b.hi,hi)
  }
  for(const r of rules){
    const {kind,i}=r,s=slots[i]
    if(kind==='cut'){bound(i+1,r.at,r.at);continue}
    if(kind==='skip'){s.skip=true;continue}
    if(kind==='span'||kind==='hold'){
      s.bounded=true
      s.lo=Math.max(s.lo,kind==='hold'?r.to-r.from:r.lo)
      s.hi=Math.min(s.hi,kind==='hold'?r.to-r.from:r.hi)
    }
    if(kind==='pin'){
      const k=r.frame-r.at
      if(s.offset!==null&&s.offset!==k)return null
      s.offset=k
      s.p=Math.min(s.p,r.frame);s.q=Math.max(s.q,r.frame+1)
    }
    if(kind==='keep'||kind==='hold'){
      s.p=Math.min(s.p,r.from);s.q=Math.max(s.q,r.to)
    }
  }
  for(let i=0;i<n;i++){
    const s=slots[i],{offset:k,p,q,m}=s
    if(s.skip){
      if(q||s.bounded)return null
      s.lo=s.hi=0
    }
    if(k!==null){bound(i,-k,p-k);bound(i+1,q-k,m-k)}
    s.lo=Math.max(s.lo,q-p,floors?.[i]??0)
    if(s.hi<s.lo)return null
  }
  // The interval of reachable integer boundaries has no holes. Forward
  // propagation calculates every reachable prefix, backward every suffix.
  for(let i=0;i<n;i++){
    const b=edges[i],s=slots[i]
    if(b.lo>b.hi)return null
    bound(i+1,b.lo+s.lo,b.hi+s.hi)
  }
  if(edges[n].lo>edges[n].hi)return null
  for(let i=n-1;i>=0;i--){
    const b=edges[i+1],s=slots[i]
    bound(i,b.lo-s.hi,b.hi-s.lo)
    s.lo=Math.max(s.lo,b.lo-edges[i].hi)
    s.hi=Math.min(s.hi,b.hi-edges[i].lo)
  }
  return {edges,slots}
}

export function feasible(spec){
  validate(spec)
  return ranges(spec)
}
export function lengths(spec){
  validate(spec)
  const r=ranges(spec,false)
  if(!r)return null
  const {lo,hi}=r.edges.at(-1)
  return hi?{lo:Math.max(1,lo),hi}:null
}

// One deletion-minimal conflict and every individual promise whose
// removal suffices. 'core' is not necessarily unique or minimum-size.
// The target, positive default durations and order remain background facts.
export function conflict(spec){
  validate(spec)
  if(ranges(spec))return null
  const idx=spec.rules.map((_,i)=>i)
  const works=ids=>!!ranges({...spec,rules:ids.map(i=>spec.rules[i])})
  const release=idx.filter(k=>works(idx.filter(i=>i!==k)))
  // Restoring a skipped slot also restores its one-frame minimum. Test
  // the all-present case first. If it is feasible, dropping positive
  // constraints keeps it feasible. For any remaining subset of skips the
  // interval sums lie between those two extremes.
  const present=idx.filter(i=>spec.rules[i].kind!=='skip')
  let core=works(present)?idx:present
  for(const k of core){
    const fewer=core.filter(i=>i!==k)
    if(!works(fewer))core=fewer
  }
  return {core,release,targets:lengths(spec)}
}

export function validCut(spans,cut){
  let a=0
  check(Array.isArray(cut)&&cut.length===spans.length,'Wrong number of source ranges.')
  for(let i=0;i<spans.length;i++){
    const c=cut[i],m=spans[i]
    check(shape(c,['from','to','at'])&&integer(c.from,0,m-1)&&integer(c.to,c.from,m)&&
      (c.to>c.from||c.from===0)&&a===c.at,'Invalid source range or output time.')
    a+=c.to-c.from
  }
  check(a>0,'A cut must contain at least one frame.')
  return a
}
export const duration=c=>c.to-c.from
export const sameFrames=(a,b)=>a.from===b.from&&a.to===b.to
export const hold=(i,c)=>duration(c)?{kind:'hold',i,from:c.from,to:c.to}:{kind:'skip',i}
function fits(s,start,d,u){
  return d>=s.lo&&d<=s.hi&&u>=0&&u<=s.p&&u+d>=s.q&&u+d<=s.m&&
    (s.offset===null||u===start+s.offset)
}

export function satisfies(spec,cut){
  const r=feasible(spec)
  return !!r&&validCut(spec.spans,cut)===spec.target&&cut.every((c,i)=>
    c.at>=r.edges[i].lo&&c.at<=r.edges[i].hi&&fits(r.slots[i],c.at,duration(c),c.from))
}

// Classify each source range across ALL legal cuts. Two individual "can
// keep"s are not a promise of simultaneous feasibility. Output timing is
// reported independently, even if every source frame can stay.
export function impact(spec,cut){
  const r=feasible(spec)
  if(!r)return null
  validCut(spec.spans,cut)
  return cut.map((c,i)=>{
    const {lo,hi,m,p,q,offset:k}=r.slots[i],a=r.edges[i],b=r.edges[i+1],d=duration(c)
    const l=Math.max(a.lo,b.lo-d),h=Math.min(a.hi,b.hi-d)
    const at=k===null?l:c.from-k
    const possible=at>=l&&at<=h&&fits(r.slots[i],at,d,c.from)
    const single=lo===hi&&(d===0||(k===null?
      Math.max(0,q-d)===Math.min(m-d,p):a.lo===a.hi))
    const source=possible?(single?'fixed':'optional'):'forced'
    const start=c.at<a.lo||c.at>a.hi?'forced':a.lo===a.hi?'fixed':'optional'
    return {source,start,earliest:a.lo,latest:a.hi,min:lo,max:hi}
  })
}

function place(s,at,d,old,align){
  if(!d)return {at,from:0,to:0}
  const {p,q,m,offset}=s
  // Keep an existing range when possible. Otherwise center the protected
  // material (or use the requested fractional framing) inside this slot.
  const focus=align!=null?Math.round(align*(m-d)):q?Math.floor((p+q-d)/2):Math.floor((m-d)/2)
  const center=old&&duration(old)&&align==null?Math.floor((old.from+old.to-d)/2):focus
  const want=old&&d===duration(old)?old.from:center
  const from=offset===null?fit(want,Math.max(0,q-d),Math.min(m-d,p)):at+offset
  return {at,from,to:from+d}
}

// Minimize lexicographically (1) changed source ranges if repairing,
// (2) in pace mode, number of one-frame shots, (3) sum of absolute
// length errors, (4) sum of absolute end-time errors.
// Integer radix weights cannot collide. Two sliding minima handle each
// side of the absolute-value kink. A third transition preserves an exact
// source range at zero edit cost. Runtime linear in boundary cells.
export function plan(spec,{reference=null,ideal=null,align=null,floors=null,restore=null}={}){
  const total=validate(spec)
  if(floors)check(Array.isArray(floors)&&floors.length===spec.spans.length&&
    spec.spans.every((m,i)=>integer(floors[i],0,m)))
  const r=ranges(spec,true,floors)
  if(!r)return null
  const {spans,target}=spec,n=spans.length
  if(reference)validCut(spans,reference)
  if(restore){check(reference);validCut(spans,restore)}
  if(align!==null)check(Array.isArray(align)&&align.length===n&&spans.every((m,i)=>
    align[i]===null||Number.isFinite(align[i])&&align[i]>=0&&align[i]<=1))
  check(!(ideal&&reference),'Specify a new rhythm or a repair, one at a time.')
  const wants=ideal??(reference?reference.map(duration):spans.map(m=>Math.round(target*m/total)))
  check(Array.isArray(wants)&&wants.length===n&&spans.every((m,i)=>integer(wants[i],0,m)))
  // A directed preview is itself a reference. Preserve as much of it as
  // possible first. For ties, keep more of the last approved cut.
  const unit=n*total+1,radix=(total+1)*unit,flash=floors&&!restore?radix:0
  const approved=restore?radix:0
  const penalty=reference?radix+n*(flash+approved):0
  check(Number.isSafeInteger((penalty+radix)*(n+1)),'This reel exceeds exact timing limits.')
  const paths=[]
  let prev=new Float64Array([0]),cue=0
  for(let i=0;i<n;i++){
    const a=r.edges[i],b=r.edges[i+1],s=r.slots[i],d=wants[i],old=reference?.[i]
    const w=b.hi-b.lo+1,score=new Float64Array(w).fill(Infinity)
    const parent=new Int32Array(w),queue=new Int32Array(prev.length)
    const backup=restore?.[i]
    cue+=d
    function offer(t,x,cost){
      const j=t-b.lo
      if(cost<score[j]||cost===score[j]&&x<parent[j]){
        score[j]=cost;parent[j]=x
      }
    }
    function slide(min,max,sign){
      if(max<min)return
      let head=0,tail=0,next=a.lo
      const value=x=>prev[x-a.lo]-sign*unit*x
      for(let t=b.lo;t<=b.hi;t++){
        while(next<=a.hi&&next<=t-min){
          const v=value(next)
          while(tail>head&&value(queue[tail-1])>v)tail--
          queue[tail++]=next++
        }
        while(tail>head&&queue[head]<t-max)head++
        if(tail>head){
          const x=queue[head]
          offer(t,x,value(x)+sign*unit*(t-d)+penalty+approved)
        }
      }
    }
    const lower=s.lo===1&&flash?2:s.lo
    slide(Math.max(d,lower),s.hi,1)
    slide(lower,Math.min(d-1,s.hi),-1)
    for(let t=b.lo;t<=b.hi;t++){
      const x=t-d
      if(s.lo===1&&flash&&t-1>=a.lo&&t-1<=a.hi)
        offer(t,t-1,prev[t-1-a.lo]+unit*Math.abs(1-d)+penalty+flash)
      if(old&&x>=a.lo&&x<=a.hi&&fits(s,x,d,old.from))
        offer(t,x,prev[x-a.lo]+(d===1?flash:0)+(backup&&!sameFrames(old,backup)?approved:0))
      if(backup){
        const len=duration(backup),y=t-len
        if(y>=a.lo&&y<=a.hi&&fits(s,y,len,backup.from))
          offer(t,y,prev[y-a.lo]+unit*Math.abs(d-len)+penalty)
      }
      score[t-b.lo]+=Math.abs(t-cue)
    }
    prev=score
    paths.push(parent)
  }
  const cut=new Array(n)
  let t=target
  for(let i=n-1;i>=0;i--){
    const x=paths[i][t-r.edges[i+1].lo]
    const permitted=c=>c&&duration(c)===t-x&&fits(r.slots[i],x,t-x,c.from)
    const old=permitted(reference?.[i])?reference[i]:permitted(restore?.[i])?restore[i]:reference?.[i]
    cut[i]=place(r.slots[i],x,t-x,old,align?.[i])
    t=x
  }
  check(t===0&&satisfies(spec,cut),'Could not certify this edit.')
  return cut
}

// A duration target is a proposal policy, never a silent change to a
// promise. A threshold h protects at least min(h, old length, individual
// legal maximum) frames per shot. An explicitly restored shot starts at
// its legal maximum for this calculation. Feasible sets are nested.
export function protectTime(spec,reference,requested,restore=null){
  const r=feasible(spec)
  if(!r)return null
  validCut(spec.spans,reference)
  check(integer(requested,1,limits.frames))
  const cap=r.slots.map((s,i)=>Math.min(s.hi,duration(reference[i])||s.hi))
  const reach=k=>cap.map(v=>Math.min(v,k))
  let lo=1,hi=Math.min(requested,Math.max(...cap))
  while(lo<hi){
    const k=Math.ceil((lo+hi)/2)
    if(ranges(spec,true,reach(k)))lo=k
    else hi=k-1
  }
  const floors=reach(lo),cut=plan(spec,{reference,floors,restore})
  return {cut,floors,level:lo,requested}
}

// Render any legal duration message using the same crop policy as the
// planner. The independent check also rejects impossible prefixes.
export function realize(spec,ds,base=null,retime=false){
  const r=feasible(spec)
  check(r&&Array.isArray(ds)&&ds.length===spec.spans.length)
  if(base)validCut(spec.spans,base)
  let at=0
  const cut=r.slots.map((s,i)=>{
    const d=ds[i]
    check(integer(d,s.lo,s.hi))
    // For a timing-only edit, do not move an already chosen crop. When
    // resizing a default centered interval, use the exact source center
    // so that switching parity cannot cause one frame of accumulated drift.
    const old=base?.[i]
    const centered=old&&duration(old)!==d&&old.from===Math.floor((s.m-duration(old))/2)
    const c=place(s,at,d,retime&&centered?null:old)
    at+=d
    return c
  })
  check(satisfies(spec,cut),'Check the length of each shot.')
  return cut
}
