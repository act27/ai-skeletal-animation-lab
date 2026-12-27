// 绳的受力段由主摆求解。握位下方是独立的短绳，以固定步进解长度约束和身体接触。
// 位置单位米。握带每项依次为沿绳坐标、半径、轴向长度和材质。
import {v,clamp} from '../core/math.js'
import {G,DT} from './course.js'
export const thickness=.016,gripRadius=.019,tailStart=.234,tailCount=11,tailStep=.052
export const sleeve=[[-.127,.031,.104,'dark'],[.064,gripRadius,.252,'ivory'],[.211,.029,.046,'orange']]
const down=v(0,-1,0)
export function ropePoint(c,t,u=0,lateral=0){
 const k=c.rope+u,x=k*Math.sin(lateral),d=k*Math.cos(lateral)
 return c.anchor.clone().add(v(x,-d*Math.cos(t),-d*Math.sin(t)))
}
export class Tail {
 constructor(c){
 this.c=c
 this.points=Array.from({length:tailCount+1},(_,i)=>ropePoint(c,0,tailStart+i*tailStep))
 this.prev=this.points.map(p=>p.clone())
 this.maxStretch=0
 }
 update(t,yaw,r){
 const p=this.points,prev=this.prev,top=ropePoint(this.c,t,tailStart,yaw)
 const vec=v(),cur=v(),u=v()
 // Swept spheres cover the mask, the crown and the mid-torso.
 const head=r.j('head'),spine=r.j('spine')
 const collide=top.distanceToSquared(head.getWorldPosition(v()))<1.55
 const proxies=collide?[
 [head.localToWorld(v(0,.093,-.019)),.183],
 [head.localToWorld(v(0,.064,-.088)),.125],
 [spine.localToWorld(v(0,.227,0)),.215],
 [spine.localToWorld(v(-.123,.337,0)),.139],
 [spine.localToWorld(v(.123,.337,0)),.139],
 ...['L','R'].flatMap(side=>{
 const p=r.j('shoulder.'+side).getWorldPosition(v()),b=r.j('elbow.'+side).getWorldPosition(v()),w=r.j('hand.'+side).getWorldPosition(v())
 const palm=r.j('hand.'+side)
 const grip=[ [palm.localToWorld(v(0,-.063,0)),.054],[palm.localToWorld(v(0,-.103,-.002)),.055] ]
 if(r.articulated){
 for(let finger of ['finger0_end','finger2_end','finger3_end','thumb_end']){
 const tip=r.j(finger+'.'+side).localToWorld(v(0,-.009,0))
 grip.push([tip,.037])
 }
 }else grip.push([palm.localToWorld(v(0,-.123,0)),.049])
 // The windbreaker has a 95 mm dorsal bulge between the shoulder and the first upper-arm proxy.
 if(r.sleeveProxy){const [x,y,z,radius]=r.sleeveProxy;grip.push([r.j('shoulder.'+side).localToWorld(v(side==='L'?-x:x,y,z)),radius])}
 return [...grip,[w,.072],[p,.091],[p.clone().lerp(b,.32),.087],[p.clone().lerp(b,.66),.079],[b,.071],[b.clone().lerp(w,.33),.073],[b.clone().lerp(w,.66),.066]]
 }),
 [spine.localToWorld(v(0,.085,.006)),.164]
 ].filter(([q])=>q.distanceToSquared(top)<.72):[]
 // Two substeps avoid kinks at the end cap even on a fast change of speed.
 const base=p[0].clone(),h=DT*.5
 for(let sub=1;sub<=2;sub++){
 p[0].lerpVectors(base,top,sub*.5)
 for(let i=1;i<=tailCount;i++){
 cur.copy(p[i]);vec.subVectors(cur,prev[i]).multiplyScalar(.995)
 p[i].add(vec);p[i].y-=G*h*h
 prev[i].copy(cur)
 }
 for(let pass=0;pass<(collide?(r.sleeveProxy?39:31):10);pass++){
 for(let j=1;j<=tailCount;j++){
 const i=pass%2?tailCount+1-j:j
 vec.subVectors(p[i],p[i-1])
 let d=vec.length()
 if(d<1e-7)vec.copy(down)
 else vec.multiplyScalar(1/d)
 const share=i===1?0:i===tailCount?.68:.5
 p[i].addScaledVector(vec,(tailStep-d)*(1-share))
 if(share)p[i-1].addScaledVector(vec,(d-tailStep)*share)
 }
 for(let [a,b] of proxies)for(let i=1;i<=tailCount;i++){
 const d2=u.subVectors(p[i],a).lengthSq()
 const radius=b+(i>=tailCount-1?.032:.019)
 if(d2<radius*radius)p[i].addScaledVector(u,radius/Math.sqrt(Math.max(d2,1e-12))-1)
 }
 }
 }
 this.maxStretch=0
 for(let i=1;i<=tailCount;i++)this.maxStretch=Math.max(this.maxStretch,Math.abs(p[i].distanceTo(p[i-1])-tailStep))
 }
}
