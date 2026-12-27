/** 采用 Three.js 官方 SkeletonUtils.retarget 做每个原始动捕帧的重定向，测试缺省、站立偏差、关节方向校准三种输入。 */
import {soleBinding}from '../src/core/shoe-bind.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {retarget} from 'three/addons/utils/SkeletonUtils.js'
import * as T from 'three'
import {capture,bones} from './accad-read.js'
import {anatomical,midpoint,grabNames,segmentEnds,bonePoints,localSample} from '../src/core/retarget.js'
import fs from 'node:fs'
const V=()=>new T.Vector3(),Q=()=>new T.Quaternion()
const r=(f,key)=>Q().fromArray(f[key],3)
export async function targetAsset(tag='man-in-t-shirt'){
 const b=fs.readFileSync('.local/resources/rigs/grab/'+tag+'-rigged.glb')
 const g=await new GLTFLoader().register(()=>({name:'geometry',loadMaterial:async()=>new T.MeshBasicMaterial()})).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
 const scene=g.scene;let mesh;scene.traverse(o=>{if(o.isSkinnedMesh)mesh=o})
 const dst=anatomical(scene)
 if(process.env.BIND_SOLE==='1')soleBinding(mesh)
 return {tag,scene,mesh,dst}
}
export function loaderFor(target,clip,variant='axes'){
 const {mesh,scene,dst}=target,{ratio,scale,delta}=dst.prepare(clip),initial=midpoint(clip.frames[0])
 const srcBones={},names={},localOffsets={}
 // 从原作者 BVH 层次算出的世界帧，交给工具的 Skeleton 输入。使用 XYZ 米制和统一的 Y 向上基准。
 for(let [k,label] of Object.entries(grabNames)){
  let b=new T.Bone();b.name=bones[k];srcBones[k]=b;names[label]=b.name
  if(variant==='stand')localOffsets[label]=new T.Matrix4().makeRotationFromQuaternion(r(clip.rest,k).invert().multiply(r(dst.bind,k)))
  if(variant==='axes')localOffsets[label]=new T.Matrix4().makeRotationFromQuaternion(delta[k])
 }
 const skeleton=new T.Skeleton(Object.values(srcBones))
 const cfg={names,hip:'Hips',localOffsets,preserveBoneMatrix:false,preserveBonePositions:true,useTargetMatrix:true,scale:ratio}
 const local=mesh.skeleton.bones.map(b=>[b,b.position.clone(),b.quaternion.clone(),b.scale.clone()])
 function draw(f){
  for(let [k,b] of Object.entries(srcBones)){b.position.fromArray(f[k]);b.quaternion.fromArray(f[k],3);b.updateMatrixWorld(true)}
  retarget(mesh,skeleton,cfg)
  for(let [b,p,q,s]of local){
   b.scale.copy(s)
   if(!names[b.name])b.quaternion.copy(q)
   if(b.name!=='Hips')b.position.copy(p)
  }
  const hip=dst.joints.pelvis
  const center=midpoint(f),desired=V().set((center.x-initial.x)*ratio,dst.size.heel+(center.y-scale.heel)*ratio,(center.z-initial.z)*ratio)
  const current=dst.joints.thigh_l.getWorldPosition(V()).lerp(dst.joints.thigh_r.getWorldPosition(V()),.5)
  hip.position.copy(hip.parent.worldToLocal(hip.getWorldPosition(V()).add(desired.sub(current))))
  scene.updateMatrixWorld(true)
 }
 return {draw,ratio}
}
const ray=(f,k,t)=>V().fromArray(f[t]).sub(V().fromArray(f[k]))
export function compare(a,b,rest){
 const out=[]
 for(let side of ['_l','_r'])for(let k of Object.keys(segmentEnds)){
  let key=k+side,t=segmentEnds[k]+side,d=ray(b,key,t)
  out.push({key,axis:ray(a,key,t).angleTo(d)*180/Math.PI,change:Math.abs(ray(rest,key,t).length()-d.length())})
 }
 return out
}
export const percentiles=values=>{
 const a=values.slice().sort((a,b)=>a-b)
 return [.5,.95,1].map(p=>+a[Math.round(p*(a.length-1))].toFixed(7))
}
if(process.argv[1]?.endsWith('/accad-retarget.js')){
 const result=[]
 for(let [who,label,id]of [['Male1','man-in-t-shirt','B3'],['Male1','man-in-t-shirt','C03'],['Male2','jungle-explorer','B3'],['Female1','woman-in-sweater','B03'],['Male2','man-in-t-shirt','C2']]){
  const data=capture(who,id,{straight:true})
  for(let method of ['default','stand','axes']){
   const target=await targetAsset(label),{draw}=loaderFor(target,data,method)
   let err=[],length=[]
   for(let f of data.frames){
    draw(f)
    const tests=compare(f,bonePoints(target.dst.joints),target.dst.bind)
    err.push(...tests.map(x=>x.axis));length.push(...tests.map(x=>x.change*1000))
   }
   let row={who,id,file:data.file,target:label,method,frames:data.n,angleDeg:percentiles(err),lengthChangeMM:percentiles(length)}
   result.push(row)
   console.log(who,id,method,row.angleDeg,row.lengthChangeMM[2])
  }
 }
 fs.writeFileSync('实验/ACCAD-Three官方迁移.json',JSON.stringify(result,null,2))
}
