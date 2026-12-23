(async()=>{
const browser=await require('playwright').chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({locale:'zh-CN'})
page.on('console',m=>console.log(m.text()))
page.on('pageerror',console.error)
await page.goto('http://localhost:8000/')
await page.locator('#loading').waitFor({state:'detached'})
await page.waitForTimeout(4000)
await page.screenshot({path:'preview.png'})
if(await page.locator('#loading').count())throw Error('Game did not start')
await page.mouse.click(228,433)
await page.waitForTimeout(3500)
await page.screenshot({path:'match.png'})
}finally{await browser.close()}
})()

