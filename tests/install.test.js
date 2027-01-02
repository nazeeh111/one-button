import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const root='https://example.test/one-button/'
const file=name=>readFileSync('docs/'+(name||'index.html'))

test('desktop installation starts at the studio and every declared asset exists',()=>{
  const m=JSON.parse(file('manifest.webmanifest'))
  assert.equal(m.display,'standalone')
  assert.equal(new URL(m.start_url,root).href,root)
  assert.equal(m.id,m.scope)
  for(const entry of m.icons){
    assert.ok(existsSync('docs/'+entry.src))
    if(entry.type==='image/png'){
      const png=file(entry.src)
      assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),entry.sizes)
    }
  }
  for(const name of ['index.html','film.html','line.html','eleven.html','results.html','desktop.html','workshop.html','ink.html','lights.html','name.html','zivra.html','rewrite.html','tools.html','recut.html','start.html']){
    const page=String(file(name))
    assert.doesNotMatch(page,/%%[A-Z]+%%|<script[^>]+src=|<link[^>]+rel="stylesheet"/i)
    assert.ok(page.includes('Inter'))
  }
})

// A standards-shaped in-memory harness for lifecycle and fetch handlers.
// This does not install an app or simulate a browser's process lifecycle.
test('a cold offline navigation resolves only bundled assets and never stores local data or query strings',async()=>{
  const hooks={},saved=new Map(),deleted=[]
  const self={location:{href:root+'sw.js'},addEventListener:(key,f)=>{hooks[key]=f},
    skipWaiting:async()=>{},clients:{claim:async()=>{}}}
  let key,live=false
  const bucket={
    async addAll(reqs){
      for(const r of reqs){
        assert.ok(r.url.startsWith(root))
        const name=r.url.slice(root.length)
        assert.ok(!name.includes('?'))
        saved.set(r.url,file(name))
      }
    },
    match:async url=>saved.get(url)
  }
  const caches={open:async name=>{key=name;return bucket},keys:async()=>[key,'one-button-0000000000000000','another-application'],
    delete:async name=>deleted.push(name)}
  const fetch=async request=>{
    if(!live)throw Error('Simulated offline')
    return new Response('Next release',{headers:{'content-type':'text/html'}})
  }
  runInNewContext(String(file('sw.js')),{self,URL,caches,fetch,Request,AbortSignal})
  async function lifecycle(name){
    let job
    hooks[name]({waitUntil(p){job=p}})
    await job
  }
  await lifecycle('install')
  await lifecycle('activate')
  assert.match(key,/^one-button-[a-f0-9]{16}$/)
  assert.deepEqual(deleted,['one-button-0000000000000000'])
  async function go(path,method='GET'){
    let value
    hooks.fetch({request:{url:new URL(path,root).href,method,mode:'navigate'},respondWith(p){value=p}})
    return value
  }
  for(const name of ['','film.html','line.html','eleven.html','results.html','desktop.html','workshop.html','ink.html','lights.html','name.html','zivra.html','rewrite.html','tools.html','recut.html','start.html','index.html']){
    assert.deepEqual(await go(name+'?trial&line'),file(name))
  }
  for(const path of ['../','studio.private','private.json','https://other.test/one-button/'])assert.equal(await go(path),undefined)
  assert.equal(await go('?check','POST'),undefined)
  live=true
  assert.equal(await (await go('')).text(),'Next release')
  assert.deepEqual([...saved.keys()].map(k=>k.slice(root.length)).sort(),
    ['','desktop.html','eleven.html','film.html','index.html','ink.html','lights.html','line.html','manifest.webmanifest','mark-192.png','mark-512.png','mark.svg','name.html','recut.html','results.html','rewrite.html','start.html','tools.html','workshop.html','zivra.html'])
})
