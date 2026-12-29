// Optimize one scan with the keyboard printed in its original physical order.
// Each group is a fixed row. Only the order of the moving highlight can change.
// A direct shortcut never removes the ordinary route to the same first letter.
import {alphabetRows,slot,runCost,endings} from './spelling.js'

const bitCount=n=>{
  let k=0
  while(n){n&=n-1;k++}
  return k
}

// For a given row, its assigned offers and the cost of reaching the row,
// schedule the latest column first. The lightest eligible symbol can always
// trade places with a heavier one without breaking either deadline.
function arrange(group,variant,base,times,penalty){
  if(group.single){
    if(base>group.deadlines[0])return null
    return {cost:(base+penalty)*group.weights[0],columns:[0]}
  }
  const n=group.letters.length
  const order=Array(n)
  let free=(1<<n)-1
  let cost=variant.charge
  for(let i=n-1;i>=0;i--){
    const ms=base+times[i]
    let best=-1
    for(let j=n-1;j>=0;j--){
      if((free&(1<<j))&&ms<=group.deadlines[j]&&(best<0||variant.weights[j]<variant.weights[best]))best=j
    }
    if(best<0)return null
    order[i]=best
    free^=1<<best
    cost+=(ms+2*penalty)*variant.weights[best]
  }
  return {cost,columns:order}
}

// A row may supply neither, one, or both visible shortcut slots. Different
// first letters make the modeled masses disjoint. Reserve the ordinary
// fallback deadline even for the letters covered by an offer.
function variants(group,times,penalty){
  const records=[{mask:0,weights:group.weights,charge:0,chosen:[]}]
  function insert(a,slotNo,b){
    const choices=[],weights=[...group.weights]
    let charge=0,mask=0
    for(const [offer,i] of b?[[a,0],[b,1]]:[[a,slotNo]]){
      choices[i]=offer.insert
      weights[offer.index]-=offer.prob
      charge+=offer.prob*(times[i]+penalty-offer.tail)
      mask|=1<<i
    }
    records.push({mask,weights,charge,chosen:choices})
  }
  for(const a of group.options){
    insert(a,0)
    insert(a,1)
    for(const b of group.options)if(a.index!==b.index)insert(a,0,b)
  }
  return records
}

function bestForSlot(group,times,offset,penalty){
  const table=[null,null,null,null]
  const cost=times[offset]
  if(group.latest<cost)return table
  for(const record of group.variants){
    const slot=record.mask
    const res=arrange(group,record,cost,times,penalty)
    if(res&&(!table[slot]||res.cost<table[slot].cost)){
      table[slot]={cost:res.cost,columns:res.columns,chosen:record.chosen}
    }
  }
  return table
}

export function optimalScan(rows,probabilities,offers,prefs,credit,maxHints=2){
  const step=prefs.step
  const slots=Array.from({length:Math.max(rows.length+2,...rows.map(r=>r.length))},(_,i)=>slot(i,prefs))
  const groups=rows.map((letters,i)=>{
    const single=letters.length===1
    const weights=[...letters].map(c=>probabilities[c])
    const deadlines=weights.map((_,j)=>(credit+11*(slots[i]+(single?0:slots[j])))/10)
    const options=offers.filter(o=>letters.includes(o.insert[0])&&!single).map(o=>({...o,index:letters.indexOf(o.insert[0])}))
    const group={letters,single,weights,deadlines,options,latest:Math.min(...deadlines)}
    group.variants=maxHints?variants(group,slots,step):[{mask:0,weights,charge:0,chosen:[]}]
    return group
  })
  const full=(1<<groups.length)-1
  const tables=groups.map(g=>Array.from({length:rows.length+maxHints},(_,j)=>bestForSlot(g,slots,j,step)))
  let best=null
  for(let k=0;k<=maxHints;k++){
    const needed=(1<<k)-1
    // State = assigned row bitset and the two occupied shortcut bits.
    const states=Array((full+1)*4).fill(null)
    states[0]={cost:k?.35*step:0}
    for(let mask=0;mask<full;mask++){
      const at=bitCount(mask)+k
      for(let used=0;used<=needed;used++){
        const entry=states[mask*4+used]
        if(!entry)continue
        for(let i=0;i<groups.length;i++){
          if(mask&(1<<i))continue
          const options=tables[i][at]
          for(let m=0;m<=needed;m++){
            const route=options[m]
            if(!route||used&m)continue
            const key=(mask|(1<<i))*4+(used|m)
            const cost=entry.cost+route.cost
            if(!states[key]||cost<states[key].cost)states[key]={cost,row:i,route,prev:entry}
          }
        }
      }
    }
    const final=states[full*4+needed]
    if(!final||best&&final.cost>=best.cost)continue
    const order=[],hints=[]
    for(let cur=final;cur.prev;cur=cur.prev){
      order.unshift({row:cur.row,columns:cur.route.columns})
      cur.route.chosen.forEach((text,i)=>{hints[i]=text})
    }
    const costs={}
    order.forEach(({row,columns},i)=>{
      columns.forEach((j,h)=>{costs[rows[row][j]]=slots[k+i]+(columns.length>1?slots[h]:0)})
    })
    best={order,hints,costs,cost:final.cost}
  }
  if(!best)throw Error('No scan order fits this timing setting.')
  return best
}

export function guidedScan(text,room,upper,prefs,personal,credit,mode){
  const {probs,offers}=endings(text,personal,room,upper)
  const options=offers.map(o=>{
    const later=runCost(o.insert.slice(1),prefs)
    return {insert:o.insert.toLowerCase(),prob:o.prob,tail:later.ms+later.presses*prefs.step}
  })
  const result=optimalScan([' ',...alphabetRows],probs,options,prefs,credit,mode==='order'?0:2)
  if(upper)result.hints=result.hints.map(s=>s.toUpperCase())
  return result
}
