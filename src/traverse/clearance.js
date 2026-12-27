// Approximate the outer sole in the current ankle / toe frames. Validate against the actual skinned mesh separately.
import {v,rotation,softMin} from '../core/math.js'
const heel=[[0,-.085,.0786],[-.026,-.084,.0786],[.026,-.084,.0786],[0,-.096,.073],[0,-.022,.073],[.063,-.096,.005],[-.063,-.096,.005],[.058,-.096,-.124],[-.058,-.096,-.124],[0,-.096,-.123]]
const tip=[[0,-.038,-.086],[-.052,-.015,-.07],[.052,-.015,-.07],[-.036,-.009,-.091],[.036,-.009,-.091],[0,-.012,-.092],[.033,-.038,-.065],[-.033,-.038,-.065],[0,.037,-.082]]
export function extremes(f){
 let low=10,front=0
 const sample=p=>{p.applyQuaternion(f.q);low=Math.min(low,p.y);front=Math.max(front,-p.z)}
 for(let a of heel)sample(v(...a))
 const q=rotation(f.toe||0)
 for(let a of tip)sample(v(...a).applyQuaternion(q).add(v(0,-.058,-.123)))
 return {low,front}
}
export function clear(d,floor=null,wall=null){
 d.feet=d.feet.map(f=>{
 if(f.tag)return f
 const {low,front}=extremes(f)
 const p=f.p.clone()
 if(floor!=null)p.y=-softMin(-p.y,low-floor,.003)
 if(wall!=null)p.z=-softMin(-p.z,wall-front,.004)
 return {...f,p}
 })
 return d
}
