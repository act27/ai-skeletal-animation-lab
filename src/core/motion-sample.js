/** 采用 Three.js 原版 CubicInterpolant 做均匀采样轨迹。
 * 关节四元数先在时间域对齐符号，求值后重新单位化。适用于高采样率人体数据，不能凭空恢复接触。
 * 参考 https://theorangeduck.com/page/cubic-interpolation-quaternions */
import {CubicInterpolant} from 'three'
import {links} from './retarget.js'
export function cubicPose(clip){
 const n=clip.n,w=clip.frames[0].length
 if(n<2||(w-3)%4)throw Error('关节轨道不完整')
 const time=Float64Array.from({length:n},(_,i)=>i)
 const data=new Float64Array(n*w)
 for(let i=0;i<n;i++){
  if(clip.frames[i].length!==w)throw Error('轨道长度不一')
  data.set(clip.frames[i],i*w)
  if(!i)continue
  for(let k=3;k<w;k+=4){
   let p=0,a=k+i*w
   for(let d=0;d<4;d++)p+=data[a+d]*data[a+d-w]
   if(p<0)for(let d=0;d<4;d++)data[a+d]*=-1
  }
 }
 const interp=new CubicInterpolant(time,data,w)
 return t=>{
  const result=interp.evaluate(t*clip.hz)
  for(let k=3;k<w;k+=4){
   const length=Math.hypot(result[k],result[k+1],result[k+2],result[k+3])
   if(length<.25||!Number.isFinite(length))throw Error('旋转插值异常')
   for(let d=0;d<4;d++)result[k+d]/=length
  }
  return result
 }
}
export function setSample(joints,pose){
 joints[0].position.fromArray(pose)
 for(let i=0;i<joints.length;i++)joints[i].quaternion.fromArray(pose,3+i*4)
}
export function cubicTrack(scene,clip){
 const bones=links(scene,clip.names),joints=Object.values(bones),read=cubicPose(clip)
 function seek(t){
  setSample(joints,read(t));scene.position.y=-clip.ground
  scene.updateMatrixWorld(true)
  return Math.max(0,Math.min(clip.n-1,t*clip.hz))
 }
 return {clip,bones,joints,seek,duration:(clip.n-1)/clip.hz}
}
