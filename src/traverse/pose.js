import {clear} from './clearance.js'
import {v,Q,clamp,lerp,smooth,ease,rotation,env,PI,hermite,sample,softMin} from '../core/math.js'
import {footTarget} from '../core/body.js'
import {DT,pt,station} from './course.js'
export const line=(t,keys)=>pt(...sample(keys,t))
export const sign=i=>i?1:-1
export const sides=[0,1]
export const around=(p,x,y,s)=>p.clone().add(pt(x,y,s))
export function foot(p,pitch=0,yaw=0,roll=0,pole=null){
 return {p,q:rotation(pitch,yaw,roll),toe:0,fixed:false,pole}
}
export function planted(p,i,pitch=0,yaw=-.052*sign(i)){
 return {...footTarget(p,{pitch,yaw}),fixed:true,tag:'地面'}
}
export function arm(p,i,curl=.51,rise=.02){
 return {p,curl,clav:[0,.031*sign(i),sign(i)*rise],soft:.031,route:true}
}
export function palm(p,i){
 // Fingers follow travel, palm faces down.
 return {p,q:rotation(PI/2,0,sign(i)*PI/2,'ZXY'),flat:1,curl:.054,clav:[0,.071*sign(i),sign(i)*.072],grip:.083,soft:0,route:false,tag:'墙顶'}
}
export const ball=f=>v(0,-.038,-.009).applyQuaternion(rotation(f.toe??0)).add(v(0,-.058,-.123)).applyQuaternion(f.q).add(f.p)
export const knee=i=>v(sign(i)*.242,.016,-1)
function mixTarget(a,b,u,i,hand=false){
 if(u<=0)return a
 if(u>=1)return b
 const out={p:a.p.clone().lerp(b.p,u)}
 if(hand){
 out.curl=lerp(a.curl??.4,b.curl??.4,u)
 out.load=lerp(a.load??0,b.load??0,u)
 out.openGrip=lerp(a.openGrip??0,b.openGrip??0,u)
 out.flat=lerp(a.flat??0,b.flat??0,u)
 out.press=lerp(a.press??0,b.press??0,u)
 out.roll=lerp(a.roll??0,b.roll??0,u)
 out.clav=(a.clav||[0,0,0]).map((x,k)=>lerp(x,b.clav?.[k]||0,u))
 out.elbow=lerp(a.elbow??.55,b.elbow??.55,u)
 out.route=lerp(Number(a.route||0),Number(b.route||0),u)
 out.soft=lerp(a.soft??.031,b.soft??.031,u)
 if(a.q||b.q){
 out.q=a.q&&b.q?a.q.clone().slerp(b.q,u):a.q||b.q
 out.pin=lerp(a.pin??(a.q?1:0),b.pin??(b.q?1:0),u)
 out.grip=lerp(a.grip??.104,b.grip??.104,u)
 }
 }else{
 out.q=a.q.clone().slerp(b.q,u)
 out.pole=(a.pole||knee(i)).clone().lerp(b.pole||knee(i),u)
 out.toe=lerp(a.toe??0,b.toe??0,u)
 out.fixed=!!(a.fixed&&b.fixed)
 }
 return out
}
export const blendArm=(a,b,u,i)=>mixTarget(a,b,u,i,true)
export const blendFoot=(a,b,u,i)=>mixTarget(a,b,u,i,false)
export function blend(a,b,u,{spine=u,legs=[u,u],arms=[u,u]}={}){
 const out={...b,pelvis:a.pelvis.clone().lerp(b.pelvis,u)}
 for(let k of ['hip','chest','look'])out[k]=a[k].map((x,i)=>lerp(x,b[k][i],spine))
 out.feet=sides.map(i=>blendFoot(a.feet[i],b.feet[i],legs[i],i))
 out.hands=sides.map(i=>blendArm(a.hands[i],b.hands[i],arms[i],i))
 return out
}
export function template(p,h=[0,0,0],c=[-.22,0,0],look=[-.085,0,0]){
 const d={pelvis:p,hip:h,chest:c,look,adapt:false}
 d.feet=sides.map(i=>foot(around(p,.125*sign(i),-.607,i?.4:-.24),i?-.147:-.57))
 d.hands=sides.map(i=>arm(around(p,.29*sign(i),.104,.185),i))
 return d
}
// A unit of unwrapped phase is ONE step. The feet have separate flight clocks.
export function gaitTiming(speed){
 const run=ease(speed,1.31,2.51)
 const hz=lerp(1.71+.285*clamp(speed/1.66),2.692+.176*(speed-2.5),run)
 const stance=lerp(1.086,.553+.039*clamp(4.1-speed),run)
 return {hz,stance,run}
}
export function reachCeiling(d,r){
 const q=rotation(...d.hip)
 const span=(r?r.a+r.b:.884)*.986
 let maxY=Infinity
 for(let i of sides){
 const b=(r?r.j(i?'hip.R':'hip.L').position.clone():v(sign(i)*.097,0,0)).applyQuaternion(q)
 const f=d.feet[i].p
 const side=d.pelvis.x+b.x-f.x,ahead=d.pelvis.z+b.z-f.z
 maxY=Math.min(maxY,f.y-b.y+Math.sqrt(Math.max(.01,span*span-side*side-ahead*ahead)))
 }
 return maxY
}
export class Steps{
 constructor(x,s,level,t,r=null,hurdle=null){
 this.hurdle=hurdle
 this.r=r;this.squat=0
 this.soleYaw=[.052,-.052];this.strideV=pt(0,0,0);this.at=t;this.clock=0;this.effort=0;this.phase=0;this.moving=false
 this.points=sides.map(i=>pt(x+sign(i)*.117,level,s+sign(i)*.021))
 this.feet=this.points.map((p,i)=>planted(p,i));this.release=[null,null]
 this.correction=1;this.rate=0;this.yaw=0;this.roll=0;this.steering=null
 }
 from(x,s,level,t,which=0,old=null,landingSpeed=null){
 this.squat=0;this.inStep=null;this.dragStart=null;this.received=null;this.soleYaw=[.052,-.052];this.strideV.set(0,0,-(landingSpeed??2.8))
 this.points=sides.map(i=>pt(x+.115*sign(i),level,s+(i===which?.16:-.254)))
 this.phase=which+.081;this.effort=.83;this.rate=2.99
 this.correction=1;this.steering=null;this.at=t;this.moving=true;this.entry=t
 this.release=[null,null]
 if(old){
 this.points=old.feet.map((p,i)=>pt(p.p.x,level,-p.p.z))
 this.feet=old.feet
 // Resolve the incoming forefoot print, not the heel. A landing already
 // spent part of its stance before run control became available again.
 if(landingSpeed!=null){
 const f=old.feet[which]
 let anchor=ball(f).sub(ball(planted(pt(0,0,0),which)))
 anchor.y=level
 this.points[which]=anchor
 const offset=station(anchor)-s
 this.phase=which+clamp(.075+(.195-offset*Math.sign(landingSpeed))*.929,.075,.432)
 this.received={foot:f,which}
 }
 }
 }
 update(t,x,s,level,dx,ds,desired=ds,next=null,intentSide=dx){
 // Reserve a footprint beside the obstacle before planting. A committed
 // footprint is never displaced by a further change of steering.
 const barrier=this.hurdle
 const avoid=p=>{
 if(!barrier||level>barrier.h||Math.abs(x)<1.319)return p
 const z=-p.z,side=x<0?-1:1
 const w=ease(Math.abs(x),1.319,1.538)*env(z,barrier.a-.483,barrier.a-.237,barrier.b+.141,barrier.b+.347)
 if(w>0)p.x=lerp(p.x,-side*softMin(-p.x*side,-(barrier.half+.156),.071),w)
 return p
 }
 const magnitude=Math.hypot(dx,ds)
 this.strideV.lerp(pt(dx,0,ds),1-Math.exp(-DT*22))
 const back=ease(-ds,.28,1.26)
 const sideways=ease(Math.abs(dx),.27,1.53)
 const intent=Math.hypot(intentSide,desired)
 const requested=Math.max(magnitude,intent*.901)
 const {hz}=gaitTiming(requested)
 const {run,stance}=gaitTiming(Math.min(requested,magnitude+.34))
 this.effort=lerp(this.effort,clamp(magnitude/4.13),1-Math.exp(-DT*19))
 const k=this.effort,amplitude=clamp(magnitude/1.277)
 const a=clamp(magnitude/4.13)
 const yaw=-Math.atan2(dx,Math.max(1.77,Math.abs(ds)))*.714
 this.yaw=lerp(this.yaw,yaw,1-Math.exp(-DT*16))
 const base=(i,fore=0)=>pt(x+sign(i)*(.114-.026*a)+dx*fore,level,s+.021*sign(i)*(1-a)+ds*fore)
 if(requested>.219&&!this.moving){
 this.inStep=this.feet;this.dragStart=t
 this.received=null;this.phase=1.394;this.at=t;this.entry=t;this.rate=hz;this.release=[null,null]
 this.moving=true;this.correction=1;this.steering=null
 this.points=this.feet.map((f,i)=>{
 const p=ball(f).sub(ball(planted(pt(0,0,0),i,0,this.soleYaw[i])))
 p.y=level
 return p
 })
 }
 this.idleStart=requested<.151?(this.idleStart??t):null
 if(this.idleStart!=null&&t-this.idleStart>.063&&this.moving){
 this.moving=false;this.at=t;this.stop=this.feet
 this.points=sides.map(i=>avoid(base(i)))
 }
 let feet
 if(!this.moving){
 let u=ease(t-this.at,0,.169)
 feet=this.points.map((p,i)=>this.stop?clear({feet:[{...blendFoot(this.stop[i],planted(p,i),u,i),support:1}]},level).feet[0]:planted(p,i))
 this.rate=0
 }else{
 // The last two steps can be shortened or lengthened to present the requested lead.
 let adjust=1
 if(next&&ds>1.495&&next.distance<4.4&&next.distance>0){
 let seconds=next.distance/Math.max(ds,desired,.1)
 if(!this.steering||this.steering.id!==next.id){
 let expected=this.phase+hz*seconds
 let target=2*Math.round((expected-next.lead)/2)+next.lead
 this.steering={id:next.id,target:target+.021}
 }
 const remaining=this.steering.target-this.phase
 adjust=clamp(remaining/(hz*seconds),.858,1.22)
 }else if(!next)this.steering=null
 this.correction=lerp(this.correction,adjust,1-Math.exp(-DT*18))
 this.rate=lerp(this.rate,hz*this.correction,1-Math.exp(-DT*19))
 this.phase+=this.rate*DT
 const period=1/this.rate
 const support=Math.min(stance,Math.max(.374,(.786-.22*back-.088*sideways)*this.rate/Math.max(1,magnitude)))
 const pass=clamp((Math.abs(dx)-.37)/1.3)
 const dir=pt(dx,0,ds).normalize()
 const distance=magnitude*support*period
 const front=Math.min(.298,distance*lerp(.446,.381,ease(run,.08,.72)))
 feet=sides.map(i=>{
 const age=(this.phase+i)%2
 let spot=this.points[i],take=this.release[i]
 const ankleAngle=-lerp(.624,.927,a)*(1-.92*back)*(1-.27*pass)
 const footYaw=this.yaw*.65-.054*sign(i)
 // Release early on a reversal. The outgoing foot needs clearance before
 // the next frame and before the time spent pivoting on the metatarsals.
 const offset=spot.clone().sub(base(i))
 const limit=lerp(.494,.613,run)-.104*back-.124*pass
 const outgoing=offset.dot(dir)<-.024
 const forecast=offset.clone().addScaledVector(dir,-.029*magnitude).length()
 const mustLift=!take&&outgoing&&forecast>limit&&age>.052
 if(age<=support&&(!take||age<take.age)&&!mustLift){
 if(take){
 this.points[i]=spot=avoid(base(i).addScaledVector(dir,front-magnitude*age*period))
 this.soleYaw[i]=footYaw
 this.release[i]=null
 }
 const raised=ankleAngle*ease(age,support*.324,support)*(this.dragStart!=null?ease(t-this.dragStart,0,.077):1)
 const receive=this.received
 const handover=receive?.which===i?1-ease(t-this.entry,0,.077):0
 const behind=s-station(spot)
 const toeDrive=Math.min(raised,-.766*ease(behind,.167,.457))
 const ideal=handover?lerp(toeDrive,-receive.foot.toe,handover):toeDrive
 const prevPitch=-this.feet[i].toe
 const pitch=clamp(ideal,prevPitch-.149,prevPitch+.149)
 const contact=planted(spot,i,pitch,this.soleYaw[i])
 return contact
 }
 if(!take){
 const prev=this.feet[i]
 take=this.release[i]={age,at:t,start:prev,gather:offset.dot(dir)>.051&&age>.556,urgent:mustLift||offset.length()>.438,span:Math.max(.126,(2-age)*period),initial:t-this.entry<.012}
 }
 const f=clamp((age-take.age)/(2-take.age))
 const urgency=take.urgent?ease(t-take.at,0,.109)*(1-ease(f,.19,.57)):0
 const h=lerp(.138,.332,run)*(.858+.142*a)
 const u=sample([[0,-.371,.0,-.925],[.104,-.451,.612,-1.092],[.269,-.414,.963,-1.27],[.38,-.238,1,-1.147],[.55,.094,.765,-.639],[.748,.346,.473,-.143],[.87,.391,.222,.055],[1,.312,0,0]],f)
 const move=dir.clone()
 move.lerp(this.strideV.clone().multiplyScalar(1/Math.max(1.1,this.strideV.length())),.79*Math.max(back,sideways,ease(this.yaw*this.yaw,0,.121)))
 const path=base(i).addScaledVector(move,u[0]*lerp(.563,1,a)*amplitude*(1-.154*back-.197*sideways))
 path.y+=.096+h*u[1]*amplitude+(.092+.081*a+.026*ease(magnitude,4.1,4.45))*(1-ease(f,.035,.22))
 let middle=foot(path,u[2]*lerp(.564,1,a),footYaw,0,v(sign(i)*.234,.124,-1))
 if(take.initial||take.gather){
 // The foot can already be ahead after a reversal.
 // A short gathering step has no heel kick.
 middle.p=take.start.p.clone().lerp(base(i).addScaledVector(dir,front),ease(f))
 middle.p.z+=clamp(ds/1.66,-1,1)*Math.sin(PI*f)**2*.083
 middle.p.y=lerp(take.start.p.y,level+.096,ease(f))+.19*Math.sin(PI*f)**2+.063*env(f,0,.123,.189,.382)
 middle.q=rotation(-.32*Math.sin(PI*f)**2,footYaw)
 }
 const lookAhead=(2-age)*period
 const predicted=base(i,lookAhead).addScaledVector(move,front)
 if(sideways>.01)predicted.x+=clamp((this.strideV.x-dx)*lookAhead,-.092,.092)*(.53*sideways)
 let end=planted(avoid(predicted),i,0,footYaw)
 const transfer=blendFoot(take.start,middle,Math.max(ease(f,0,(take.initial||take.gather)?.31:.187),urgency),i)
 let sw={...blendFoot(transfer,end,ease(f,.831,.999),i)};sw.p=sw.p.clone();sw.q=sw.q.clone()
 // Complete the fore-aft recovery before the sole reaches the ground.
 const ready=ease(f,.835,.946)
 sw.p.z=lerp(sw.p.z,end.p.z,ready);sw.p.x=lerp(sw.p.x,end.p.x,ready)
 sw.p.y+=.039*env(f,.806,.891,.917,.998)+.038*env(f,.01,.066,.104,.213)*run+.063*env(t-take.at,0,.047,.056,.134)*(take.urgent?1:0)
 sw.q.slerp(end.q,ready)
 if(f>.70){
 const rel=sw.p.clone().sub(base(i));rel.y=0
 const len=rel.length()
 const cap=lerp(.425,.359,run)+.071*ease(f,.955,.99)
 if(len>.001)sw.p.addScaledVector(rel,(softMin(len,cap,.084)/len-1)*ease(f,.70,.83))
 }
 if(f>=.001){sw.tag=null;sw.fixed=false}
 sw.support=Math.max(ease(age,1.354,1.681),1-ease(t-take.at,.018,.103))
 // Pin the material point until clear of the floor. The ankle still rotates above it.
 if(f<.126||f>.885){
 const anchor=f<.126?take.start:end
 const diff=ball(anchor).sub(ball(sw))
 const weight=f<.126?(take.urgent?1-ease(t-take.at,.011,.056):1-ease(f,.032,.126)):ease(f,.885,.966)
 sw.p.x+=diff.x*weight;sw.p.z+=diff.z*weight
 }
 if(!sw.tag)avoid(sw.p)
 return clear({feet:[sw]},level).feet[0]
 })
 }
 if(this.inStep){
 const t0=t-this.dragStart
 if(t0<.084)feet=feet.map((f,i)=>{
 const mix=blendFoot(this.inStep[i],f,ease(t0,0,.084),i)
 mix.support=Math.max(f.support||0,1-ease(t0,0,.102))
 return clear({feet:[mix]},level).feet[0]
 })
 else this.inStep=null
 }
 this.feet=feet
 let phase=PI*this.phase,wave=Math.sin(phase-.264)
 const bob=k*.041*Math.cos(phase*2-5.035)
 const p=pt(x,level+.914-.049*k+bob+.004*Math.sin(3.6*t),s)
 let d=template(p,[-.031-.111*k,this.yaw-.139*Math.cos(phase)*k,-.059*k*wave],
 [-.126-.282*k,this.yaw+.213*k*Math.cos(phase-.311),-.069*k*wave+this.yaw*.09],[-.071-.043*k,this.yaw*.894,0])
 d.feet=feet;d.adapt=true;d.drop=.148
 // Carry the compensation forward during reversals. Abruptly releasing an
 // overextended leg used to move the entire pelvis up several cm in one tick.
 const ceiling=reachCeiling(d,this.r)
 const needed=Math.max(0,p.y-softMin(p.y,ceiling,.043))
 this.squat=Math.max(needed,this.squat*Math.exp(-12.9*DT))
 p.y-=this.squat
 d.hands=sides.map(i=>{
 const q=sign(i),a=Math.cos(phase-.322)*q
 let drive=lerp(.132,.427,k)*clamp(this.effort*2.24)
 const h=around(p,q*(.253+.047*k)+this.yaw*.19,-.111+k*(.357+.152*a),.102+k*.114+drive*a)
 return arm(h,i,.355+k*.343,.042*k)
 })
 return d
 }
}
