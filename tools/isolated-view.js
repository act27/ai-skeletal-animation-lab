// 本工程生成和已许可模型的本地无网回看。只把入参导入空白、独立的浏览器上下文。
import puppeteer from 'puppeteer-core'
import path from 'node:path'
import fs from 'node:fs'
import {build} from 'esbuild'
export async function isolatedView(name,boot,run){
 const {outputFiles}=await build({bundle:true,write:false,format:'iife',stdin:{contents:boot,resolveDir:process.cwd()},platform:'browser'})
 const browser=await puppeteer.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',userDataDir:path.resolve('.local',name),args:['--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage()
 p.on('pageerror',e=>console.error(e.message));p.on('console',m=>{if(m.type()==='error')console.warn(m.text())})
 await p.setOfflineMode(true)
 await p.setContent('<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src blob: data:; media-src blob:; script-src \'wasm-unsafe-eval\'; style-src \'unsafe-inline\'">')
 await p.evaluate(outputFiles[0].text)
 await run(p)
 }finally{await browser.close()}
}
export function getBase64(file){return fs.readFileSync(file).toString('base64')}
export function putMedia(file,data){fs.writeFileSync(file,Buffer.from(data.split(',')[1],'base64'))}
