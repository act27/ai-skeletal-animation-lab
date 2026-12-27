// 两段定长 IK。参考 Daniel Holden, Inverse Kinematics and Foot Locking。
// 支撑约束先离线调骨盆，再把原来的屈膝平面运输到新方向。保留踝骨原世界朝向。
import {Vector3,Quaternion} from 'three'
const V=()=>new Vector3(),Q=()=>new Quaternion()
const at=b=>b.getWorldPosition(V()),orientation=b=>b.getWorldQuaternion(Q())
export function orient(b,q){b.quaternion.copy(orientation(b.parent).invert()).multiply(q)}
export function place(b,p){b.position.copy(b.parent.worldToLocal(p.clone()))}
export function fixedLeg(a,h,b,target){
 const A=at(a),K=at(h),F=at(b),ankleQ=orientation(b),kneeQ=orientation(h),hipQ=orientation(a)
 const u=K.clone().sub(A),v=F.clone().sub(K),l=u.length(),m=v.length()
 const prev=F.clone().sub(A).normalize(),axis=target.clone().sub(A)
 const D=Math.min(l+m-.00002,Math.max(Math.abs(l-m)+.0001,axis.length()))
 axis.normalize()
 const pole=u.clone().addScaledVector(prev,-u.dot(prev))
 if(pole.lengthSq()<1e-10){
  pole.set(0,0,1).applyQuaternion(hipQ)
  pole.addScaledVector(prev,-pole.dot(prev))
 }
 pole.normalize().applyQuaternion(Q().setFromUnitVectors(prev,axis))
 const d=(l*l+D*D-m*m)/(2*D)
 const knee=axis.clone().multiplyScalar(d).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-d*d)))
 const below=axis.clone().multiplyScalar(D).sub(knee)
 orient(a,Q().setFromUnitVectors(u.normalize(),knee.normalize()).multiply(hipQ))
 orient(h,Q().setFromUnitVectors(v.normalize(),below.normalize()).multiply(kneeQ))
 orient(b,ankleQ)
 return at(b).distanceTo(target)
}
export function solveContact(joints,up,offsets){
 const old=[at(joints.foot_l),at(joints.foot_r)]
 const root=joints.pelvis
 const dest=at(root);dest.y+=up;place(root,dest)
 let error=0
 for(let [i,s]of ['_l','_r'].entries()){
  const t=old[i].add(V().fromArray(offsets[i]))
  error=Math.max(error,fixedLeg(joints['thigh'+s],joints['calf'+s],joints['foot'+s],t))
 }
 return error
}
