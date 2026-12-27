// Decode a local film on a blank isolated browser page, with no server and no network requests.
import puppeteer from 'puppeteer-core'
import path from 'node:path'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [source,label,n='12',sample='']=process.argv.slice(2)
if(!source||!label||/[./]/.test(label))throw Error('用法 node tools/film-review.js 本机视频路径 记录名 [数量] [用逗号隔开的秒数]')
const sourcePath=path.resolve(source)
const stat=fs.statSync(sourcePath)
const sha256=createHash('sha256').update(fs.readFileSync(sourcePath)).digest('hex')
const browser=await puppeteer.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',userDataDir:path.resolve('.local','filmReview'),args:['--disable-background-networking','--disable-sync','--disable-component-update','--no-first-run']})
try{
 const p=await browser.newPage()
 await p.setOfflineMode(true)
 await p.setContent('<meta http-equiv="Content-Security-Policy" content="default-src \'none\';media-src blob:"><input type="file"><video muted playsinline></video>')
 await (await p.$('input')).uploadFile(sourcePath)
 const result=await p.evaluate(async([n,sample])=>{
 const video=document.querySelector('video')
 const event=(k)=>new Promise((ok,fail)=>{video['on'+k]=ok;video.onerror=()=>fail(new Error('视频解码错误'))})
 const loaded=event('loadeddata')
 const url=URL.createObjectURL(document.querySelector('input').files[0]);video.muted=true;video.src=url;await loaded
 const {videoWidth:width,videoHeight:height,duration}=video
 const times=sample?sample.split(',').map(Number):Array.from({length:n},(_,i)=>duration*(i+.42)/n)
 const c=document.createElement('canvas'),w=382,h=Math.round(w*height/width),cols=times.length>=12?4:3
 c.width=cols*w;c.height=h*Math.ceil(times.length/cols)
 const g=c.getContext('2d',{willReadFrequently:true})
 const stats=[]
 for(let [i,t] of times.entries()){
 let done=event('seeked')
 video.currentTime=Math.max(.00001,Math.min(t,duration-.018));await done
 let x=i%cols*w,y=Math.floor(i/cols)*h
 g.drawImage(video,x,y,w,h)
 const pixels=g.getImageData(x,y,w,h).data
 let total=0,bright=0,dark=0
 for(let j=0;j<pixels.length;j+=4){total+=pixels[j+1];if(pixels[j+1]>220)bright++;if(pixels[j+1]<24)dark++}
 stats.push({t,avg:total/(w*h),bright,dark})
 g.fillStyle='#0a1425a1';g.fillRect(x+w-58,y,58,16);g.fillStyle='white';g.font='11px monospace';g.fillText(t.toFixed(2)+'s',x+w-53,y+12)
 }
 URL.revokeObjectURL(url)
 return {width,height,duration,stats,image:c.toDataURL('image/jpeg',.94)}
 },[+n,sample])
 const {image,...meta}=result
 assert(meta.stats.every(g=>g.avg>2&&g.avg<253))
 assert(fs.statSync(sourcePath).mtimeMs===stat.mtimeMs,'source changed while decoding')
 fs.writeFileSync('实验/'+label+'.jpg',Buffer.from(image.split(',')[1],'base64'))
 fs.writeFileSync('实验/'+label+'.json',JSON.stringify({file:path.basename(sourcePath),sha256,mtime:stat.mtime.toISOString(),...meta},null,2))
 console.log(label,meta.width,meta.height,meta.duration,meta.stats.length)
}finally{await browser.close()}
