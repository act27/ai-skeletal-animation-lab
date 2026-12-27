// 可选的表演层。只读动作意图、凝视点、世界时间。不向命中判定、根运动或接触 IK 写入反馈。
import {v,PI,lerp,damp,ease,env,clamp,rad,rotation} from './math.js'
import {ropePoint} from '../traverse/rope.js'
const {sin,cos,exp,atan2,abs,min,max,hypot}=Math
const pulses=[2.76,3.33,2.47,4.36,3.05,3.84,2.38,4.52]
const smoothCap=(a,b)=>b*Math.tanh(a/b)
const zero={effort:0,focus:.13,pain:0,smile:0,energy:0}
function state(index){
 return {...zero,prev:-1,nextBlink:index?.917:1.323,lastBlink:-5,index:index?3:0,yaw:0,pitch:0,hold:0,breath:index?1.5:0,heat:0,eyes:[[0,0],[0,0]]}
}
function targets(scene){
 const output={}
 scene.traverse(o=>{
 if(o.morphTargetDictionary)for(let [name,k] of Object.entries(o.morphTargetDictionary)){
 const slots=output[name]??=[]
 slots.push([o.morphTargetInfluences,k])
 }
 })
 return output
}
function reset(r,index){
 if(!r.hasEyes)return
 const channels=r.act?.channels||targets(r.display)
 for(let slots of Object.values(channels))for(let [a,k] of slots)a[k]=0
 r.act={...state(index),channels,offset:v(),goal:null}
 for(let side of ['L','R'])r.j('eye.'+side).quaternion.identity()
}
export function resetActing(r,index=0){reset(r,index)}
export function express(r,weights){
 if(!r.act)return
 for(let [n,slots] of Object.entries(r.act.channels))for(let [a,k] of slots)a[k]=clamp(weights[n]||0)
 r.act.weights=weights
}
// Several quick catch-up saccades are preferable to sliding pupils for a long time.
// The authored head gesture is the starting pose each tick. Eyes use the updated head frame.
export function act(r,now,{at,focus=.12,effort=0,pain=0,energy=0,smile=0,protect=0,contact=false,blink=0}={}){
 if(!r.hasEyes)return
 if(!r.act||now<r.act.prev)reset(r,0)
 const a=r.act
 if(now===a.prev)return a
 const dt=a.prev<0?0:min(.04,now-a.prev)
 a.prev=now
 for(let [key,val,up,down] of [
 ['pain',pain,55,12],['effort',effort,24,7.3],['focus',focus,14,6.4],['smile',smile,6.1,4.3],['heat',energy,1.27,.47]]){
 a[key]=damp(a[key],clamp(val),val>a[key]?up:down,dt)
 }
 if(now>=a.nextBlink&&((protect<.36&&!contact&&a.pain<.12)||now-a.nextBlink>.89)){
 a.lastBlink=now;a.nextBlink=now+pulses[a.index++%pulses.length]
 }
 // Asymmetric timing: a fast close, covered interval, then slower release.
 const blinkAge=now-a.lastBlink
 const close=max(blink,env(blinkAge,0,.056,.081,.192))
 a.breath+=dt*2*PI*(.232+.352*a.heat)
 const breathe=.5-.5*cos(a.breath+.143*sin(a.breath*2))
 const head=r.j('head')
 head.updateWorldMatrix(true,false)
 a.goal=at
 const solve=()=>{
  const p=at?head.worldToLocal(at.clone()):v(0,.035,-3)
  const dx=p.x,dy=p.y-.045,dz=max(.085,-p.z-.081)
  return [atan2(dy,hypot(dx,dz)),atan2(-dx,dz),max(.42,p.length())]
 }
 // 当凝视偏差持续存在时，头部补足一部分。约束转速，防止打断时补偿方向瞬间翻转。
 const [wantPitch,wantYaw]=solve(),maxTurn=dt*2.17
 const follow=(x,want)=>x+clamp((want-x)*(1-exp(-dt*12.1)),-maxTurn,maxTurn)
 const scale=1-.68*a.pain
 a.yaw=follow(a.yaw,scale*smoothCap(.83*wantYaw,.44))
 a.pitch=follow(a.pitch,scale*smoothCap(.86*wantPitch,wantPitch>0?.235:.343))
 head.quaternion.multiply(rotation(a.pitch,a.yaw))
 head.updateWorldMatrix(false,true)
 const [rawPitch,rawYaw,distance]=solve()
 const drift=.006*(1-a.focus)*(sin(now*2.13)+sin(now*.622+.11))
 const yaw=smoothCap(rawYaw,.283)+drift
 const pitch=smoothCap(rawPitch,rawPitch>0?.133:.191)
 const maxStep=dt*5.8
 for(let i of [0,1]){
 const eye=r.j(i?'eye.R':'eye.L')
 const vergence=(i?1:-1)*min(.033,.031/distance)
 const move=(old,x)=>old+clamp((x-old)*(1-exp(-dt*47)),-maxStep,maxStep)
 const [x,y]=a.eyes[i]
 const q=a.eyes[i]=[move(x,pitch),move(y,yaw+vergence)]
 eye.rotation.set(q[0],q[1],0,'YXZ')
 eye.updateWorldMatrix(false,false)
 }
 const focusWeight=.94*a.focus*(1-.87*a.pain)
 const effortWeight=clamp(.88*a.effort+.214*a.heat*(1-breathe))*(1-a.pain)
 const smileWeight=a.smile*(1-a.pain)*(1-effortWeight)
 const byShape=.21*focusWeight+.1*effortWeight+.914*a.pain+.15*smileWeight
 const lid=clamp(max(close,byShape))
 const gaze=a.eyes[0][0]
 const weight={
 Inhale:breathe*(.37+.62*a.heat)*(1-a.effort*.65),
 Blink:clamp(lid-byShape),Pain:a.pain,Focus:focusWeight,Smile:smileWeight,Exert:effortWeight,
 EyesDown:clamp(-gaze/.192)*(1-lid),EyesUp:clamp(gaze/.133)*(1-lid)
 }
 express(r,weight)
 a.lid=lid;a.raw=[rawPitch,rawYaw];a.contact=contact
 return a
}
export function inDuel(f,opponent,t,moves){
 const r=f.r
 if(!r.hasEyes)return
 const a=f.action,age=a?t-a.at:0,m=a?moves[a.id]:null
 const b=f.reaction,u=b?t-b.at:0
 const contact=m&&m.damage>0
 const effort=contact?env(age,m.hit*.31,m.hit-.038,m.hit+.02,m.hit+.287)*(m.kind==='light'?.59:1):a?.id==='slip'?.16:0
 const danger=opponent.action&&moves[opponent.action.id]?.damage>0
 const pain=b?env(u,0,.049,.068,.317)*(b.blocked?.206:min(1,.54+b.scale*.493)):0
 const protect=contact?env(age,0,.055,m.hit+.021,m.hit+.194):0
 const at=opponent.hitPoints.head.clone()
 const dist=f.hitPoints.head.distanceTo(at)
 const above=at.y-f.hitPoints.head.y
 at.lerp(opponent.hitPoints.neck,.18+.48*ease(dist,.79,.39)*ease(above,-.06,.151))
 if(above>.13)at.lerp(opponent.hitPoints.lower,.45*ease(above,.13,.41))
 if(a?.id==='burst'){
 const k=env(age,.221,.484,.68,1.051)
 at.lerp(r.actor.localToWorld(v(.084,.05,-1.145)),k)
 }else if(a?.id==='rise')at.y+=.13*env(age,.11,.337,.42,.68)
 const focus=contact?.88:danger?.801:.384
 act(r,t,{at,energy:contact?.96:f.vel?.length()*.14||0,focus,pain,effort,protect,contact:protect>.63,
 blink:b&&b.blocked?.53*env(u,0,.054,.063,.145):0})
}
export function inCourse(a){
 const r=a.r
 if(!r.hasEyes)return
 const {c,id,time,age:t,x,s}=a
 let at=v(x,a.level+1.47,-s-4.55),energy=.48,effort=0,focus=.36,smile=0,protect=0
 if(id==='run'){
 energy=clamp(a.speed/5.8)
 const b=a.focus
 if(b&&s<c.ledge-.29){
  const low=b.type==='vault'
  const entry=low?c.lip:c.ledge
  const h=low?c.low:c.high
  at.lerp(v(x,h+.162,-entry-.35),ease(s,entry-4.3,entry-2.4));focus=.74
 }
 if(s>c.brink-5.4&&s<c.brink)at.lerp(ropePoint(c,a.theta,0,a.yawRope),ease(s,c.brink-5.4,c.brink-3.1))
 }else if(id==='vault'){
 at.set(x,1.09,-c.ledge);energy=.93;focus=.86;effort=.534*env(t,.024,.29,.477,.79)
 }else if(['reach','climb','hang','rescue'].includes(id)){
 const rescued=a.state.mark?.id==='finish'||id==='rescue'
 const edge=rescued?c.far:c.ledge,h=rescued?c.landing:c.high
 at.set(x,h+.09,-edge-.355)
 if(id==='climb'){
  // 看手边的台沿、支撑膝落点，随后抬眼找下一段路线。
  at.lerp(v(x,h+.21,-edge-1.39),ease(t,.223,.588))
  at.lerp(v(x,h+1.27,-edge-4.16),ease(t,.682,1.23))
 }
 focus=.81;energy=.94;effort=id==='hang'?.31:.24+.53*env(t,0,.247,.51,.89);protect=.86
 }else if(id==='leap'||id==='swing'){
 const k=id==='swing'?1:ease(t,a.state.jump.t+a.state.jump.wind-.182,a.state.jump.t+a.state.jump.wind-.039)
 at=ropePoint(c,a.theta,.043,a.yawRope).lerp(v(c.hook,c.landing+.49,-c.far-1.04),k)
 focus=.91;energy=.96;effort=id==='swing'?.52:.37;protect=1-k
 }else if(['free','landing','drop'].includes(id)){
 const back=a.state.back||a.state.forecast?.type==='return'
 const height=id==='drop'?0:back?c.high:c.landing
 const groundTarget=back?s+2.18:id==='drop'?s+1.02:c.far+1.55
 // 身体到达后把目标移向跑出区域，避免回望已经经过的落脚点。
 const exit=back?.45:ease(s,c.far-1.62,c.far+.89)
 at.set(x,height+.22,-groundTarget).lerp(v(x,height+1.13,-s-3.49),exit)
 focus=.82;energy=.97
 effort=id==='landing'?.84*env(t,0,.079,.142,.407):.183
 protect=id==='landing'?.46:.8
 }else if(id==='finish'){
 at.set(x-2.2,1.59+c.landing,-s-4.34);smile=.45*env(t,.24,.744,1.36,2.81);focus=.12;energy=0
 }
 act(r,time,{at,energy,effort,focus,smile,protect})
}
