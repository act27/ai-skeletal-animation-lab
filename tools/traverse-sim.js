import fs from 'node:fs'
import assert from 'node:assert/strict'
import {athlete} from './athlete.js'
import {Traverse,DT} from '../src/traverse/sim.js'
import {v,rad} from '../src/core/math.js'
import {lanes,station} from '../src/traverse/course.js'
import {skinCloud,shoe,glove} from './skins.js'
const tag=process.argv[2]||'当前',detailed=process.argv[3]!=='fast'
const fullRoutes=process.argv[3]==='full'
const r=await athlete()
const sim=new Traverse(r)
const groups={}
if(detailed){
 for(let i of [0,1]){groups['鞋'+i]=shoe(r,i);groups['手'+i]=glove(r,i)}
 for(let [k,re] of Object.entries({身:/Race|Binding|Visor|Aero|Neck|Comms/,腿:/Kinetic/,臂:/Sleeve/}))groups[k]=skinCloud(r,o=>re.test(o.name))
}
const keys=['root','spine','neck','head',...['L','R'].flatMap(s=>['hip','knee','ankle','toe','clavicle','shoulder','elbow','hand'].map(k=>k+'.'+s))]
function inspect(config,full){
 sim.reset(config)
 const stats={},bad=[]
 let last={},seq=[]
 for(let i=0;i<1700;i++){
 let id=sim.id,t=sim.age+DT
 let row=stats[id]??={peak:{},worst:{},frames:0,count:{}}
 row.frames++
 sim.step()
 const tick=sim.tick
 const monitor=(key,x,info='',limit=1e9)=>{
 assert(Number.isFinite(x),key+' at '+tick)
 if(!(row.peak[key]>=x)){row.peak[key]=x;row.worst[key]=[tick,+t.toFixed(4),info]}
 if(x>limit){row.count[key]=(row.count[key]||0)+1;bad.push([tick,id,key,+x.toFixed(4),info])}
 }
 let curr={}
 for(let k of keys){
 let b=r.j(k),q=b.quaternion.clone(),p=b.getWorldPosition(v())
 if(last[k]){
 monitor('angle',q.angleTo(last[k].q)/rad,k,k.startsWith('hand')?32:23)
 const velocity=p.clone().sub(last[k].p).divideScalar(DT)
 monitor('speed',velocity.length(),k,15)
 if(k==='root'){
 monitor('rootSpeed',velocity.length(),k,7.5)
 if(last[k].velocity)monitor('rootDv',velocity.distanceTo(last[k].velocity),k,1.5)
 }
 curr[k]={q,p,velocity}
 }else curr[k]={q,p}
 }
 for(let i of [0,1]){
 const h=sim.pose.arms[i],l=sim.pose.legs[i]
 monitor('arm',h.miss*100,i,4)
 monitor('leg',l.miss*100,i,2.5)
 monitor('knee',-l.flex/rad,i)
 }
 monitor('drop',sim.pose.drop*100,'',8)
 for(let p of sim.contacts){
 let e=p.p.distanceTo(p.actual)*100
 monitor(p.type==='地面'?'stance':p.type==='墙面'?'wall':'grasp',e,p.type+p.i,.5)
 }
 if(full){
 for(let [k,cloud] of Object.entries(groups)){
 const xyz=cloud.points()
 let total=0,worst=''
 for(let g of sim.c.geometry){
 if(sim.s<g.a-1.45||sim.s>g.b+1.45)continue
 let amount=0
 for(let n=0;n<xyz.length;n+=3){
 if(xyz[n+1]>=g.h)continue
 let s=-xyz[n+2];if(s<=g.a||s>=g.b)continue
 const d=Math.min(g.h-xyz[n+1],s-g.a,g.b-s,g.half-Math.abs(xyz[n]-g.x))
 if(d>amount)amount=d
 }
 if(amount>total){total=amount;worst=g.id}
 }
 monitor('inside',total*100,k+worst,.5)
 monitor(k.slice(0,1),total*100,k+worst,.5)
 }
 }
 seq.push([tick,id,sim.x,sim.position.y,sim.s])
 last=curr
 if(sim.id==='finish'&&sim.age>.58||sim.id==='fail')break
 }
 return {config,stats,result:sim.id,events:sim.events,bad,seq}
}
const out={}
for(let lane of Object.keys(lanes))out[lane]=inspect({lane},detailed&&(fullRoutes||lane==='海岬'))
for(let release of [.087,.18,.248,.32,.57,.67])out['放'+release]=inspect({from:'绳摆',release},detailed&&(fullRoutes||release===.18))
out.miss=inspect({from:'绳摆',forceMiss:true})
let encoded=JSON.stringify(out,(_,x)=>typeof x==='number'?+x.toFixed(6):x)
fs.writeFileSync('实验/越障-'+tag+'.json',encoded)
for(let [k,o] of Object.entries(out))console.log(k,o.events.map(e=>e.tick+e.label).join(' '))
for(let [id,row] of Object.entries(out['海岬'].stats)){
 console.log(id,Object.entries(row.peak).filter(([k,v])=>['angle','rootDv','arm','leg','grasp','inside','stance','wall'].includes(k)).map(([k,v])=>k+' '+v.toFixed(2)+(row.count[k]?'@'+row.worst[k].join('/'):'')).join('  '))
}
