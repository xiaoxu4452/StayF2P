const prefix='stayf2p-shell-',version=prefix+'VERSION',files=/*FILES*/[]
const path=name=>new URL(name,self.registration.scope).href
self.oninstall=e=>e.waitUntil((async()=>{
  const cache=await caches.open(version)
  await cache.addAll(files.map(name=>new Request(path(name),{cache:'reload'})))
  await self.skipWaiting()
})())
self.onactivate=e=>e.waitUntil((async()=>{
  await self.clients.claim()
  for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==version)await caches.delete(name)
})())
self.onfetch=e=>{
  const url=new URL(e.request.url)
  url.search=''
  const file=url.href===path('./')?'index.html':files.find(f=>path(f)===url.href)
  if(file)e.respondWith(caches.open(version).then(c=>c.match(path(file))).then(r=>r||fetch(e.request)))
}
