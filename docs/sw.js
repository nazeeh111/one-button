// Only the public, self-contained studio and its own install assets are cached.
// No project, input file, agent message or export is put into the network cache.
const version='one-button-cb1424fdcc886576'
const root=new URL('./',self.location.href)
const files=['./','index.html','manifest.webmanifest','mark.svg','film.html','line.html','eleven.html','results.html','desktop.html','workshop.html','ink.html','lights.html','name.html','zivra.html','rewrite.html','tools.html','recut.html','start.html','mark-192.png','mark-512.png']
const urls=files.map(file=>new URL(file,root).href)
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(version)
  await cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})))
  await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const names=await caches.keys()
  await Promise.all(names.filter(n=>/^one-button-[a-f0-9]{16}$/.test(n)&&n!==version).map(n=>caches.delete(n)))
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return
  const url=new URL(e.request.url)
  url.search=''
  if(!urls.includes(url.href))return
  e.respondWith((async()=>{
    const cache=await caches.open(version)
    const found=await cache.match(url.href)
    if(!found)return fetch(e.request)
    if(e.request.mode==='navigate'){
      try{
        const live=await fetch(new Request(url.href,{cache:'no-cache',signal:AbortSignal.timeout(4000)}))
        if(live.ok&&live.headers.get('content-type')?.includes('text/html'))return live
      }catch{}
    }
    return found
  })())
})
