import fs from 'node:fs'
import * as T from 'three'
import assert from 'node:assert/strict'
import {stepPlan} from '../src/core/compare-steps.js'
import {playback} from '../src/core/retarget.js'
import {track} from '../src/core/recorded.js'
import {soleSensor} from './skin-contact.js'
import {targetAsset} from './accad-retarget.js'
process.env.BIND_SOLE='1'
const {scene,mesh,dst}=await targetAsset(),sensor=soleSensor(mesh)
const read=p=>JSON.parse(fs.readFileSync('.local/studio/'+p+'.json'))
const V=()=>new T.Vector3(),at=k=>dst.joints[k].getWorldPosition(V()),deg=180/Math.PI
function pose(){
 const h=at('thigh_l').lerp(at('thigh_r'),.5),C=at('upperarm_l').lerp(at('upperarm_r'),.5)
 let row={hip:h.y*100,travel:h.z,headX:at('Head').x*100,lean:Math.atan2(C.z-h.z,C.y-h.y)*deg,elbow:[],knee:[],reach:[],lift:[]}
 for(let s of 'lr'){
  const [a,b,c,d,e,f]=['thigh','calf','foot','upperarm','lowerarm','hand'].map(x=>at(x+'_'+s))
  row.knee.push(b.clone().sub(a).angleTo(c.clone().sub(b))*deg)
  row.elbow.push(e.clone().sub(d).angleTo(f.clone().sub(e))*deg)
  row.reach.push((f.z-d.z)*100);row.lift.push((f.y-h.y)*100)
 }
 return row
}
function analyze(play,times){
 const data=times.map(t=>{play(t);return pose()})
 const out={}
 for(let k of Object.keys(data[0])){
  const a=data.map(d=>d[k]).flat(),avg=a.reduce((s,v)=>s+v,0)/a.length
  out[k]=[Math.min(...a),avg,Math.max(...a)].map(q=>+q.toFixed(4))
 }
 out.distance=data.at(-1).travel-data[0].travel
 return out
}
const report={units:'mean velocity m/s, time seconds, joint angles degrees, hip/head/reach/lift cm. ranges [min, mean, max]. Source step key zero begins at the first nontruncated estimated left contact. Lab uses planned contacts.',pairs:{}}
for(let [key,name]of [['m-B3-A','walk'],['p-C3-A','run'],['m-C03-A','run']]){
 const old=read('drive/man-in-t-shirt-lab_'+name),real=read('dense/'+key+'-full'),plan=stepPlan(old,real)
 old.ground=0
 const display=playback(scene,old)
 let floor=Infinity
 for(let i=0;i<240;i++){
  display(old.period*i/240,true)
  floor=Math.min(floor,...sensor.measure().map(s=>s.low))
 }
 old.ground=floor
 const show=t=>display(t,true)
 const times=Array.from({length:Math.round(plan.seconds*120)+1},(_,j)=>j/120)
 const oldSpeed=analyze(t=>show(plan.oldTime(t,'speed')),times)
 const oldPhase=analyze(t=>show(plan.oldTime(t,'phase')),times)
 scene.position.setScalar(0);dst.reset()
 const q=track(scene,real)
 const recorded=analyze(t=>q.seek(t+plan.start),times)
 const speedDelta=(oldSpeed.distance-recorded.distance)/plan.seconds
 const timeError=Math.max(...plan.events.map(e=>Math.abs(plan.oldTime(e.time,'phase')-e.phase*old.period)))
 assert(Math.abs(speedDelta)<.0002)
 assert(timeError<1e-7)
 for(let j=1;j<times.length;j++)assert(plan.phaseAt(times[j])>plan.phaseAt(times[j-1]))
 const r={key,name,labGround:floor,plan,oldSpeed,oldPhase,recorded,speedDelta,timeError}
 report.pairs[key]=r
 console.log(key,'m/s',plan.speed.toFixed(3),plan.rate.toFixed(3),'delta',speedDelta.toFixed(7),'spm',Math.round(plan.spmLab),Math.round(plan.spmReal),'elbow',oldPhase.elbow,recorded.elbow,'hip',oldPhase.hip,recorded.hip,'knee',oldPhase.knee,recorded.knee)
 scene.position.setScalar(0);dst.reset()
}
fs.writeFileSync('实验/ACCAD-同速同相.json',JSON.stringify(report,null,2))
