import {athlete} from './athlete.js'
import {Traverse} from '../src/traverse/sim.js'
import {skinCloud} from './skins.js'
import {v} from '../src/core/math.js'
import {sleeve,thickness,tailStart} from '../src/traverse/rope.js'
const [model='拟合/手部/指节一.glb',ticks='411,840',side='L']=process.argv.slice(2)
let r=await athlete(model),s=new Traverse(r)
const chunks={}
r.display.traverse(o=>{if(!o.isSkinnedMesh||!new RegExp('^(Glove|Grip[0-3]|Thumb)'+side).test(o.name))return
 chunks[o.name]=skinCloud(r,x=>x===o)})
for(let t of ticks.split(',').map(Number)){
 for(;s.tick<t;)s.step()
 const isRope=t>680,g=s.c.geometry[t<260?1:2],dir=s.theta,si=Math.sin(dir),co=Math.cos(dir),probe=s.c.anchor
 let out={}
 for(let [k,cloud] of Object.entries(chunks)){
 let a=cloud.points(),min=1e3,b=0,which=''
 for(let j=0;j<a.length;j+=3){
 let d=a[j+1]-g.h,label='墙'
 if(isRope){
 let y=a[j+1]-probe.y,z=a[j+2]-probe.z,x=a[j]-probe.x,u=-y*co-z*si-s.c.rope,rad=Math.hypot(x,z*co-y*si)
 d=Math.max(rad-thickness,u-tailStart);label='线'
 for(let [p,r,h,id] of sleeve){let value=Math.max(rad-r,Math.abs(u-p)-h*.5);if(value<d){d=value;label=id}}
 }else if(-a[j+2]<g.a)continue
 if(d<min){min=d;b=j;which=label}
 }
 if(min<.025){
 let p=r.j('hand.'+side).worldToLocal(v().fromArray(a,b))
 out[k]=[(min*1000).toFixed(2),which,p.toArray().map(n=>Math.round(n*1000)).join('/')]
 }
 }
 console.log(t,JSON.stringify(out))
}
