/** ACCAD 未给独立足跟标记。按站姿足踝与前掌建立两枚恒定的鞋底代理点，独立于目标角色的形变和 IK。 */
import fs from 'node:fs'
import * as T from 'three'
import {capture}from './accad-read.js'
import {mapping,store}from './accad-bake.js'
const V=(...a)=>new T.Vector3(...a),Q=(...a)=>new T.Quaternion(...a)
const pos=(f,k)=>V().fromArray(f[k]),rot=(f,k)=>Q().fromArray(f[k],3).normalize()
for(let file of fs.readdirSync(store).filter(f=>f.endsWith('-measure.json'))){
 const [who,id,tag]=file.split('-')
 const data=capture(mapping[who],id,{straight:/^[BC]0?[12345]$/.test(id)}),f0=data.rest
 let offsets={}
 for(let e of ['l','r']){
  let foot=pos(f0,'foot_'+e),ball=pos(f0,'ball_'+e)
  let forward=ball.clone().sub(foot).setY(0)
  const point=q=>foot.clone().addScaledVector(forward,q).setY(0).sub(foot).applyQuaternion(rot(f0,'foot_'+e).invert())
  offsets[e]=[point(-.27),point(1)]
 }
 const frames=data.frames.map(f=>{
  let d={}
  for(let e of ['l','r']){
   let p=e==='l'?'left_':'right_'
   for(let [k,name]of Object.entries({thigh:'hip',calf:'knee',foot:'ankle',ball:'toe',tip:'foot_index',upperarm:'shoulder',lowerarm:'elbow',hand:'wrist'}))d[p+name]=f[k+'_'+e].slice(0,3)
   for(let i=0;i<2;i++)d[p+(i===0?'heel':'sole')]=offsets[e][i].clone().applyQuaternion(rot(f,'foot_'+e)).add(pos(f,'foot_'+e)).toArray()
  }
  d.head=f.Head.slice(0,3);d.pelvis=f.pelvis.slice(0,3);d.neck=f.neck_01.slice(0,3)
  return d
 })
 fs.writeFileSync(store+file.replace('measure','points'),JSON.stringify({file:data.file,source:data.source,hz:data.hz,frames}))
}
