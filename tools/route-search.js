// Measure trajectory changes against fixed outgoing joint goals. Do not re-label hits during this sweep.
import fs from 'node:fs'
import * as T from 'three'
import {rig} from '../src/motion.js'
import {placeBody} from '../src/core/body.js'
import {rad} from '../src/core/math.js'
import {moves} from '../src/arena/moves.js'
import {Arena,DT} from '../src/arena/sim.js'
const load=async()=>{let r=await rig('Nova',fs.readFileSync('assets/Nova.glb').buffer);r.actor=new T.Group();r.actor.add(r.display);return r}
const actors=await Promise.all([load(),load()]),r=await load(),sim=new Arena(actors)
const {records,results}=JSON.parse(fs.readFileSync('实验/训练场随机-八测.json'))
const samples=[]
for(let z=0;z<records.length;z++){
 const record=results[z]
 sim.reset(records[z])
 let last=[null,null]
 for(let n=0;n<720;n++){
  sim.step()
  if(sim.freeze)continue
  for(let f of sim.fighters){
   let i=f.index,a=f.action,m=moves[a?.id],t=a?sim.time-a.at:0
   const active=m&&m.damage&&t>m.hit-.066&&t<m.hit+m.active
   const next={goal:f.currentGoal,id:a?.id,n,z,i,active:active?m.limb:null}
   if(last[i]&&(Math.abs(record.at.follow[0]-n)<=7&&record.at.follow[1]===i||n%59===0&&active||n%237===0))samples.push([last[i],next])
   last[i]=next
  }
 }
}
const controls=['shoulder.L','shoulder.R','elbow.L','elbow.R']
function pose(node,par){
 const g=node.goal
 for(let h of g.hands){h.p.copy(h.intent);h.corridor=par}
 let p=placeBody(r,g)
 return {arms:p.arms.map(a=>a.end),rot:controls.map(k=>r.j(k).quaternion.clone())}
}
for(let [a,b] of samples) b.ref=pose(b,[.218,4.6,.088])
function score(par){
 let dist=0,cnt=0,activeMax=0,maxChange=0,maxRot=0,excess=0,jerks=0,angles=[],worst
 for(let [a,b] of samples){
  const before=pose(a,par),now=pose(b,par)
  let angle=Math.max(...before.rot.map((q,i)=>q.angleTo(now.rot[i])/rad))
  if(angle>maxRot){maxRot=angle;worst=[b.z,b.n,b.i,b.id]}
  angles.push(angle);excess+=Math.max(0,angle-16)**2
  if(angle>21)jerks++
  for(let i=0;i<2;i++){
   let shift=100*now.arms[i].distanceTo(b.ref.arms[i])
   dist+=shift**2;cnt++;maxChange=Math.max(maxChange,shift)
   if(b.active===(i?'R':'L')||b.active==='wave'&&i===1)activeMax=Math.max(activeMax,shift)
  }
 }
 let rms=Math.sqrt(dist/cnt),p99=angles.sort((x,y)=>x-y)[Math.floor(angles.length*.99)]
 let cost=.58*maxRot+.28*p99+.027*jerks+.0012*excess+.94*rms+.23*maxChange+activeMax
 return {par,cost,rms,activeMax,maxChange,maxRot,p99,excess,jerks,worst}
}
let test=[score([.218,4.6,.088])]
for(let radius of [.188,.205,.222,.245,.269])for(let k of [2.65,3.25,3.85,4.4,5.05])for(let width of [.095,.16,.26,.34])test.push(score([radius,k,width]))
const summary={n:samples.length,baseline:test[0],ranked:test.sort((x,y)=>x.cost-y.cost)}
const json=JSON.stringify(summary,(_,v)=>typeof v==='number'?+v.toFixed(4):v,2)
fs.writeFileSync('实验/上肢路径网格.json',json)
const out=JSON.parse(json)
console.table([out.baseline,...out.ranked.slice(0,6)])
