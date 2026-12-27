// 站姿给网格定左右脚和分区，后续每帧在世界空间读取实际变形后的网格，避免交叉步误交换。
import * as T from 'three'
const {min,max}=Math
export function soleSensor(mesh,{top=.20,sample=1}={}){
 const pos=mesh.geometry.attributes.position,p=new T.Vector3(),feet=[[],[]]
 mesh.updateWorldMatrix(true,false)
 for(let j=0;j<pos.count;j++){
  mesh.getVertexPosition(j,p).applyMatrix4(mesh.matrixWorld)
  if(p.y<top&&j%sample===0)feet[+(p.x<0)].push({id:j,x:p.x,y:p.y,z:p.z})
 }
 const sensors=feet.map((f,k)=>{
  const ext=fn=>f.reduce(fn,fn===minimum?Infinity:-Infinity)
  function minimum(a,b){return min(a,b.z)}
  function maximum(a,b){return max(a,b.z)}
  const z0=ext(minimum),z1=ext(maximum),length=z1-z0
  for(let item of f)item.t=(item.z-z0)/length
  const zones=[[.025,.24],[.6,.775],[.85,.998]]
  // 取鞋底分区的材料点，姿势变化后依旧追踪同一编号。把数个点的均值作为跟踪值，降低纹路干扰。
  const refs=zones.map(([lo,hi])=>{
   const candidates=f.filter(e=>e.t>=lo&&e.t<=hi)
   let low=candidates.reduce((a,b)=>min(a,b.y),Infinity)
   let group=candidates.filter(e=>e.y<low+.0037)
   if(group.length<3)group=candidates.slice().sort((a,b)=>a.y-b.y).slice(0,7)
   const cx=group.reduce((a,b)=>a+b.x,0)/group.length
   const dist=e=>Math.abs(e.t-(lo+hi)/2)*length*.7+Math.abs(e.x-cx)+4*(e.y-low)
   return group.sort((a,b)=>dist(a)-dist(b)).slice(0,14).map(e=>e.id)
  })
  return {k,z0,z1,length,refs,ids:f.map(e=>e.id)}
 })
 function vertex(i){return mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld)}
 function measure(){
 return sensors.map(({ids,refs})=>{
  let low=Infinity,index
  for(let j of ids){
   vertex(j)
   if(p.y<low){low=p.y;index=j}
  }
  return {low,index,at:vertex(index).toArray(),markers:refs.map(rows=>{
   let q=new T.Vector3()
   for(let i of rows)q.add(vertex(i))
   return q.divideScalar(rows.length).toArray()
  })}
 })
 }
 return {measure,summary:sensors.map(({z0,z1,length,refs,ids})=>({z0,z1,length,refs,n:ids.length}))}
}
