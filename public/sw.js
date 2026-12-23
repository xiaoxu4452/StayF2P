const prefix='stayf2p-shell-',version=prefix+'VERSION'
const path=name=>new URL(name,self.registration.scope).href
self.oninstall=e=>e.waitUntil((async()=>{
  try{
    const cache=await caches.open(version)
    await cache.add(new Request(path('index.html'),{cache:'reload'}))
  }catch{}
  await self.skipWaiting()
})())
self.onactivate=e=>e.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==version)await caches.delete(name)
  await self.clients.claim()
})())
self.onfetch=e=>{
  const req=e.request
  if(req.method!=='GET')return
  const url=new URL(req.url)
  const scope=self.registration.scope
  if(!url.href.startsWith(scope))return
  if(req.mode==='navigate'){
    e.respondWith((async()=>{
      try{
        const res=await fetch(req)
        if(res&&res.ok){
          const cache=await caches.open(version)
          await cache.put(path('index.html'),res.clone()).catch(()=>{})
          return res
        }
      }catch{}
      const cache=await caches.open(version)
      const hit=await cache.match(path('index.html'))
      return hit||fetch(req)
    })())
    return
  }
  if(url.pathname.includes('/parts/')&&url.pathname.endsWith('.bin')){
    const clean=new Request(url.origin+url.pathname)
    e.respondWith((async()=>{
      try{
        const cache=await caches.open('stayf2p-parts-v1')
        const hit=await cache.match(clean)
        if(hit)return hit
      }catch{}
      return fetch(clean)
    })())
  }
}
