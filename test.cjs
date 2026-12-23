(async()=>{
const browser=await require('playwright').chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage()
page.on('console',m=>console.log(m.text()))
page.on('pageerror',console.error)
await page.goto('http://localhost:8000/')
await page.waitForTimeout(9000)
await page.screenshot({path:'preview.png'})
if(await page.locator('#loading').count())throw Error('Game did not start')
}finally{await browser.close()}
})()
