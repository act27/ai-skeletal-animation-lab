// 外蒙皮到实体表面。最小间隙为负代表穿入，按手、足和身体分别统计，保留最严重帧以便回看。
import {athlete} from './athlete.js'
import {glove,shoe,skinCloud} from './skins.js'
import {Traverse} from '../src/traverse/sim.js'
import {sleeve,tailStart,tailCount,thickness} from '../src/traverse/rope.js'
import {lanes} from '../src/traverse/course.js'
import {v} from '../src/core/math.js'
import fs from 'node:fs'
const [tag='初测',model='assets/NovaPro.glb']=process.argv.slice(2)
const r=await athlete(model),a=new Traverse(r),h=[glove(r,0),glove(r,1)],b=[shoe(r,0),shoe(r,1)]
const head=skinCloud(r,o=>/Aero|Visor|Comms|Neck|Hair|Expression|Brow|Gaze/.test(o.name)),body=skinCloud(r,o=>/Race|Binding|Coat/.test(o.name))
const sleeves=skinCloud(r,o=>/Sleeve/.test(o.name))
const rows=[],min=Math.min,max=Math.max
import {ropeDist} from './rope-dist.js'
function groundDist(g,platform,against=false){
 let d=100
 for(let j=0;j<g.length;j+=3){
 const u=g[j+1]-platform.h,w=g[j+2]+platform.a
 if(against?u>0:w>0)continue
 d=min(d,against?w:u)
 }
 return [d*1000,0,g.length/3]
}
function read(lane,cfg={}){
 a.reset({lane,...cfg})
 let c=a.c
 for(let tick=0;tick<1600;tick++){
 a.step()
 function push(name,obs){
 if(obs[0]<5000)rows.push({lane,from:cfg.from||'起点',tick:a.tick,phase:a.id,name,mm:obs[0],n:obs[1],total:obs[2]})
 }
 for(let o of a.contacts){
 const i=o.i,letter=i?'右':'左'
 const platform=a.s<c.lip+2?c.geometry[1]:a.s<c.brink?c.geometry[2]:c.geometry[3]
 if(o.type==='墙面')push(letter+'鞋墙',groundDist(b[i].points(),platform,true))
 if(o.type==='墙顶')push(letter+'手沿',groundDist(h[i].points(),platform))
 if(o.type==='绳索')push(letter+'手绳',ropeDist(h[i].points(),a))
 }
 if(['leap','swing','free'].includes(a.id)){
 for(let i of [0,1]) if(a.goal.hands[i].tag!=='绳索' &&
 (a.id==='leap'?a.age>.536:a.id==='free'?a.age<.37:true)){
 push((i?'右':'左')+'掌过绳',ropeDist(h[i].points(),a))
 }
 push('绳段长度误差',[a.tail.maxStretch*1000,0,0])
 push('头绳',ropeDist(head.points(),a))
 push('胸绳',ropeDist(body.points(),a))
 push('手臂绳',ropeDist(sleeves.points(),a))
 }
 if(a.id==='finish'||a.id==='fail')break
 }
}
for(let lane of Object.keys(lanes)){
 read(lane)
 read(lane,{from:'绳摆',release:.32})
 read(lane,{from:'绳摆',release:.822})
}
const summary=[]
for(let name of new Set(rows.map(r=>r.name))){
 const list=rows.filter(r=>r.name===name)
 for(let phase of new Set(list.map(r=>r.phase))){
 const group=list.filter(r=>r.phase===phase).sort((a,b)=>a.mm-b.mm)
 const w=group[0]
 summary.push({name,phase,count:group.length,min:w.mm,median:group[Math.floor(group.length/2)].mm,max:group.at(-1).mm,inside:group.filter(k=>k.mm<-.5).length,at:w.lane+w.from+w.tick})
 }
}
fs.writeFileSync('实验/抓握-'+tag+'.json',JSON.stringify({tag,model,summary,rows},(_,x)=>typeof x==='number'?+x.toFixed(6):x))
console.table(JSON.parse(JSON.stringify(summary,(_,x)=>typeof x==='number'?+x.toFixed(2):x)))
