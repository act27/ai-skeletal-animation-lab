import {sleeve,tailStart,tailCount,thickness} from '../src/traverse/rope.js'
const {min,max}=Math
const rings=sleeve
export function ropeDist(g,a){
 const c=a.c,theta=a.theta
 const co=Math.cos(theta),si=Math.sin(theta),cy=Math.cos(a.yawRope),sy=Math.sin(a.yawRope)
 const p=c.anchor
 let depth=100,n=0,at=0,type=0
 const links=a.tail.points.slice(1).map((q,j)=>{
 const t=a.tail.points[j],d=q.clone().sub(t)
 const rad=j===tailCount-1?.028:j===tailCount-2?.025:thickness
 return [t.x,t.y,t.z,d.x,d.y,d.z,1/d.lengthSq(),rad]
 })
 for(let j=0;j<g.length;j+=3){
 const dy=g[j+1]-p.y,dz=g[j+2]-p.z,x=g[j]-p.x
 const ax=dy*co+dz*si,rx=x*cy+sy*ax,t=x*sy-ax*cy-c.rope,rt=dz*co-dy*si
 const radius=Math.sqrt(rt*rt+rx*rx)
 let part=0
 let err=max(radius-thickness,-c.rope-t,t-tailStart)
 if(err<.12)for(let k=0;k<rings.length;k++){
 const band=rings[k]
 const hit=max(radius-band[1],Math.abs(t-band[0])-band[2]*.5)
 if(hit<err){err=hit;part=1+k}
 }
 if(t>tailStart-.62&&t<tailStart+.96&&radius<.94){
 for(let k=0;k<links.length;k++){
 const l=links[k],x=g[j]-l[0],y=g[j+1]-l[1],z=g[j+2]-l[2]
 if(x*x+y*y+z*z>.052&&depth<.1)continue
 const u=min(1,max(0,(x*l[3]+y*l[4]+z*l[5])*l[6]))
 const gap=Math.sqrt((x-u*l[3])**2+(y-u*l[4])**2+(z-u*l[5])**2)-l[7]
 if(gap<err){err=gap;part=4+k}
 }
 }
 if(err<0)n++
 if(err<depth){depth=err;at=j;type=part}
 }
 return [depth*1000,n,g.length/3,type,at]
}
