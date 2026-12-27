import {build} from './motor-replay.js'
import {instantiate,playConfig} from '../src/core/live-motion.js'
import {probes} from '../src/core/contact-motor.js'
import {Vector3} from 'three'
import fs from 'node:fs'
import assert from 'node:assert/strict'
export const info=JSON.parse(fs.readFileSync('assets/motion/sole.json'))
const {min,max,abs,hypot}=Math
const at=b=>b.getWorldPosition(new Vector3())
export const cutoffs=[.5,.95,.99,1]
export const summary=rows=>{
 const a=rows.filter(Number.isFinite).sort((x,y)=>x-y)
 return cutoffs.map(t=>a.length?+a[Math.round((a.length-1)*t)].toFixed(3):null)
}
export function makeCases(seed=893,n=180){
 let q=seed
 function pick(r){q=(Math.imul(1664525,q)+1013904223)>>>0;return Math.floor(q/4294967296*r)}
 const actions=['walk','run','stop','stop','left','right','around','crouch','walk','run','sideL','sideR','back']
 let schedule=[],f=12
 for(let i=0;i<n;i++){
  let cmd=actions[pick(actions.length)]
  while(cmd===schedule.at(-1)?.[1])cmd=actions[pick(actions.length)]
  schedule.push([f,cmd]);f+=i%5===0?5+pick(11):20+pick(91)
 }
 schedule.push([f+60,null])
 return schedule
}
export function bodyRead(bank,full=false){
 const {lib,db}=bank
 const markers=probes(bank,info)
 return (motor,p=null)=>{
  const i=motor.i,center=lib.center(),knee=[],hands=[],foot=[]
  const sole=full?bank.sensor.measure().map(q=>({low:q.low,marks:q.markers.map(a=>new Vector3(...a))})):markers()
  const contact=db.contact[i],b=lib.bones
  const slide=[],height=[],floor=[],free=[],drift=[],touch=[],clearance=[]
  for(const [k,s] of ['l','r'].entries()){
   const a=at(b['thigh_'+s]),h=at(b['calf_'+s]),t=at(b['foot_'+s])
   knee.push(h.clone().sub(a).angleTo(t.clone().sub(h))*180/Math.PI)
   foot.push(t);hands.push(at(b['hand_'+s]))
   const on=contact&(1<<k),y=sole[k].low*1e3
   floor.push(max(0,-y))
   if(on)height.push(abs(y))
   else if(info.air)clearance.push(Math.max(0,info.air.low[2*i+k]*info.air.unit*1000-y))
   if(p){
    const last=p.sole[k],now=sole[k]
    const sum=now.marks.map((v,j)=>v.y+last.marks[j].y),j=sum.indexOf(min(...sum))
    const a=now.marks[j],b=last.marks[j],slip=hypot(a.x-b.x,a.z-b.z)*1e3
    if(on&&(p.contact&(1<<k)))slide.push(slip)
    if(max(last.low,now.low)<.012)drift.push(slip)
    if(!on&&y<12)free.push(slip)
    if(max(last.low,now.low)<.002)touch.push(slip)
   }
  }
  const peak=(a,b)=>max(...a.map((v,k)=>v.distanceTo(b[k])*1e3))
  const prev=p?.center??center
  const dv=center.clone().sub(prev)
  const record=motor.settings.resolver?.record.at(-1)
  const dK=p?knee.map((q,k)=>q-p.knee[k]):[0,0]
  const row={center,knee,hands,foot,sole,contact,dv,dK,f:motor.clock,index:i,root:motor.center(),heading:motor.heading,
   tag:db.at(i).label.split('-')[1],t:(i-db.at(i).start)/db.hz,sourceV:db.root[4*i+3],
   hip:p?.f?dv.clone().sub(p.dv).length()*1e3:0,planar:hypot(dv.x,dv.z)*60,
   touch:max(0,...touch),clearance:max(0,...clearance),height:max(0,...height),floor:max(...floor),slide:max(0,...slide),drift:max(0,...drift),free:max(0,...free),
   release:(record?.relaxed||0)*1e3,rootLift:(record?.root||0)*1e3,
   bend:max(...dK.map(abs)),snap:p?.f?max(...dK.map((q,k)=>abs(q-p.dK[k]))):0,
   hand:p?peak(hands,p.hands):0,ankle:p?peak(foot,p.foot):0}
  return row
 }
}
export function simulate(bank,plan,options={},full=false,record=false){
 const motor=instantiate(bank,info,options),read=bodyRead(bank,full),log=[]
 const byFrame=new Map(plan)
 for(let i=0;i<=plan.at(-1)[0];i++){
  if(i)motor.step(byFrame.get(i-1))
  const p=read(motor,log.at(-1))
  if(record)p.pose=motor.displayed.slice()
  log.push(p)
 }
 return {motor,log}
}
export const metrics='hip bend snap hand ankle floor height slide drift touch clearance release'.split(' ')
export function review({motor,log}){
 const inputs=motor.inputs,moves=motor.moves
 const perCmd=inputs.map((e,k)=>{
  const start=e.at,end=min(inputs[k+1]?.at??log.length-1,e.at+60),span=log.slice(start+1,end+1)
  const obj={at:start,cmd:e.cmd,from:log[start].tag,into:log[e.committed+1]?.tag??null,wait:e.committed==null?null:e.committed-start}
  for(const m of metrics){
   const row=span.reduce((a,b)=>a[m]>=b[m]?a:b)
   assert(Number.isFinite(row[m]))
   obj[m]=[+row[m].toFixed(3),row.f]
  }
  return obj
 })
 const stats={},worst={}
 for(const m of metrics){
  stats[m]=summary(perCmd.map(x=>x[m][0]))
  worst[m]=perCmd.slice().sort((a,b)=>b[m][0]-a[m][0]).slice(0,5).map(x=>[x.at,x.cmd,x.from,x.into,...x[m]])
 }
 const pairs=moves.filter(x=>x.oldContact&&x.newContact&&!(x.oldContact&x.newContact))
 return {count:inputs.length,oppose:pairs.length,hold:summary(perCmd.map(a=>a.wait)),superseded:inputs.filter(a=>a.superseded!=null).length,
  bridges:moves.filter(m=>m.bridge).length,perCmd,stats,worst,moves}
}
if(process.argv[1]?.endsWith('/transition-audit.js')){
 const bank=await build(),seed=Number(process.env.SEED||893),n=Number(process.env.COUNT||180)
 const out={seed,n,schedule:makeCases(seed,n),runs:{}}
 for(const name of process.argv.slice(2)){
  const settings={
   lift:{route:'sustain',air:true,arc:true,limit:.25,flight:.8},
 matchLift:{route:'sustain',air:true,arc:true,limit:.25,airMatch:.91},
 arcLift:{route:'sustain',air:true,arc:true,limit:.25,airMatch:.65,flight:.83},
 settle:{route:'settle',air:true,arc:true,limit:.25},sustain:{route:'sustain',air:true,arc:true,limit:.25},
 link:{route:'link',air:true,arc:true,limit:.25},carry:{route:'carry',air:true,arc:true,limit:.25},
 brisk:{route:'brisk',air:true,arc:true,limit:.25},stride:{route:'stride',air:true,arc:true,limit:.25},
 steer:{route:'steer',air:true,arc:true,limit:.25},plant:{route:'plant',air:true,arc:true,limit:.25},
   curve:{route:'detail',air:true,arc:true},
   steady:{route:'detail',air:true,arc:true,limit:.215},
   firm:{route:'detail',air:true,arc:true,limit:.34},
   ease:{route:'detail',air:true,arc:true,limit:.18,entryTime:.077,airGain:.97,airRate:.031},
   legacy:{route:null},air:{route:'detail',air:true},fastAir:{route:'detail',air:true,airHalf:.042,airGain:1,airRate:.039},
   slowAir:{route:'detail',air:true,airHalf:.092,airGain:.92,airRate:.016}
  }
  const options={...playConfig,...(settings[name]??{route:name})}
  const t0=performance.now(),run=simulate(bank,out.schedule,options,!!process.env.FULL)
  const data=review(run)
  data.elapsed=+(performance.now()-t0).toFixed(1);out.runs[name]=data
  console.log(name,data.elapsed+'ms',data.oppose,data.hold,data.superseded,'bridges',data.bridges)
  for(const k of metrics)console.log(k,data.stats[k].join('/'),data.worst[k][0].join(' '))
 }
 fs.writeFileSync('实验/连续输入全身-'+(process.env.TAG||seed)+'.json',JSON.stringify(out,null,1))
}
