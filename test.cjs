(async()=>{
const {chromium}=require('playwright')
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({...require('playwright').devices['Pixel 7'],locale:'zh-CN',viewport:{width:390,height:844}})
page.on('console',m=>console.log(m.text()))
page.on('pageerror',console.error)
let chunks=0
page.on('request',r=>{
  if(r.url().includes('/parts/'))chunks++
})
await page.goto('http://localhost:8000/')
await page.locator('#loading').waitFor({state:'detached',timeout:60000})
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
const aw=await page.evaluate(async()=>{
  if(!window.AudioWorklet)return true
  const AC=window.AudioContext||window.webkitAudioContext
  const ctx=new AC()
  try{await ctx.audioWorklet.addModule('index.audio.worklet.js');await ctx.close();return true}
  catch(e){try{await ctx.close()}catch{};return String(e)}
})
if(aw!==true)throw Error('Audio worklet blob load failed: '+aw)
console.log('Audio worklet blob check passed')
await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:10000})
await page.context().setOffline(true)
await page.reload()
await page.waitForSelector('main[data-screen="home"]',{timeout:25000})
console.log('Offline launch passed')
await page.close()

const pc=await browser.newPage({hasTouch:true,viewport:{width:1280,height:720}})
await pc.goto('http://localhost:8000/')
await pc.waitForSelector('main[data-screen="home"]',{timeout:60000})
await pc.mouse.click(228,433)
await pc.waitForSelector('main[data-screen="battle"]',{timeout:15000})
if(await pc.locator('#touch').isVisible()||await pc.locator('#hit').isVisible())throw Error('Desktop controls visible')
await pc.keyboard.press('Space')
await pc.screenshot({path:'desktop.png'})
console.log('Touchscreen desktop passed')
await pc.close()

async function mirrorLaunch(src){
  const ctx=await browser.newContext({viewport:{width:960,height:540},locale:'zh-CN'})
  const mp=await ctx.newPage()
  let localParts=0,mirrorParts=0
  mp.on('request',r=>{
    const u=r.url()
    if(!u.includes('/parts/'))return
    if(u.startsWith('http://localhost:8000/'))localParts++
    else mirrorParts++
  })
  await mp.goto('http://localhost:8000/?src='+src)
  await mp.locator('#loading').waitFor({state:'detached',timeout:90000})
  await mp.waitForSelector('main[data-screen="home"]',{timeout:20000})
  await ctx.close()
  if(localParts!==0)throw Error(src+' made local part requests: '+localParts)
  if(!mirrorParts)throw Error(src+' made no mirror part requests')
  console.log('Mirror-only launch passed:',src,'mirror parts:',mirrorParts)
}
await Promise.all([mirrorLaunch('ghproxy'),mirrorLaunch('gcore')])
}finally{await browser.close()}
})()
