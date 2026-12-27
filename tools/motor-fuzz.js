import fs from 'node:fs'
import {build,replay,summarize}from './motor-replay.js'
import {footResolver} from '../src/core/contact-motor.js'
const bank=await build(),foot=JSON.parse(fs.readFileSync('assets/motion/sole.json'))
const seed=Number(process.env.SEED||893),n=Number(process.env.COUNT||180)
let q=seed
function pick(r){q=(Math.imul(1664525,q)+1013904223)>>>0;return Math.floor(q/4294967296*r)}
const actions=['walk','run','stop','stop','left','right','around','crouch','walk','run','sideL','sideR','back']
let schedule=[],f=12
for(let i=0;i<n;i++){
 let cmd=actions[pick(actions.length)]
 while(cmd===schedule.at(-1)?.[1])cmd=actions[pick(actions.length)]
 schedule.push([f,cmd]);f+=i%5===0?5+pick(11):20+pick(91)
}
schedule.push([f+60,null])
const study={seed,schedule,settings:{}}
const standard={anchor:.82,predict:true,horizon:7,gather:true,leg:.063,root:.092,feasible:true}
const candidates=process.env.LIMIT?{release:standard,moderate:{...standard,leg:.075,anchor:.56,maxShift:.072,limit:.086,horizon:5},loose:{...standard,leg:.075,anchor:.63,maxShift:.093,limit:.12,horizon:7,root:.115}}:process.env.HORIZON?{wait:{anchor:.8,predict:true,horizon:9},gather:{anchor:.8,predict:true,horizon:9,gather:true},tuned:{anchor:.82,predict:true,horizon:7,gather:true,leg:.063,root:.092}}:{preview:{anchor:.8,predict:true},wide:{anchor:.9,predict:true,limit:.15,maxShift:.16}}
for(let [name,opts] of Object.entries(candidates)){
 const resolver=footResolver(bank,foot,opts)
 const r=replay(bank,schedule,{...opts,resolver},false)
 let worst=[]
 const stats=summarize(r),rows=r.rows
 stats.releasePeak=Math.max(...resolver.record.map(t=>t.relaxed))*1000;stats.releaseCount=resolver.record.filter(t=>t.relaxed>.015).length
 for(let m of r.moves){
  const a=rows.slice(m.frame+1,m.frame+16)
  if(!a.length)continue
  const b=resolver.record.slice(m.frame,m.frame+15)
  const item={frame:m.frame,cmd:m.cmd,from:m.from,into:m.into,opposed:m.oldContact&&m.newContact&&!(m.oldContact&m.newContact)?1:0,
  hipMM:Math.max(...a.map(t=>t.hipDeltaMM||0)),knee:Math.max(...a.map(t=>t.kneeStep)),reach:1000*Math.max(...b.map(t=>t.err)),foot:Math.max(...a.map(t=>t.footMM))}
  worst.push(item)
 }
 for(let k of ['hipMM','knee','reach','foot']){
  const hi=worst.slice().sort((a,b)=>b[k]-a[k])
  console.log(name,k,hi[0][k].toFixed(2),hi[0].frame,hi[0].from,hi[0].into,'95%',hi[Math.floor(hi.length*.05)][k].toFixed(2))
 }
 study.settings[name]={opts,stats,worst,inputs:r.inputs}
}
fs.writeFileSync('实验/实时连接-压力'+(process.env.TAG||'一')+'.json',JSON.stringify(study,null,1))
