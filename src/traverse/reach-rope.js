// The free rope keeps its own phase between attempts. Advance a copy of the same
// two fixed-step integrators. No translation of the rope at the instant of capture.
import {DT,integrate,pendulum} from './course.js'
import {v,ease,clamp} from '../core/math.js'
import {ropePoint} from './rope.js'
export function followLine(s){
 const c=s.c
 let angle=s.theta,w=s.omega,sway=s.yawRope,yawSpeed=s.kickRope
 let best=null
 for(let n=1;n<=770;n++){
 if(n>=88&&angle>=-.132&&angle<=.205){
 const offset=ropePoint(c,angle,1.04,sway).sub(ropePoint(c,angle,1.04))
 const end=pendulum(c,angle,0).p.add(offset)
 // Trade off time at the edge, ballistic speed and the available length of the arm swing.
 for(let steps=88;steps<=Math.min(106,n);steps++){
 const speed=(-end.z-c.brink+.454)/(steps*DT-.168)
 if(speed<4.16||speed>6.14)continue
 const wait=n-steps
 const cost=wait+1.75*(speed-4.91)**2+.045*(steps-94)**2+74*(angle-.042)**2
 if(!best||cost<best.cost)best={request:s.tick,at:s.tick+wait,steps,end,angle,w,sway,yawSpeed,cost}
 }
 }
 if(best&&n-106>best.cost)return best
 ;[angle,w]=integrate(angle,w,c.rope,{drag:.32})
 ;[sway,yawSpeed]=integrate(sway,yawSpeed,c.rope,{drag:1.76})
 }
 return best
}
export function anticipate(d,s,plan){
 const p=ropePoint(s.c,s.theta,0,s.yawRope).sub(d.pelvis)
 const now=plan.stop??s.tick
 const since=(now-plan.request)*DT,left=(plan.at-now)*DT
 const decay=plan.stop?1-ease((s.tick-plan.stop)*DT,0,.194):1
 const track=decay*ease(since,0,.124),drop=track*(.47+.53*(1-ease(left,0,.314)))
 const lower=.097*drop
 d.pelvis.y-=lower;d.chest[0]-=.226*drop
 d.look[0]+=(Math.atan2(p.y-.65,Math.hypot(p.x,p.z))-d.look[0])*track*.69
 d.look[1]-=Math.atan2(p.x,-p.z)*track*.69
 d.hands=d.hands.map((h,i)=>({...h,p:h.p.clone().add(v((i?1:-1)*.054*drop,-lower,.173*drop))}))
 return d
}
export function catchSpeed(c,jump,angle){
 const r=c.rope+1.04
 const down=jump.velocity.y-9.81*jump.t,forward=-jump.velocity.z
 const y=r*Math.sin(angle)-.26*Math.cos(angle)
 const z=r*Math.cos(angle)+.26*Math.sin(angle)
 return (y*down+z*forward)/(y*y+z*z)
}
