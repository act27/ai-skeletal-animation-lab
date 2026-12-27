/** 把本机灰衫成人表演存成 Holden 数据库的二进制布局。源动捕和角色不出本机。 */
import fs from 'node:fs'
import * as T from 'three'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {targetAsset} from './accad-retarget.js'
import {track} from '../src/core/recorded.js'
import {measureTake} from '../src/core/motion-room.js'
import {contactAt} from '../src/core/take-library.js'
import {midpoint,grabNames} from '../src/core/retarget.js'
const read=p=>JSON.parse(fs.readFileSync(p))
const root='.local/studio/mm/',output='assets/motion/'
fs.mkdirSync(root,{recursive:true})
const entry=read(output+'catalog.json').actors.find(q=>q.id==='A')
const clips=entry.clips.filter(c=>c.actor==='Male1')
const frequency=60
const names=['Entity','Hips','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','RightUpLeg','RightLeg','RightFoot','RightToeBase','Spine02','Spine01','Spine','neck','Head','LeftShoulder','LeftArm','LeftForeArm','LeftHand','RightShoulder','RightArm','RightForeArm','RightHand']
const sub=Object.values(grabNames).map(v=>names.indexOf(v))
assert(!sub.includes(-1))
const {scene,dst}=await targetAsset(entry.tag)
const parent=Int32Array.from(names,(name,i)=>i<1?-1:i===1?0:names.indexOf(scene.getObjectByName(name).parent.name))
assert(parent.slice(1).every(x=>x>=0))
const ranges=[]
let n=0
for(const c of clips){
 const len=Math.round(c.seconds*frequency)+1
 ranges.push({label:c.label,start:n,end:n+len,seconds:c.seconds})
 n+=len
}
const count=names.length
const positions=new Float32Array(n*count*3),rotations=new Float32Array(n*count*4),velocities=new Float32Array(positions.length),angular=new Float32Array(positions.length)
const contacts=new Uint8Array(n*2)
const trajectories=new Float32Array(n*4)
const Q=()=>new T.Quaternion(),V=()=>new T.Vector3(),Y=new T.Vector3(0,1,0)
const setQ=(index,q)=>{let p=4*index;rotations[p]=q.w;rotations[p+1]=q.x;rotations[p+2]=q.y;rotations[p+3]=q.z}
const getQ=index=>{let k=4*index;return new T.Quaternion(rotations[k+1],rotations[k+2],rotations[k+3],rotations[k])}
const dp=(p,i)=>V().fromArray(p,i*3)
for(let [ri,meta]of clips.entries()){
 const {start,end}=ranges[ri]
 const clip=read('.local/studio/'+meta.folder+'/'+meta.label+'-'+meta.method+'.json')
 const playback=track(scene,clip)
 const route=measureTake({clips:new Map([[meta.label,{meta}]]),seek:(_,s)=>playback.seek(s),bones:dst.joints,center:()=>dst.joints.thigh_l.getWorldPosition(V()).lerp(dst.joints.thigh_r.getWorldPosition(V()),.5)},meta.label)
 for(let i=start;i<end;i++){
  const k=i*count,t=(i-start)/frequency,pose=route.pose(t)
  playback.seek(t)
  const rootQ=Q().setFromAxisAngle(Y,pose.yaw)
  pose.pos.toArray(positions,k*3);setQ(k,rootQ)
  trajectories.set([pose.pos.x,pose.pos.z,pose.yaw,pose.speed],i*4)
  for(let j=1;j<count;j++){
   const bone=scene.getObjectByName(names[j])
   let pos=bone.position.clone().multiplyScalar(.01),rot=bone.quaternion.clone()
   if(j===1){
    const inv=rootQ.clone().invert()
    pos=bone.getWorldPosition(V()).sub(pose.pos).applyQuaternion(inv)
    rot=bone.getWorldQuaternion(Q()).premultiply(inv)
   }
   pos.toArray(positions,(k+j)*3);setQ(k+j,rot.normalize())
  }
  const state=contactAt(meta,t);contacts[i*2]=state&1;contacts[i*2+1]=(state>>1)&1
 }
 for(let i=start;i<end;i++){
  const ia=Math.max(i-1,start),ib=Math.min(i+1,end-1),factor=frequency/(ib-ia)
  for(let k=0;k<count;k++){
   let a=ia*count+k,b=ib*count+k,j=(i*count+k)*3
   dp(positions,b).sub(dp(positions,a)).multiplyScalar(factor).toArray(velocities,j)
   const dq=getQ(b).multiply(getQ(a).invert()).normalize()
   const norm=Math.hypot(dq.x,dq.y,dq.z)
   const v=norm>1e-9?2*Math.atan2(norm,Math.abs(dq.w))*factor*(dq.w<0?-1:1)/norm:0
   angular.set([dq.x*v,dq.y*v,dq.z*v],j)
  }
 }
 dst.reset()
}
const bytes=arr=>Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength)
const write=(arr,...shape)=>Buffer.concat([bytes(new Int32Array(shape)),bytes(arr)])
const input=Buffer.concat([...[positions,velocities,rotations,angular].map(x=>write(x,n,count)),write(parent,count),...['start','end'].map(k=>write(Int32Array.from(ranges,r=>r[k]),ranges.length)),write(contacts,n,2)])
const bin=root+'accad.bin',out=root+'features.bin'
fs.writeFileSync(bin,input)
execFileSync(root+'holden',[bin,out],{stdio:'inherit'})
const data=fs.readFileSync(out)
assert.equal(data.readInt32LE(0),n);assert.equal(data.readInt32LE(4),27)
const masks=Uint8Array.from({length:n},(_,i)=>contacts[2*i]+2*contacts[2*i+1])
const bank=Buffer.concat([data,bytes(trajectories),bytes(masks)])
fs.writeFileSync(output+'locomotion.bin',bank)
const meta={author:entry.credit.motions,model:entry.credit.model,reference:'https://github.com/orangeduck/Motion-Matching/tree/57b7250e0d34a4e456a34d47e24c2f05fdcc711e',schema:1,frequency,modelHash:entry.sha256,n,ranges,layout:'Original database_save_matching_features output + n×4 float32 [root X,Z,yaw,speed] + n uint8 flags. All little endian, SI, radians. Ranges are half open.'}
fs.writeFileSync(output+'locomotion.json',JSON.stringify(meta,null,2))
console.log('n',n,'seconds',((n-ranges.length)/frequency).toFixed(2),'bytes',bank.length)
