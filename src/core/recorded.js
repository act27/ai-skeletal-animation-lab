/** 只播放录入的原时序。每段到末尾停止，循环与过渡由编排层另行处理。 */
import {Vector3,Quaternion} from 'three'
import {links} from './retarget.js'
const tmp=new Quaternion(),v=new Vector3()
export function frameIndex(c,t){
 const s=Math.max(0,Math.min(c.n-1,t*c.hz))
 const i=Math.min(c.n-2,Math.floor(s))
 return [i,s-i]
}
export function sampleTrajectory(c,t,field='centers'){
 const [i,u]=frameIndex(c,t)
 return new Vector3().fromArray(c[field][i]).lerp(v.fromArray(c[field][i+1]),u)
}
export function track(scene,clip){
 const joints=Object.values(links(scene,clip.names))
 const pelvis=joints[0]
 function seek(t){
  const [i,u]=frameIndex(clip,t),a=clip.frames[i],b=clip.frames[i+1]
  pelvis.position.fromArray(a).lerp(v.fromArray(b),u)
  for(let k=0;k<joints.length;k++)joints[k].quaternion.fromArray(a,3+4*k).slerp(tmp.fromArray(b,3+4*k),u)
  scene.position.y=-clip.ground
  scene.updateMatrixWorld(true)
  return i+u
 }
 return {clip,joints,seek,duration:(clip.n-1)/clip.hz}
}
