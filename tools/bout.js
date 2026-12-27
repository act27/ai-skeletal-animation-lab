import * as T from 'three'
import fs from 'node:fs'
import {rig} from '../src/motion.js'
import {Arena,DT} from '../src/arena/sim.js'
const rigs=await Promise.all([0,1].map(async()=>{
 let r=await rig('Nova',fs.readFileSync('assets/Nova.glb').buffer)
 r.actor=new T.Group();r.actor.add(r.display)
 return r
}))
const sim=new Arena(rigs)
const [routine='截断反击',mode='移动',start=0,end=610,threshold=27]=process.argv.slice(2)
sim.reset({routine,mode})
let prev=[{},{}]
for(let n=0;n<end;n++){
 sim.step()
 for(let f of sim.fighters){
 let max=0,key
 for(let k of ['hip.L','hip.R','knee.L','knee.R','ankle.L','ankle.R','shoulder.L','shoulder.R','elbow.L','elbow.R','head','spine']){
 let q=f.r.j(k).quaternion,t=prev[f.index]
 if(t[k]){let angle=q.angleTo(t[k])*180/Math.PI;if(angle>max){max=angle;key=k}}
 t[k]=q.clone()
 }
 if(n<start)continue
 const limb=f.pose.legs.map(x=>x.miss*100)
 if(max<threshold&&Math.max(...limb)<.1)continue
 let show=o=>o.toArray().map(x=>x.toFixed(2)).join(' ')
 let age=sim.time-f.action?.at
 console.log(n,f.index,f.action?.id,age.toFixed(3),key,max.toFixed(2),'miss',limb.map(x=>x.toFixed(1)).join(' '),'foot',f.currentGoal.feet.map(k=>show(k.p)).join('  '),'pelvis',show(f.pose.pelvis),'step',f.step?.i,'arms',f.pose.arms.map(x=>x.length.toFixed(2)).join(' '))
 }
}
console.log(sim.events.filter(e=>e.event!=='输入').map(e=>[e.tick,e.event,e.who,e.id].join('/')).join(' '))
