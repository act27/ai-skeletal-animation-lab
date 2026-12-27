/** ACCAD / The Ohio State University · Open Motion Project CC BY 3.0.
 * 保留源帧；左右以演员为准。站立样本用于各自骨架的坐标基准，不把层级 OFFSET 解释成 T 姿。
 */
import {loadBVH,catalog,accadRoot} from './accad-bvh.js'
import * as T from 'three'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
export const bones={pelvis:'Hips',spine_01:'ToSpine',spine_02:'Spine',spine_03:'Spine1',neck_01:'Neck',Head:'Head',head_leaf:'HeadEnd'}
for(let e of 'lr')for(let [key,name] of Object.entries({thigh:'UpLeg',calf:'Leg',foot:'Foot',ball:'ToeBase',tip:'ToeBaseEnd',clavicle:'Shoulder',upperarm:'Arm',lowerarm:'ForeArm',hand:'Hand',middle_01:'HandEnd'}))bones[key+'_'+e]=(e==='l'?'Left':'Right')+name
const s=Math.sin,c=Math.cos,pi=Math.PI,Y=new T.Vector3(0,1,0),V=()=>new T.Vector3()
const qy=a=>new T.Quaternion().setFromAxisAngle(Y,a)
const vector=(frame,bone)=>V().fromArray(frame[bone])
const paired=(f,id)=>vector(f,'Left'+id).sub(vector(f,'Right'+id)).setY(0).normalize()
export function facing(f){
 let side=paired(f,'UpLeg').add(paired(f,'Arm'))
 return Math.atan2(-side.z,side.x)
}
export function circular(arr){return Math.atan2(arr.map(s).reduce((a,b)=>a+b,0),arr.map(c).reduce((a,b)=>a+b,0))}
function orientation(f,origin,heading){
 const q=qy(-heading),out={}
 for(let [k,n]of Object.entries(bones)){
  let p=vector(f,n).sub(origin).applyQuaternion(q)
  let r=new T.Quaternion().fromArray(f[n],3).premultiply(q).normalize()
  out[k]=[...p.toArray(),...r.toArray()].map(x=>+x.toFixed(7))
 }
 return out
}
export const footHeight=(f,e)=>Math.min(f['tip_'+e][1],f['ball_'+e][1])
export const quant=(arr,u)=>arr.slice().sort((a,b)=>a-b)[Math.round(u*(arr.length-1))]
const standing={}
export function stance(person){
 if(standing[person])return standing[person]
 const suit=loadBVH(person,person==='Female1'?'A01':'A1')
 const frames=Array.from({length:31},(_,i)=>suit.at(i))
 const head=circular(frames.map(facing))
 const rest=orientation(frames[15],vector(frames[15],'Hips').setY(0),head)
 let floor=Math.min(footHeight(rest,'l'),footHeight(rest,'r'))
 for(const p of Object.values(rest))p[1]-=floor
 return standing[person]={rest,head,file:suit.file,bind:suit.bind}
}
export function capture(person,id,options={}){
 const g=loadBVH(person,id),st=stance(person)
 const {rest}=st,n=g.count,hz=Math.round(g.hz)
 const raw=Array.from({length:n},(_,i)=>g.at(i))
 let heading=circular(raw.slice(0,Math.min(hz*.46,n)).map(facing))
 const offset=vector(raw[0],'Hips').setY(0)
 const trajectory=vector(raw.at(-1),'Hips').sub(offset).setY(0)
 const travel=Math.atan2(trajectory.x,trajectory.z)
 if(options.straight&&trajectory.length()>1.2&&c(travel-heading)>.9)heading=travel
 let frames=raw.map(f=>orientation(f,offset,heading))
 const floor=quant(frames.map(f=>Math.min(footHeight(f,'l'),footHeight(f,'r'))),.03)
 for(const f of frames)for(const p of Object.values(f))p[1]=+(p[1]-floor).toFixed(7)
 let worst=0
 for(let [k,b] of Object.entries(g.nodes)){
  if(b.parent===null)continue
  let len=vector(g.bind,k).distanceTo(vector(g.bind,b.parent.name)),ref=vector(st.bind,k).distanceTo(vector(st.bind,b.parent.name))
  worst=Math.max(worst,Math.abs(len-ref))
 }
 return {source:'Open Motion Project, ACCAD / The Ohio State University, CC BY 3.0',origin:'https://accad.osu.edu/research/motion-lab/mocap-system-and-data',person,name:g.file.slice(0,-4),file:g.file,sha256:createHash('sha256').update(g.raw).digest('hex'),pose:st.file,channels:Object.keys(g.nodes).length,rest,hz,n,sourceHz:g.hz,frames,heading,travel,speed:trajectory.length()/((n-1)/hz),floor,bindLengthError:worst}
}
if(process.argv[1]?.endsWith('/accad-read.js')){
 for(let who of ['Male1','Male2','Female1']){
 let files=catalog(who).filter(k=>/_(A0?1_|B0?[123]_|C0?[12345]_)/.test(k))
 for(let file of files){
  const data=capture(who,file,{straight:true})
  let f=data.frames,h=f.map(x=>x.pelvis[1]),err=data.bindLengthError
  console.log(who,file.split('_').slice(1).join('_').slice(0,-4),data.hz,data.n,data.speed.toFixed(2),Math.round(data.heading*180/pi),Math.round(err*1e3),[Math.min(...h),Math.max(...h)].map(x=>Math.round(x*100)).join('/'))
 }
 }
}
