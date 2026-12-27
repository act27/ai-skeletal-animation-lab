import * as T from 'three'
import {Q,v,rotation,clamp,lerp,softMin,rad} from './math.js'
import {fingers,distributeTwist} from './fingers.js'
import {rig} from '../motion.js'
export const sides=['L','R']
export const qInv=q=>q.clone().invert()
const worldRot=(bone,parent,q)=>bone.quaternion.copy(parent).invert().multiply(q)
const pos=(p,q,b)=>b.position.clone().applyQuaternion(q).add(p)
const mul=(q,r)=>q.clone().multiply(r)
function hinge({origin,target,pole,a,b,sign,limit,straight=.994,soft=0}){
 const aim=target.clone().sub(origin)
 let d=aim.length()
 if(d<.00001)aim.set(0,-1,0)
 aim.normalize()
 const max=(a+b)*straight, min=Math.sqrt(a*a+b*b+2*a*b*Math.cos(limit))
 const l=soft>0?-softMin(-softMin(d,max,soft),-min,soft):clamp(d,min,max)
 // A pole is a direction in character space, independent of body translation.
 let bend=pole.clone().addScaledVector(aim,-pole.dot(aim))
 if(bend.lengthSq()<1e-7){bend.set(.8,-.34,.54);bend.addScaledVector(aim,-aim.dot(bend))}
 bend.normalize()
 const along=(l*l+a*a-b*b)/(2*l)
 const u=aim.clone().multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along))).normalize()
 const x=bend.clone().cross(aim).normalize().multiplyScalar(sign)
 const y=u.clone().negate()
 const z=x.clone().cross(y).normalize()
 const frame=new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
 const flex=sign*Math.acos(clamp((l*l-a*a-b*b)/(2*a*b),-1,1))
 return {frame,flex,miss:Math.abs(d-l),saturation:Math.max(0,d-max,min-d),middle:origin.clone().addScaledVector(u,a),end:origin.clone().addScaledVector(aim,l),length:d}
}
export function footTarget(ground,{pitch=0,yaw=0,roll=0,ankle=.096}={}){
 const q=rotation(pitch,yaw,roll)
 // The forefoot stays flat about its anatomical joint at 3.8 cm, 12.3 cm ahead of the ankle.
 const arch=.038,hinge=.123
 const local=v(0,-ankle+arch,-hinge)
 const goal=ground.clone().add(v(0,arch,-hinge).applyQuaternion(rotation(0,yaw))).sub(local.clone().applyQuaternion(q))
 return {p:goal,q,toe:-pitch}
}
export function placeBody(r,d){
 const {j,root}=r
 const pelvis=d.pelvis.clone(), qHip=rotation(...d.hip),qChest=rotation(...d.chest)
 const legs=[],arms=[],limit=d.maxKnee??(148*rad)
 // Permit vertical compression only. An overlong step remains visible in miss.
 let floor=pelvis.y
 for(const [i,s] of sides.entries()){
 const f=d.feet[i],offset=j('hip.'+s).position.clone().applyQuaternion(qHip)
 if((f.fixed!==false||f.support>0)&&d.adapt!==false){
 let len=(r.a+r.b)*.989,dx=pelvis.x+offset.x-f.p.x,dz=pelvis.z+offset.z-f.p.z
 const ceiling=f.p.y-offset.y+Math.sqrt(Math.max(.01,len*len-dx*dx-dz*dz))
 floor=softMin(floor,ceiling+(1-(f.support??1))*.238,.029)
 }
 }
 pelvis.y=Math.max(pelvis.y-(d.drop??.154),floor)
 root.position.copy(pelvis)
 root.quaternion.copy(qHip)
 const spine=j('spine'),spineP=pos(pelvis,qHip,spine)
 worldRot(spine,qHip,qChest)
 const look=rotation(...d.look),neckQ=qChest.clone().slerp(look,.54)
 const neck=j('neck'),head=j('head'),neckP=pos(spineP,qChest,neck)
 worldRot(neck,qChest,neckQ);worldRot(head,neckQ,look)
 for(let i=0;i<2;i++){
 const s=sides[i],sg=i?1:-1,g=k=>j(k+'.'+s)
 const foot=d.feet[i],hip=g('hip'),knee=g('knee')
 let origin=pos(pelvis,qHip,hip)
 const l=hinge({origin,target:foot.p,pole:foot.pole||v(sg*.23,.015,-1),a:r.a,b:r.b,sign:-1,limit,straight:.993})
 worldRot(hip,qHip,l.frame)
 knee.rotation.set(l.flex,0,0)
 worldRot(g('ankle'),mul(l.frame,knee.quaternion),foot.q||new Q())
 g('toe').rotation.set(foot.toe||0,0,0)
 legs.push(l)
 const h=d.hands[i],collar=g('clavicle'),upper=g('shoulder'),lower=g('elbow')
 let clavQ=rotation(...(h.clav||[0,0,0]))
 collar.quaternion.copy(clavQ)
 let qc=mul(qChest,clavQ)
 let top=pos(pos(spineP,qChest,collar),qc,upper)
 const grip=h.grip??.104
 if(h.flat&&r.hasRoll){
 h.p.y-=h.flat*.02653
 if(h.press)h.q=h.q.clone().multiply(rotation(0,0,-sg*h.press*.11))
 }
 // Parallel transport from the lateral axis, keeping the elbow out of the torso when the arm swings backwards.
 const dir=h.p.clone().sub(top).normalize()
 if(h.route){
  h.intent=h.p.clone()
  const delta=h.p.clone().sub(top)
  const [radius,k,width]=h.corridor||[.188,4.4,.34]
  const limit=radius-k*(delta.y**2+delta.z**2)
  const x=-softMin(-sg*delta.x,-limit,width)
  h.p.x=lerp(h.p.x,top.x+sg*x,+h.route)
  dir.copy(h.p).sub(top).normalize()
 }
 // If the hand has a prescribed orientation, solve at the wrist then restore the palm contact.
 const pin=h.q?(h.pin??1):0
 const palm=pin>0?v(0,-grip*pin,0).applyQuaternion(h.q):null
 const wrist=palm?h.p.clone().sub(palm):h.p
 if(palm)dir.copy(wrist).sub(top).normalize()
 let pole=h.pole||v(0,-1,h.elbow??.55).applyQuaternion(new Q().setFromUnitVectors(v(sg,0,0),dir))
 if(h.roll)pole.applyAxisAngle(dir,h.roll)
 const a=hinge({origin:top,target:wrist,pole,a:lower.position.length(),b:g('hand').position.length()+grip*(1-pin),sign:1,limit:149*rad,straight:.995,soft:h.soft??.053})
 if(palm)a.end.add(palm)
 worldRot(upper,qc,a.frame)
 lower.rotation.set(a.flex,0,0)
 if(h.q){
 const wrist=g('hand').quaternion
 const q=mul(a.frame,lower.quaternion).invert().multiply(h.q)
 if(pin>=1)wrist.copy(q)
 else{
 // Near 180°, repeatedly choosing the shortest arc can swap branches every frame.
 const half=Math.acos(clamp(q.w,-1,1)),axis=v(q.x,q.y,q.z).normalize()
 const one=new Q().setFromAxisAngle(axis,2*half*pin),two=new Q().setFromAxisAngle(axis,2*(half-Math.PI)*pin)
 wrist.copy(one.angleTo(wrist)<=two.angleTo(wrist)?one:two)
 }
 }
 else g('hand').rotation.set(...(h.wrist||[0,0,0]))
 if(h.releasePose){
 const {q,u,relax}=h.releasePose
 g('hand').quaternion.slerp(q.clone().slerp(new Q(),relax),u)
 }
 if(r.hasRoll)distributeTwist(g)
 if(r.articulated)fingers(g,sg,h.curl,h.load,h.form,r.hasRoll?h.flat:0,h.press,h.openGrip)
 else{
 for(let n=0;n<4;n++)g('finger'+n).rotation.set(.15*(h.curl??1),0,-sg*(h.curl??1)*1.2)
 g('thumb').rotation.set(.28*(h.curl??1),0,-sg*.23)
 }
 arms.push(a)
 }
 root.updateWorldMatrix(true,true)
 return {pelvis,spine:spineP,head:pos(neckP,neckQ,head),chest:qChest,legs,arms,drop:d.pelvis.y-pelvis.y}
}
export async function athlete(name='NovaGrip'){
 const res=await fetch('/assets/'+name+'.glb')
 if(!res.ok)throw Error(name+' 模型加载失败 '+res.status)
 const r=await rig('Nova',await res.arrayBuffer())
 const actor=new T.Group();actor.add(r.display)
 r.actor=actor
 return r
}
export function tint(r,colors){
 const seen=new Set()
 r.display.traverse(o=>{
 if(!o.isMesh||seen.has(o.material))return
 seen.add(o.material)
 const c=colors[o.material.name]
 if(c!==undefined)o.material.color.set(c)
 })
}
export function handAt(r,i,h=.104){return r.j('hand.'+sides[i]).localToWorld(v(0,-h,0))}
export function soleAt(r,i,z=-.132){
 return z<=-.123?r.j('toe.'+sides[i]).localToWorld(v(0,-.038,z+.123)):r.j('ankle.'+sides[i]).localToWorld(v(0,-r.h,z))
}
export function localPoint(r,p){return r.actor?r.actor.localToWorld(p.clone()):p.clone()}
export function measure(r){
 const out={}
 for(let name of ['root','head','spine','neck',...['hip','knee','ankle','toe','shoulder','elbow','hand'].flatMap(k=>sides.map(s=>k+'.'+s))])out[name]=r.j(name).getWorldPosition(v())
 return out
}
