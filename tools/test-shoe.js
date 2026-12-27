import {targetAsset}from './accad-retarget.js'
import {wardrobe}from './accad-bake.js'
import {soleBinding}from '../src/core/shoe-bind.js'
import fs from 'node:fs'
import * as T from 'three'
const evidence={}
for(let tag of Object.values(wardrobe)){
 const {mesh}=await targetAsset(tag),count=mesh.geometry.attributes.position.count
 const p=new T.Vector3(),points=Array.from({length:count},(_,j)=>mesh.getVertexPosition(j,new T.Vector3()).applyMatrix4(mesh.matrixWorld))
 const report=soleBinding(mesh);let change=0,norm=0
 for(let i=0;i<count;i++){
  let sum=0
  for(let k=0;k<4;k++)sum+=mesh.geometry.attributes.skinWeight.getComponent(i,k)
  norm=Math.max(norm,Math.abs(sum-1))
  change=Math.max(change,mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld).distanceTo(points[i]))
 }
 console.log(tag,report.heavy,report.atBottom,report.origMax,report.finalMax,change,norm)
 evidence[tag]={count,...report,restDelta:change,maxWeightSumError:norm}
}
fs.writeFileSync('实验/鞋跟权重.json',JSON.stringify(evidence,null,2))
