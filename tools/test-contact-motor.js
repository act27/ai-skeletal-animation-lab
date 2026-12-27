import {build,replay,plans,summarize}from './motor-replay.js'
import {footResolver}from '../src/core/contact-motor.js'
import fs from 'node:fs'
const bank=await build(),info=JSON.parse(fs.readFileSync('assets/motion/sole.json'))
const list=process.argv.slice(2),output={}
for(let k of (list.length?list:Object.keys(plans))){
 output[k]={}
 const methods=process.env.PREDICT?{preview:{anchor:.8,predict:true},longer:{anchor:.9,predict:true,limit:.15,maxShift:.16}}:{baseline:null,resolve:{anchor:0},align:{anchor:.8}}
 for(let [name,options] of Object.entries(methods)){
  const resolver=options?footResolver(bank,info,options):null
  const r=replay(bank,plans[k],{resolver})
  let m=summarize(r)
  const pick=r.rows.filter(x=>x.age>0&&x.age<=25)
  if(resolver){
   m.peakRootMM=1000*Math.max(...resolver.record.map(r=>Math.abs(r.root)))
   m.peakReachMM=1000*Math.max(...resolver.record.map(r=>r.err))
  }
  const take=pick.map(x=>({i:x.i,age:x.age,key:x.key,mask:x.contact,low:x.y,slide:x.slide,knee:x.kneeStep,delta:x.hipDeltaMM}))
  output[k][name]={metrics:m,moves:r.moves,take}
  console.log(k,name,'P95/peak',...['belowFloor','supportHeight','stepMM','hipDeltaMM','kneeStep'].map(k=>m[k].slice(1).map(v=>v.toFixed(1)).join('/')),m.peakRootMM?.toFixed(0),m.peakReachMM?.toFixed(1))
 }
 fs.writeFileSync('实验/实时连接-支撑'+(process.env.TAG||'一')+'.json',JSON.stringify(output))
}
