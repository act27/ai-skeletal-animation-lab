import fs from 'node:fs'
import {historyBundle} from './bundle-history.js'
import {gameTask} from './games.js'
const [tag='回摆后接绳',mode='still',source='回绳五']=process.argv.slice(2)
const name='实验/回摆对照-'+tag
const rows=['回绳一',source].map(n=>JSON.parse(fs.readFileSync('实验/再次抓绳-'+n+'.json')).records.find(r=>r.lane==='灯塔'&&r.gap===0&&r.offset===367))
const script=await historyBundle('tools/second-stage.js','回绳一')
await gameTask('traverse',async p=>{
 await p.evaluate(script)
 let fd,meta
 if(mode==='film'){
 fd=fs.openSync(name+'.tmp','w')
 await p.exposeFunction('appendLocal',s=>fs.writeSync(fd,Buffer.from(s,'base64')))
 }
 try{meta=await p.evaluate(async args=>await window.secondStudy(args),{rows,mode})}finally{if(fd!=null)fs.closeSync(fd)}
 if(mode==='film')fs.renameSync(name+'.tmp',name+'.mp4')
 fs.writeFileSync(name+'.jpg',Buffer.from(meta.sheet.split(',')[1],'base64'))
 delete meta.sheet;fs.writeFileSync(name+'.json',JSON.stringify({source,...meta},null,2))
 console.log(name,meta.result)
},{profile:'second-film',width:800,height:700})
