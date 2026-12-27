import fs from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {makeLibrary} from '../src/core/take-library.js'
import {motionIndex} from '../src/core/match-index.js'
import {poseBank,V} from '../src/core/motor-pose.js'
import {MotionMotor} from '../src/core/motion-motor.js'
import {soleSensor} from './skin-contact.js'
export async function build(){
 const base='assets/motion/',buf=x=>Uint8Array.from(fs.readFileSync(base+x)).buffer
 const read=x=>JSON.parse(fs.readFileSync(base+x))
 const db=motionIndex(read('locomotion.json'),buf('locomotion.bin'))
 const meta=read('catalog.json').actors[0]
 const gltf=await new GLTFLoader().register(()=>({name:'bodyOnly',loadMaterial:async()=>new T.MeshBasicMaterial()})).parseAsync(buf(meta.file),'')
 const lib=makeLibrary(gltf,meta),bank=poseBank(lib,db)
 let mesh;lib.root.traverse(o=>{if(o.isSkinnedMesh)mesh=o})
 bank.sensor=soleSensor(mesh);bank.mesh=mesh
 return bank
}
export const plans={
 demo:[[30,'walk'],[168,'run'],[283,'left'],[324,'stop'],[419,'walk'],[482,'run'],[536,'stop'],[558,'walk'],[636,'right'],[760,'stop'],[902,null]],
 run:[[12,'run'],[165,'right'],[265,'around'],[400,'stop'],[519,null]],
 reenter:[[12,'walk'],[76,'run'],[85,'stop'],[91,'walk'],[112,'run'],[153,'stop'],[176,'run'],[201,'left'],[247,'stop'],[363,null]],
 lateral:[[15,'sideL'],[130,'sideR'],[242,'back'],[398,'walk'],[564,'stop'],[690,null]],
 low:[[22,'run'],[127,'crouch'],[305,'run'],[421,'stop'],[560,null]]
}
const at=b=>b.getWorldPosition(V())
function errorSummary(list){
 if(!list.length)return null
 const all=list.slice().sort((a,b)=>a-b)
 return [.5,.95,1].map(f=>+all[Math.round((all.length-1)*f)].toFixed(3))
}
export function replay(bank,plan,opts={},measure=true){
 const motor=new MotionMotor(bank,opts),commands=new Map(plan),bones=bank.lib.bones
 const rows=[],last=plan.at(-1)[0],dt=1/bank.db.hz
 for(let i=0;i<=last;i++){
  const change=i?motor.step(commands.get(i-1)):null
  const center=bank.lib.center(),head=at(bones.Head)
  const xyz=k=>['l','r'].map(s=>at(bones[k+'_'+s]))
  const hands=xyz('hand'),hips=xyz('thigh'),knee=xyz('calf'),foot=xyz('foot')
  const flex=hips.map((p,k)=>knee[k].clone().sub(p).angleTo(foot[k].clone().sub(knee[k]))*180/Math.PI)
  const p=rows.at(-1)
  const soles=measure?bank.sensor.measure():null
  const pairMove=(a,b)=>p?Math.max(...a.map((v,j)=>v.distanceTo(b[j]))):0
  const row={i,t:i*dt,key:bank.db.at(motor.i).label,index:motor.i,root:motor.center(),heading:motor.heading,speed:bank.db.root[4*motor.i+3],contact:bank.db.contact[motor.i],age:i-motor.enter,mode:motor.mode,change,center,head,hands,knee,foot,flex,soles,
   headMM:p?head.distanceTo(p.head)*1000:0,hipMM:p?center.distanceTo(p.center)*1000:0,handMM:pairMove(hands,p?.hands)*1000,
   kneeStep:p?Math.max(...flex.map((v,k)=>Math.abs(v-p.flex[k]))):0,footMM:pairMove(foot,p?.foot)*1000}
  if(rows.length>=2)row.hipDeltaMM=center.clone().sub(p.center.clone().multiplyScalar(2)).add(rows.at(-2).center).length()*1000
  if(measure){
   row.y=soles.map(s=>s.low*1e3)
   row.slide=soles.map((s,k)=>{
    if(!p||!(row.contact&p.contact&1<<k))return null
    const base=p.soles[k].markers,h=s.markers.map((v,j)=>v[1]+base[j][1]),j=h.indexOf(Math.min(...h))
    return Math.hypot(s.markers[j][0]-base[j][0],s.markers[j][2]-base[j][2])*1e3
   })
  }
  rows.push(row)
 }
 return {rows,moves:motor.moves,inputs:motor.inputs}
}
export function summarize({rows,moves}){
 const q=rows.filter(x=>x.age>0&&x.age<=25),atCut=q.filter(x=>x.age===1)
 const metrics={count:moves.length,manual:moves.filter(x=>!x.automatic).length,opposed:moves.filter(x=>x.oldContact&&x.newContact&&!(x.oldContact&x.newContact)).length}
 for(let key of ['hipMM','headMM','handMM','footMM','kneeStep','hipDeltaMM']){
  metrics[key]=errorSummary(q.map(x=>x[key]??0))
  metrics[key+'Entry']=errorSummary(atCut.map(x=>x[key]??0))
 }
 if(rows[0].soles){
  let feet=q.flatMap(x=>x.y.map((v,i)=>({contact:!!(x.contact&1<<i),i:x.i,label:x.key,foot:i,y:v,slide:x.slide[i]})))
  metrics.belowFloor=errorSummary(feet.map(p=>Math.max(0,-p.y)))
  metrics.supportHeight=errorSummary(feet.filter(p=>p.contact).map(p=>Math.abs(p.y)))
  metrics.stepMM=errorSummary(feet.filter(p=>p.slide!=null).map(p=>p.slide))
  metrics.worst=feet.sort((a,b)=>Math.abs(b.y)*b.contact-Math.abs(a.y)*a.contact)[0]
 }
 return metrics
}
if(process.argv[1]?.endsWith('/motor-replay.js')){
 const bank=await build()
 const result={}
 for(let [key,settings] of Object.entries({snap:{snap:true,blind:true},inertia:{blind:true},contact:{}})){
  const sample=replay(bank,plans.demo,settings)
  const m=summarize(sample)
  result[key]={metrics:m,moves:sample.moves}
  console.log(key,JSON.stringify(m).slice(0,820))
 }
 fs.writeFileSync('实验/实时连接-首轮.json',JSON.stringify(result,null,2))
}
