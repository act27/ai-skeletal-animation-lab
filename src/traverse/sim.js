import {inCourse,resetActing} from '../core/acting.js'
import {followLine,anticipate,catchSpeed} from './reach-rope.js'
import {v,PI,clamp,lerp,ease,env,damp,rotation,hermite} from '../core/math.js'
import {Tail} from './rope.js'
import {clear} from './clearance.js'
import {placeBody,handAt} from '../core/body.js'
import {DT,G,course,pt,station,integrate,pendulum,ballistic} from './course.js'
import {arm,foot,planted,template,around,sign,blend,sides,Steps,reachCeiling} from './pose.js'
import {vault,climb,reach,hang,drop} from './obstacles.js'
import {ropeGrip,jumpData,leap,swing,predict,free,rescue,landing,rollout} from './swing.js'
export {DT}
export const labels={run:'助跑',stop:'站定',vault:'侧身撑越',reach:'蹬地抓沿',hang:'悬挂',climb:'攀上高台',drop:'松手落下',leap:'跃向绳索',swing:'摆荡',free:'腾空',rescue:'抓边缓冲',landing:'落地卸力',fail:'落空',finish:'抵达'}
const {abs,min,max,sin,cos}=Math
export class Traverse{
 constructor(r,config={}){
 this.r=r;this.reset(config)
 }
 reset({lane='海岬',adjust={},from='起点',auto=true,reachAssist=true,release=.475,forceMiss=false,schedule=[],grip=true}={}){
 // Course targets are expressed directly in scene coordinates. A previous sparring match may have translated the outer group.
 if(this.r.actor){this.r.actor.position.set(0,0,0);this.r.actor.quaternion.identity();this.r.actor.updateMatrixWorld(true)}
 resetActing(this.r)
 this.config={lane,adjust,from,auto,reachAssist,release,forceMiss,grip}
 this.c=course(lane,adjust);const c=this.c
 this.tick=0;this.time=0;this.keys=new Set();this.inputs=[];this.events=[];this.pending=-2;this.letGo=false;this.gripUntil=-1;this.assist=reachAssist
 this.auto=auto;this.release=release;this.schedule=schedule;this.next=0
 this.s=from==='高墙'?c.ledge-3.23:from==='绳摆'?c.ledge+1.12:0
 this.x=from==='绳摆'?c.hook:0
 this.level=from==='绳摆'?c.high:0;this.minS=from==='绳摆'?c.ledge+.27:from==='高墙'?c.hurdleZone.far:0
 this.tail=new Tail(c);this.yawRope=0;this.kickRope=0;this.theta=0;this.omega=0;this.loose=false;this.velocity=v();this.tension=0;this.checkpoint=from
 this.footsteps=new Steps(this.x,this.s,this.level,0,this.r,c.geometry[1])
 this.speed=0;this.strafe=0;this.last=null;this.preview=null;this.state={id:'run',at:0}
 this.solve(this.footsteps.update(0,this.x,this.s,this.level,0,0))
 this.log('开始',from)
 }
 get id(){return this.state.id}
 get age(){return this.time-this.state.at}
 get position(){return this.pose.pelvis}
 get name(){return this.id==='run'&&abs(this.speed)+abs(this.strafe)<.18?'站定':labels[this.id]}
 get focus(){return this.c.scan(this.x,this.s,3.2)}
 log(type,label,detail={}){
 this.events.push({tick:this.tick,t:this.time,type,label,s:this.s,x:this.x,...detail})
 }
 enter(id,data={}){
 this.state={origin:this.last,incoming:this.velocity.clone(),at:this.time,id,...data}
 this.pending=-2;this.letGo=false
 this.log('动作',id)
 }
 input(id,take=true){
 if(this.auto&&take){
 this.auto=false;this.keys.clear()
 this.log('接管',this.id)
 }
 this.inputs.push(take?{tick:this.tick,id}:{tick:this.tick,id,take:false})
 if(id==='assistOn'||id==='assistOff'){
 this.assist=id==='assistOn'
 const a=this.state
 if(a.id==='leap'&&this.age<a.jump.t+a.jump.wind-.049&&!this.config.forceMiss)a.grip=this.auto||this.assist||this.gripUntil>=this.time
 return
 }
 if(id==='act'){
 if(this.id==='swing')this.letGo=true
 else if(this.id==='leap')this.gripUntil=this.time+.34
 else this.pending=this.time+.554
 }else if(id==='grip'){
 if(this.id==='swing'||this.id==='hang')this.letGo=true
 else this.gripUntil=this.time+.34
 }else if(id==='brake'&&this.id==='hang')this.letGo=true
 else if(id.startsWith('+'))this.keys.add(id[1])
 else if(id.startsWith('-'))this.keys.delete(id[1])
 }
 solve(d){
 const proposal={...d,hands:d.hands.map(h=>({...h,p:h.p.clone()}))}
 const prev=this.last?.pelvis
 this.pose=placeBody(this.r,proposal)
 if(prev)this.velocity.copy(this.pose.pelvis).sub(prev).divideScalar(DT)
 this.goal=proposal;this.last={...d,pelvis:this.pose.pelvis.clone()}
 this.s=station(this.pose.pelvis);this.x=this.pose.pelvis.x
 this.contacts=[]
 for(let i of sides){
 const h=d.hands[i]
 if(h.tag)this.contacts.push({i,type:h.tag,p:h.axisPoint||proposal.hands[i].p,actual:h.socket?this.r.j('hand.'+(i?'R':'L')).localToWorld(h.socket.clone()):handAt(this.r,i,h.grip??.104)})
 const f=d.feet[i]
 if(f.tag)this.contacts.push({i,type:f.tag,p:f.p,actual:this.r.j('ankle.'+(i?'R':'L')).getWorldPosition(v())})
 }
 }
 resume(level,vel,which=0){
 this.level=level;this.speed=vel;this.strafe=0
 this.footsteps.from(this.x,this.s,level,this.time,which,this.last,this.id==='landing'?vel:null)
 this.enter('run',{arrive:true,velocity:vel})
 }
 route(){
 const c=this.c,a=this.state,t=this.age
 const mark=c.scan(this.x,this.s),auto=this.auto
 const intent=auto||this.pending>=this.time
 const want=auto||this.keys.has('W')
 const halt=this.keys.has('S')
 const axis=auto?(this.level===c.high?clamp((c.hook-this.x)*1.74,-1,1):0):(+this.keys.has('D')-this.keys.has('A'))
 // Brake a lateral run before the stopping plane. Feeding discontinuous
 // wall-projected velocities into the ankle predictor flips both swing targets.
 const {side,near:edge,far:end}=c.hurdleZone
 const beside=abs(this.x)>=side-1e-6&&this.s>edge-.371&&this.s<end+.313
 const inward=beside&&(axis*this.x<0||this.strafe*this.x<0&&axis===0)
 const sideSpace=inward?abs(this.x)-side:2.22-Math.sign(axis)*this.x
 const lateral=axis*min(2.5,max(0,sideSpace*6.933))*(this.level===c.landing?ease(c.exit-this.s,0,.43):1)
 this.strafe=damp(this.strafe,lateral,17,DT)
 const x=clamp(this.x+this.strafe*DT,-2.22,2.22)
 let speed=halt?-1.82:want?4.13:0
 const u=mark?.type==='vault'?1.263:mark?.type==='rope'?1.157:1.071
 if(!beside&&abs(this.x+.16*this.strafe)<side+.025){
 if(this.s<=edge+1e-6)speed=min(speed,max(0,(edge-this.s)*6.18))
 if(this.s>=end-1e-6)speed=max(speed,-max(0,this.s-end)*4.52)
 }
 if(!mark)a.gather=false
 if(a.plan&&(!mark?.valid||halt)){
 a.canceled={...a.plan,stop:this.tick};a.plan=null;this.pending=-2;this.log('撤回','再次抓绳')
 }
 if(mark){
 let ready=mark.valid&&intent&&(want||!auto)
 // At a late diagonal cut the wall can be closer than a two-foot take-off.
 // Make room with an actual gathering step, preserving lateral steering.
 if(a.gather&&(mark.type!=='vault'||!mark.valid||halt)){a.gather=false;this.pending=-2;ready=false}
 if(mark.type==='vault'&&ready&&mark.distance<.983){
 if(halt)ready=false
 else a.gather=true
 }
 if(a.gather&&mark.distance<1.036){
 this.pending=this.time+.125
 speed=-min(1.618,(1.091-mark.distance)*10.7)
 ready=false
 }
 if(this.loose&&mark.type==='rope'&&ready&&mark.distance<=u+DT*max(0,this.speed)){
 if(!a.plan&&!halt){
 a.plan=followLine(this)
 if(a.plan)this.log('预判','再次抓绳',{wait:a.plan.at-this.tick,theta:a.plan.angle,sway:a.plan.sway})
 }
 if(!a.plan||this.tick<a.plan.at){
 ready=false
 if(a.plan)this.pending=this.time+.125
 }
 }
 if(ready&&mark.distance<=u+DT*max(0,this.speed)){
 const next={mark,u:mark.distance}
 if(mark.type==='vault')this.enter('vault',next)
 else if(mark.type==='climb'){this.checkpoint='高墙';this.enter('reach',next)}
 else{
 this.checkpoint='绳摆'
 this.enter('leap',{...next,jump:jumpData(c,mark,this.last,a.plan),line:this.theta,sway:this.yawRope,grip:!this.config.forceMiss&&(auto||this.assist||this.gripUntil>=this.time)})
 }
 this.state.at-=DT
 return this.state.id==='leap'?leap(c,this.state,DT):this.opening(this.state,DT)
 }
 if(!ready)speed=min(speed,max(0,(mark.distance-u+.195)*7.3))
 }
 if(this.level===c.landing){
 this.minS=max(this.minS,min(this.s,c.far+.332))
 speed=min(speed,max(0,(c.exit-this.s)*8.18))
 if(this.s>=c.exit-.024&&abs(this.speed)<.43&&abs(this.strafe)<.22){
 this.enter('finish');return this.last
 }
 }
 speed=max(speed,-max(0,this.s-this.minS)*7.04)
 let n=clamp(this.speed+(speed-this.speed)*(1-Math.exp(-DT*(speed>this.speed?8.6:16.9))),-1.85,4.25)
 const s=clamp(this.s+DT*n,this.minS,c.exit)
 // A wall has thickness. Sliding sideways into it is blocked even if the forward sweep is clear.
 const blocked=s>edge&&s<end&&Math.abs(x)<side
 // At exact equality the incoming face still owns the constraint.
 const crossingSide=blocked&&this.s>edge+1e-6&&this.s<end-1e-6
 const centre=crossingSide?(this.x<0?-side:side):x
 let advance=blocked&&!crossingSide?(this.s<=edge+1e-6?edge:end):s
 this.speed=(advance-this.s)/DT
 this.strafe=(centre-this.x)/DT
 const horizon=c.scan(centre,advance,4.46)
 const next=horizon&&{id:horizon.type,distance:horizon.distance-(horizon.type==='vault'?1.263:horizon.type==='rope'?1.157:1.071),lead:horizon.type==='rope'?1:0}
 let d=this.footsteps.update(this.time,centre,advance,this.level,this.strafe,this.speed,speed,next,crossingSide?0:lateral)
 // Pelvis counter-sway is local, so keep it separate from the commanded path.
 d.pelvis.x=centre
 if(a.arrive&&t<.181){
 const easing=ease(t,0,.168)
 d=blend(a.origin,d,1,{spine:ease(t,0,.168),legs:[1,1],arms:[easing,easing]})
 d.pelvis.y=lerp(a.origin.pelvis.y,d.pelvis.y,easing)
 }
 if(a.canceled&&this.tick-a.canceled.stop>24)a.canceled=null
 if(a.canceled)d=anticipate(d,this,a.canceled)
 return a.plan?anticipate(d,this,a.plan):d
 }
 opening(a,t){
 const move=a.id==='reach'?reach:vault
 const d=move(a,t)
 const split=a.id==='reach'?.147:.178
 if(t<split){
 if(!a.dest){
 a.dest=move(a,split).pelvis
 a.slope=move(a,split+.0001).pelvis.sub(a.dest).multiplyScalar(10000)
 }
 let delta=d.pelvis.clone()
 for(let k of ['x','y','z'])d.pelvis[k]=hermite(a.origin.pelvis[k],a.dest[k],a.incoming[k],a.slope[k],t/split,split)
 d.pelvis.y=Math.min(d.pelvis.y,reachCeiling(d,this.r))
 delta.sub(d.pelvis)
 d.hands=d.hands.map((h,i)=>{
 const side=i?1:-1
 const p=h.p.clone().addScaledVector(delta,-.65)
 const enter=ease(t,0,.073)*(1-ease(t,.073,split))
 const sheer=d.pelvis.x-a.origin.pelvis.x
 p.x+=sheer*(1-ease(t,0,split))
 p.x+=side*enter*.102*ease(abs(a.incoming.x),.245,1.94)
 // Widen the route while the wrist moves from across the sternum to the wall.
 if(a.id==='reach')p.x+=side*.068*env(t,0,.048,.068,.141)
 p.z+=(d.pelvis.z-a.origin.pelvis.z)*(1-ease(t,0,split))*.591
 return {...h,p}
 })
 }
 return d
 }
 releaseNow(){
 const a=this.state,{p,velocity}=pendulum(this.c,a.theta,a.w)
 // On the first arc the hands and shoulders are still absorbing the catch.
 p.copy(this.position)
 velocity.y=this.velocity.y
 const forecast=predict(this.c,p,velocity),c=this.c
 this.enter('free',{wrists:['L','R'].map(n=>this.r.j('hand.'+n).quaternion.clone()),pos:p,velocity,forecast,theta:a.theta,w:a.w,mark:{x:c.hook,top:c.landing,start:c.far,id:'finish'}})
 this.loose=true;this.kickRope=-.323;this.log('松手',forecast.type,{velocity:velocity.toArray(),angle:a.theta,omega:a.w,forecast})
 }
 step(){
 while(this.next<this.schedule.length&&this.schedule[this.next].tick<=this.tick){
 const e=this.schedule[this.next++];this.input(e.id,e.take??true)
 }
 this.tick++;this.time=this.tick*DT
 const a=this.state,id=a.id,t=this.age,c=this.c
 let d=this.last,after=null
 if(this.loose){
 ;[this.theta,this.omega]=integrate(this.theta,this.omega,c.rope,{drag:.32})
 ;[this.yawRope,this.kickRope]=integrate(this.yawRope,this.kickRope,c.rope,{drag:1.76})
 }
 if(id==='run')d=this.route()
 if(id==='vault'){
 d=this.opening(a,t)
 if(t>=.994)after=()=>{this.checkpoint='高墙';this.minS=c.hurdleZone.far;this.resume(0,3.41,a.mark.x<-.631?1:0)}
 }else if(id==='reach'){
 d=this.opening(a,t)
 if(t>=.804)after=()=>this.enter('hang',{mark:a.mark})
 }else if(id==='hang'){
 const intent=+this.keys.has('D')-this.keys.has('A')
 a.lean=damp(a.lean||0,intent,9,DT)
 d=hang(a.mark,t,a.lean,.091*a.lean)
 if(this.letGo||this.keys.has('S')){
 if(a.mark.id!=='finish')after=()=>this.enter('drop',{mark:a.mark})
 else after=()=>this.enter('fail')
 }else if(this.auto&&t>=(a.rescued?.261:.244)||this.pending>=this.time||this.keys.has('W')&&t>.21){
 after=()=>this.enter('climb',{mark:a.mark})
 }
 }else if(id==='drop'){
 d=drop(a,t)
 if(t>.589)after=()=>this.resume(0,0)
 }else if(id==='climb'){
 d=climb(a,t)
 if(t>=1.346)after=()=>{
 this.minS=a.mark.start+.33;this.checkpoint='绳摆';this.resume(a.mark.top,2.51)
 }
 }else if(id==='leap'){
 if(this.gripUntil>=this.time&&!this.config.forceMiss&&t<a.jump.t+a.jump.wind-.049)a.grip=true
 a.line=this.theta;a.sway=this.yawRope
 d=leap(c,a,t)
 if(t+1e-7>=a.jump.t+a.jump.wind)after=()=>{
 const handle=ropeGrip(c,0,this.theta,this.yawRope),hand=handAt(this.r,0,handle.grip)
 const error=hand.distanceTo(handle.p)
 if(a.grip&&error<.087){
 const moving=!!a.jump.plan
 const w=moving?catchSpeed(c,a.jump,this.theta):-a.jump.velocity.z/(c.rope+1.04)
 const carryX=a.jump.velocity.x-this.kickRope*(c.rope+1.04)*cos(this.yawRope)
 const residual=this.velocity.clone().sub(pendulum(c,this.theta,w).velocity)
 this.enter('swing',{theta:this.theta,start:this.theta,w,work:0,carryX,moving,residual})
 this.omega=w;this.loose=false
 this.log('接绳','成功',{error})
 }else{
 const velocity=a.jump.velocity.clone();velocity.y-=G*a.jump.t
 this.enter('free',{pos:this.position.clone(),velocity,missed:true,forecast:{type:'fall'}})
 this.log('接绳','错过',{error})
 }
 }
 }else if(id==='swing'){
 let dir=+this.keys.has('W')-this.keys.has('S')
 const helpful=dir*a.w>0
 a.work=damp(a.work,helpful?1:0,10,DT)
 // Limit added work as mechanical energy approaches the chosen play space.
 const r=c.rope+1.04
 const normalized=.5*r*a.w*a.w/G+1-cos(a.theta)
 const gain=helpful?1-ease(normalized,.31,.483):1
 const drive=dir*1.56*gain*(1-ease(abs(a.theta),.868,1.01))
 ;[a.theta,a.w]=integrate(a.theta,a.w,c.rope+1.04,{drive})
 this.theta=a.theta;this.omega=a.w
 const q=pendulum(c,a.theta,a.w)
 if(a.moving){
 ;[this.yawRope,this.kickRope]=integrate(this.yawRope,this.kickRope,r,{drag:3.64})
 a.sway=this.yawRope
 }
 d=swing(c,a,t)
 const actual=q.velocity.clone()
 actual.y=(d.pelvis.y-this.last.pelvis.y)/DT
 this.preview=predict(c,d.pelvis,actual)
 if(this.letGo||this.auto&&a.theta>=this.release&&a.w>0)after=()=>this.releaseNow()
 }else if(id==='free'){
 a.lineAngle=this.theta;a.lineYaw=this.yawRope
 d=free(c,a,t)
 if((a.forecast.type==='land'||a.forecast.type==='return')&&t>=a.forecast.time){
 const event=a.forecast.time
 const origin=free(c,a,event)
 this.enter('landing',{origin,at:a.at+event,back:a.forecast.type==='return',speed:abs(a.velocity.z),vImpact:G*event-a.velocity.y})
 d=landing(c,this.state,t-event)
 }else if(a.forecast.type==='rescue'&&t>=a.forecast.gripTime){
 const event=a.forecast.gripTime
 const origin=free(c,a,event)
 this.enter('rescue',{origin,at:a.at+event,vImpact:G*event-a.velocity.y,mark:a.mark})
 d=rescue(c,this.state,t-event)
 }else if(d.pelvis.y<-3.67)after=()=>this.enter('fail')
 }else if(id==='rescue'){
 d=rescue(c,a,t)
 if(t>=.51)after=()=>this.enter('hang',{mark:a.mark,rescued:true})
 }else if(id==='landing'){
 d=landing(c,a,t)
 if(t>=.348)after=()=>{
 if(a.back){
 this.minS=c.ledge+.33;this.auto=false
 this.resume(c.high,-rollout(a.speed).final)
 this.log('返回','出发台')
 }else{
 this.minS=Math.min(this.s,c.far+.332);this.resume(c.landing,rollout(a.speed).final)
 }
 }
 }else if(id==='finish'){
 const next=new Steps(this.x,this.s,this.level,this.time,this.r).update(this.time,this.x,this.s,this.level,0,0)
 next.look=[-.042+.018*sin(t*3),.413*env(t,.47,.88,1.38,2.14),.034]
 d=clear(blend(a.origin,next,ease(t,0,.327)),this.level)
 }
 this.solve(d)
 this.tail.update(this.theta,this.yawRope,this.r)
 inCourse(this)
 if(after)after()
 }
}
