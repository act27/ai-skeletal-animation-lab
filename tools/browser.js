import puppeteer from 'puppeteer-core'
import {serve} from './server.js'
import path from 'node:path'
export async function browserTask(fn,profile='browser'){
 let server=await serve(),browser
 try{
 browser=await puppeteer.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',userDataDir:path.resolve('.local',profile),args:['--disable-background-networking','--disable-sync','--disable-component-update','--no-first-run','--enable-unsafe-swiftshader']})
 let page=await browser.newPage()
 page.on('pageerror',console.error)
 page.on('console',m=>{if(m.type()==='error')console.warn(m.text())})
 await page.goto('http://127.0.0.1:'+server.address().port+'/?capture')
 await page.waitForFunction(()=>!!window.lab,{timeout:60000})
 await fn(page)
 }finally{await browser?.close();server.close()}
}
