// 三维空间统一 +Y 向上，+Z 前进，左侧在 +X。写原装关节的旋转，保持局部骨长、绑定矩阵和权重不变。
import {Quaternion,Vector3} from 'three'
const V=(...a)=>new Vector3(...a), Q=(...a)=>new Quaternion(...a)
const qa=(f,k)=>Q().fromArray(f[k],3).normalize(),pos=(f,k)=>V().fromArray(f[k])
const axis=(f,a,b)=>pos(f,b).sub(pos(f,a)).normalize()
const keys={pelvis:'Hips',spine_01:'Spine02',spine_02:'Spine01',spine_03:'Spine',neck_01:'neck',Head:'Head'}
for(let end of 'lr')for(let [key,label] of Object.entries({clavicle:'Shoulder',upperarm:'Arm',lowerarm:'ForeArm',hand:'Hand',thigh:'UpLeg',calf:'Leg',foot:'Foot',ball:'ToeBase'}))keys[key+'_'+end]=(end=='l'?'Left':'Right')+label
export const grabNames=keys
export const segmentEnds={thigh:'calf',calf:'foot',upperarm:'lowerarm',lowerarm:'hand'}
export const bonePoints=(nodes)=>{
 let out={}
 for(let [key,b] of Object.entries(nodes))out[key]=[...b.getWorldPosition(V()).toArray(),...b.getWorldQuaternion(Q()).toArray()]
 return out
}
export function links(scene,names=keys){
 const joint={}
 for(let [k,v] of Object.entries(names)){
  joint[k]=scene.getObjectByName(v)
  if(!joint[k])throw Error('缺少角色骨骼 '+k+' → '+v)
 }
 return joint
}
export function interpolate(clip,sample){
 const t=Math.max(0,Math.min(sample,clip.frames.length-1)),i=Math.floor(t),u=t-i
 let a=clip.frames[i]
 if(u<1e-6)return a
 let b=clip.frames[i+1],out={}
 for(let k of Object.keys(a))out[k]=[...pos(a,k).lerp(pos(b,k),u).toArray(),...qa(a,k).slerp(qa(b,k),u).toArray()]
 return out
}
function proportions(rest){
 const length=(a,b)=>pos(rest,a).distanceTo(pos(rest,b))
 return {leg:length('thigh_l','calf_l')+length('calf_l','foot_l'),arm:length('upperarm_l','lowerarm_l')+length('lowerarm_l','hand_l'),heel:pos(rest,'foot_l').y}
}
export const midpoint=(f)=>pos(f,'thigh_l').lerp(pos(f,'thigh_r'),.5)
export function anatomical(scene,names=keys){
 const joints=links(scene,names)
 scene.updateMatrixWorld(true)
 const bind=bonePoints(joints),size=proportions(bind)
 const local=Object.values(joints).map(j=>[j,j.position.clone(),j.quaternion.clone(),j.scale.clone()])
 function reset(){
  for(let [b,p,q,s]of local){b.position.copy(p);b.quaternion.copy(q);b.scale.copy(s)}
  scene.updateMatrixWorld(true)
 }
 // 先将转轴沿完整肢段标定。仅套叠静止帧的四元数会把绑定姿势的外展带进走路。
 function prepare(data){
  const from=data.rest,scale=proportions(from),ratio=size.leg/scale.leg,initial=midpoint(data.frames[0])
  const delta={}
  for(let key of Object.keys(joints)){
   let [name,side]=key.split('_'),pre=Q()
   if(segmentEnds[name]){
    const end=segmentEnds[name]+'_'+side
    pre.setFromUnitVectors(axis(bind,key,end),axis(from,key,end))
   }
   if(name==='hand')pre.setFromUnitVectors(axis(bind,'lowerarm_'+side,key),axis(from,'lowerarm_'+side,key))
   if(name==='foot'||name==='ball'){
    const normal=(f)=>{let t=axis(f,'foot_'+side,'ball_'+side);return t.setY(0).normalize()}
    pre.setFromUnitVectors(normal(bind),normal(from))
   }
   delta[key]=qa(from,key).invert().multiply(pre).multiply(qa(bind,key))
  }
  function draw(src,move=true){
   for(let [key,j] of Object.entries(joints)){
    let rotation=qa(src,key).multiply(delta[key])
    j.quaternion.copy(j.parent.getWorldQuaternion(Q()).invert()).multiply(rotation)
   }
   const center=midpoint(src),root=joints.pelvis
   let target=V(center.x*ratio,size.heel+(center.y-scale.heel)*ratio,move?(center.z-initial.z)*ratio:0)
   const mid=joints.thigh_l.getWorldPosition(V()).lerp(joints.thigh_r.getWorldPosition(V()),.5)
   root.position.copy(root.parent.worldToLocal(root.getWorldPosition(V()).add(target.sub(mid))))
   scene.updateMatrixWorld(true)
  }
  return {draw,ratio,scale,delta}
 }
 return {scene,joints,bind,size,prepare,reset}
}
export function localSample(rig){
 const root=rig.joints.pelvis.position.toArray()
 const values=Object.values(rig.joints).flatMap(j=>j.quaternion.toArray())
 return root.concat(values).map(v=>+v.toFixed(8))
}
export function playback(scene,clip){
 const nodes=links(scene,clip.names||keys),joints=Object.values(nodes)
 const n=clip.frames.length-1,q=Q()
 return (t,move=false)=>{
  const p=t/clip.period,idx=(p-Math.floor(p))*n,k=Math.floor(idx),u=idx-k
  let a=clip.frames[k],b=clip.frames[k+1]
  nodes.pelvis.position.fromArray(a).lerp(V().fromArray(b),u)
  for(let i=0;i<joints.length;i++)joints[i].quaternion.fromArray(a,3+i*4).slerp(q.fromArray(b,3+i*4),u)
  scene.position.y=-clip.ground
  scene.position.z=move?Math.floor(p)*clip.distance:-(a.at(-1)+(b.at(-1)-a.at(-1))*u)
  scene.updateMatrixWorld(true)
 }
}
