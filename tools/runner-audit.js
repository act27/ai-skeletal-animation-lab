import fs from 'node:fs'
import {Vector3} from 'three'
import {athlete} from './athlete.js'
import {shoe} from './skins.js'
import {pose,point} from '../src/motion.js'
import {quantify,keys} from './stride-data.js'
const [tag='初测',versions='8,9,10,11,12',hzText='120',filename='assets/Nova.glb']=process.argv.slice(2)
const hz=+hzText,r=await athlete(filename),feet=[shoe(r,0),shoe(r,1)],out=[]
const deg=180/Math.PI
for(let version of versions.split(',').map(Number)){
 const rows=[],old=[null,null],points=[null,null],last={}
 let maxQ={deg:0},reach=0,supportSlip=0,peakUnder=0,peakLoft=0,peakJump=0
 for(let frame=1;frame<=Math.ceil(hz*5.5);frame++){
 const f=pose(r,frame/hz,'冲刺',version)
 const pilot=[0,0,-f.distance]
 const foot=feet.map((s,i)=>{
 const p=s.points(),prev=old[i],side=i?'R':'L'
 let bottom=Infinity,slip=0,n=0
 for(let j=0;j<p.length;j+=3){
 p[j+2]-=f.distance;bottom=Math.min(bottom,p[j+1])
 if(prev&&p[j+1]<.0035&&prev[j+1]<.0035){
 slip=Math.max(slip,Math.hypot(p[j]-prev[j],p[j+2]-prev[j+2]));n++
 }
 }
 const locked=f.support.includes(side)
 if(locked){
 peakUnder=Math.min(peakUnder,bottom);peakLoft=Math.max(peakLoft,bottom)
 if(rows.at(-1)?.foot[i].locked)supportSlip=Math.max(supportSlip,slip)
 }
 old[i]=p.slice()
 return {bottom,slip:n?slip:null,n,locked}
 })
 let joints=keys.map(k=>{let p=point(r.j(k));p.z-=f.distance;return p.toArray()})
 for(let k of [...keys,'toe.L','toe.R','neck']){
 const q=r.j(k).quaternion
 if(last[k]){
 let angle=q.angleTo(last[k])*deg
 if(angle>maxQ.deg)maxQ={deg:angle,k,frame,p:f.phase}
 }
 last[k]=q.clone()
 }
 reach=Math.max(reach,f.reach)
 const knee=180+r.j('knee.L').rotation.x*deg
 const hip=point(r.j('hip.L')),line=point(r.j('knee.L')).sub(hip)
 const thigh=Math.atan2(-line.y,-line.z)*deg
 rows.push({frame,pilot,joints,foot,leftKneeX:r.j('knee.L').rotation.x,knee,thigh,p:f.phase,planned:f.support})
 }
 // fixed 通道只保留与原始 120Hz 口径可比的 95 帧。其他采样率仅导出全周期数据。
 const dyn=quantify({rows,hz,scale:1,name:'Nova',version})
 const contact=rows.filter(r=>r.foot[0].locked)
 const pick=(a,k)=>a.reduce((b,x)=>x[k]<b[k]?x:b,a[0])
 const minK=pick(rows,'knee'),minT=pick(rows,'thigh')
 const metrics={version,hz,speed:dyn.mean.speed,step:dyn.mean.steps,ms:dyn.mean.groundMs,air:dyn.mean.airPct,bottomMm:Math.min(...rows.flatMap(r=>r.foot.map(f=>f.bottom)))*1000,
 slipMm:Math.max(...rows.flatMap(r=>r.foot.map(f=>f.slip??0)))*1000,supportSlipMm:supportSlip*1000,peakUnderMm:peakUnder*1000,peakLoftMm:peakLoft*1000,reachMm:reach*1000,maxQdeg:maxQ.deg,bone:maxQ.k,
 contactKnee:pick(contact,'p')?.knee,liftKnee:contact.sort((a,b)=>b.p-a.p)[0]?.knee,minKnee:minK.knee,minKneePct:minK.p*100,thigh:minT.thigh,atThigh:minT.knee,headCm:dyn.mean.headCm,hipCm:dyn.mean.rootYCm}
 out.push({metrics,maxQ,dyn,trace:rows.filter(r=>r.frame<hz*.46).map(({frame,p,knee,thigh,foot,planned,joints,pilot})=>({frame,p,knee,thigh,foot:foot[0],planned,ankle:joints[13][1],heel:joints[13][2]-pilot[2]}))})
}
fs.writeFileSync('实验/人体短跑-'+tag+'.json',JSON.stringify(out,(_,v)=>typeof v==='number'?+v.toFixed(7):v,2))
for(let {metrics:m} of out)console.log(JSON.stringify(m,(_,v)=>typeof v==='number'?+v.toFixed(2):v))
