import {athlete} from './athlete.js'
import {Steps} from '../src/traverse/pose.js'
import {DT} from '../src/traverse/course.js'
import {placeBody} from '../src/core/body.js'
import {v,rad} from '../src/core/math.js'
import {shoe} from './skins.js'
import fs from 'node:fs'
const r=await athlete(),feet=[shoe(r,0),shoe(r,1)]
const stats=a=>({n:a.length,mean:a.reduce((x,y)=>x+y,0)/a.length,min:Math.min(...a),max:Math.max(...a)})
function test(speed){
 let x=0,s=0,ds=0,run=new Steps(0,0,0,0),last=[false,false],touch=[],leave=[],frames=[],flight=0,soleSliding=[],prev=[null,null],peak=0
 const h=[],rise=[],knees=[],reach=[]
 for(let n=0;n<960;n++){
 let t=n*DT
 ds+=(speed-ds)*(1-Math.exp(-8.6*DT));s+=ds*DT
 let d=run.update(t,x,s,0,0,ds,speed)
 const p=placeBody(r,d)
 const height=feet.map(f=>f.minY()),contact=height.map(y=>y<.0035)
 const phase=run.phase
 for(let i=0;i<2;i++){
 if(!last[i]&&contact[i])touch.push({t,i,n})
 if(last[i]&&!contact[i])leave.push({t,i,n})
 const pt=r.j('toe.'+(i?'R':'L')).localToWorld(v(0,-.038,-.009))
 if(t>2){
 if(contact[i]&&last[i])soleSliding.push(Math.hypot(pt.x-prev[i].x,pt.z-prev[i].z)*1000)
 reach.push(p.legs[i].miss*100)
 knees.push(-p.legs[i].flex/rad)
 rise.push(height[i]*100)
 }
 prev[i]=pt
 }
 if(t>2){h.push(p.pelvis.y*100);if(!contact[0]&&!contact[1])flight++}
 last=contact
 frames.push([n,s,ds,...height,p.pelvis.y,...p.legs.map(l=>-l.flex/rad),phase])
 }
 const all=touch.filter(a=>a.t>2)
 const planted=all.map(t=>leave.find(a=>a.n>t.n&&a.i===t.i)?.t-t.t).filter(x=>x>0)
 const spm=(all.length-1)/(all.at(-1).t-all[0].t)
 return {speed,stepsPerSec:spm,cadence:60*spm,airtime:flight/h.length,stance:stats(planted),height:stats(h),minSole:stats(rise),knee:stats(knees),over:stats(reach),driftMM:stats(soleSliding),touch,leave,frames}
}
let out=[1.38,2.5,3.5,4.13,4.5].map(test)
let json=JSON.stringify(out,(_,v)=>typeof v==='number'?+v.toFixed(5):v)
fs.writeFileSync('实验/助跑实测-'+(process.argv[2]||'当前')+'.json',json)
console.table(JSON.parse(json).map(r=>({v:r.speed,Hz:r.stepsPerSec,plant:r.stance.mean,air:r.airtime,min:r.height.min,max:r.height.max,over:r.over.max,knee:r.knee.max,slip:r.driftMM.max})))
