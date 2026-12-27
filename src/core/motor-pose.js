/** 将标准 GLB 动画制成 60 Hz 姿态缓存。位置以米计，旋转为局部 XYZW，只有髋在世界空间。 */
import {Quaternion,Vector3} from 'three'
import {grabNames} from './retarget.js'
const names=Object.values(grabNames)
export const width=3+4*names.length
export const V=(...args)=>new Vector3(...args),Q=()=>new Quaternion(),up=V(0,1,0)
export const qAt=(f,j)=>Q().fromArray(f,3+4*j)
export const yrot=a=>Q().setFromAxisAngle(up,a)
export const rad=a=>Math.atan2(Math.sin(a),Math.cos(a))
export function logRotation(q){
 const l=Math.hypot(q.x,q.y,q.z)
 const s=l<1e-9?0:2*Math.atan2(l,Math.abs(q.w))*(q.w<0?-1:1)/l
 return V(q.x*s,q.y*s,q.z*s)
}
export function expRotation(w){
 const r=w.length()
 return r<1e-10?Q():Q().setFromAxisAngle(w.clone().multiplyScalar(1/r),r)
}
export function poseBank(lib,db){
 if(lib.entry.sha256!==db.meta.modelHash)throw Error('角色与动作索引需要一起更新')
 let frames=new Float32Array(db.n*width)
 for(let range of db.ranges){
  const {clip,meta}=lib.clips.get(range.label)
  const tracks=new Map(clip.tracks.map(x=>[x.name,x]))
  const base=tracks.get('Hips.position').values,channels=names.map(k=>tracks.get(k+'.quaternion').values)
  const stride=meta.hz/db.hz
  if(!Number.isInteger(stride)||channels.some(x=>x.length!==meta.n*4))throw Error('关节采样不一致')
  for(let i=range.start;i<range.end;i++){
   const j=(i-range.start)*stride,out=i*width
   for(let z=0;z<3;z++)frames[out+z]=.01*base[j*3+z]
   for(let k=0;k<channels.length;k++)frames.set(channels[k].subarray(j*4,j*4+4),out+3+k*4)
  }
 }
 const joints=Object.values(lib.bones)
 const neutral=()=>{for(const b of joints)b.updateMatrixWorld(true)}
 const row=i=>frames.subarray(i*width,(i+1)*width)
 function sample(i,rotation=0,x=0,z=0){
  const raw=row(i),a=raw.slice(),q=yrot(rotation)
  V().fromArray(raw).applyQuaternion(q).add(V(x,0,z)).toArray(a)
  qAt(raw,0).premultiply(q).normalize().toArray(a,3)
  return a
 }
 function apply(p){
  joints[0].position.fromArray(p).multiplyScalar(100)
  for(let i=0;i<joints.length;i++)joints[i].quaternion.fromArray(p,3+i*4)
  lib.root.updateMatrixWorld(true)
 }
 function capture(){
  const p=new Float32Array(width)
  joints[0].position.clone().multiplyScalar(.01).toArray(p)
  joints.forEach((joint,i)=>joint.quaternion.toArray(p,3+4*i))
  return p
 }
 return {lib,db,joints,row,sample,apply,capture,frames}
}
// 临界阻尼的偏移衰减参考 Holden 的 spring.h。切换时只读取已经显示的姿势和速度，允许再次打断。
export function fadeFrom(previous,shown,target,next,hz,{body=.076,leg=.046,root=.082,zeroSpeed=false}={}){
 const r=V().fromArray(shown).sub(V().fromArray(target))
 const v=V().fromArray(shown).sub(V().fromArray(previous)).sub(V().fromArray(next).sub(V().fromArray(target))).multiplyScalar(hz)
 if(zeroSpeed)v.setScalar(0)
 const items=names.map((key,k)=>{
  const a=qAt(shown,k),b=qAt(target,k),dq=a.clone().multiply(b.clone().invert()).normalize()
  const before=logRotation(a.multiply(qAt(previous,k).invert()))
  const after=logRotation(qAt(next,k).multiply(b.invert())).applyQuaternion(dq)
  const omega=before.sub(after).multiplyScalar(hz)
  if(zeroSpeed)omega.setScalar(0)
  return {axis:logRotation(dq),omega:omega.clampLength(0,23),half:/Leg|Foot|Toe/.test(key)?leg:body}
 })
 const d=(a,b,half,t)=>{
  const y=2*Math.LN2/half
  return a.clone().multiplyScalar(1+y*t).addScaledVector(b,t).multiplyScalar(Math.exp(-y*t))
 }
 return (pose,elapsed)=>{
  if(elapsed===0)return shown.slice()
  if(elapsed>.72)return pose
  d(r,v,root,elapsed).add(V().fromArray(pose)).toArray(pose)
  for(let [i,{axis,omega,half}]of items.entries()){
   const off=expRotation(d(axis,omega,half,elapsed))
   qAt(pose,i).premultiply(off).normalize().toArray(pose,3+i*4)
  }
  return pose
 }
}
