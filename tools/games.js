import puppeteer from 'puppeteer-core'
import path from 'node:path'
import {serve} from './server.js'
import fs from 'node:fs'
export async function gameTask(id,fn,{capture=true,width=1440,height=850,profile=id}={}){
 let server=await serve(),browser,errors=[]
 try{
 browser=await puppeteer.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',userDataDir:path.resolve('.local',profile),protocolTimeout:360000,args:['--disable-background-networking','--disable-sync','--disable-component-update','--no-first-run','--enable-unsafe-swiftshader']})
 let page=await browser.newPage()
 await page.setViewport({width,height,deviceScaleFactor:1})
 page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
 page.on('console',m=>{if(['warning','error'].includes(m.type())&&!m.text().includes('GPU stall'))console.warn(m.text().slice(0,500));if(m.type()==='error')errors.push(m.text())})
 const host='http://127.0.0.1:'+server.address().port
 await page.setRequestInterception(true)
 page.on('request',r=>r.url().startsWith(host+'/')||r.url().startsWith('blob:')||r.url().startsWith('data:')?r.continue():r.abort())
 await page.goto(host+'/'+id+'.html'+(capture?'?capture':''))
 await page.waitForFunction(id=>!!window[id]?.draw,{timeout:30000},id)
 await fn(page)
 if(errors.length)throw Error(errors.slice(0,3).join('\n'))
 }finally{await browser?.close();server.close()}
}
export async function sheet(page,id,times,title,{cols=4,w=360,h=260,draw,view}={}){
 const url=await page.evaluate(({id,times,cols,w,h,view})=>{
 const game=window[id],c=document.createElement('canvas'),g=c.getContext('2d')
 c.width=cols*w;c.height=Math.ceil(times.length/cols)*h;g.fillStyle='#10202d';g.fillRect(0,0,c.width,c.height)
 for(let i=0;i<times.length;i++){
 const [frame,config,angle,tag]=times[i]
 document.querySelector('#camera').value=angle||view||'侧面'
 game.seek(frame,config)
 const x=i%cols*w,y=Math.floor(i/cols)*h
 const input=game.view.canvas,cut=input.height*w/h
 g.drawImage(input,(input.width-cut)/2,0,cut,input.height,x,y,w,h)
 g.fillStyle='#0c1724cc';g.fillRect(x,y,132,23)
 g.fillStyle='#effffa';g.font='12px monospace';g.fillText((tag||'')+' '+(frame/120).toFixed(2)+'s',x+7,y+16)
 }
 return c.toDataURL('image/jpeg',.942)
 },{id,times,cols,w,h,view})
 fs.writeFileSync('实验/'+title+'.jpg',Buffer.from(url.split(',')[1],'base64'))
}
