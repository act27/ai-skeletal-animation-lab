import {build} from './motor-replay.js'
import {instantiate} from '../src/core/live-motion.js'
import {info,summary} from './transition-audit.js'
import {rad,V} from '../src/core/motor-pose.js'
import fs from 'node:fs'
const bank=await build()
const starts={run:[65,76,83,94,100,110,119,126,135,153,165,182,199,211,225,247,260,284],walk:[66,87,107,124,141,162],crouch:[118,141,159,202,231,255],back:[65,88,108,151,169,199]}
const specs={run:['sideL','sideR','back','stop','crouch','left','right','around'],walk:['sideL','sideR','stop','run'],crouch:['stop','run','sideL','around'],back:['run','walk','stop','around']}
const configs={
 legacy:{route:null},detail:{route:'detail',air:true,arc:true,limit:.215},firm:{route:'detail',air:true,arc:true,limit:.34},
 lift:{route:'sustain',air:true,arc:true,limit:.25,flight:.8},
 matchLift:{route:'sustain',air:true,arc:true,limit:.25,airMatch:.91},
 arcLift:{route:'sustain',air:true,arc:true,limit:.25,airMatch:.65,flight:.83},
 settle:{route:'settle',air:true,arc:true,limit:.25},sustain:{route:'sustain',air:true,arc:true,limit:.25},
 link:{route:'link',air:true,arc:true,limit:.25},carry:{route:'carry',air:true,arc:true,limit:.25},
 brisk:{route:'brisk',air:true,arc:true,limit:.25},stride:{route:'stride',air:true,arc:true,limit:.25},
 steer:{route:'steer',air:true,arc:true,limit:.25},plant:{route:'plant',air:true,arc:true,limit:.25}
}
function trial(motor,from,cmd,at){
 motor.reset()
 const body=bank.lib
 for(let j=0;j<at;j++)motor.step(!j?from:null)
 const origin=body.center(),dir=motor.heading,front=V(Math.sin(dir),0,Math.cos(dir)),left=V(front.z,0,-front.x)
 const points=[],state=bank.db.at(motor.i).label,speed=bank.db.root[4*motor.i+3]
 for(let j=0;j<185;j++){
  motor.step(!j?cmd:null)
  const p=body.center().sub(origin)
  points.push({f:j+1,advance:p.dot(front),side:p.dot(left),height:p.y,heading:rad(motor.heading-dir)*180/Math.PI})
 }
 const test=(fn,span=3)=>{
  for(let j=0;j<=points.length-span;j++){
   let valid=true
   for(let k=0;k<span;k++)if(!fn(points[j+k],j+k)){valid=false;break}
   if(valid)return j+1
  }
  return null
 }
 const speedAt=j=>j<6?Infinity:Math.hypot(points[j].advance-points[j-6].advance,points[j].side-points[j-6].side)*10
 const measures={
  sideL:()=>test(p=>p.side>.15),sideR:()=>test(p=>p.side<-.15),left:()=>test(p=>p.heading>20),right:()=>test(p=>p.heading< -20),around:()=>test(p=>Math.abs(p.heading)>32),
  back:()=>test((p,j)=>j>=10&&(p.advance-points[j-10].advance)<-.06),walk:()=>test((p,j)=>j>=10&&(p.advance-points[j-10].advance)>.08),
  run:()=>test((p,j)=>j>=10&&(p.advance-points[j-10].advance)>.27),
  crouch:()=>test(p=>p.height<-.26),stop:()=>from==='crouch'?test(p=>p.height>.32):test((p,j)=>speedAt(j)<.25,6)
 }
 let match=motor.inputs.findLast(x=>x.at===at),move=motor.moves.find(x=>x.request===at)
 const out={at,from,state,cmd,speed:+speed.toFixed(3),response:match.committed-at,phase:move?.phase,chosen:move?.into,bridge:move?.bridge??null,event:measures[cmd](),
  target:motor.moves.find(x=>x.started===move?.frame)?.wait??match.committed-at,
  maxForward:+Math.max(...points.map(p=>p.advance)).toFixed(3),peakSide:+Math.max(...points.map(p=>Math.abs(p.side))).toFixed(3),oneSecond:points[59],twoSeconds:points[119]}
 return out
}
if(process.env.SIDE){for(const k in starts){specs[k]=specs[k].filter(c=>c==='sideL'||c==='sideR')}}
const report={starts,specs,runs:{}}
for(let name of process.argv.slice(2)){
 const options=configs[name]
 if(!options)throw Error('unknown '+name)
 const motor=instantiate(bank,info,options)
 let results={}
 for(const from in starts)for(const cmd of specs[from]){
  const data=starts[from].map(t=>trial(motor,from,cmd,t))
  const key=from+'-'+cmd
  const aggregate={first:summary(data.map(m=>m.response)),commit:summary(data.map(m=>m.target)),vis:summary(data.map(m=>m.event)),unmet:data.filter(m=>m.event==null).length,forward:summary(data.map(m=>m.maxForward)),lateral:summary(data.map(m=>m.peakSide))}
  results[key]={data,aggregate}
  console.log(name,key,'输入',aggregate.first[0],'实际',aggregate.commit[0],'达到',aggregate.vis[0],aggregate.vis[3],'未达',aggregate.unmet,'前',aggregate.forward[0],'侧',aggregate.lateral[0])
 }
 report.runs[name]=results
}
fs.writeFileSync('实验/动作意图与响应-'+(process.env.TAG||'一')+'.json',JSON.stringify(report,null,1))
