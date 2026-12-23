(async()=>{
const browser=await require('playwright').chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({locale:'zh-CN',isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
page.on('console',m=>console.log(m.text()))
page.on('pageerror',console.error)
let chunks=0
page.on('request',r=>{
  if(r.url().includes('/parts/'))chunks++
})
await page.goto('http://localhost:8000/')
await page.locator('#loading').waitFor({state:'detached'})
await page.waitForTimeout(4000)
await page.screenshot({path:'preview.png'})
if(await page.locator('#loading').count())throw Error('Game did not start')
await page.touchscreen.tap(158,300)
await page.waitForSelector('#hit',{timeout:15000})
await page.waitForTimeout(4500)
console.log('Current screen',await page.locator('main').getAttribute('data-screen'))
await page.locator('#dash').tap({timeout:3000})
await page.waitForTimeout(200)
await page.screenshot({path:'match.png'})
console.log('Chunk requests',chunks)
if(!chunks)throw Error('Chunk loading inactive')
await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:10000})
await page.context().setOffline(true)
await page.reload()
await page.waitForSelector('main[data-screen="home"]',{timeout:20000})
console.log('Offline launch passed')
}finally{await browser.close()}
})()





