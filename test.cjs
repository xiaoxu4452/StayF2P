(async()=>{
const browser=await require('playwright').chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({...require('playwright').devices['Pixel 7'],locale:'zh-CN',viewport:{width:390,height:844}})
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
await page.close()
const pc=await browser.newPage({hasTouch:true,viewport:{width:1280,height:720}})
await pc.goto('http://localhost:8000/')
await pc.waitForSelector('main[data-screen="home"]')
await pc.mouse.click(228,433)
await pc.waitForSelector('main[data-screen="battle"]')
if(await pc.locator('#touch').isVisible()||await pc.locator('#hit').isVisible())throw Error('Desktop controls visible')
await pc.keyboard.press('Space')
await pc.screenshot({path:'desktop.png'})
console.log('Touchscreen desktop passed')
}finally{await browser.close()}
})()






