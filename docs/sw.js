const version='one-button-961fe7d17bba61f3'
const root=new URL('./',self.location.href)
const files=['./','index.html','manifest.webmanifest','mark.svg','film.html']
const urls=files.map(file=>new URL(file,root).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(cache=>cache.addAll(urls))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const names=await caches.keys()
  await Promise.all(names.filter(n=>n.startsWith('one-button-')&&n!==version).map(n=>caches.delete(n)))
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
    return found||fetch(e.request)
  })())
})
