import fs from 'node:fs'
import {course,pendulum,integrate,lanes,G,DT} from '../src/traverse/course.js'
import {Traverse} from '../src/traverse/sim.js'
import {athlete} from './athlete.js'
import {v} from '../src/core/math.js'
import {glove,shoe} from './skins.js'
const tag=process.argv[2]||'初测',r=await athlete(),limbs=[shoe(r,0),shoe(r,1),glove(r,0),glove(r,1)]
const out=[]
for(let lane of Object.keys(lanes)){
 const c=course(lane),radius=c.rope+1.04
 for(let dt of [1/30,1/60,DT,1/240]){
 let theta=.813,w=0,hi=0,loss=0,err=0,peak=0
 const initial=pendulum(c,theta,w).energy
 for(let n=0;n<120/dt;n++){
 let q=pendulum(c,theta,w),motion=pendulum(c,theta+w*1e-6,w).p.sub(q.p).multiplyScalar(1e6)
 err=Math.max(err,motion.distanceTo(q.velocity))
 ;[theta,w]=integrate(theta,w,radius,{drag:0,dt})
 let d=pendulum(c,theta,w).energy/initial-1
 hi=Math.max(hi,d);loss=Math.min(loss,d)
 }
 out.push({lane,dt,relativeError:Math.max(hi,-loss),rise:hi,loss,derivativeError:err})
 }
 const sim=new Traverse(r)
 for(let mode of ['无输入','一直前推','一直后拉','同向加力','反向刹停']){
 sim.reset({lane,from:'绳摆',release:9})
 let j=0
 while(sim.id!=='swing'&&j++<500)sim.step()
 let record={lane,mode,frames:0,peak:{},at:{},trace:[]},max=(key,x,n)=>{
 if(!Number.isFinite(x))throw Error(key)
 if(!(record.peak[key]>=x)){record.at[key]=n;record.peak[key]=x}
 }
 let first=null
 for(let n=0;n<2400;n++){
 let dir=mode==='无输入'?0:mode==='一直前推'?1:mode==='一直后拉'?-1:(+Math.sign(sim.omega)||1)*(mode==='同向加力'?1:-1)
 sim.keys.clear();if(dir)sim.keys.add(dir===1?'W':'S')
 sim.step()
 if(sim.id!=='swing'){record.exit=[n,sim.id];break}
 let q=pendulum(c,sim.theta,sim.omega)
 if(first==null)first=q.energy
 max('angle',Math.abs(sim.theta),n);max('gain',q.energy/first,n)
 max('speed',q.velocity.length(),n);max('fold',-Math.cos(sim.theta),n)
 max('slack',-(G*Math.cos(sim.theta)+radius*sim.omega**2),n)
 for(let contact of sim.contacts)max('handMm',contact.p.distanceTo(contact.actual)*1000,n)
 for(let leg of sim.pose.legs)max('legMm',leg.miss*1000,n)
 for(let limb of limbs)if(limb.minY()<c.high){
 let p=limb.points()
 for(let i=0;i<p.length;i+=3){
 const s=-p[i+2]
 if(s<c.brink||s>c.far)max('collisionMm',1000*Math.max(0,(s<c.brink?c.high:c.landing)-p[i+1]),n)
 }
 }
 if(n%24===0)record.trace.push([n,sim.theta,sim.omega,q.energy,sim.s,q.p.y])
 record.frames++
 }
 out.push(record)
 console.log(lane,mode,...['angle','gain','slack','handMm','legMm','collisionMm'].map(k=>+(record.peak[k]||0).toFixed(3)))
 }
}
fs.writeFileSync('实验/摆荡能量-'+tag+'.json',JSON.stringify(out,(_,x)=>typeof x==='number'?+x.toFixed(8):x,2))
