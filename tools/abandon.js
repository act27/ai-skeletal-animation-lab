import {athlete} from './athlete.js'
import {Traverse,DT} from '../src/traverse/sim.js'
import {rad} from '../src/core/math.js'
import fs from 'node:fs'
const [tag='当前',source='回绳五扩',step='30']=process.argv.slice(2)
const cases=JSON.parse(fs.readFileSync('实验/再次抓绳-'+source+'.json')).records.filter(r=>r.plan&&r.plan.wait>56)
const r=await athlete(),s=new Traverse(r),data=[]
for(let j=0;j<cases.length;j+=+step)for(let id of ['+S','+D','+A'])for(let end of [.09,.36,.84]){
 const c=cases[j]
 const cmd=c.plan.tick+Math.floor(c.plan.wait*end)
 const schedule=c.config.schedule.filter(e=>e.tick<cmd)
 if(id==='+S')schedule.push({tick:cmd,id:'-W'})
 schedule.push({tick:cmd,id},{tick:cmd+77,id:'-'+id})
 s.reset({...c.config,schedule})
 while(s.tick<cmd-1)s.step()
 let prev=s.velocity.clone(),peak=0,angle=0,at
 const joints=['root','head','hand.L','hand.R','spine','shoulder.L','shoulder.R','hip.L','hip.R','ankle.L','ankle.R'].map(b=>r.j(b))
 let old=joints.map(b=>b.quaternion.clone())
 for(let i=0;i<160;i++){
 s.step()
 if(s.velocity.distanceTo(prev)>peak){peak=s.velocity.distanceTo(prev);at=s.tick}
 prev.copy(s.velocity)
 joints.forEach((b,i)=>{angle=Math.max(angle,old[i].angleTo(b.quaternion)/rad);old[i].copy(b.quaternion)})
 }
 const cancel=s.events.find(e=>e.type==='撤回'),jump=s.events.find(e=>e.tick>=cmd&&e.label==='leap')
 data.push({j,id,end,cmd,peak,at,angle,cancel:cancel?.tick||null,jump:jump?.tick||null})
}
fs.writeFileSync('实验/回摆取消-'+tag+'.json',JSON.stringify({source,data}))
for(let id of ['+S','+D','+A']){
 const a=data.filter(r=>r.id===id)
 console.log(id,a.length,'撤回',a.filter(r=>r.cancel).length,'仍跳',a.filter(r=>r.jump).length,'dv>2',a.filter(r=>r.peak>2).length,'max',Math.max(...a.map(r=>r.peak)).toFixed(3),'单帧角',Math.max(...a.map(r=>r.angle)).toFixed(2))
}
