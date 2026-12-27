// Read only current GLB skin matrices, without a renderer. All lengths are world metres.
import * as T from 'three'
import {v} from '../src/core/math.js'
import assert from 'node:assert/strict'
export function skinCloud(r,predicate){
 const chunks=[],cache=new Map()
 let n=0
 r.display.traverse(mesh=>{
 if(!mesh.isSkinnedMesh||!predicate(mesh))return
 const {position:p,skinWeight:w,skinIndex:ix}=mesh.geometry.attributes
 const chunksByBone=new Map()
 for(let i=0;i<p.count;i++){
  let point=v().fromBufferAttribute(p,i).applyMatrix4(mesh.bindMatrix)
  for(let k=0;k<4;k++){
   const weight=w.getComponent(i,k)
   if(!weight)continue
   const j=ix.getComponent(i,k)
   const b=mesh.skeleton.bones[j],q=point.clone().applyMatrix4(mesh.skeleton.boneInverses[j])
   const a=chunksByBone.get(b)||[]
   a.push(n+i,q.x*weight,q.y*weight,q.z*weight,weight)
   chunksByBone.set(b,a)
  }
 }
 n+=p.count
 for(let [bone,raw] of chunksByBone)chunks.push([bone,new Float64Array(raw)])
 })
 assert(n>0,'no vertices for '+predicate)
 const xyz=new Float64Array(n*3),y=new Float64Array(n)
 function minY(){
 y.fill(0)
 for(let [bone,list] of chunks){
 const e=bone.matrixWorld.elements
 for(let k=0;k<list.length;k+=5)y[list[k]]+=e[1]*list[k+1]+e[5]*list[k+2]+e[9]*list[k+3]+e[13]*list[k+4]
 }
 let h=Infinity
 for(let i=0;i<n;i++)h=Math.min(h,y[i])
 return h
 }
 function points(){
 xyz.fill(0)
 for(let [bone,list] of chunks){
 const e=bone.matrixWorld.elements
 for(let k=0;k<list.length;k+=5){
  const i=list[k]*3,x=list[k+1],y=list[k+2],z=list[k+3],w=list[k+4]
  xyz[i]+=e[0]*x+e[4]*y+e[8]*z+e[12]*w
  xyz[i+1]+=e[1]*x+e[5]*y+e[9]*z+e[13]*w
  xyz[i+2]+=e[2]*x+e[6]*y+e[10]*z+e[14]*w
 }
 }
 return xyz
 }
 return {points,minY,n}
}
export function shoe(r,i){return skinCloud(r,o=>o.name.startsWith('Track_shoe'+(i?'R':'L'))||o.name.startsWith('Instep'+(i?'R':'L')))}
export function glove(r,i){return skinCloud(r,o=>new RegExp('^(Glove|Grip[0-3]|Thumb)'+(i?'R':'L')).test(o.name))}
