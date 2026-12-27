// 无外部动作数据。时间基准与姿态曲线来自本地 fit-sprint.py 的群体先验拟合。
import {fingers,distributeTwist} from './core/fingers.js'
import first from '../拟合/短跑一/curve.json' with {type:'json'}
import second from '../拟合/短跑二/curve.json' with {type:'json'}
import third from '../拟合/短跑三/curve.json' with {type:'json'}
import {rotation as q,lerp,clamp,smooth,ease,v,PI,tau} from './core/math.js'
const {sin,cos,acos,atan2,hypot,min,max}=Math
function fourier(coeff,p){
 const order=(coeff.length-1)/2
 let value=coeff[0]
 for(let i=1;i<=order;i++)value+=coeff[i]*cos(tau*p*i)+coeff[order+i]*sin(tau*p*i)
 return value
}
export function cycles(model,t){
 const {params}=model
 const period=2/params.steps,phase=t/period%1
 return {period,phase,d:params.contact/period,D:params.speed*period}
}
export function athleteSprint(r,t,version,rate=1){
 const model=version===9?first:version===10?second:third
 const {params,front,coefficients:[H,T,K,F]}=model
 const {phase,period,d,D}=cycles(model,t*rate)
 const {j,root,a,b}=r,w=tau*phase,support=[],pivots={}
 const hipYaw=-.155*cos(w+.29),height=fourier(H,phase*2)
 const hip=q(0,hipYaw,0),lean=-.184-.029*cos(2*w-1.17)
 const chest=q(lean,.128*cos(w+.01),.043*sin(w-.42))
 const aim=q(-.062-.012*cos(2*w-1.63),.016*cos(w+.5),.007*sin(w))
 const neck=chest.clone().slerp(aim,.59)
 root.position.set(0,height,0);root.quaternion.copy(hip)
 j('spine').quaternion.copy(hip).invert().multiply(chest)
 j('neck').quaternion.copy(chest).invert().multiply(neck)
 j('head').quaternion.copy(neck).invert().multiply(aim)
 let reach=0
 for(let i=0;i<2;i++){
 const s=i?'R':'L',sg=i?1:-1,get=k=>j(k+'.'+s)
 const p=(phase+i*.5)%1,u=p*tau
 let thigh=fourier(T,p),bend=fourier(K,p),pitch=fourier(F,p)
 const stance=p<=d
 const before=(p-1)*period,after=(p-d)*period
 const outside=stance?0:min(-before,after)
 let toe=-pitch*(1-ease(outside,0,.061))
 if(stance){support.push(s);pivots[s]=[0,-.038,-.065]}
 const h=get('hip').position.clone().applyQuaternion(hip)
 let forward=a*sin(thigh)+b*sin(thigh-bend),down=a*cos(thigh)+b*cos(thigh-bend)
 let side=0
 if(version>=12){
 // 脚掌印固定于世界。收回阶段保留运动员自然摆轨，踝角决定跖骨旋转。
 const near=1-ease(outside,0,.023),at=p>.5?p-1:p
 const clearance=outside*outside/(outside+.007)*(at<0?2.24:1.79)
 const targetX=front-at*D+.123-.058*sin(pitch)-.123*cos(pitch)+h.z
 const targetY=.038+.058*cos(pitch)-.123*sin(pitch)+clearance
 forward=lerp(forward,targetX,near)
 down=lerp(down,height-targetY,near)
 side=lerp(sg*.024*sin(tau*p),sg*.061-h.x,1-ease(outside,0,.093))
 }
 const len=hypot(forward,down,side)
 reach=max(reach,len-a-b)
 bend=acos(clamp((len*len-a*a-b*b)/(2*a*b),-.99999,.99999))
 thigh=atan2(forward,hypot(down,side))+atan2(b*sin(bend),a+b*cos(bend))
 const leg=q(thigh,0,atan2(side,down),'ZXY')
 get('hip').quaternion.copy(hip).invert().multiply(leg)
 get('knee').rotation.set(-bend,0,0)
 get('ankle').quaternion.copy(leg).multiply(get('knee').quaternion).invert().multiply(q(pitch))
 get('toe').rotation.set(toe,0,0)
 const drive=cos(u-1.68),swing=-.337+1.031*drive+.063*sin(2*u-.35)
 const shoulder=q(swing,-sg*(.036+.148*max(drive,0)),sg*(.185+.062*sin(u+.32)))
 const collar=q(.051*drive,sg*.102*drive,.059*sg*cos(u-2.08))
 get('clavicle').quaternion.copy(collar)
 get('shoulder').quaternion.copy(chest).multiply(collar).invert().multiply(shoulder)
 get('elbow').rotation.set(1.553+.326*cos(u-2.11)+.125*sin(2*u+.72),0,0)
 get('hand').rotation.set(-.145+.091*sin(u-.7),sg*.066,-sg*.069)
 if(r.hasRoll)distributeTwist(get)
 if(r.articulated)fingers(get,sg,.533+.039*drive)
 else{
 for(let n=0;n<4;n++)get('finger'+n).rotation.set(.126,-sg*.041,-sg*(.798+.07*n+.06*drive))
 get('thumb').rotation.set(.259,0,-sg*.33)
 }
 }
 root.updateWorldMatrix(true,true)
 return {phase,steps:params.steps*rate,distance:params.speed*t*rate,support,pivots,reach,jet:0,u:t-.6,stop:0}
}
