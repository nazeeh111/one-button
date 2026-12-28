// Portable, non-executing proposal format. No files, UI or network calls.
// Context, choices and labels come exclusively from a trusted local adapter.
export const formats={request:'one-button.request/1',proposal:'one-button.proposal/1',plan:'one-button.plan/1',receipt:'one-button.receipt/1'}
export const utf8=value=>new TextEncoder().encode(value)
export function check(ok,message) {
  if(!ok)throw Error(message)
}
export function record(value,keys){
  return value!==null&&typeof value==='object'&&!Array.isArray(value)&&
    Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key))
}
export async function digest(data){
  check(globalThis.crypto?.subtle,'This browser needs a secure context for file checks. Use HTTPS or the desktop host.')
  const bytes=typeof data==='string'?utf8(data):data
  const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes)
  return [...new Uint8Array(hash)].map(n=>n.toString(16).padStart(2,'0')).join('')
}
function freeze(o){
  if(o&&typeof o==='object'){
    for(const v of Object.values(o))freeze(v)
    Object.freeze(o)
  }
  return o
}
const token=s=>typeof s==='string'&&/^[A-Za-z0-9_.-]{1,64}$/.test(s)
export const validDigest=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s)

export async function contract(domain,snapshot,rows) {
  check(token(domain)&&validDigest(snapshot),'Invalid review context.')
  check(Array.isArray(rows)&&rows.length>0&&rows.length<=1024,'This review needs 1 to 1,024 effects.')
  const seen=new Set()
  const cases=rows.map(row=>{
    check(record(row,['id','label','expected','allowed']),'Invalid review row.')
    const {id,label,expected,allowed}=row
    check(token(id)&&!seen.has(id),'Invalid or repeated effect identifier.')
    seen.add(id)
    check(typeof label==='string'&&label.length>0&&label.length<=512,'Invalid local label.')
    check(Array.isArray(allowed)&&allowed.length>0&&allowed.length<=64&&allowed.every(token)&&new Set(allowed).size===allowed.length&&allowed.includes(expected),'Expected choice outside the allowed set.')
    return {id,label,expected,allowed:[...allowed]}
  })
  // Serialize a fixed array of fields. Equality never depends on incoming object key order.
  const basis=await digest(JSON.stringify([formats.request,domain,snapshot,cases.map(r=>[r.id,r.label,r.expected,r.allowed])]))
  return freeze({domain,snapshot,basis,cases})
}
export function request(policy) {
  // Singleton choices are private locks. Even their labels stay on the device.
  return freeze({format:formats.request,domain:policy.domain,basis:policy.basis,
    cases:policy.cases.filter(r=>r.allowed.length>1).map(r=>({...r,allowed:[...r.allowed]}))})
}
export function propose(req,decide=r=>r.expected) {
  check(record(req,['format','domain','basis','cases'])&&req.format===formats.request&&token(req.domain)&&validDigest(req.basis)&&Array.isArray(req.cases),'Unknown request format.')
  check(req.cases.length<=1024,'Request is too large.')
  const seen=new Set()
  const choices=req.cases.map(r=>{
    check(record(r,['id','label','expected','allowed'])&&token(r.id)&&!seen.has(r.id)&&typeof r.label==='string'&&Array.isArray(r.allowed)&&r.allowed.every(token)&&r.allowed.includes(r.expected),'Invalid request item.')
    seen.add(r.id)
    const value=decide(r)
    check(r.allowed.includes(value),'Choice not offered for '+r.id+'.')
    return {id:r.id,value}
  })
  return {format:formats.proposal,basis:req.basis,choices}
}
function normalize(policy,proposal){
  check(record(proposal,['format','basis','choices'])&&proposal.format===formats.proposal,'Expected a One Button proposal, with no other instructions.')
  check(proposal.basis===policy.basis,'This proposal is for another version. Request a fresh one.')
  const open=policy.cases.filter(r=>r.allowed.length>1)
  check(Array.isArray(proposal.choices)&&proposal.choices.length===open.length,'Proposal must cover every open item exactly once.')
  const selected=new Map()
  const allowed=new Map(open.map(r=>[r.id,r.allowed]))
  for(const item of proposal.choices){
    check(record(item,['id','value']),'Invalid proposal row.')
    check(allowed.has(item.id)&&!selected.has(item.id),'Unknown, protected or repeated item.')
    check(allowed.get(item.id).includes(item.value),'Choice not allowed for '+item.id+'.')
    selected.set(item.id,item.value)
  }
  return policy.cases.map(r=>selected.get(r.id)??r.expected)
}

// Accepting a proposal as input never approves it. The trusted host presents
// each disagreement and then authorizes the complete, immutable output plan.
export function review(policy,proposal=propose(request(policy))) {
  const offers=normalize(policy,proposal)
  const rows=policy.cases.map((r,i)=>({
    ...r,offered:offers[i],chosen:r.expected===offers[i]?r.expected:null
  }))
  return freeze({policy,rows})
}
export function decide(reviewed,id,chosen){
  const found=reviewed.rows.find(r=>r.id===id)
  check(found&&found.allowed.includes(chosen),'Local correction outside the offered choices.')
  const rows=reviewed.rows.map(r=>r.id===id?{...r,chosen}:r)
  return freeze({policy:reviewed.policy,rows})
}
export const pending=reviewed=>reviewed.rows.filter(r=>r.chosen===null)
export async function prepare(reviewed){
  const {policy,rows}=reviewed
  check(!pending(reviewed).length,'Resolve all differing effects first.')
  check(rows.length===policy.cases.length,'Missing effects.')
  const choices=rows.map((r,i)=>{
    const bound=policy.cases[i]
    check(r.id===bound.id&&bound.allowed.includes(r.chosen),'Invalid reviewed result.')
    return {id:r.id,value:r.chosen}
  })
  const effect=await digest(JSON.stringify([formats.plan,policy.domain,policy.basis,choices.map(r=>[r.id,r.value])]))
  return freeze({format:formats.plan,domain:policy.domain,basis:policy.basis,choices,effect})
}
export async function validatePlan(policy,plan){
  check(record(plan,['format','domain','basis','choices','effect'])&&plan.format===formats.plan&&plan.domain===policy.domain&&plan.basis===policy.basis&&Array.isArray(plan.choices),'The preview no longer matches this selection.')
  check(plan.choices.length===policy.cases.length,'Missing plan items.')
  const rows=policy.cases.map((r,i)=>{
    const entry=plan.choices[i]
    check(record(entry,['id','value'])&&entry.id===r.id&&r.allowed.includes(entry.value),'The plan has an unexpected effect.')
    return {...r,chosen:entry.value}
  })
  const checked=await prepare({policy,rows})
  check(plan.effect===checked.effect,'The plan changed after review.')
  return checked
}
export function parsePacket(raw){
  check(typeof raw==='string'&&raw.length<=1024*1024,'This request is too large.')
  let packet
  try{packet=JSON.parse(raw)}catch{throw Error('Invalid JSON. Choose an exported request or proposal.')}
  return packet
}
