import {v,rotation,clamp,lerp} from '../core/math.js'
export const DT=1/120,G=9.81
export const pt=(x,y,s)=>v(x,y,-s)
export const ground=(x,s,h=0)=>pt(x,h,s)
export const station=p=>-p.z
export const lanes={
 '海岬':{low:.87,high:1.72,gap:6.27,fall:.87,lip:4.3,ledge:9.94,span:5.81,hook:0,rope:3.4,width:.36},
 '礁岸':{low:.73,high:1.55,gap:6,fall:1.02,lip:3.87,ledge:9.35,span:5.56,hook:-.72,rope:3.12,width:.43},
 '灯塔':{low:1.02,high:1.92,gap:6.46,fall:.8,lip:4.96,ledge:10.38,span:6.05,hook:.82,rope:3.78,width:.31}
}
export function course(name='海岬',adjust={}){
 const a={...lanes[name],...adjust}
 const {low,high,gap,fall,lip,ledge,span,hook,rope,width}=a
 const brink=ledge+span,far=brink+gap,exit=far+5,landing=high-fall
 const geometry=[
 {id:'approach',title:'起跑台',a:-4,b:ledge,h:0,x:0,half:2.77},
 {id:'hurdle',title:'矮墙',a:lip,b:lip+width,h:low,x:0,half:1.33},
 {id:'terrace',title:'高台',a:ledge,b:brink,h:high,x:0,half:2.77},
 {id:'finish',title:'对岸',a:far,b:exit+3.6,h:landing,x:0,half:2.77}
 ]
 // Locomotion envelope includes knee lift and the outside arc of a passing arm.
 const hurdleZone={side:geometry[1].half+.466,near:lip-.632,far:lip+width+.477}
 const hookS=brink+2.76,upper=high+.82+1.04+rope
 const anchor=pt(hook,upper,hookS)
 const ropePoint=(angle,len=rope)=>anchor.clone().add(v(0,-len,0).applyQuaternion(rotation(angle)))
 function floor(p){
 let s=station(p),height=-5.1
 for(let g of geometry)if(s>=g.a&&s<g.b&&Math.abs(p.x-g.x)<g.half)height=Math.max(g.h,height)
 return height
 }
 // Forward sweep against the actual walkable slabs, including empty lateral lanes.
 function scan(x,s,reach=2.18){
 const level=floor(pt(x,0,s))
 const obstacles=geometry.filter(g=>g.a>s&&g.a-s<=reach&&g.h>level+.18&&Math.abs(g.x-x)<(g.id==='hurdle'?hurdleZone.side-1e-6:g.half+.185)).sort((l,r)=>l.a-r.a)
 if(obstacles.length){
 const g=obstacles[0],dy=g.h-level,depth=g.b-g.a
 const type=dy<1.2&&depth<.76?'vault':dy<=2.08&&depth>1.37?'climb':'invalid'
 const fit=type!=='vault'||Math.abs(x)<=1.619
 return {type,id:g.id,label:g.title,distance:g.a-s,height:dy,depth,top:g.h,start:g.a,end:g.b,x:type==='vault'?clamp(x,-1.43,1.43):clamp(x,g.x-g.half+.48,g.x+g.half-.61),valid:fit&&type!=='invalid',normal:v(0,0,1)}
 }
 if(level===high&&brink>=s&&brink-s<=reach){
 const off=Math.abs(hook-x)
 return {type:'rope',label:'断崖',distance:brink-s,height:upper-high-rope,offset:off,valid:off<=.92,x:hook,start:brink}
 }
 return null
 }
 return {...a,name,geometry,hurdleZone,brink,far,exit,landing,anchor,hookS,ropePoint,floor,scan}
}
export function pendulum(c,theta,w,span=1.04,behind=.26){
 const r=c.rope+span,co=Math.cos(theta),si=Math.sin(theta)
 const p=c.anchor.clone().add(v(0,-r,behind).applyQuaternion(rotation(theta)))
 const velocity=pt(0,w*(r*si-behind*co),w*(r*co+behind*si))
 const energy=.5*(r*w)**2+G*r*(1-co)
 return {p,velocity,energy,r}
}
// Velocity Verlet with optional work and angular damping. Gravity acts throughout the arc.
export function integrate(theta,w,r,{drive=0,drag=.032,dt=DT}={}){
 const a=-G/r*Math.sin(theta)+drive/r
 w=(w+a*dt/2)*Math.exp(-drag*dt)
 theta+=w*dt
 w+=(-G/r*Math.sin(theta)+drive/r)*dt/2
 return [theta,w]
}
export function ballistic(p,velocity,t){
 return p.clone().addScaledVector(velocity,t).addScaledVector(v(0,-G,0),t*t*.5)
}
export function impactTime(p,vel,y){
 let discriminant=vel.y**2+2*G*(p.y-y)
 if(discriminant<0)return null
 const t=(vel.y+Math.sqrt(discriminant))/G
 return t>=0?t:null
}
