import {rig,pose,point,V} from '../src/motion.js'
import fs from 'node:fs'
fs.mkdirSync('实验',{recursive:true})
const results=[]
for(let name of ['Ranger','Interceptor','Nova']){
if(!name.startsWith('Nova')&&(!fs.existsSync('src/airframe.local.js')||!fs.existsSync('assets/'+name+'.glb')))continue
let r=await rig(name,fs.readFileSync('assets/'+name+'.glb').buffer)
let {j,s,h}=r
for(let [mode,ver,rate] of [['冲刺',0,1],['冲刺',1,1],['冲刺',2,1],['冲刺',3,1],['跑步',3,1],['慢走',3,1],['冲刺',4,1],['冲刺',4,1.17],['跑步',4,1],['慢走',4,1],['慢走',5,1],['跑步',5,1],['冲刺',5,1],['冲刺',5,1.17],['冲刺',6,1],['跑步',6,1],['慢走',6,1],['冲刺',7,1],['跑步',7,1],['慢走',7,1],['冲刺',8,1],['跑步',8,1],['慢走',8,1]]){
let rows=[],prev={},slip=[],gap=[],acc=[]
for(let n=0;n<=360;n++){
 let f=pose(r,n/120,mode,ver,rate)
 const at=k=>point(j(k)).divideScalar(s)
 let l=at('shoulder.L'),rr=at('shoulder.R'),line=rr.clone().sub(l),axis=l.lerp(rr,.5).sub(at('hip.L').lerp(at('hip.R'),.5))
 if(n>=181&&n<=275)rows.push([at('head').x*100,Math.asin(line.y/line.length())*57.296,Math.atan2(-axis.z,axis.y)*57.296,at('elbow.L').z*100,j('knee.L').rotation.x*57.296])
 for(let side of ['L','R']){
 let pt=j('ankle.'+side).localToWorld(new V(0,-h,-.1));pt.z-=f.distance
 if(f.support.includes(side)){if(prev[side])slip.push(pt.distanceTo(prev[side])*120);prev[side]=pt;gap.push(Math.abs(pt.y)*100)}else prev[side]=null
 }
 acc.push(f.reach*100)
}
let span=i=>Math.max(...rows.map(x=>x[i]))-Math.min(...rows.map(x=>x[i]))
results.push({name,mode,ver,rate,headCm:span(0),tilt:span(1),lean:rows.reduce((s,x)=>s+x[2],0)/rows.length,elbowCm:span(3),knee:span(4),slip:slip.reduce((a,b)=>a+b)/slip.length,gapCm:Math.max(...gap),excessCm:Math.max(...acc)})
}}
const out=JSON.stringify(results,(_,x)=>typeof x==='number'?+x.toFixed(3):x,2)
console.table(JSON.parse(out));fs.writeFileSync('实验/步态.json',out)
