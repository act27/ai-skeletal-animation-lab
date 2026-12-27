// 通用本机回放器。入口模块导出 study(mode)，返回分镜和编码记录。
import {gameTask} from './games.js'
import {build} from 'esbuild'
import fs from 'node:fs'
const [entry='acting-stage',tag='表演',mode='still',src='arena']=process.argv.slice(2)
if(!/^[a-z0-9-]+$/.test(entry)||/[./]/.test(tag))throw Error('镜头或输出名无效')
const file='实验/'+tag
const {outputFiles}=await build({bundle:true,write:false,format:'iife',stdin:{contents:"import {study} from './tools/"+entry+".js';window.study=study",resolveDir:process.cwd()},platform:'browser'})
await gameTask(src,async p=>{
 await p.evaluate(outputFiles[0].text)
 let fd,meta
 if(mode!=='still'){
  fd=fs.openSync(file+'.part','w')
  await p.exposeFunction('appendLocal',s=>fs.writeSync(fd,Buffer.from(s,'base64')))
 }
 try{meta=await p.evaluate(mode=>window.study(mode),mode)}finally{if(fd!=null)fs.closeSync(fd)}
 if(mode!=='still')fs.renameSync(file+'.part',file+'.mp4')
 fs.writeFileSync(file+'.jpg',Buffer.from(meta.sheet.split(',')[1],'base64'))
 delete meta.sheet
 fs.writeFileSync(file+'.json',JSON.stringify(meta,null,2))
 console.log(file,meta.result)
},{profile:'study-'+entry,width:800,height:640})
