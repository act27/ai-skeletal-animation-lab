import * as T from 'three'
import fs from 'node:fs'
import {rig} from '../src/motion.js'
import {Arena,DT} from '../src/arena/sim.js'
import {moves,routines} from '../src/arena/moves.js'
import assert from 'node:assert/strict'
const rigs=await Promise.all([0,1].map(async()=>{
 let r=await rig('Nova',fs.readFileSync(process.env.ACTOR_PATH||'assets/NovaGrip.glb').buffer)
 r.actor=new T.Group();r.actor.add(r.display)
 return r
}))
const sim=new Arena(rigs)
function test(config,s=2){
 sim.reset(config)
 const summary={config,peak:{},worst:{},misses:[]}
 let last=[]
 for(let n=0;n<s/DT;n++){
 sim.step()
 for(const f of sim.fighters){
 const update=(k,v)=>{
 assert(Number.isFinite(v))
 if((summary.peak[k]??-1)<v){summary.peak[k]=v;summary.worst[k]=[n,f.index,f.action?.id]}
 }
 for(let l of f.pose.legs)update('legCM',100*l.miss)
 for(let h of f.pose.arms)update('armCM',100*h.miss)
 update('drop',100*f.pose.drop)
 const cur={}
 for(let k of ['hip.L','hip.R','knee.L','knee.R','ankle.L','ankle.R','shoulder.L','shoulder.R','elbow.L','elbow.R','head','spine']){
 let q=f.r.j(k).quaternion
 if(last[f.index]?.[k])update('angle',q.angleTo(last[f.index][k])*180/Math.PI)
 cur[k]=q.clone()
 }
 last[f.index]=cur
 }
 }
 const hits=sim.events.filter(e=>['命中','格挡'].includes(e.event))
 assert(new Set(hits.map(e=>e.token)).size===hits.length)
 summary.hits=hits.length;summary.best=sim.best;summary.damage=sim.fighters[1].damage
 summary.misses=sim.events.filter(e=>e.event==='挥空').map(e=>e.id)
 summary.events=sim.events
 return summary
}
const out={}
for(let id of Object.keys(moves).slice(0,7)){
 out[id]=test({schedule:[{tick:21,id}]})
 out[id+'远']=test({schedule:[{tick:21,id}],distance:3.6})
}
for(let routine of Object.keys(routines)){
 for(let mode of ['固定','移动','对练'])out[routine+mode]=test({routine,mode},5.4)
}
const data=JSON.stringify(out,(_,v)=>typeof v==='number'?+v.toFixed(5):v,2)
fs.writeFileSync('实验/训练场-'+(process.argv[2]||'当前')+'.json',data)
console.table(Object.entries(JSON.parse(data)).filter(([id])=>!id.endsWith('远')).map(([id,d])=>({id,...d.peak,hits:d.hits,miss:d.misses.join(','),best:d.best,angleWorst:d.worst.angle})))
