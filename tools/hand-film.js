import fs from 'node:fs'
import {historyBundle} from './bundle-history.js'
import {gameTask} from './games.js'
const [tag='一',mode='still']=process.argv.slice(2),filename='实验/接触慢镜-'+tag
const script=await historyBundle('tools/hand-stage.js','越障二一')
await gameTask('traverse',async p=>{
 await p.evaluate(script)
 let fd,meta
 if(mode!=='still'){
 fd=fs.openSync(filename+'.tmp','w')
 await p.exposeFunction('appendLocal',s=>fs.writeSync(fd,Buffer.from(s,'base64')))
 }
 try{meta=await p.evaluate(async mode=>await window.handStudy(mode),mode)}finally{if(fd!=null)fs.closeSync(fd)}
 if(mode!=='still')fs.renameSync(filename+'.tmp',filename+'.mp4')
 fs.writeFileSync(filename+'.jpg',Buffer.from(meta.sheet.split(',')[1],'base64'))
 delete meta.sheet
 fs.writeFileSync(filename+'.json',JSON.stringify(meta,null,2))
 console.log(filename,meta.result)
},{profile:'hand-film',width:800,height:720})
