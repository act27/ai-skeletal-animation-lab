import * as T from 'three'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {rig} from '../src/motion.js'
import {v} from '../src/core/math.js'
import {shoe,glove,skinCloud} from './skins.js'
import {Arena,DT} from '../src/arena/sim.js'
import {moves,routines} from '../src/arena/moves.js'
const rigs=await Promise.all([0,1].map(async()=>{
 let r=await rig('Nova',fs.readFileSync(process.env.ACTOR_PATH||'assets/NovaGrip.glb').buffer)
 r.actor=new T.Group();r.actor.add(r.display);return r
}))
const sim=new Arena(rigs)
const clouds=rigs.map(r=>({boot:[shoe(r,0),shoe(r,1)],hand:[glove(r,0),glove(r,1)],legs:skinCloud(r,o=>o.name.startsWith('Kinetic'))}))
function test(config,n){
 sim.reset(config)
 const peak={},at={},counts={},log=[],max=(k,x,where)=>{
 if(!Number.isFinite(x))throw Error(k+' NaN')
 if(!(peak[k]>=x)){peak[k]=x;at[k]=where}
 }
 for(let j=0;j<n;j++){
 sim.step()
 if(sim.freeze)continue
 for(let [i,f] of sim.fighters.entries()){
 let c=clouds[i],id=f.action?.id,t=sim.time-DT-(f.action?.at||0)
 let feet=c.boot.map(s=>s.minY()),location=[j,i,id]
 counts.n=(counts.n||0)+1
 max('bootBelow',-100*Math.min(...feet),location)
 if(Math.min(...feet)<-.004)counts.submerged=(counts.submerged||0)+1
 for(let k=0;k<2;k++){
 const g=f.currentGoal.feet[k],side=k?'R':'L'
 if(g.fixed&&f.anchors[k].y<.0001){
 max('lockedGap',100*feet[k],[...location,side])
 const h=f.r.j('toe.'+side).localToWorld(v(0,-.038,-.009))
 max('toeError',100*h.distanceTo(f.anchors[k]),[...location,side])
 }
 }
 max('shinBelow',-100*c.legs.minY(),location)
 for(let k=0;k<2;k++){
 let h=c.hand[k].minY()
 max('handBelow',-100*h,[...location,k])
 if(id==='burst'&&k&&t>=.59&&t<=.645){
 max('fistGap',100*h,location)
 log.push({n:j,actor:i,t,fist:h,feet,knee:f.r.j('knee.R').getWorldPosition(v()).y,elbow:f.pose.arms[1].length,err:f.pose.arms[1].miss})
 }
 }
 }
 }
 return {peak,at,counts,log}
}
const out={}
for(let id of ['jab','cross','hook','kick','rise','burst','flash','slip','block'])out[id]=test({schedule:[{id,tick:0}],stop:false},180)
for(let routine of Object.keys(routines))for(let mode of ['固定','移动','对练'])out[routine+mode]=test({routine,mode},652)
if(process.argv[3]){
 let r=JSON.parse(fs.readFileSync('实验/训练场随机-'+process.argv[3]+'.json'))
 for(let i of process.argv.slice(4).map(Number))out['随机'+i]=test(r.records[i],720)
}
const data=JSON.stringify(out,(_,x)=>typeof x==='number'?+x.toFixed(5):x,2)
fs.writeFileSync('实验/训练场网格-'+process.argv[2]+'.json',data)
console.table(Object.fromEntries(Object.entries(JSON.parse(data)).map(([k,r])=>[k,{...r.peak,bad:r.counts.submerged||0}])))
