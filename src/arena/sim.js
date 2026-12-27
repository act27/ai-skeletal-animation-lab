import {inDuel,resetActing} from '../core/acting.js'
import {v,clamp,lerp,rotate,angleDelta,damp,ease,env,hermite,softMin,nearSegment,PI} from '../core/math.js'
import {placeBody,handAt,soleAt} from '../core/body.js'
import {moves,stand,evaluate,toBody,startOffset,applyOffset,routines} from './moves.js'
export const DT=1/120
const chain=['jab','cross','hook']
const {sin,cos,min,max,abs}=Math
const dirTo=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z)
const clampXZ=(p,r)=>{p.y=0;if(p.length()>r)p.setLength(r);return p}
// Anchor the ball, so that heel lift and pivots do not skate in world space.
const touchdown=(p,b,i)=>p.clone().add(rotate(v(...stand[i]),b)).add(rotate(v(0,0,-.132),b+(i?-.43:.036)))
export class Fighter{
 constructor(r,index=0){
 this.r=r
 this.index=index
 this.reset()
 }
 reset(){
 this.pos=v(0,0,this.index?-.58:.58)
 this.vel=v()
 this.yaw=this.index?PI:0
 this.action=null;this.wait=null;this.stun=0;this.damage=0
 this.reaction=null;this.lastD=null;this.before=null;this.offset=null
 this.chain=-1;this.lastLight=-5
 this.anchors=stand.map((_,i)=>touchdown(this.pos,this.yaw,i))
 this.step=null;this.swap=0;this.walk=0;this.dir=1
 this.settle=null;this.relocate=null;this.currentGoal=null
 this.updatePose(0)
 }
 setPos(x,z,yaw=this.yaw){
 this.pos.set(x,0,z);this.yaw=yaw;this.anchors=stand.map((_,i)=>touchdown(this.pos,this.yaw,i));this.step=null
 }
 begin(id,sim,dir=1){
 const now=sim.time,old=this.action
 if(id==='light'){
 this.chain=now-this.lastLight<.73?(this.chain+1)%3:0
 this.lastLight=now;id=chain[this.chain]
 }else if(id!=='slip'&&id!=='block'){this.chain=-1;this.lastLight=-5}
 if(old){
 const was=moves[old.id]
 if(!old.hit&&was.damage&&now-old.at<was.hit+was.active)sim.log(this,'撤销',old.id,{token:old.token})
 }
 const a=this.action={at:now,id,token:sim.next++,dir,hit:false,whiff:false}
 const goal=this.aim(now,a)
 const transition=old&&now-old.at<moves[old.id].duration
 this.offset=startOffset(this.lastD,this.before,goal,DT,id==='slip'?.147:id==='jab'?.128:transition?.17:.132)
 if(id==='jab'&&transition){
 const start=this.lastD
 a.spear=['lx','ly','lz'].map(k=>[start[k],clamp((start[k]-this.before[k])/DT,-3,3)])
 }
 a.fromRear=this.lastD?.lz>-.143&&['slip','jab','block','recoil','rise','burst'].includes(id)
 this.wait=null
 sim.log(this,'起手',id,{token:a.token})
 const other=sim.fighters[1-this.index],dist=this.pos.distanceTo(other.pos)
 // A dodge never drags a planted foot to a target. Only the landing location moves.
 if(id==='slip'||id==='flash'||id==='rise'){
 const side=id==='slip'?dir*.608:0
 const advance=id==='slip'?-.178:clamp(dist-(id==='rise'?.922:1.21),id==='rise'?0:-.07,id==='rise'?.415:.578)
 const dest=clampXZ(this.pos.clone().add(rotate(v(side,0,-advance),this.yaw)),3.95)
 this.settle=null
 this.relocate={id,trailing:this.lastD?.lift>.02,start:this.pos.clone(),end:dest,token:a.token,dir,land:dirTo(dest,other.pos),feet:this.anchors.map(p=>p.clone())}
 }else{
 // Cancelling a dodge or a step must not also cancel the landing of its moving foot.
 if((this.relocate||id==='kick'&&this.step)&&this.anchors.some(p=>p.y>.00001)){
 this.step=null
 this.settle={at:now,from:this.anchors.map(p=>p.clone()),to:this.anchors.map((p,i)=>p.y>.00001?touchdown(this.pos,this.yaw,i):p.clone()),duration:id==='kick'?.097:.123}
 }
 if(id==='kick'){
 this.step=null
 const reset=touchdown(this.pos,this.yaw,0).addScaledVector(this.vel,.044)
 if(this.anchors[0].distanceTo(reset)>.16&&this.anchors[1].y<.002&&this.lastD?.lift<.036){
 this.settle=null
 this.step={i:0,from:this.anchors[0].clone(),to:reset,at:now,lift:.035,duration:.101}
 }
 }
 this.relocate=null
 }
 }
 request(id,sim,dir=1){
 const a=this.action,m=a?moves[a.id]:null,t=a?sim.time-a.at:0
 const urgent=id==='slip'||id==='block'
 let ready=!a||t>=m.exit||urgent&&t<m.commit
 if(this.stun>sim.time)ready=false
 // Keep a single replaceable command, preserving the accepted action token.
 if(ready)this.begin(id,sim,dir)
 else{
 this.wait={id,dir,expires:sim.time+(urgent?.32:.295)}
 sim.log(this,'缓冲',id)
 }
 }
 drive(sim,move){
 const now=sim.time,other=sim.fighters[1-this.index]
 let a=this.action,m=a&&moves[a.id],t=a?now-a.at:0
 if(this.wait){
 if(this.wait.expires<now){sim.log(this,'过期',this.wait.id);this.wait=null}
 else if((!m||t>=m.exit)&&now>=this.stun){
 let {id,dir}=this.wait;this.begin(id,sim,dir);a=this.action;m=moves[a.id];t=0
 }
 }
 if(m&&t>=m.duration){this.action=null;this.relocate=null;this.offset=null;a=null;m=null}
 const desired=dirTo(this.pos,other.pos)
 const rotSpeed=m&&t>=m.commit&&t<m.exit?(m.kind==='dodge'?5.5:.47):6.8
 this.yaw+=clamp(angleDelta(this.yaw,desired),-DT*rotSpeed,DT*rotSpeed)
 const advancing=this.relocate&&a?.token===this.relocate.token
 if(advancing){
 const {start,end,id}=this.relocate
 this.pos.lerpVectors(start,end,id==='slip'?ease(t,.046,.384):id==='rise'?ease(t,.176,.727):ease(t,.077,.356))
 this.vel.set(0,0,0)
 }else{
 const target=move.clone()
 if(m||now<this.stun)target.multiplyScalar(m?.kind==='guard'?.28:.044)
 this.vel.lerp(target,1-Math.exp(-DT*(m?21:14)))
 const step=this.vel.clone().multiplyScalar(DT)
 const next=this.pos.clone().add(step)
 if(next.distanceTo(other.pos)>=.866||next.distanceTo(other.pos)>this.pos.distanceTo(other.pos))this.pos.copy(next)
 clampXZ(this.pos,3.95)
 }
 this.walk=damp(this.walk,min(this.vel.length()*.62,1),12,DT)
 this.feet(now,t)
 }
 feet(now,t){
 const targets=stand.map((_,i)=>touchdown(this.pos,this.yaw,i))
 const id=this.action?.id
 if(this.relocate){
 const {id,end,land,feet,dir}=this.relocate
 const first=id==='slip'?(dir>0?1:0):0
 const windows=id==='slip'?[[.008,.222],[.164,.395]]:id==='flash'?(this.relocate.trailing?[[.129,.248],[.161,.38]]:[[.039,.237],[.161,.38]]):[[.224,.666],[.224,.666]]
 if(t<=windows[1][1]+.008){
 this.step=null
 for(let i=0;i<2;i++){
 let [from,to]=windows[i===first?0:1]
 let prev=feet[i],goal=touchdown(end,land,i)
 let u=clamp((t-from)/(to-from))
 let p=this.anchors[i]
 p.lerpVectors(prev,goal,ease(u))
 p.y=prev.y*(1-ease(t,0,.09))
 if(id!=='rise')p.y+=min(.137,prev.distanceTo(goal)*.245)*sin(PI*u)**2
 }
 return
 }
 }
 if(this.settle){
 const {at,from,to,duration}=this.settle
 let f=ease(now-at,0,duration)
 for(let i=0;i<2;i++)this.anchors[i].lerpVectors(from[i],to[i],f)
 if(f===1)this.settle=null
 else return
 }
 if(this.step){
 const {from,to,at,duration,i,lift}=this.step
 const f=clamp((now-at)/duration)
 this.anchors[i].lerpVectors(from,to,ease(f))
 this.anchors[i].y+=lift*sin(PI*f)**2
 if(f>=1){this.anchors[i].copy(to);this.swap=1-i;this.step=null}
 }
 if(!this.step){
 if(['kick','rise','burst'].includes(id)&&t<moves[id].exit||this.lastD?.lift>.002||this.lastD?.rearLift>.002)return
 const lengths=targets.map((target,i)=>target.distanceTo(this.anchors[i]))
 let i=lengths[this.swap]>.1?this.swap:lengths[1]>lengths[0]?1:0
 const forward=this.vel.length()
 const moving=forward>.26
 if(moving){
 // The rear foot needs to unload first on an advance, the lead on a retreat.
 const local=rotate(this.vel,-this.yaw)
 let trailing=Math.abs(local.z)>.46*Math.abs(local.x)?(local.z<0?1:0):(local.x>0?0:1)
 if(lengths[trailing]>=lengths[1-trailing]*.79)i=trailing
 }
 let duration=moving?.165-.042*clamp((forward-.26)/1.34):.175,lift=.066
 targets[i].addScaledVector(this.vel,.142)
 const distance=targets[i].distanceTo(this.anchors[i])
 if(distance>(forward>.3?.112:.079)){
 this.step={from:this.anchors[i].clone(),to:targets[i],at:now,duration,i,lift:min(lift,distance*.4)}
 }
 }
 }
 aim(now,a){
 const t=a?now-a.at:0
 const d=evaluate(now,a,{phase:this.index,walk:this.walk})
 if(this.index){
 const idle=a?1-env(t,0,.11,Math.max(.12,moves[a.id].duration-.13),moves[a.id].duration):1
 d.lx-=.116*idle;d.rx+=.12*idle;d.ly-=.219*idle;d.ry-=.181*idle
 }
 if(this.reaction){
 const reaction=this.reaction,u=now-reaction.at
 const committed=reaction.braced
 // Keep the contact task on an armoured attack, recoil in the upper spine.
 const amp=reaction.blocked?.165:reaction.scale*(a?.id==='recoil'?.31:committed?.142:.365)
 let early=env(u,0,.105,.117,.363)*amp,late=env(u,.045,.165,.176,.465)*amp
 d.cx+=.344*early;d.cy+=.32*early*reaction.side;d.cz+=.23*early*reaction.side
 d.z+=late*.11;d.y-=late*.057;d.x+=late*reaction.side*.037
 d.nx+=.327*env(u,.01,.092,.113,.392)*amp;d.ny+=.388*reaction.side*early
 const reach=a?.id==='burst'?1-env(t,.401,.556,.69,.865):1
 d.lz+=.184*late;d.rz+=.215*late*reach;d.ly-=.186*late;d.ry-=.165*late*reach
 if(u>.5)this.reaction=null
 }
 return d
 }
 updatePose(now){
 const a=this.action,t=a?now-a.at:0
 const d=applyOffset(this.aim(now,a),this.offset,t)
 if(a?.spear&&t<moves.jab.hit){
 // From a retreating hand, use a direct arc instead of piling a second wind-up on top.
 let span=moves.jab.hit,u=t/span
 let rim=.214*clamp((a.spear[2][0]+.32)/.47)
 let [x,y,z]=a.spear.map(([s,w],i)=>hermite(s,[-.025,1.468,-1.01][i],w,0,u,span))
 d.lx=x-rim*sin(PI*u)**2;d.ly=y-.073*sin(PI*u)**2;d.lz=z
 }else if(a?.fromRear&&a.id!=='jab'){const arch=env(t,0,.058,.078,.148);d.lx-=.207*arch;d.ly-=.077*arch}
 const r=this.r
 r.actor.position.copy(this.pos);r.actor.rotation.y=this.yaw
 r.actor.updateMatrixWorld(true)
 const feet=this.anchors.map((o,i)=>rotate(o.clone().sub(this.pos),-this.yaw).sub(rotate(v(0,0,-.132),i?d.ra:d.la)))
 const goal=toBody(d,feet)
 // A closed multi-joint glove reaches below the old knuckle point. Apply the measured bias only near impact.
 if(a?.id==='burst'&&r.articulated)goal.hands[1].p.y+=.0041*env(t,.46,.565,.658,.795)
 this.currentGoal=goal
 const guard=this.lastD&&['shoulder.L','shoulder.R','elbow.L','elbow.R'].map(k=>[r.j(k),r.j(k).quaternion.clone()])
 this.pose=placeBody(r,goal)
 if(guard){
 let changed=false
 for(let [joint,last] of guard){
 let step=last.angleTo(joint.quaternion)
 let limit=softMin(step,.377,.041)
 if(limit<step){joint.quaternion.slerp(last,1-limit/step);changed=true}
 }
 if(changed)r.root.updateWorldMatrix(true,true)
 }
 this.deviation=[0,1].map(i=>r.actor.localToWorld(this.pose.arms[i].end.clone()).distanceTo(handAt(r,i)))
 this.before=this.lastD;this.lastD=d
 this.hitPoints={
 L:handAt(r,0),R:handAt(r,1),foot:soleAt(r,1,-.129),
 knee:r.j('knee.R').getWorldPosition(v()),
 head:r.j('head').localToWorld(v(0,.095,-.032)),neck:r.j('neck').getWorldPosition(v()),
 lower:r.j('spine').getWorldPosition(v())
 }
 }
}
export class Arena{
 constructor(rigs){
 this.fighters=rigs.map((r,i)=>new Fighter(r,i))
 this.reset()
 }
 reset({routine=null,mode='固定',distance=1.16,schedule=null,stop=true}={}){
 this.config={routine,mode,distance,stop}
 this.events=[];this.inputs=[];this.time=0;this.tick=0;this.worldTick=0;this.freeze=0;this.next=1;this.combo=0;this.best=0;this.lastHit=-2;this.counter=1.42
 this.schedule=schedule??(routine?routines[routine].map(([t,id],i)=>({tick:Math.round(t/DT),id,dir:i%2?1:-1})):[])
 this.head=0;this.keys=new Set();this.pending=[]
 for(let f of this.fighters){
 resetActing(f.r,f.index);f.reset();f.setPos(0,(f.index?-1:1)*distance/2,f.index?PI:0);f.updatePose(0)
 }
 }
 get elapsed(){return this.tick*DT}
 log(f,event,id,extra={}){
 this.events.push({tick:this.tick,clock:this.time,who:f.index,event,id,...extra})
 }
 input(id,dir=1){
 const e={tick:this.tick,id,dir}
 this.inputs.push(e)
 if(id.startsWith('+')||id.startsWith('-')){
 const k=id.slice(1);if(id[0]==='+')this.keys.add(k);else this.keys.delete(k)
 }else{
 this.log(this.fighters[0],'输入',id)
 this.pending.push(e)
 }
 }
 step(){
 while(this.head<this.schedule.length&&this.schedule[this.head].tick<=this.tick){
 const e=this.schedule[this.head++];this.input(e.id,e.dir)
 }
 this.tick++
 if(this.freeze>0){this.freeze--;return}
 const [p,q]=this.fighters
 for(let e of this.pending)p.request(e.id,this,e.dir)
 this.pending.length=0
 const held=k=>+this.keys.has(k)
 let x=held('D')-held('A'),z=held('S')-held('W')
 const v1=rotate(v(x,0,z).normalize().multiplyScalar(1.76),p.yaw)
 const target=q.pos.distanceTo(p.pos)
 let v2=v()
 if(this.config.mode==='移动'){
 v2=rotate(v(sin(this.time*2.17)*.824,0,cos(this.time*2.97)*.424),q.yaw)
 }else if(this.config.mode==='对练'){
 v2=rotate(v(.153*cos(this.time*3),0,-clamp(3.3*(target-1.15),-.615,1.493)),q.yaw)
 if(this.time>=this.counter){
 q.request(this.counter%4>2?'kick':'cross',this);this.counter+=1.72
 }
 }
 p.drive(this,v1);q.drive(this,v2)
 p.updatePose(this.time);q.updatePose(this.time)
 for(let f of this.fighters)this.collide(f,this.fighters[1-f.index])
 inDuel(p,q,this.time,moves);inDuel(q,p,this.time,moves)
 if(this.time-this.lastHit>1.08)this.combo=0
 this.worldTick++;this.time=this.worldTick*DT
 }
 collide(f,q){
 const a=f.action,m=moves[a?.id]
 if(!a||!m.damage||a.hit||a.whiff)return
 const age=this.time-a.at
 if(age<m.hit-.066)return
 if(age>m.hit+m.active){a.whiff=true;this.log(f,'挥空',a.id,{token:a.token});return}
 const target=q.hitPoints,limb=m.limb
 let contact
 if(limb==='wave'){
 if(age<m.hit)return
 const source=a.epicentre??=f.hitPoints.R.clone().setY(0)
 const radius=(age-m.hit)*8.5+.15
 if(source.distanceTo(q.pos)>radius)return
 contact=q.pos.clone().setY(.18)
 }else{
 const pt=f.hitPoints[limb]
 const center=nearSegment(pt,target.lower,target.neck)
 const torso=pt.distanceTo(center)-.179,skull=pt.distanceTo(target.head)-.133
 if(min(torso,skull)>m.radius)return
 contact=pt.clone().lerp(torso<skull?center:target.head,.28)
 }
 const qa=q.action,u=qa?this.time-qa.at:0
 if(qa?.id==='slip'&&u>.053&&u<.329)return
 if(qa?.id==='rise'&&limb==='wave'&&q.lastD.air>.145)return
 const blocked=qa?.id==='block'&&u>.051&&u<.374
 a.hit=true
 const damage=blocked?0:m.damage
 q.damage+=damage
 const sign=limb==='L'?-1:1
 q.reaction={at:this.time,side:sign,scale:min(1.25,.34+damage*.021),blocked,braced:qa&&u>=moves[qa.id].commit&&u<=moves[qa.id].exit}
 if(!blocked&&(!qa||u<moves[qa.id].commit||u>moves[qa.id].exit)){

 q.begin('recoil',this)
 q.stun=this.time+.22
 }
 if(!f.index&&!blocked){this.combo++;this.best=max(this.best,this.combo);this.lastHit=this.time}
 if(f.index&&!blocked)this.combo=0
 this.freeze=this.config.stop?Math.round(m.freeze*(blocked?.55:1)/DT):0
 this.log(f,blocked?'格挡':'命中',a.id,{token:a.token,point:contact.toArray(),damage,freeze:this.freeze,age,limb})
 }
}
