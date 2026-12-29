import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile,readdir,unlink,symlink} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {examine,publish,retract,inspectDelivery,deliveryPreview} from '../host/filesystem.js'
import {emptyPolicy} from '../protocol/files.js'

async function sample(t) {
  await mkdir('work',{recursive:true})
  const folder='work'
  const id=randomUUID()
  const paths=['film.mp4','draft.md','credits.txt'].map(s=>join(folder,id+'-'+s))
  for(const [i,p] of paths.entries())await writeFile(p,'Input '+i,{flag:'wx'})
  const {plan,pref}=await examine(paths,{rules:{...emptyPolicy(),rules:[{match:'token',value:'draft'}]}})
  const name='One-Button-'+plan.effect.slice(0,14)+'.zip'
  const outputs=async()=> (await readdir(folder)).filter(n=>n===name||n===name+'.receipt.json'||n===name+'.retracted')
  assert.deepEqual(await outputs(),[])
  t.after(async()=>{
    for(const item of [...paths,...(await outputs()).map(n=>join(folder,n))])await unlink(item)
  })
  const original=await deliveryPreview(paths,folder,pref,plan)
  assert.equal(original.status,'new package')
  const go=(after)=>publish(paths,folder,pref,plan,original.confirm,after)
  let retraction
  const undo=async(after)=>{
    retraction??=await deliveryPreview(paths,folder,pref,plan,'retract')
    return retract(paths,folder,pref,plan,retraction.confirm,after)
  }
  return {paths,folder,go,undo,plan,pref,outputs,original}
}
for(const stage of ['preflight','published','recorded'])test('reconcile an interruption after '+stage,async t=>{
  const {paths,folder,go,undo,outputs}=await sample(t)
  const fail=after=>{if(after===stage)throw Error('stop after '+stage)}
  await assert.rejects(go(fail),/stop after/)
  assert.equal((await outputs()).length,{preflight:0,published:1,recorded:2}[stage])
  const actual=await go()
  assert.equal(actual.status,{preflight:'published',published:'completed receipt',recorded:'already verified'}[stage])
  assert.equal((await go()).status,'already verified')
  assert.equal((await outputs()).length,2)
  const state=await inspectDelivery(folder,actual.receipt)
  assert.equal(state.status,'published')
  await assert.rejects(undo(at=>{if(at==='preserved')throw Error('stopped undo')}),/stopped undo/)
  assert.equal((await inspectDelivery(folder,actual.receipt)).status,'retraction pending')
  assert.equal((await undo()).status,'retracted')
  assert.equal((await undo()).status,'already retracted')
  await assert.rejects(go(),/retracted/)
  assert.deepEqual(await Promise.all(paths.map(p=>readFile(p,'utf8'))),['Input 0','Input 1','Input 2'])
})
test('refuse changed sources, incorrect approval and symlinks before creating a delivery',async t=>{
  const {go,plan,pref,folder,paths,outputs}=await sample(t)
  await assert.rejects(publish(paths,folder,pref,plan,'0'.repeat(64)),/confirmed/)
  await writeFile(paths[0],'changed')
  await assert.rejects(go(),/matches/)
  await unlink(paths[0])
  await symlink('credits.txt',paths[0])
  await assert.rejects(go(),/regular/)
  assert.deepEqual(await outputs(),[])
})
test('no clobber and no removal of a file edited after export',async t=>{
  const {go,undo,folder,plan}=await sample(t)
  const target=join(folder,'One-Button-'+plan.effect.slice(0,14)+'.zip')
  await writeFile(target,'existing')
  await assert.rejects(go(),/overwrite/)
  assert.equal(await readFile(target,'utf8'),'existing')
  await unlink(target)
  const {receipt}=await go()
  const edited=Buffer.alloc(receipt.bytes,7)
  await writeFile(target,edited)
  await assert.rejects(go(),/overwrite/)
  await assert.rejects(undo(),/overwrite/)
  assert.deepEqual(await readFile(target),edited)
})

test('a local preview binds the operation, installed folder and exact archive independently of its portable effect',async t=>{
  const {paths,folder,go,plan,pref,outputs,original}=await sample(t)
  const elsewhere=await deliveryPreview(paths,'.',pref,plan)
  assert.equal(original.archiveHash,elsewhere.archiveHash)
  assert.notEqual(original.confirm,elsewhere.confirm)
  await assert.rejects(publish(paths,folder,pref,plan,elsewhere.confirm),/confirmed together/)
  await assert.rejects(publish(paths,folder,pref,plan,plan.effect),/confirmed together/)
  await assert.rejects(deliveryPreview(paths,folder,pref,plan,'retract'),/Missing receipt/)
  assert.deepEqual(await outputs(),[])
  await go()
  const now=await deliveryPreview(paths,folder,pref,plan)
  assert.equal(now.status,'already verified')
  assert.equal(now.confirm,original.confirm)
  const undo=await deliveryPreview(paths,folder,pref,plan,'retract')
  assert.notEqual(undo.confirm,original.confirm)
  await assert.rejects(retract(paths,folder,pref,plan,original.confirm),/confirmed together/)
  assert.equal((await outputs()).length,2)
  await retract(paths,folder,pref,plan,undo.confirm)
})
