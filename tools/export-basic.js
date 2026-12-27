/** 实验室旧阶段的基础动画按原程序重算，统一为 +Z 前进，+X 左，+Y 高，单位 m。 */
import {rig,pose} from '../src/motion.js'
import fs from 'node:fs'
import * as T from 'three'
const actor=await rig('Harbor',fs.readFileSync('assets/Harbor.glb').buffer)
const align=new T.Quaternion(0,1,0,0),id=align.clone().invert()
const keys={pelvis:'root',spine_01:'spine',spine_02:'spine',spine_03:'spine',neck_01:'neck',Head:'head'}
for(let side of 'lr')for(let [label,target] of Object.entries({thigh:'hip',calf:'knee',foot:'ankle',ball:'toe',clavicle:'clavicle',upperarm:'shoulder',lowerarm:'elbow',hand:'hand'}))keys[label+'_'+side]=target+'.'+side.toUpperCase()
const snap=()=>{
 actor.root.updateMatrixWorld(true)
 const out={}
 for(let [s,k] of Object.entries(keys)){
 let b=actor.j(k),p=b.getWorldPosition(new T.Vector3()).applyQuaternion(align),q=b.getWorldQuaternion(new T.Quaternion()).premultiply(align).multiply(id)
 out[s]=[...p.toArray(),...q.toArray()].map(x=>+x.toFixed(7))
 }
 return out
}
const rest=snap()
for(let [name,label,ver] of [['walk','慢走',8],['run','跑步',8],['fast','冲刺',12]]){
 const hz=120,base=pose(actor,0,label,ver),period=2/base.steps
 const count=Math.round(hz*period)
 const frames=[]
 for(let j=0;j<=count;j++){let result=pose(actor,j/count*period,label,ver);let data=snap();for(let xyzq of Object.values(data))xyzq[2]+=result.distance;frames.push(data)}
 console.log(name,count,period,+frames.at(-1).pelvis[2].toFixed(3))
 fs.writeFileSync('.local/studio/lab_'+name+'.json',JSON.stringify({source:'Harbor',name:'lab_'+name,hz:count/period,rest,frames,ver}))
}
