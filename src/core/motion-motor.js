/** 基于动捕的动作选择。用真实前后置片段限制语义，再按 C++ 特征检索具体进入时刻。
 * 切入窗单位为原表演中的秒。它们是男一的观察值，不可直接搬到另一套动作库。 */
import {routeIntent,dueFor,planSteer,applySteer} from './motion-route.js'
import {V,yrot,rad,fadeFrom} from './motor-pose.js'
const {sin,cos,min,max,abs,PI}=Math
export const commands={walk:'走',run:'跑',stop:'停',left:'左转',right:'右转',around:'掉头',back:'倒走',sideL:'左跨',sideR:'右跨',crouch:'下蹲'}
const loopWindows={stop:['A1',.1,2.1],walk:['B3',0,3.95],run:['C03',0,.69],back:['B6',.1,5.7],crouch:['B24',6.96,7.56]}
const id=code=>'m-'+code+'-A'
export function selectIntent(cmd,mode,speed,automatic=false){
 const fast=speed>1.75,still=speed<.28,low=mode==='crouch'
 const make=(next,stages,turn=0,deadline=0)=>({cmd,next,stages,turn,deadline})
 if(automatic)return make(mode,[loopWindows[mode]])
 switch(cmd){
  case 'run':return make(cmd,low?[['C27',.38,1.05]]:still?[['C01',.72,1.28]]:mode==='back'?[['C10',1.0,1.8]]:speed<2.2?[['C05',.38,1.18]]:[loopWindows.run])
  case 'walk':return make(cmd,low?[['B25',1.25,2.72]]:still?[['B1',2.58,3.18]]:mode==='back'?[['B8',3.8,5.0]]:speed>1.5?[['C04',.02,.97]]:[loopWindows.walk])
  case 'stop':return make(cmd,still?[loopWindows.stop]:mode==='back'?[['B5',4.5,5.95]]:fast?[['C02',.15,1.76]]:[['B2',3.77,5.45]])
  case 'left':case 'right':case 'around':{
   const left=cmd==='left',half=cmd==='around',a=(half?-PI:left?PI/2:-PI/2)
   let options=fast?(half?['C17',.08,.89]:left?['C11',.01,.61]:['C14',.01,.61]):(half?['B15',4.0,5.0]:left?['B9',4.04,4.87]:['B12',3.64,4.5])
   return make(fast?'run':'walk',[options],a,fast?half?2.63:1.88:half?6.52:left?6.40:6.13)
  }
  case 'sideL':case 'sideR':return make('stop',[[cmd==='sideL'?'C24':'C25',.03,.84]])
  case 'back':return make(cmd,[still?['B4',1.83,2.73]:loopWindows.back])
  case 'crouch':return make(cmd,[fast?['C26',.11,1.28]:['B24',4.16,5.68]])
  default:throw Error('未知动作 '+cmd)
 }
}
const speedGoal={stop:0,walk:1.01,run:3.68,back:-.72,crouch:0}
export function matchExit(db,i,request,options={}){
 const q=db.query(i),state=db.contact[i],hz=db.hz
 const speed=q[14],lateral=q[12]
 const final=speedGoal[request.next]
 const side=request.cmd==='sideL'?1:request.cmd==='sideR'?-1:0
 for(let k=0;k<3;k++){
  const t=(k+1)/3
  const goal=final,lag=Math.abs(goal-speed)>1.3?.44:.25
  const gain=lag*(1-Math.exp(-t/lag))
  const arc=request.turn*Math.min(1,t/(abs(request.turn)>2?1.9:1.25))
  const travel=goal*t+(speed-goal)*gain
  q[15+2*k]=lateral*gain+travel*sin(arc*.48)+side*t*.91
  q[16+2*k]=travel*cos(arc*.48)
  q[21+2*k]=sin(arc);q[22+2*k]=cos(arc)
 }
 const windows=request.stages.map(([key,start,end])=>{const r=db.byName[id(key)];return {r,a:r.start+Math.round(start*hz),b:min(r.end-3,r.start+Math.round(end*hz))}})
 const weights=Array.from({length:27},(_,k)=>k<6?1.5:k<12?1.07:k<15?.76:k<21?.40:.58)
 if(options.blind)weights.fill(1)
 const extra=j=>{
  const w=windows.find(x=>j>=x.a&&j<=x.b)
  if(!w)return Infinity
  if(options.blind)return 0
  const c=db.contact[j]
  let score=(state===c?0:!state||!c?3.25:(state&c)?1.3:12)
  if(request.phase){
   if(state&&c&&!(state&c))score+=120
   else if(state!==c&&(c&~state))score+=5
   // 不让一个双支撑采样掩盖下一拍的反向承重。
   const before=db.contact[i+1],after=db.contact[j+1]
   if(before&&after&&!(before&after))score+=28
  }
  // 复查旧片段中接下来约 50 毫秒仍在承重的脚。没有未来帧时只比较当前接触。
  const old=db.at(i)
  for(let k=1;k<=3&&i+k<old.end&&j+k<w.r.end;k++){
   const held=state&db.contact[i+k]
   if(held&&!(held&db.contact[j+k]))score+=.59
  }
  // 在动作允许的窗口内优先兼顾轨迹、姿势与反应时间。
  const u=(j-w.a)/Math.max(1,w.b-w.a)
  return score+1.4*(u-.62)**2+(request.detail?.(j)??0)+(request.plantCost?.(j)??0)
 }
 const result=db.seek(q,{tail:1,eligible:r=>windows.some(w=>w.r===r),extra,weights})
 if(result.index<0)throw Error('没有找到合适的进入帧 '+request.cmd)
 return result
}
export class MotionMotor{
 constructor(bank,settings={}){
  this.bank=bank;this.db=bank.db;this.settings=settings
  this.reset()
 }
 reset(){
  this.steer=null;this.follow=null;this.pending=null;this.inputs=[];this.clock=0;this.mode='stop';this.moves=[];this.fade=null
  this.i=this.db.byName[id('A1')].start+52
  const p=this.db.root
  this.angle=-p[this.i*4+2];const r=this.centerAt(this.i,this.angle)
  this.x=-r.x;this.z=-r.z;this.yawStart=0;this.turnCorrection=0;this.heading=0
  this.current=this.raw(this.i);this.prev=this.current.slice();this.enter=-100
  this.bank.apply(this.current)
  this.displayed=this.current.slice()
  this.settings.resolver?.reset()
 }
 centerAt(i,angle){
  const p=this.db.root
  return V(p[4*i],0,p[4*i+1]).applyQuaternion(yrot(angle))
 }
 center(){
  return this.centerAt(this.i,this.angle).add(V(this.x,0,this.z))
 }
 raw(index){return this.bank.sample(index,this.angle,this.x,this.z)}
 queue(cmd){
  this.follow=null
  const d=this.db,f=this.i,span=min(this.settings.horizon??0,d.at(f).end-f-3)
  if(this.pending)this.inputs[this.inputs.length-1].superseded=this.clock
  const input={cmd,at:this.clock};this.inputs.push(input)
  let best=Infinity,delay=0
  // 让承重脚和动量对得上。只有代价明显变小才允许短暂等待，期间任何新输入都覆盖未执行请求。
  if(span>0)for(let k=0;k<=span;k++){
   const i=f+k
   const intent=routeIntent(this,i,selectIntent(cmd,this.mode,d.root[i*4+3]),false)
   const pick=matchExit(d,i,intent,this.settings)
   const u=d.contact[i],w=d.contact[pick.index]
   const missing=u&&w&&!(u&w)?22:!u&&w?16:u&&!w?5:0
   const cost=pick.cost+missing+(k/span)*5+(k?2.25:0)
   if(cost<best){best=cost;delay=k}
   if(!k&&cost<7.5)break
  }
  input.due=this.clock+delay
  this.pending=input
  return input
 }
 cut(cmd,automatic=false,follow=false){
  const d=this.db,p=d.root,h=d.hz,from=this.i,speed=p[from*4+3]
  const intent=routeIntent(this,from,selectIntent(cmd,this.mode,speed,automatic),automatic,follow)
  const choice=matchExit(d,from,intent,this.settings)
  const j=choice.index,range=d.at(j),pivot=this.center()
  const prior={angle:this.angle,x:this.x,z:this.z}
  const heading=this.angle+p[4*from+2]
  this.mode=intent.next
  this.angle=rad(heading-p[4*j+2])
  const center=this.centerAt(j,this.angle)
  this.x=pivot.x-center.x;this.z=pivot.z-center.z
  this.turnCorrection=0
  if(intent.turn){
   const finish=min(range.end-1,range.start+Math.round(intent.deadline*h))
   this.turnCorrection=rad(intent.turn-(p[finish*4+2]-p[j*4+2]))
   this.turnTicks=max(1,finish-j)
  }
  this.i=j;this.enter=this.clock
  this.settings.resolver?.cut(from,j,this,prior)
  const a=this.raw(j),b=this.raw(j+1)
  this.fade=this.settings.snap?null:fadeFrom(this.prev,this.current,a,b,h,this.settings)
  const annotation={frame:this.clock,cmd,automatic,from:d.at(from).label,index:from,into:range.label,target:j,phase:(j-range.start)/h,oldContact:d.contact[from],newContact:d.contact[j],speed,entrySpeed:p[4*j+3],score:choice.cost,angleCorrection:this.turnCorrection}
  if(follow&&this.follow){
   annotation.completion=this.follow.name
   annotation.started=this.follow.started
   annotation.request=this.follow.request
   annotation.wait=this.clock-this.follow.request
  }
  this.follow=dueFor(this,intent,j,range)
  this.steer=planSteer(this,intent,j,heading)
  if(this.follow)annotation.bridge=this.follow.name
  if(this.steer)annotation.steer={...this.steer}
  this.moves.push(annotation)
  return annotation
 }
 step(cmd=null){
  const d=this.db,p=d.root
  let transition=null
  const range=d.at(this.i),atEnd=this.i>=range.end-3
  const rest=range.label===id('A1')&&this.i>=range.start+4.66*d.hz
  if(cmd)this.queue(cmd)
  if(this.pending&&(this.clock>=this.pending.due||atEnd)){
   const req=this.pending;this.pending=null
   transition=this.cut(req.cmd)
   req.committed=this.clock
   transition.request=req.at;transition.wait=this.clock-req.at
   if(this.follow)this.follow.request=req.at
  }else if(this.follow&&(this.clock>=this.follow.due||atEnd)){
   transition=this.cut(this.follow.cmd,false,true)
  }else if(atEnd||rest&&!this.pending)transition=this.cut(this.mode,true)
  const passed=this.clock-this.enter
  if(this.turnCorrection&&passed<this.turnTicks){
   const s=u=>u*u*(3-2*u)
   const center=this.center()
   this.angle+=this.turnCorrection*(s((passed+1)/this.turnTicks)-s(passed/this.turnTicks))
   const after=this.center()
   this.x+=center.x-after.x;this.z+=center.z-after.z
  }
  applySteer(this)
  this.i++;this.clock++
  const raw=this.raw(this.i),elapsed=(this.clock-this.enter)/d.hz
  let pose=this.fade?this.fade(raw,elapsed):raw
  this.prev=this.current;this.current=pose
  this.heading=rad(this.angle+p[4*this.i+2])
  this.bank.apply(pose)
  this.settings.resolver?.apply(this)
  this.displayed=this.settings.resolver?this.bank.capture():pose
  return transition
 }
}
