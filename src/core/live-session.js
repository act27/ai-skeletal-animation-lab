import {commands} from './motion-motor.js'
import {compileIntents} from './intents.js'
import {rad} from './motor-pose.js'

const tick=60,max=tick*600
const order=(a,b)=>a.frame-b.frame
// 所有时刻以输入到达前的模拟帧计。画面第 0 帧为初态，第一条输入作用于 0 到 1 这一拍。
export function sessionFor({lib,db,bank,motor,profile='06'}){
 let schedule,byFrame,manual,end,history,frame
 const note=()=>{
  const pos=lib.center().setY(0),prev=history.at(-1)
  const smooth=prev?.smooth.clone().lerp(pos,.164)??pos.clone()
  const last=history[Math.max(0,history.length-9)]
  const speed=last?pos.distanceTo(last.pos)*tick/(history.length-last.frame):0
  const facing=prev?prev.yaw+rad(motor.heading-prev.yaw)*.108:motor.heading
  const low=motor.settings.resolver?.record.at(-1)?.low
  const near=low?(low[0]<=.02?1:0)+(low[1]<=.02?2:0):3
  const data={ground:near&db.contact[motor.i],frame:motor.clock,index:motor.i,heading:motor.heading,pos,smooth,yaw:facing,speed,pose:motor.displayed.slice(),
   incoming:motor.inputs.at(-1)?.cmd??'stop',move:motor.moves.at(-1)??null,pending:motor.pending?.due??null,
   contact:db.contact[motor.i],manual,relaxed:motor.settings.resolver?.record.at(-1)?.relaxed??0}
  history.push(data);return data
 }
 function rewind(){
  motor.reset()
  history=[];frame=0;note()
 }
 function setPlan(plan,direct=false){
  end=plan.total;manual=direct
  schedule=plan.events.map(({frame,cmd})=>({frame,cmd})).sort(order)
  byFrame=new Map(schedule.map(a=>[a.frame,a.cmd]))
  rewind()
 }
 function run(text){setPlan(compileIntents(text))}
 function update(){
  const t=motor.clock,cmd=byFrame.get(t)
  motor.step(t===0&&cmd==='stop'?null:cmd)
  return note()
 }
 function seek(target){
  if(!Number.isFinite(target))throw Error('帧号无效')
  const f=Math.max(0,Math.min(end,Math.round(target)))
  while(motor.clock<f)update()
  frame=f
  const row=history[f]
  bank.apply(row.pose)
  return row
 }
 function interrupt(cmd){
  if(!Object.hasOwn(commands,cmd))throw Error('暂不支持这个动作')
  if(frame===max){setPlan({events:[],total:max},true)}
  // 回退后改指令要重演至改动点，不能从画面姿势反推接触和阻尼器内部状态。
  if(frame<motor.clock){
   const until=frame;rewind();seek(until)
  }
  manual=true;end=max
  schedule=schedule.filter(item=>item.frame<frame)
  schedule.push({frame,cmd})
  byFrame=new Map(schedule.map(a=>[a.frame,a.cmd]))
  return seek(frame+1)
 }
 function save(){
  // 只保存已经发生的输入，重放时不会夹带尚未执行的剧本。
  const events=schedule.filter(e=>e.frame<frame)
  return {format:'motion-run/1',controller:profile,model:lib.entry.sha256,hz:tick,total:Math.max(1,frame),events,
   moves:motor.moves.filter(m=>m.frame<frame)}
 }
 function restore(trace){
  if(trace?.format!=='motion-run/1'||trace.model!==lib.entry.sha256||trace.hz!==tick||!Number.isInteger(trace.total)||trace.total<1||trace.total>max||!Array.isArray(trace.events)||trace.events.length>trace.total)throw Error('需要本台保存的 60 帧动作记录')
  let last=-1
  for(const e of trace.events){
   if(!e||typeof e.cmd!=='string'||!Object.hasOwn(commands,e.cmd)||!Number.isInteger(e.frame)||e.frame<=last||e.frame>=trace.total)throw Error('记录里的指令或时刻不正确')
   last=e.frame
  }
  setPlan(trace)
 }
 return {run,seek,interrupt,save,restore,setPlan,get frame(){return frame},get total(){return end},get manual(){return manual},get schedule(){return schedule},get history(){return history},get row(){return history[frame]},get done(){return frame===end}}
}
