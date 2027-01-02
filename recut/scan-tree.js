// Local unequal-cost menu optimizer. It chooses between TWO and THREE
// contiguous duration ranges, and the order in which to scan those ranges.
// This is an expected decision-cost optimum for ONE duration and the
// specified histogram. It does not estimate understanding or fatigue.
import {check,integer} from './timing.js'
export const maxTree=256
export const layerSize=80
const base=1n<<20n

export function prices({step=1600,extra=650,action=1200}={}){
  check(integer(step,100,12000)&&integer(extra,0,6000)&&integer(action,100,18000))
  return [action,action+step+extra,action+2*step+extra]
}

// The timing dialogue uses exact BigInt masses. Only the scan order is
// quantized. Give 1/8 of this local histogram to every duration equally,
// so a plausible next response cannot make a dissenting one invisible.
export function histogram(pre,l=0,h=pre.length-1){
  const n=h-l,den=8n*(pre[h]-pre[l])
  check(integer(n,1,maxTree)&&den>0n)
  const reserve=Number(base/(8n*BigInt(n)))
  return Array.from({length:n},(_,i)=>{
    const m=pre[l+i+1]-pre[l+i]
    check(m>0n)
    return reserve+Number(7n*base*m/den)
  })
}

// E[a,b) is the optimal cost multiplied by mass. To price three bins
// without a quartic loop, retain the optimal cost of splitting a suffix
// between each pair of scan positions (01, 02, 12). The leftmost range
// can appear at position 0, 1, or 2. Its suffix has already been priced.
// Reconstruct only the chosen nodes. Scratch is quadratic, time cubic.
export function optimalScan(counts,clock={}){
  const [x,y,z]=prices(clock)
  const n=counts.length,w=n+1,size=w*w
  check(integer(n,1,maxTree)&&counts.every(m=>integer(m,1,1<<20)))
  const mass=new Float64Array(w)
  for(let i=0;i<n;i++)mass[i+1]=mass[i]+counts[i]
  check(mass[n]<=(1<<21))
  const E=new Float64Array(size)
  const AB=new Float64Array(size).fill(Infinity),AC=AB.slice(),BC=AB.slice()
  const ab=new Uint16Array(size),ac=ab.slice(),bc=ab.slice(),cut=ab.slice(),suffix=ab.slice()
  for(let m=2;m<=n;m++){
    for(let l=0;l+m<=n;l++){
      const h=l+m,key=l*w+h
      let u=Infinity,v=Infinity,t=Infinity,best=Infinity
      const all=mass[h]-mass[l]
      for(let j=l+1;j<h;j++){
        const a=E[l*w+j],idx=j*w+h,b=E[idx]
        const left=mass[j]-mass[l],small=Math.min(left,all-left)
        const sum=a+b
        const c1=sum+(y-x)*small,c2=sum+(z-x)*small,c3=sum+(z-y)*small
        if(c1<u){u=c1;ab[key]=j}
        if(c2<v){v=c2;ac[key]=j}
        if(c3<t){t=c3;bc[key]=j}
        if(j+1===h)continue
        const first=a+x*left+BC[idx],second=a+y*left+AC[idx],third=a+z*left+AB[idx]
        if(first<best){best=first;cut[key]=j;suffix[key]=bc[idx]}
        if(second<best){best=second;cut[key]=j;suffix[key]=ac[idx]}
        if(third<best){best=third;cut[key]=j;suffix[key]=ab[idx]}
      }
      AB[key]=u+x*all;AC[key]=v+x*all;BC[key]=t+y*all
      if(AB[key]<best){best=AB[key];cut[key]=ab[key];suffix[key]=0}
      E[key]=best
    }
  }
  const nodes=new Map()
  let depth=0
  function visit(l,h,d){
    if(h-l<2){depth=Math.max(depth,d);return}
    const i=l*w+h,j=cut[i],k=suffix[i]
    const pieces=k?[[l,j],[j,k],[k,h]]:[[l,j],[j,h]]
    pieces.sort(([a,b],[c,e])=>(mass[e]-mass[c])-(mass[b]-mass[a])||a-c)
    nodes.set(i,pieces)
    for(const [a,b] of pieces)visit(a,b,d+1)
  }
  visit(0,n,0)
  return {score:E[n],mass:mass[n],depth,ranges:(l,h)=>nodes.get(l*w+h)?.map(a=>a.slice())}
}

// The largest reels use a coarse tree first. A new, exact local tree
// starts inside the chosen coarse bin. No cubic work on thousands of frames.
export function scanner(pre,clock){
  const nodes=new Map()
  function build(l,h){
    const n=h-l,links=[l]
    // Above 80 choices, form ordered buckets on a half-rank,
    // half-posterior axis. Concentrated predictions tend to be isolated
    // while the rank component also guarantees progress on long tails.
    if(n>layerSize){
      const all=pre[h]-pre[l],den=4n*BigInt(n)*all
      let last=-1n
      for(let i=l;i<h;i++){
        const mid=pre[i]+pre[i+1]-2n*pre[l]
        const j=BigInt(layerSize)*(mid*BigInt(n)+BigInt(2*(i-l)+1)*all)/den
        if(j!==last&&i>l)links.push(i)
        last=j
      }
    }else for(let i=l+1;i<h;i++)links.push(i)
    links.push(h)
    const k=links.length-1
    check(k>=2&&k<=layerSize)
    const edge=i=>links[i]
    const counts=histogram(Array.from({length:k+1},(_,i)=>pre[edge(i)]))
    const tree=optimalScan(counts,clock)
    function visit(a,b){
      if(a+1===b)return
      const bins=tree.ranges(a,b)
      nodes.set(edge(a)+'/'+edge(b),bins.map(([p,q])=>[edge(p),edge(q)-1]))
      for(const [p,q] of bins)visit(p,q)
    }
    visit(0,k)
  }
  return (l,h)=>{
    const key=l+'/'+(h+1)
    if(!nodes.has(key))build(l,h+1)
    return nodes.get(key).map(b=>b.slice())
  }
}
