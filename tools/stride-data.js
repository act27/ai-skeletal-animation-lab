// 同一台量具供逐帧数据的约定、独立步态、只读外部姿态复测使用。
// 不用踝关节高度冒充鞋底高度。只在相邻帧跟踪同一个近地材料点。
import {Vector3, Matrix4} from 'three'
export const keys=['root','spine','head','shoulder.L','shoulder.R','elbow.L','elbow.R','hand.L','hand.R','hip.L','hip.R','knee.L','knee.R','ankle.L','ankle.R']
export function measure(joint,scale){
 const feet=['L','R'].map(side=>{
 const ankle=joint('ankle.'+side),meshes=[]
 ankle.traverse(o=>{if(o.isMesh){if(o.isSkinnedMesh)throw Error('此量具只接收独立刚性鞋');meshes.push({mesh:o,prev:null})}})
 if(!meshes.length)throw Error('找不到鞋')
 return meshes
 })
 return function sample(frame,pilot,offset=[0,0,0]){
 const shift=new Vector3(...offset)
 const foot=feet.map(meshes=>{
 let bottom=Infinity,v=new Vector3(),old=new Vector3(),slip=0,n=0
 for(const part of meshes){
 const pos=part.mesh.geometry.attributes.position
 const mat=new Matrix4().makeTranslation(...offset).multiply(part.mesh.matrixWorld)
 for(let k=0;k<pos.count;k++){
 v.fromBufferAttribute(pos,k).applyMatrix4(mat)
 bottom=Math.min(bottom,v.y)
 if(part.prev&&v.y<=.0035){
 old.fromBufferAttribute(pos,k).applyMatrix4(part.prev)
 if(old.y<=.0035){
 slip=Math.max(slip,Math.hypot(v.x-old.x,v.z-old.z));n++
 }
 }
 }
 part.prev=mat
 }
 return {bottom,slip:n?slip:null,n}
 })
 return {frame,pilot,joints:keys.map(k=>joint(k).getWorldPosition(new Vector3()).add(shift).toArray()),leftKneeX:joint('knee.L').rotation.x,foot}
 }
}
export const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null
export const span=a=>Math.max(...a)-Math.min(...a)
export function quantify({rows,scale,name,version,hz=120}){
 const d=180/Math.PI,idx=k=>keys.indexOf(k)
 function windowStats(list){
 const axis=(k,i)=>list.map(r=>(r.joints[idx(k)][i]-r.pilot[i])/scale)
 const roll=[],incline=[]
 for(const r of list){
 const p=k=>new Vector3(...r.joints[idx(k)])
 const l=p('shoulder.L'),b=p('shoulder.R')
 const shoulders=l.clone().sub(b)
 roll.push(Math.asin(shoulders.y/shoulders.length())*d)
 const ray=l.lerp(b,.5).sub(p('hip.L').lerp(p('hip.R'),.5))
 incline.push(Math.atan2(-ray.z,ray.y)*d)
 }
 return {headCm:span(axis('head',0))*100,rollDeg:span(roll),leanDeg:avg(incline),elbowCm:span(axis('elbow.L',2))*100,kneeDeg:span(list.map(r=>r.leftKneeX))*d,rootYCm:span(axis('root',1))*100}
 }
 const fixed=rows.filter(r=>r.frame>=181&&r.frame<=275)
 if(fixed.length!==95)throw Error('逐帧窗不完整')
 const sub=rows.filter(r=>r.frame>=181)
 function byContact(threshold){
 const low=(r,i)=>r.foot[i].bottom<=threshold
 const anchors=sub.map((r,i)=>i>0&&!low(sub[i-1],0)&&low(r,0)?i:null).filter(i=>i!=null)
 const cycles=[]
 for(let j=1;j<anchors.length;j++){
 const g=sub.slice(anchors[j-1],anchors[j]),a=g[0],b=sub[anchors[j]]
 if(g.length<hz*.18)continue
 const steps=2*hz/g.length
 const z=(k,i=2)=>g.map(r=>(r.joints[idx(k)][i]-r.pilot[i])/scale)
 const phase=(v,find)=>v.indexOf(find(...v))/v.length*100
 const foot=g.flatMap(r=>r.foot),lock=foot.filter(f=>f.slip!=null).map(f=>1000*f.slip)
 const dist=a.pilot[2]-b.pilot[2]
 cycles.push({from:a.frame,to:b.frame,steps,stepMeters:dist/2,speed:dist/g.length*hz,
 groundMs:1000*foot.filter(f=>f.bottom<=threshold).length/(hz*2),
 airPct:g.filter(r=>!low(r,0)&&!low(r,1)).length/g.length*100,
 bothPct:g.filter(r=>low(r,0)&&low(r,1)).length/g.length*100,
 heelPeakPct:phase(z('ankle.L',1),Math.max),armPeakPct:phase(z('hand.L'),Math.min),kneeHighPct:phase(z('knee.L',1),Math.max),
 maxHeelCm:100*Math.max(...z('ankle.L',1)),heelRangeCm:100*span(z('ankle.L',1)),
 groundSamples:lock.length,slipPeakMm:lock.length?Math.max(...lock):null,
 minMm:Math.min(...foot.map(f=>f.bottom))*1000,...windowStats(g)})
 }
 const mean={}
 if(cycles.length)for(let k of Object.keys(cycles[0])) if(k!=='from'&&k!=='to')mean[k]=avg(cycles.map(c=>c[k]).filter(Number.isFinite))
 return {cycles,mean}
 }
 const {cycles,mean}=byContact(.0035)
 return {name,version,scale,fixed:windowStats(fixed),cycles,mean,sensitivity:[.001,.0035,.008].map(h=>{let {mean}=byContact(h);return {thresholdMm:h*1000,groundMs:mean.groundMs,airPct:mean.airPct}})}
}
