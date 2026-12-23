(()=>{
const assets=/*MANIFEST*/{}
const distRef=/*DIST*/"web-dist"
const REPO='xiaoxu4452/StayF2P'
const panel=document.getElementById('loading')
const bar=document.querySelector('progress')
const statusLine=document.getElementById('status')
const retryBtn=document.getElementById('retry')
const origFetch=window.fetch.bind(window)
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const pinSource=new URLSearchParams(location.search).get('src')
const PART_CONCURRENCY=6
const MAX_PART_ATTEMPTS=8
const STALL_MS=10000
const MAX_RUN_MS=60000
const CACHE_NAME='stayf2p-parts-v1'

const allPartSizes=new Map()
let totalBytes=0
for(const name of Object.keys(assets)){
  for(const [h,s] of assets[name][1]){
    if(!allPartSizes.has(h)){allPartSizes.set(h,s);totalBytes+=s}
  }
}
const doneParts=new Set()
const cachedParts=new Set()
const liveBytes=new Map()
let note=''

const mem=new Map()
const inflight=new Map()
const unpacked=new Map()
const srcStats={}
const activeTasks=[]
let runningTasks=0
const queue=[]
function schedule(task){
  return new Promise((resolve,reject)=>{
    queue.push({task,resolve,reject})
    drain()
  })
}
function drain(){
  while(runningTasks<PART_CONCURRENCY&&queue.length){
    const {task,resolve,reject}=queue.shift()
    runningTasks++
    Promise.resolve().then(task).then(resolve,reject).finally(()=>{runningTasks--;drain()})
  }
}

const cachePromise='caches' in window?caches.open(CACHE_NAME).catch(()=>null):Promise.resolve(null)

async function valid(u8,hash,size){
  if(u8.byteLength!==size)return false
  if(window.crypto&&crypto.subtle){
    const digest=await crypto.subtle.digest('SHA-256',u8.slice().buffer)
    const hex=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
    return hex===hash
  }
  return true
}

const mb=n=>(n/1048576).toFixed(1)
function render(){
  if(!bar||!statusLine)return
  let shown=0,cached=0
  for(const h of doneParts){
    const s=allPartSizes.get(h)||0
    shown+=s
    if(cachedParts.has(h))cached+=s
  }
  for(const [h,b] of liveBytes){
    if(!doneParts.has(h))shown+=Math.min(b,allPartSizes.get(h)||0)
  }
  shown=Math.min(shown,totalBytes)
  bar.value=totalBytes?shown/totalBytes:1
  if(!note){
    let t=shown>=totalBytes?'准备启动 / Starting…':mb(shown)+' / '+mb(totalBytes)+' MB'
    if(cached>0)t+=' · 本地 '+mb(cached)+' MB'
    if(shown<totalBytes)t+=' · 多源加速 / Multi-CDN'
    statusLine.textContent=t
  }else{
    statusLine.textContent=note+' · '+mb(shown)+' / '+mb(totalBytes)+' MB'
  }
}
const uiTimer=setInterval(()=>{if(panel&&panel.isConnected)render()},250)

function urlsFor(hash){
  const file='parts/'+hash+'.bin'
  const map={
    local:file,
    gcore:'https://gcore.jsdelivr.net/gh/'+REPO+'@'+distRef+'/'+file,
    testingcf:'https://testingcf.jsdelivr.net/gh/'+REPO+'@'+distRef+'/'+file,
    ghproxy:'https://gh-proxy.com/https://raw.githubusercontent.com/'+REPO+'/'+distRef+'/'+file,
    fastly:'https://fastly.jsdelivr.net/gh/'+REPO+'@'+distRef+'/'+file
  }
  if(pinSource&&map[pinSource])return [{key:pinSource,url:map[pinSource],delay:0}]
  if(attemptNum===0){
    return [
      {key:'local',url:map.local,delay:0},
      {key:'gcore',url:map.gcore,delay:2500},
      {key:'testingcf',url:map.testingcf,delay:4500}
    ]
  }
  const rank=k=>{
    const st=srcStats[k]
    if(st&&st.ms>0)return ((st.bytes/1048576)/(st.ms/1000+0.05))/(1+(st.fail||0)*0.25)
    return k==='local'?0.5:0.4
  }
  const keys=['local','gcore','testingcf','ghproxy','fastly'].sort((a,b)=>rank(b)-rank(a))
  const delays=attemptNum<3?[0,600,1200,2000,2800]:[0,500,1000,1500,2000]
  return keys.map((key,i)=>({key,url:map[key],delay:delays[i]||3500}))
}

function joinParts(parts,total){
  const out=new Uint8Array(total)
  let o=0
  for(const p of parts){out.set(p,o);o+=p.byteLength}
  return out
}

function failWith(msg,partial){
  const e=new Error(msg)
  e.partial=partial
  return e
}

async function streamFrom(cand,hash,size,prefix){
  const ctrl=new AbortController()
  const outerSignal=cand.signal
  const onOuterAbort=()=>ctrl.abort()
  if(outerSignal){
    if(outerSignal.aborted)ctrl.abort()
    else outerSignal.addEventListener('abort',onOuterAbort,{once:true})
  }
  let stallTimer,maxTimer
  const arm=()=>{
    clearTimeout(stallTimer)
    stallTimer=setTimeout(()=>ctrl.abort(),STALL_MS)
  }
  maxTimer=setTimeout(()=>ctrl.abort(),MAX_RUN_MS)
  arm()
  const parts=[]
  let got=0
  const seed=()=>{
    parts.length=0
    if(prefix&&prefix.byteLength){parts.push(prefix);got=prefix.byteLength}
    else got=0
  }
  seed()
  if(got>0)liveBytes.set(hash,got)
  const partialNow=()=>joinParts(parts,got)
  try{
    const headers={}
    if(got>0)headers['Range']='bytes='+got+'-'
    const res=await origFetch(cand.url,{headers,signal:ctrl.signal,cache:'default',credentials:'same-origin'})
    if(!res.ok)throw failWith('HTTP '+res.status,new Uint8Array(0))
    if(got>0&&res.status!==206)seed()
    if(!res.body){
      const buf=new Uint8Array(await res.arrayBuffer())
      clearTimeout(stallTimer)
      if(buf.byteLength!==size)throw failWith('Bad length '+buf.byteLength,size===buf.byteLength?buf:new Uint8Array(0))
      return buf
    }
    const reader=res.body.getReader()
    for(;;){
      const {value,done}=await reader.read()
      if(done)break
      if(value&&value.byteLength){
        parts.push(value)
        got+=value.byteLength
        liveBytes.set(hash,Math.max(liveBytes.get(hash)||0,got))
        if(got>size){ctrl.abort();throw failWith('Oversized',new Uint8Array(0))}
        arm()
      }
    }
    clearTimeout(stallTimer)
    const out=partialNow()
    if(out.byteLength!==size)throw failWith('Truncated '+out.byteLength+'/'+size,out)
    return out
  }catch(err){
    if(!err.partial)err.partial=got?partialNow():new Uint8Array(0)
    throw err
  }finally{
    clearTimeout(stallTimer)
    clearTimeout(maxTimer)
    if(outerSignal)outerSignal.removeEventListener('abort',onOuterAbort)
  }
}

let attemptNum=0
function raceSources(cands,hash,size,prefix){
  return new Promise((resolve,reject)=>{
    let settled=false,pending=cands.length
    let longest=null
    const timers=[]
    const aborters=[]
    const stop=()=>{
      for(const t of timers)clearTimeout(t)
      for(const a of aborters){try{a.abort()}catch{}}
    }
    const onOk=(key,data,ms)=>{
      if(settled)return
      settled=true
      const st=srcStats[key]||(srcStats[key]={bytes:0,ms:0})
      st.bytes+=data.byteLength;st.ms+=ms
      stop()
      resolve(data)
    }
    const onFail=(key,err,ms)=>{
      if(err&&err.partial&&(!longest||err.partial.byteLength>longest.byteLength))longest=err.partial
      const st=srcStats[key]||(srcStats[key]={bytes:0,ms:0})
      st.fail=(st.fail||0)+1
      pending--
      if(pending<=0&&!settled){
        settled=true
        const e=new Error('All sources failed')
        e.partial=longest||new Uint8Array(0)
        reject(e)
      }
    }
    for(const c of cands){
      const t=setTimeout(()=>{
        if(settled)return
        const ac=new AbortController()
        aborters.push(ac)
        const t0=performance.now()
        streamFrom({url:c.url,key:c.key,signal:ac.signal},hash,size,prefix)
          .then(data=>onOk(c.key,data,performance.now()-t0),err=>onFail(c.key,err,performance.now()-t0))
      },c.delay)
      timers.push(t)
    }
  })
}

async function downloadPart(hash,size,cacheKey){
  let prefix=new Uint8Array(0)
  for(let attempt=0;attempt<MAX_PART_ATTEMPTS;attempt++){
    attemptNum=attempt
    if(attempt>0){note='切换线路重试 / Trying mirrors '+attempt;render()}
    try{
      const cands=urlsFor(hash)
      const data=await raceSources(cands,hash,size,prefix)
      if(!await valid(data,hash,size)){
        prefix=new Uint8Array(0)
        throw new Error('Checksum mismatch')
      }
      mem.set(hash,data)
      liveBytes.delete(hash)
      try{
        const cache=await cachePromise
        if(cache)await cache.put(cacheKey,new Response(data.slice().buffer,{headers:{'Content-Type':'application/octet-stream'}}))
      }catch{}
      doneParts.add(hash)
      note=''
      render()
      return data
    }catch(err){
      if(err.partial&&err.partial.byteLength<=size)prefix=err.partial
      if(attempt===MAX_PART_ATTEMPTS-1){
        liveBytes.delete(hash)
        note=''
        throw err
      }
      await sleep(Math.min(6000,400*2**attempt))
    }
  }
}

function fetchPart(hash,size){
  if(mem.has(hash))return Promise.resolve(mem.get(hash))
  if(inflight.has(hash))return inflight.get(hash)
  const p=schedule(async()=>{
    const cacheKey=new URL('parts/'+hash+'.bin',location.href).href
    try{
      const cache=await cachePromise
      if(cache){
        try{
          const saved=await cache.match(cacheKey)
          if(saved){
            const b=new Uint8Array(await saved.arrayBuffer())
            if(await valid(b,hash,size)){
              mem.set(hash,b)
              cachedParts.add(hash)
              doneParts.add(hash)
              render()
              return b
            }
          }
        }catch{}
      }
      return await downloadPart(hash,size,cacheKey)
    }finally{
      inflight.delete(hash)
    }
  })
  inflight.set(hash,p)
  return p
}

function getBytes(name){
  if(unpacked.has(name))return unpacked.get(name)
  const p=(async()=>{
    const [size,parts]=assets[name]
    const chunks=await Promise.all(parts.map(([h,s])=>fetchPart(h,s)))
    const packed=joinParts(chunks,chunks.reduce((n,c)=>n+c.byteLength,0))
    const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
    const buf=new Uint8Array(await new Response(stream).arrayBuffer())
    if(buf.byteLength!==size)throw new Error('Unpack size mismatch '+name)
    return buf
  })()
  unpacked.set(name,p)
  p.catch(()=>{if(unpacked.get(name)===p)unpacked.delete(name)})
  return p
}

function mimeFor(name){
  if(name.endsWith('.wasm'))return 'application/wasm'
  if(name.endsWith('.js'))return 'text/javascript; charset=utf-8'
  return 'application/octet-stream'
}
window.fetch=(input,init)=>{
  try{
    const raw=typeof input==='string'||input instanceof URL?input.toString():input.url
    const url=new URL(raw,location.href)
    const name=url.pathname.split('/').pop()
    if(Object.hasOwn(assets,name)&&url.href.split('?')[0]===new URL(name,location.href).href){
      return getBytes(name).then(b=>new Response(b.slice(),{status:200,headers:{'Content-Type':mimeFor(name),'Content-Length':String(b.byteLength)}}))
    }
  }catch{}
  return origFetch(input,init)
}

function loadScriptBlob(u8){
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(new Blob([u8],{type:'text/javascript;charset=utf-8'}))
    const s=document.createElement('script')
    s.src=url
    s.onload=()=>{URL.revokeObjectURL(url);s.remove();resolve()}
    s.onerror=()=>{URL.revokeObjectURL(url);s.remove();reject(new Error('Failed executing script blob'))}
    document.head.appendChild(s)
  })
}

