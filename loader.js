(()=>{
const assets=/*MANIFEST*/{}
const panel=document.querySelector('#loading'),bar=document.querySelector('progress'),statusLine=document.querySelector('#status')
const request=window.fetch.bind(window)
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const total=Object.values(assets).flatMap(a=>a[1]).reduce((n,p)=>n+p[1],0)
let done=0,local=0
const pending=[]
let active=0
function schedule(task){
  return new Promise((resolve,reject)=>{
    function run(){
      active++
      task().then(resolve,reject).finally(()=>{active--;pending.shift()?.()})
    }
    if(active<4)run()
    else pending.push(run)
  })
}
const storage=window.caches?caches.open('stayf2p-parts-v1').catch(()=>null):null
async function valid(bytes,hash,size){
  if(bytes.byteLength!==size)return false
  const digest=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')===hash
}
async function part([hash,size]){
  const url='parts/'+hash+'.bin',cache=await storage
  let bytes
  try{
    const saved=await cache?.match(url)
    if(saved){
      const b=await saved.arrayBuffer()
      if(await valid(b,hash,size)){bytes=b;local+=size}
    }
  }catch{}
  for(let i=0;!bytes&&i<4;i++){
    const ctrl=new AbortController()
    let timer
    function arm(){
      clearTimeout(timer)
      timer=setTimeout(()=>ctrl.abort(),25000+i*10000)
    }
    arm()
    try{
      const res=await request(url,{signal:ctrl.signal,cache:i?'reload':'default'})
      if(!res.ok)throw Error('HTTP '+res.status)
      const reader=res.body.getReader()
      const buffer=new Uint8Array(size)
      let offset=0
      for(;;){
        const {value,done}=await reader.read()
        if(done)break
        if(offset+value.length>size){ctrl.abort();throw Error('Unexpected length')}
        buffer.set(value,offset)
        offset+=value.length
        arm()
      }
      clearTimeout(timer)
      const b=buffer.buffer
      if(!await valid(b,hash,size))throw Error('Invalid data')
      bytes=b
      try{await cache?.put(url,new Response(b))}catch{}
    }catch(err){
      if(i===3)throw err
      statusLine.textContent='网络重试 / Retrying '+(i+1)
      await wait(500*2**i)
    }finally{clearTimeout(timer)}
  }
  done+=size
  bar.value=done/total
  const mb=n=>(n/1048576).toFixed(1)
  statusLine.textContent=done===total?'启动中 / Starting…':mb(done)+' / '+mb(total)+' MB · 本地 / Cached '+mb(local)
  return bytes
}
async function unpack(name){
  const [size,parts]=assets[name]
  const chunks=await Promise.all(parts.map(p=>schedule(()=>part(p))))
  const body=new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(body,{headers:{'Content-Type':name.endsWith('wasm')?'application/wasm':'application/octet-stream','Content-Length':String(size)}})
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(console.warn)
if(window.DecompressionStream&&window.crypto?.subtle&&total){
  window.fetch=(input,opts)=>{
    const url=new URL(input.url||input,location.href)
    const name=url.pathname.split('/').pop()
    if(Object.hasOwn(assets,name)&&url.href.split('?')[0]===new URL(name,location.href).href)return unpack(name)
    return request(input,opts)
  }
}
window.startGame=async()=>{
  try{
    const engine=new Engine({executable:'index',mainPack:'index.pck',canvas:document.querySelector('canvas'),canvasResizePolicy:0,focusCanvas:true})
    await engine.startGame()
    panel.remove()
  }catch(err){failed(err)}
}
window.failed=err=>{
  console.error(err)
  statusLine.textContent='加载失败 / Load failed'
  document.querySelector('#retry').hidden=false
}

})();

