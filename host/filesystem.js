// Node host for a user-owned local destination. Only the explicitly selected
// top-level input files are read. No directory walk, server, shell or AI key.
import { open,link,lstat,unlink,realpath } from 'node:fs/promises'
import { constants } from 'node:fs'
import { resolve,basename,join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { check,review,decide,prepare,request,digest,utf8,validDigest } from '../protocol/review.js'
import { readSources,filePolicy,emptyPolicy,materialize,limitBytes,inventory } from '../protocol/files.js'

async function inspectPath(path){
  try{return await lstat(path)}catch(err){
    if(err.code==='ENOENT')return null
    throw err
  }
}
async function readExact(path,limit=limitBytes){
  const metadata=await lstat(path)
  check(metadata.isFile()&&!metadata.isSymbolicLink()&&metadata.size<=limit,'Expected a bounded regular file.')
  const fd=await open(path,constants.O_RDONLY|(constants.O_NOFOLLOW||0))
  try{
    const before=await fd.stat()
    check(before.isFile()&&before.dev===metadata.dev&&before.ino===metadata.ino&&before.size===metadata.size,'Source changed before read.')
    const buf=Buffer.alloc(before.size)
    let at=0
    while(at<buf.length){
      const {bytesRead}=await fd.read(buf,at,buf.length-at,at)
      check(bytesRead>0,'Source was shortened.')
      at+=bytesRead
    }
    const after=await fd.stat()
    check(before.size===after.size&&before.mtimeMs===after.mtimeMs,'Source changed during read.')
    return buf
  }finally{await fd.close()}
}
export async function fromDisk(paths){
  const list=[]
  for(const file of paths){
    const path=resolve(file)
    const meta=await lstat(path)
    check(meta.isFile()&&!meta.isSymbolicLink(),'Select regular files only.')
    list.push({name:basename(path),size:meta.size,arrayBuffer:()=>readExact(path)})
  }
  return readSources(list)
}

export async function examine(paths,{rules=emptyPolicy(),proposal,answers=[]}={}){
  const entries=await fromDisk(paths)
  const {policy,pref,reasons}=await filePolicy(entries,rules)
  let reviewed=review(policy,proposal)
  const answered=new Set()
  for(const [id,value] of answers){
    check(!answered.has(id),'Repeated local decision.')
    answered.add(id)
    reviewed=decide(reviewed,id,value)
  }
  const items=inventory(entries,reviewed).map((entry,i)=>({
    ...entry,expected:reviewed.rows[i].expected,offer:reviewed.rows[i].offered,reason:reasons[i]
  }))
  const plan=items.some(x=>x.lane===null)?null:await prepare(reviewed)
  return {request:request(policy),items,plan,pref}
}
async function rootAt(destination){
  const dir=resolve(destination)
  const st=await lstat(dir)
  check(st.isDirectory()&&!st.isSymbolicLink(),'Choose an existing local output folder.')
  return realpath(dir)
}
async function syncDirectory(folder){
  // Some systems cannot fsync directories. Do not mistake that for a file readback.
  if(process.platform==='win32')return
  const fd=await open(folder,constants.O_RDONLY)
  try{await fd.sync()}finally{await fd.close()}
}
async function matchesDisk(path,hash,size){
  const st=await inspectPath(path)
  if(!st)return false
  check(st.isFile()&&!st.isSymbolicLink()&&st.size===size,'A different item occupies '+basename(path)+'. No overwrite.')
  const bytes=await readExact(path,size)
  check(await digest(bytes)===hash,'Contents changed at '+basename(path)+'. No overwrite.')
  return true
}
async function saveNew(folder,path,bytes,hash){
  if(await matchesDisk(path,hash,bytes.byteLength))return false
  const temp=join(folder,'.onebutton-'+randomUUID()+'.partial')
  const out=await open(temp,'wx',0o600)
  try{
    try{await out.writeFile(bytes);await out.sync()}finally{await out.close()}
    // Publish the exact completed inode without replacing any existing entry.
    try{await link(temp,path)}catch(err){if(err.code!=='EEXIST')throw err}
    await syncDirectory(folder)
    check(await matchesDisk(path,hash,bytes.byteLength),'Missing result after write.')
    return true
  }finally{await unlink(temp)}
}
function targets(dir,name) {
  return {file:join(dir,name),receipt:join(dir,name+'.receipt.json'),retired:join(dir,name+'.retracted')}
}
// Package identity is portable. A local confirmation must also name the verb,
// destination, current directory identity, archive and receipt bytes. Keep this
// private. A planner with the host's privileges could manufacture its own ID.
async function binding(folder,receipt,action){
  check(action==='publish'||action==='retract','Expected publish or retract.')
  const dir=await rootAt(folder)
  const st=await lstat(dir,{bigint:true})
  check(st.isDirectory()&&!st.isSymbolicLink(),'The destination changed.')
  const name='One-Button-'+receipt.effect.slice(0,14)+'.zip'
  const {file,receipt:side,retired}=targets(dir,name)
  const receiptHash=await digest(JSON.stringify(receipt,null,2)+'\n')
  const local=[action,dir,String(st.dev),String(st.ino),file,side,retired,receipt.effect,receipt.sha256,receiptHash]
  const confirm=await digest(JSON.stringify(['one-button.delivery/1',...local]))
  return {action,dir,file,receipt:side,retired,archiveHash:receipt.sha256,receiptHash,confirm}
}
async function authorize(folder,receipt,action,approved){
  const {dir,confirm}=await binding(folder,receipt,action)
  check(validDigest(approved)&&approved===confirm,'This action, package and folder have not been confirmed together.')
  return dir
}
export async function deliveryPreview(paths,folder,pref,plan,action='publish'){
  const {receipt}=await materialize(await fromDisk(paths),pref,plan)
  const local=await binding(folder,receipt,action)
  check(!paths.some(p=>[local.file,local.receipt,local.retired].includes(resolve(p))),'The output collides with a source.')
  if(action==='retract')return {...local,status:(await inspectDelivery(folder,receipt)).status}
  check(!await inspectPath(local.retired),'A retracted copy exists. Review in another folder.')
  const live=await matchesDisk(local.file,receipt.sha256,receipt.bytes)
  const side=await matchesDisk(local.receipt,local.receiptHash,utf8(JSON.stringify(receipt,null,2)+'\n').length)
  check(!(side&&!live),'The recorded output is missing. Inspect the folder first.')
  return {...local,status:live?(side?'already verified':'receipt missing'):'new package'}
}
export async function publish(paths,destination,pref,plan,approved,checkpoint=()=>{}){
  const files=await fromDisk(paths)
  const {blob,name,receipt}=await materialize(files,pref,plan)
  const dir=await authorize(destination,receipt,'publish',approved)
  const dest=targets(dir,name)
  check(!paths.some(p=>Object.values(dest).includes(resolve(p))),'The output collides with a source.')
  const side=utf8(JSON.stringify(receipt,null,2)+'\n'),sideHash=await digest(side)
  check(!await inspectPath(dest.retired),'A retracted copy exists. Review before publishing somewhere else.')
  const haveFile=await matchesDisk(dest.file,receipt.sha256,receipt.bytes)
  const haveSide=await matchesDisk(dest.receipt,sideHash,side.byteLength)
  check(!(haveSide&&!haveFile),'The previously recorded output is no longer present. Review again.')
  if(haveFile&&haveSide)return {status:'already verified',name,receipt}
  await checkpoint('preflight')
  await authorize(destination,receipt,'publish',approved)
  if(!haveFile)await saveNew(dir,dest.file,new Uint8Array(await blob.arrayBuffer()),receipt.sha256)
  await checkpoint('published')
  await authorize(destination,receipt,'publish',approved)
  if(!haveSide)await saveNew(dir,dest.receipt,side,sideHash)
  await checkpoint('recorded')
  check(await matchesDisk(dest.file,receipt.sha256,receipt.bytes)&&await matchesDisk(dest.receipt,sideHash,side.byteLength),'File or receipt missing at verification.')
  return {status:haveFile?'completed receipt':'published',name,receipt}
}
export async function inspectDelivery(folder,receipt){
  check(validDigest(receipt?.effect)&&validDigest(receipt?.sha256)&&Number.isInteger(receipt.bytes)&&receipt.bytes>=0&&receipt.bytes<=limitBytes+1048576,'Invalid receipt.')
  const dir=await rootAt(folder)
  const name='One-Button-'+receipt.effect.slice(0,14)+'.zip'
  const dest=targets(dir,name)
  const side=utf8(JSON.stringify(receipt,null,2)+'\n')
  check(await matchesDisk(dest.receipt,await digest(side),side.byteLength),'Missing receipt.')
  const live=await matchesDisk(dest.file,receipt.sha256,receipt.bytes)
  const retired=await matchesDisk(dest.retired,receipt.sha256,receipt.bytes)
  check(live||retired,'Cannot find the verified file.')
  return {status:live?(retired?'retraction pending':'published'):'retracted',name,dir,dest}
}
// Retraction needs a re-derived receipt, even when the archive was already
// retracted. It only unlinks a matching exported copy after preserving its inode.
export async function retract(paths,folder,pref,plan,approved,checkpoint=()=>{}){
  const original=await materialize(await fromDisk(paths),pref,plan)
  await authorize(folder,original.receipt,'retract',approved)
  const {status,name,dir,dest}=await inspectDelivery(folder,original.receipt)
  check(!paths.some(p=>Object.values(dest).includes(resolve(p))),'A selected file is also a result.')
  if(status==='retracted')return {status:'already retracted',name}
  if(status==='published')await link(dest.file,dest.retired)
  await syncDirectory(dir)
  await checkpoint('preserved')
  await authorize(folder,original.receipt,'retract',approved)
  const a=await lstat(dest.file), b=await lstat(dest.retired)
  check(a.isFile()&&b.isFile()&&a.ino===b.ino&&a.dev===b.dev,'Recovery copy is different. Nothing removed.')
  check(await matchesDisk(dest.file,original.receipt.sha256,original.receipt.bytes),'Output disappeared.')
  await unlink(dest.file)
  await syncDirectory(dir)
  const after=await inspectDelivery(folder,original.receipt)
  check(after.status==='retracted','Retraction could not be verified.')
  return {status:'retracted',name}
}