const workletBlobs={}
function patchWorklets(){
  if(!window.AudioWorklet||AudioWorklet.prototype.__stayf2pPatched)return
  const orig=AudioWorklet.prototype.addModule
  AudioWorklet.prototype.addModule=function(url,options){
    try{
      const u=new URL(url,location.href)
      const b=workletBlobs[u.pathname.split('/').pop()]
      if(b)return orig.call(this,b,options)
    }catch{}
    return orig.call(this,url,options)
  }
  AudioWorklet.prototype.__stayf2pPatched=true
}

window.startGame=async()=>{
  const engine=new Engine({executable:'index',mainPack:'index.pck',canvas:document.querySelector('canvas'),canvasResizePolicy:0,focusCanvas:true})
  await engine.startGame()
  if(panel)panel.remove()
  clearInterval(uiTimer)
}

let booting=null
async function boot(){
  if(booting)return booting
  booting=(async()=>{
    retryBtn.hidden=true
    note=''
    if(!window.DecompressionStream)throw new Error('Browser does not support DecompressionStream')
    if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{})
    patchWorklets()

    // Kick off everything concurrently; each part dedupes via inflight/mem/cache.
    const tWasm=assets['index.wasm']?getBytes('index.wasm'):Promise.resolve(null)
    const tPck=assets['index.pck']?getBytes('index.pck'):Promise.resolve(null)
    const tMobile=getBytes('mobile.js')
    const tIndex=getBytes('index.js')
    const wNames=['index.audio.worklet.js','index.audio.position.worklet.js'].filter(n=>assets[n])
    const tWorklets=Promise.all(wNames.map(n=>getBytes(n)))
    tWasm.catch(()=>{});tPck.catch(()=>{});tWorklets.catch(()=>{})

    note='下载界面脚本 / Loading UI scripts'
    render()
    await loadScriptBlob(await tMobile)
    await loadScriptBlob(await tIndex)

    note='准备音频模块 / Preparing audio modules'
    render()
    const wBytes=await tWorklets
    wNames.forEach((name,i)=>{
      workletBlobs[name]=URL.createObjectURL(new Blob([wBytes[i].slice()],{type:'text/javascript'}))
    })
    patchWorklets()

    await Promise.all([tWasm,tPck])
    note='启动中 / Starting…'
    render()
    await window.startGame()
    booting=null
  })().catch(err=>{
    booting=null
    window.failed(err)
    throw err
  })
  return booting
}

window.failed=err=>{
  console.error(err)
  note=''
  const msg=err&&(err.message||String(err))||'Unknown error'
  if(statusLine)statusLine.textContent='加载失败 / Load failed: '+String(msg).slice(0,80)+'（点下方按钮续传 / Click Retry to resume）'
  if(retryBtn)retryBtn.hidden=false
}
if(retryBtn)retryBtn.onclick=()=>{boot().catch(()=>{})}

boot().catch(()=>{})
})();
