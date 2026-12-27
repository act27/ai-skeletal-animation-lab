import {ropePoint} from './rope.js'
import {ropeFit} from '../core/fingers.js'
import {clear} from './clearance.js'
import {v,rotation,PI,clamp,lerp,ease,env,sample,hermite,softMin} from '../core/math.js'
import {pt,station,G,DT,pendulum,ballistic,impactTime} from './course.js'
import {arm,foot,planted,palm,template,around,sign,blend,blendArm,blendFoot,sides} from './pose.js'
import {hang,holdPoint,edgeGrip} from './obstacles.js'
const {sin,cos,max,min}=Math
const clearanceX=.098
export function ropeGrip(c,i,angle,sway=0){
 const yaw=sign(i)*(i?.956:.291)
 const aim=rotation(angle,0,sway,'XYZ').multiply(rotation(0,yaw))
 const shaft=ropePoint(c,angle,i?.144:0,sway)
 const point=shaft.clone().add(v(sign(i)*ropeFit.lateral,0,0).applyQuaternion(aim))
 let out=arm(point,i,.58,i?.601:.117)
 out.clav[1]=i?.233:-.097
 out.roll=sign(i)*(angle+(i?.925:.572))
 out.load=1;out.grip=ropeFit.reach;out.soft=0;out.route=false
 out.q=aim.multiply(rotation(PI/2+ropeFit.tilt))
 out.axisPoint=shaft
 out.socket=v(-sign(i)*ropeFit.lateral,-out.grip,0)
  out.tag='绳索';out.elbow=.773
 return out
}
// Leave the thumb opposite the fingers while the shaft passes between them.
function openGrip(c,i,angle,sway,gap,load){
 const h=ropeGrip(c,i,angle,sway)
 if(gap>0||load<1)delete h.tag
 h.p.add(v(sign(i)*gap,0,0).applyQuaternion(h.q))
 h.curl=.074;h.load=load;h.openGrip=1
 return h
}
function grasp(c,i,angle,remain,free,sway=0){
 const time=-remain
 const lead=1-ease(time,-.104,0)
 const target=openGrip(c,i,angle,sway,.086*lead,ease(time,-.038,0))
 const u=ease(time,-.18,-.005)
 const h=blendArm(free,target,u,i)
 if(u>0&&u<1){
 h.pin=ease(time,-.161,-.061)
 h.load=target.load
 }
 return h
}
export function jumpData(c,mark,origin,plan=null){
 const wind=.168,t=plan?plan.steps*DT-wind:.614
 const launch=pt(lerp(origin.pelvis.x,mark.x,.134),c.high+.88,c.brink-.454)
 const end=plan?plan.end:pendulum(c,0,0).p
 const velocity=end.clone().sub(launch).divideScalar(t);velocity.y+=G*t*.5
 return {launch,end,velocity,t,wind,plan,from:origin.pelvis.clone()}
}
export function leap(c,a,t){
 let {launch,velocity,t:span,wind}=a.jump
 let u=clamp((t-wind)/span),flight=t-wind
 let p=flight>=0?ballistic(launch,velocity,flight):a.origin.pelvis.clone().lerp(launch,t/wind)
 if(flight<0){
 for(let axis of ['x','y','z'])p[axis]=hermite(a.origin.pelvis[axis],launch[axis],a.incoming[axis],velocity[axis],t/wind,wind)
 p.y-=.057*sin(PI*t/wind)**2
 }
 let up=env(t,.073,.249,.481,.754)
 const clearance=ease(t,.338,.734)
 p.x+=clearanceX*clearance
 const d=template(p,[-.129+.174*up,.259*up,-.061*up],[-.586*(1-up)+.127*up+.486*ease(t,.539,.78),-.176*up,.078*up-.249*clearance],[.13+.169*up-.26*ease(t,.529,.784),0,-.146*clearance])
 d.hands=sides.map(i=>{
 const side=sign(i),f=ease(t,i?.135:.089,i?.461:.423)
 const drive=arm(around(p,side*(.388-.234*f),.048+.776*f,-.169+.643*f),i,.1,.321*f)
 const reach=arm(around(p,side*.135,.984-i*.146,.291),i,.073,.35)
 let hand=blendArm(drive,reach,ease(t,.411,.75),i)
 if(a.grip)hand=grasp(c,i,a.line||0,wind+span-t+(i?.067:0),hand,a.sway||0)
 if(a.grip&&!i&&a.jump.plan){
 // Keep the fingertips outside the cap until the line enters the thumb web.
 const left=wind+span-t,away=env(left,.025,.055,.111,.154)
 hand.p.x-=.025*away
 hand.p.z+=.043*away*ease(-a.jump.plan.w,.12,.72)
 }
 return hand
 })
 d.feet=sides.map(i=>{
 const side=sign(i)
 const f=planted(pt(launch.x+side*.122,c.high,c.brink-(i?.486:.816)),i,-.72*ease(t,.064,wind))
 const move=foot(around(p,side*.152,i?-.591:-.313,i?-.31:.153),i?-.995:-.697)
 const trail=foot(around(p,side*.149,i?-.568:-.685,i?-.535:-.196),i?-1.151:-.603)
 const sw=blendFoot(move,trail,ease(t,.294,.694),i)
 return blendFoot(f,sw,ease(t,i?wind-.054:.018,i?.324:.216),i)
 })
 const arms=[ease(t,0,.176),ease(t,0,.168)]
 const result=blend(a.origin,d,1,{spine:ease(t,0,.109),legs:[ease(t,0,.112),ease(t,0,.124)],arms})
 for(let i of sides)result.hands[i].p.addScaledVector(p.clone().sub(a.origin.pelvis),1-arms[i])
 return t<.33?clear(result,c.high):result
}
export function swing(c,a,t){
 const {theta,w}=a
 const {p}=pendulum(c,theta,w)
 if(a.sway)p.add(ropePoint(c,theta,1.04,a.sway).sub(ropePoint(c,theta,1.04)))
 const impact=env(t,0,.101,.118,.359)
 p.x+=clearanceX+(a.carryX||0)*t*(1-clamp(t/.304))**3
 const pump=a.work
 const advance=clamp(w*.861,-1,1)
 const draw=clamp((theta+.191)*1.171+.18*advance)
 const tension=env(t,0,.184,.207,.428)
 p.y-=.016*impact
 if(a.moving){
 const absorb=t*(1-clamp(t/.102))**3
 p.y+=a.residual.y*absorb;p.z+=a.residual.z*absorb
 }else p.y-=2.624*t*(1-clamp(t/.128))**3
 const twist=rotation(theta)
 const tilt=theta-.112-.069*tension-.049*pump
 const d=template(p,[theta-.214*draw-.12*pump,.223*advance-.119,-.087],
 [tilt,-.089,-.216],[.042+.222*theta+.055*advance,-.028,-.138])
 d.feet=sides.map(i=>{
 let side=sign(i),tuck=(i?.18:.07)+.168*pump
 let target=v(.144*side,-.768+tuck+.22*draw+.036*draw*max(0,advance),(i?.19:-.093)+.236*impact-.462*draw-.153*advance)
 target.applyQuaternion(twist).add(p)
 return foot(target,theta-.711+.344*draw,-side*.082,.054*side,v(side*.193,.213,-1).applyQuaternion(twist))
 })
 d.hands=sides.map(i=>ropeGrip(c,i,theta,a.sway||0))
 if(t<.067){
 const old=a.origin.hands[1]
 const follow=rotation(theta-(a.start||0))
 const withMotion={...old,p:old.p.clone().sub(c.anchor).applyQuaternion(follow).add(c.anchor)}
 if(old.q)withMotion.q=follow.clone().multiply(old.q)
 const right=grasp(c,1,theta,.067-t,withMotion,a.sway||0)
 d.hands[1]=blendArm(withMotion,right,ease(t,0,.039),1)
 }
 const f=[ease(t,0,.231),ease(t,0,.177)]
 const out=blend(a.origin,d,1,{spine:ease(t,0,.144),legs:f,arms:[1,1]})
 if(a.moving&&t<.231){
 const carry=p.clone().sub(a.origin.pelvis)
 for(let i of sides)out.feet[i].p.addScaledVector(carry,1-f[i])
 }
 return out
}
export function predict(c,point,velocity){
 const y=c.landing,t=impactTime(point,velocity,y+.828),vs=-velocity.z
 const at=t==null?-Infinity:station(point)+t*vs
 const tGrip=impactTime(point,velocity,y-.51)
 const near=tGrip==null?-Infinity:station(point)+tGrip*vs
 // A 21.6 cm leading step may land while the pelvis is still short of the lip.
 const safe=at>=c.far-.073&&vs>-.086&&at<c.exit-.46
 const back=impactTime(point,velocity,c.high+.828)
 const returnAt=back==null?Infinity:station(point)+back*vs
 if(returnAt<c.brink-.076&&returnAt>c.ledge+.86&&vs<.1)return {type:'return',at:returnAt,time:back,gap:c.brink-returnAt}
 const salvage=!safe&&vs>.1&&near>=c.far-.497&&at>c.far-1.92
 return {type:safe?'land':salvage?'rescue':'fall',at,time:t,gripTime:tGrip,near,gap:at-c.far}
}
export function free(c,a,t){
 const {pos,velocity,forecast:f,origin}=a
 const handover=f.type==='rescue',back=f.type==='return',land=f.type==='land'||back
 const level=back?c.high:c.landing,dir=back?-1:1
 const duration=handover?f.gripTime:land?f.time:1.57
 let u=clamp(t/duration)
 let p=ballistic(pos,velocity,t)
 p.x-=clearanceX*ease(t,.174,Math.max(.375,Math.min(duration*.89,.586)))
 if(!handover&&!land){
 // A missed catch does not make the slabs penetrable. Keep the trailing arm
 // and the feet on the near side as gravity carries the actor down.
 const upper=c.far-.694,lower=c.brink+.715
 p.z=lerp(p.z,-softMin(-p.z,upper,.467),ease(c.landing+2.479-p.y,0,1.323)*ease(t,0,.219))
 p.z=lerp(p.z,softMin(p.z,-lower,.467),ease(c.high+2.479-p.y,0,1.323)*ease(t,0,.219))
 }
 const s=station(p)
 const tuck=env(u,.06,.382,.546,.965)
 let steer=handover?ease(u,.44,.995):0
 if(handover){
 p.z=lerp(p.z,-c.far+.498,steer)
 p.z=lerp(p.z,-softMin(-p.z,c.far-.402,.131),ease(t,0,.269))
 p.x=lerp(p.x,a.mark.x,steer)
 }
 let d=template(p,[.147-.272*tuck-.207*u,-.24*sin(u*PI),.041*tuck],
 [.267-.563*u-.151*tuck,-.294*tuck,.047*tuck],[-.073-.278*u+.192*steer,.065*tuck,.017*tuck])
 d.hands=sides.map(i=>{
 let side=sign(i),reach=env(u,.094,.389,.487,.883)
 let move=arm(around(p,side*(.34+.23*reach),.554-.381*u+side*.15*reach,.128+side*.394*tuck),i,.177)
 if(handover){
 let top=holdPoint(a.mark,i),pre=arm(around(top,0,.217,-.091),i,.075,.107)
 let align=blendArm(pre,edgeGrip(a.mark,i),ease(u,.813+i*.062,1),i)
 // Align the palm only after the wrist can actually span the vertical gap.
 let available=ease(c.landing+.97-p.y,0,.966)
 move=blendArm(move,align,ease(u,.56,.936)*available,i)
 // A fingertip is longer than the wrist-to-palm offset. Level the hand
 // just before it enters the support plane.
 if(move.q&&u>.884&&u<1)move.pin=lerp(move.pin??1,1,ease(u,.884,.969))
 }
 return move
 })
 d.feet=sides.map(i=>{
 let side=sign(i)
 let sw=foot(around(p,side*(.168+.105*tuck),-.634+.307*tuck,i?.227+.097*tuck:-.273),i?-.184:-.975,-side*.163,0,v(.31*side,.23,-1))
 if(land){
 let landFoot=i?planted(pt(c.hook+.145,level,f.at+dir*.216),1):foot(around(p,-.158,-.589,-.356*dir),-.613)
 if(i){
 // Approach the landing spot at forward speed, then stop the sole exactly as it receives weight.
 landFoot.p.y+=max(0,p.y-level-.828)*.854
 landFoot.p.z+=dir*min(.42,max(0,duration-t)*(-velocity.z)*dir)*(1-ease(u,.76,1))
 }
 sw=blendFoot(sw,landFoot,ease(u,.562,1),i)
 }else if(handover){
 let brace=foot(around(p,side*.244,i?-.548:-.639,.102),.462,-side*.216,0,v(side*1.627,.041,-.234))
 sw=blendFoot(sw,brace,ease(u,.347,.764),i)
 }
 return sw
 })
 let early=clamp(t/(min(duration*.34,.205)))
 if(!a.missed){
 for(let i of sides){
 const f=ease(t,.029,back?(i?.259:.237):i?.233:.204)
 const carry=openGrip(c,i,a.lineAngle??a.theta+a.w*t,a.lineYaw||0,.108*ease(t,.005,.082),1-ease(t,0,.054))
 if(i&&a.origin.hands[i].tag!=='绳索'&&t<.093){
 // The trailing hand may still be open when the release arrives. Retain
 // its offset in the moving line frame, without pulling it into a second catch.
 const original=a.origin.hands[i],retain=1-ease(t,0,.093)
 const delta=original.p.clone().sub(ropeGrip(c,i,a.theta).p)
 const world=rotation(a.lineAngle??a.theta,0,a.lineYaw||0,'XYZ').multiply(rotation(-a.theta))
 carry.p.addScaledVector(delta.applyQuaternion(world),retain)
 carry.load*=original.load??0
 if(original.q)carry.q.slerp(world.clone().multiply(original.q),retain)
 carry.clav=carry.clav.map((n,k)=>lerp(n,original.clav[k],retain))
 carry.roll=lerp(carry.roll,original.roll??0,retain)
 }
 const drift=p.y-a.pos.y-(pendulum(c,a.lineAngle??a.theta,a.w).p.y-pendulum(c,a.theta,a.w).p.y)
 carry.p.y+=min(0,drift)*ease(t,0,.043)
 const lifted=blendArm(carry,d.hands[i],f,i)
 const open=env(t,.029,.112,.154,.282)
 lifted.p.x+=sign(i)*(i?.115:.179)*open
 if(f<1){
 lifted.pin=1-ease(t,.031,i?.198:.157)
 lifted.releasePose={q:a.wrists[i],u:ease(t,.016,.076),relax:ease(t,.022,i?.196:.172)}
 }
 d.hands[i]=lifted
 }
 }
 const result=blend(origin,d,1,{spine:ease(early),legs:[ease(early),ease(early)],arms:[a.missed?ease(early):1,a.missed?ease(early):1]})
 // The root is ballistic while the legs are free. Carry their relative offset
 // through the release, never interpolate a foot toward a stale world point.
 for(let foot of result.feet)foot.p.addScaledVector(p.clone().sub(origin.pelvis),1-ease(early))
 if(!a.missed&&early<1){
 // At the apex a straight chord cuts through the hip and over-folds the knee.
 // Interpolate direction on the sphere and length separately.
 for(let i of sides){
 const src=origin.feet[i].p.clone().sub(origin.pelvis)
 const dst=d.feet[i].p.clone().sub(p)
 const len=lerp(src.length(),dst.length(),ease(early))
 const aim=src.clone().normalize(),turn=rotation().setFromUnitVectors(aim,dst.normalize())
 const arc=aim.applyQuaternion(rotation().slerp(turn,ease(early))).multiplyScalar(len).add(p)
 result.feet[i].p.lerp(arc,(i?.43:.81)*ease(a.theta,.489,.831))
 }
 }
 return result
}
export function rescue(c,a,t){
 const p=a.origin.pelvis.clone()
 const q=hang(a.mark)
 const t1=ease(t,0,.21),t2=ease(t,.215,.509)
 p.lerp(q.pelvis,t1)
 // Absorb the falling velocity through the shoulders, then settle into a hang.
 const span=clamp(.79/max(1,a.vImpact),.103,.183)
 p.y=hermite(a.origin.pelvis.y,q.pelvis.y-.038,-a.vImpact,0,clamp(t/span),span)+.038*ease(t,span,.384)
 p.z+=.006*sin(PI*clamp(t/.492))**2
 const d=blend(a.origin,q,t1,{spine:ease(t,0,.329),legs:[ease(t,.041,.441),ease(t,.02,.344)],arms:[1,1]})
 d.pelvis=p;d.look[0]+=.099*t2
 return d
}
export function rollout(speed){
 const final=clamp(speed*.811,.78,3.17)
 const travel=t=>t*(speed+.5*(final-speed)*t/.35)
 return {final,travel}
}
export function landing(c,a,t){
 const {origin,speed}=a
 const dir=a.back?-1:1,level=a.back?c.high:c.landing
 const u=ease(t,0,.332),coil=env(t,0,.119,.137,.353)
 let p=origin.pelvis.clone()
 p.y-=.181*coil-.037*u+Math.min(7.8,a.vImpact)*t*(1-clamp(t/.161))**3
 const {travel}=rollout(speed)
 p.z-=dir*travel(t)
 const touch=.215
 const off=clamp(.667/max(speed,.2),.147,.218)
 const d=template(p,[-.132,-.12*coil,.044],[-.37-.499*coil,.215*coil,.034],[-.24-.255*coil,.073,0])
 d.feet[1]=planted(pt(p.x+.145,level,station(origin.pelvis)+dir*.216),1,(a.back?-.081:-.794)*ease(t,.441*off,off+.013))
 let left=planted(pt(p.x-.124,level,station(origin.pelvis)+dir*(travel(touch)+clamp(.094*speed,.149,.314))),0,-.142*ease(t,.274,.369))
 d.feet[0]=blendFoot(origin.feet[0],left,ease(t,.007,touch),0)
 d.feet[0].p.y+=.076*sin(PI*clamp(t/touch))**2
 if(t>off){
 let sw=foot(around(p,.117,-.574,-.279*dir),-.989)
 d.feet[1]=blendFoot(d.feet[1],sw,ease(t,off,off+.136),1)
 }
 d.feet[0].support=ease(t,.114,touch)
 d.hands=sides.map(i=>arm(around(p,sign(i)*(.273+.139*coil),.164-.078*coil,i?.201+.307*coil:.126-.361*coil),i,.56))
 d.adapt=true
 return clear(blend(origin,d,1,{spine:ease(t,0,.103),legs:[1,1],arms:[ease(t,0,.171),ease(t,0,.174)]}),level)
}
