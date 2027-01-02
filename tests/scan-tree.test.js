import test from 'node:test'
import {strict as assert} from 'node:assert'
import {rng} from '../src/domain.js'
import {optimalScan,scanner,prices,histogram} from '../recut/scan-tree.js'
import {dialogue} from '../recut/dialogue.js'
import {satisfies,duration,plan} from '../recut/timing.js'

// Separate O(n^4) reference. Enumerate every possible two/three-way split
// and every scan permutation. It has no suffix pair optimization.
function oracle(v,c){
  const cache=new Map()
  function price(l,h){
    const key=l+'/'+h
    if(cache.has(key))return cache.get(key)
    if(h-l===1)return 0
    const mass=(a,b)=>v.slice(a,b).reduce((x,y)=>x+y,0)
    let best=Infinity
    function check(bounds,orders){
      for(const order of orders){
        const score=order.reduce((z,r,i)=>z+price(bounds[i],bounds[i+1])+c[r]*mass(bounds[i],bounds[i+1]),0)
        best=Math.min(score,best)
      }
    }
    for(let j=l+1;j<h;j++){
      check([l,j,h],[[0,1],[1,0]])
      for(let k=j+1;k<h;k++)check([l,j,k,h],[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,1,0],[2,0,1]])
    }
    cache.set(key,best)
    return best
  }
  return price(0,v.length)
}
test('every returned unequal-cost menu realizes the optimum on small exact problems',()=>{
  const rand=rng(1228911)
  for(let n=1;n<=11;n++){
    for(let j=0;j<14;j++){
      const w=Array.from({length:n},()=>1+Math.floor(rand()*120))
      const clock={step:800+Math.round(2400*rand()),extra:Math.round(800*rand()),action:200+Math.round(2000*rand())}
      const costs=prices(clock),menu=optimalScan(w,clock)
      const target=oracle(w,costs)
      assert.equal(menu.score,target)
      let sum=0
      for(let i=0;i<n;i++){
        let a=0,b=n,depth=0
        while(b>a+1){
          const bins=menu.ranges(a,b)
          const slot=bins.findIndex(([l,h])=>i>=l&&i<h)
          assert.ok(slot>=0&&++depth<=menu.depth)
          sum+=costs[slot]*w[i]
          ;[a,b]=bins[slot]
        }
      }
      assert.equal(sum,target)
    }
  }
})
test('coarse partitions with extreme personal odds cover the entire order without gaps or duplicates',()=>{
  const n=4501,pre=[0n]
  for(let i=0;i<n;i++)pre.push(pre.at(-1)+(i===3000?1n<<1104n:1n))
  assert.ok(histogram(pre,2990,3020).every(v=>v>0))
  const menu=scanner(pre,{}),seen=new Set()
  function visit(l,h){
    if(l===h){assert.ok(!seen.has(l));seen.add(l);return}
    const items=menu(l,h).sort(([a],[b])=>a-b)
    assert.ok(items.length===2||items.length===3)
    let next=l
    for(const [from,to] of items){
      assert.equal(from,next);assert.ok(to>=from&&to<=h)
      visit(from,to);next=to+1
    }
    assert.equal(next,h+1)
  }
  visit(0,n-1)
  assert.equal(seen.size,n)
})
test('every offered branch has a matching, playable witness and reversible progress',()=>{
  const spec={spans:[8,9,6,8,8],target:20,rules:[{kind:'pin',i:2,frame:4,at:12}]}
  const t=dialogue(spec,plan(spec),{clock:{step:1600}})
  let leaves=0
  function visit(){
    const q=t.query()
    if(q.done){leaves++;assert.deepEqual(t.witness().map(duration),q.ds);return}
    const next=q.bins
    assert.ok(next.length>=2)
    for(let i=0;i<next.length;i++){
      const id=t.query().serial
      const witness=t.witness(i)
      assert.ok(satisfies(spec,witness))
      const d=duration(witness[q.i])
      assert.ok(next[i][0]<=d&&d<=next[i][1])
      const remaining=t.answer(i,id).remaining
      assert.ok(remaining<q.remaining)
      visit()
      const state=t.undo(t.query().serial)
      assert.deepEqual({...state,serial:q.serial},q)
    }
  }
  visit()
  assert.equal(BigInt(leaves),t.total)
})
