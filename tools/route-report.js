import {build} from './motor-replay.js'
import {info} from './transition-audit.js'
import {runCase,challenges} from './route-cases.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const bank=await build(),source={bank,db:bank.db,lib:bank.lib,info}
const report=[]
for(let test of challenges){
 let base,versions=[]
 for(let v of process.argv.slice(2)){
  const {name,frames,metrics,moves}=runCase(source,test,v,!!process.env.FULL)
  if(!base)base=frames
  for(let i=0;i<=test.lead;i++)assert.deepEqual(base[i].body,frames[i].body)
  let samples=frames.map(({body,sole,pos,...q})=>({...q,low:sole.map(m=>m.low)}))
  console.log(test.key,test.trigger,test.cmd,name,'初始吻合',metrics.bend[0],metrics.slide[0],metrics.physical[0],metrics.high[0],metrics.whenSide??'-',metrics.whenUp??'-',metrics.travel.join(' '))
  versions.push({name,metrics,moves,samples})
 }
 report.push({test,versions})
}
fs.writeFileSync('实验/固定源帧打断-'+(process.env.TAG||'一')+'.json',JSON.stringify({full:!!process.env.FULL,report}))
