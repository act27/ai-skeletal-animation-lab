// 部分自动权重会将脚跟绑到小腿。把鞋下部的同侧小腿影响还给踝下的 Foot；前掌原有权重保持。
// 只用于已验证、A 姿、Y 向上的 Grab3D 人物。只能在站姿初始化，不能在姿势播放中重复施加。
import {Vector3}from 'three'
export function soleBinding(mesh){
 if(mesh.userData.soleBinding)return mesh.userData.soleBinding
 mesh.updateWorldMatrix(true,false)
 const {skinIndex,skinWeight,position}=mesh.geometry.attributes
 const bones=mesh.skeleton.bones
 const index=n=>bones.findIndex(b=>b.name===n)
 const pairs=['Left','Right'].map(e=>[index(e+'Leg'),index(e+'Foot')])
 const heel=pairs.map(([,foot])=>bones[foot].getWorldPosition(new Vector3()).y)
 if(heel.some(t=>t<.095||t>.175))throw Error('需重新校准站姿踝高')
 const result={before:0,after:0,atBottom:0,heavy:0,repaired:0,origMax:0,finalMax:0,heel}
 const v=new Vector3()
 for(let j=0;j<position.count;j++){
  mesh.getVertexPosition(j,v).applyMatrix4(mesh.matrixWorld)
  let k=+(v.x<0),[leg,foot]=pairs[k]
  const h=v.y/heel[k]
  if(h>=1.17)continue
  let original=0,c=-1,d=-1,weights=[]
  for(let t=0;t<4;t++){
   let id=skinIndex.getComponent(j,t),w=skinWeight.getComponent(j,t)
   if(id===leg&&w>0){c=t;original=w}
   if(id===foot)d=t
   weights.push(w)
  }
  const u=Math.min(1,Math.max(0,(h-.46)/.71))
  const mix=1-u*u*(3-2*u)
  if(c>=0&&mix>0){
    if(d<0){
      let e=weights.indexOf(0)
      if(e>=0&&e!==c){d=e;skinIndex.setComponent(j,e,foot)}
    }
    if(d>=0){
     const total=original*mix
     skinWeight.setComponent(j,c,original-total)
     skinWeight.setComponent(j,d,weights[d]+total)
     result.repaired++
    }else if(mix>.99999){skinIndex.setComponent(j,c,foot);result.repaired++}
  }
  if(v.y<.023){
    result.atBottom++
    result.heavy+=+(original>.05)
    result.origMax=Math.max(result.origMax,original);result.before+=original
    let value=c<0||skinIndex.getComponent(j,c)!==leg?0:skinWeight.getComponent(j,c)
    result.after+=value;result.finalMax=Math.max(result.finalMax,value)
  }
 }
 skinIndex.needsUpdate=true;skinWeight.needsUpdate=true;mesh.userData.soleBinding=result
 return result
}
