// A costed order for *draft* choices. Never use this to reorder review,
// permission, safety, or application-effect controls. The caller owns the
// prediction data. No application identifiers or effect callbacks here.
import {insist} from './rewrite.js'
const safe=n=>Number.isSafeInteger(n)&&n>=0
const validPath=p=>typeof p==='string'&&/^[a-z0-9]{1,64}$/.test(p)
const validId=id=>typeof id==='string'&&/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(id)
function price(index,step,extra){return step*(2*index+1)/2+extra*(index?1:0.5)}
export function bestTurn(rows,step=1600,extra=650){
  insist(safe(step)&&step>0&&safe(extra)&&!(step%2||extra%2),'Use an even, positive step and even initial extension.')
  insist(Array.isArray(rows)&&rows.length>0&&rows.length<=64,'Choose a bounded menu.')
  const seen=new Set()
  let id=null,gain=0,cost=0
  for(const [i,r] of rows.entries()){
    insist(r&&r.kind==='draft'&&validId(r.id)&&!seen.has(r.id)&&safe(r.weight)&&typeof r.movable==='boolean','Only distinct, well-formed draft rows are eligible.')
    seen.add(r.id)
    const now=price(i,step,extra)
    const saved=(now-price(0,step,extra))*r.weight
    const later=(price(i+1,step,extra)-now)*r.weight
    insist(safe(now)&&safe(saved)&&safe(later)&&safe(cost+later),'Choose smaller time or weight units.')
    if(r.movable&&saved-cost>gain){id=r.id;gain=saved-cost}
    cost+=later
  }
  return {id,gain}
}
function tree(inputs,step,extra){
  insist(Array.isArray(inputs)&&inputs.length<=100000,'Use at most 100,000 observed menus.')
  const root={next:new Map()}
  for(const {path,rows} of inputs){
    insist(validPath(path),'Use a nonempty, alphanumeric prefix.')
    let v=root
    for(const c of path){
      if(!v.next.has(c))v.next.set(c,{next:new Map()})
      v=v.next.get(c)
    }
    insist(!v.path,'Each prefix must have exactly one menu.')
    Object.assign(v,bestTurn(rows,step,extra),{path})
  }
  return root
}
// All selected prefixes form an antichain: on any spelling path one can
// move at most one action to the front. A price on terminating paths is an
// independently checkable upper bound for ANY such assignment of turns.
export function planTurns(inputs,{step=1600,extra=650}={}){
  const root=tree(inputs,step,extra)
  const prices=[]
  function optimize(v){
    let wait=0
    for(const child of v.next.values())wait+=optimize(child)
    insist(safe(wait),'Choose smaller weights.')
    if(v.gain>wait){
      v.stop=true
      prices.push([v.path,v.gain-wait])
      return v.gain
    }
    return wait
  }
  const benefit=optimize(root)
  const turns=[]
  function visit(v){
    if(v.stop)turns.push([v.path,v.id])
    else for(const child of v.next.values())visit(child)
  }
  visit(root)
  return {step,extra,benefit,turns,prices}
}
export function checkTurns(inputs,plan){
  const {step,extra,benefit,turns,prices}=plan
  insist(safe(benefit)&&Array.isArray(turns)&&Array.isArray(prices),'Choose a valid plan.')
  const root=tree(inputs,step,extra)
  function at(p){
    insist(validPath(p),'Unknown prefix.')
    let v=root
    for(const c of p)v=v?.next.get(c)
    insist(v&&v.path===p,'No such observed menu.')
    return v
  }
  let achieved=0
  for(const [p,id] of turns){
    const v=at(p)
    insist(!v.stop&&validId(id)&&v.id===id&&v.gain>0,'Invalid leading action.')
    v.stop=true
    achieved+=v.gain
  }
  for(const [p,n] of prices){
    const v=at(p)
    insist(!v.price&&safe(n)&&n>0,'Invalid path price.')
    v.price=n
  }
  function verify(v,used){
    insist(!(v.stop&&used),'Two promotions on one path.')
    let upper=v.price??0
    for(const c of v.next.values())upper+=verify(c,used||v.stop)
    insist(safe(upper)&&upper>=(v.gain??0),'Insufficient coverage.')
    return upper
  }
  insist(verify(root,false)===benefit&&benefit===achieved,'Verified bound and achieved value must agree.')
  return true
}
