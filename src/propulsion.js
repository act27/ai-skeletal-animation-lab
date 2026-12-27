import {armDrive,patterns,raised} from './arm-drive.js'
// 面向同一副装甲的三种驱动节奏，保留每步同等推进速度。
// 鞋底沿曲面滚动。把世界里当前最低的材料点瞬时速度设为零。
// 对绕 X 轴的刚体，d(踝的前移量)/dθ 等于最低点的局部高度（带负号）。
import {Vector3, Quaternion, Euler, MathUtils} from 'three'
const {sin,cos,PI,min,max,hypot,atan2,acos}=Math,T=2*PI
const clamp=(v,a=0,b=1)=>MathUtils.clamp(v,a,b)
const q=(x,y=0,z=0)=>new Quaternion().setFromEuler(new Euler(x,y,z,'YXZ'))
const profiles=new WeakMap()
function profile(ankle){
 if(profiles.has(ankle))return profiles.get(ankle)
 const pts=[]
 for(const obj of ankle.children)if(obj.isMesh){
 obj.updateMatrix()
 const p=obj.geometry.attributes.position,v=new Vector3()
 for(let i=0;i<p.count;i++){
 v.fromBufferAttribute(p,i).applyMatrix4(obj.matrix)
 pts.push([v.y,v.z])
 }
 }
 // 最低点只可能位于矢状面投影凸包上。
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
 pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 const hull=[]
 for(let p of [pts,[...pts].reverse()]){
 const a=[]
 for(let b of p){while(a.length>1&&cross(a.at(-2),a.at(-1),b)<=0)a.pop();a.push(b)}
 hull.push(...a.slice(0,-1))
 }
 const table=[],N=1000
 for(let i=-1500;i<=500;i++){
 const t=i/N,c=cos(t),s=sin(t)
 let y=-Infinity,u
 for(const a of hull){const h=a[1]*s-a[0]*c;if(h>y){y=h;u=a}}
 const prev=table.at(-1)
 table.push({y,x:prev?prev.x-(prev.y+y)/(2*N):0,p:[0,...u]})
 }
 const get=theta=>{
 const p=clamp(theta*N+1500,0,1999.999),i=Math.floor(p),k=p-i,a=table[i],b=table[i+1]
 return {height:a.y+(b.y-a.y)*k,forward:a.x+(b.x-a.x)*k-table[1500].x,pivot:k<.5?a.p:b.p}
 }
 profiles.set(ankle,get)
 return get
}
function series(t,points){
 for(let i=1;i<points.length;i++){
 const [a,x,v=0]=points[i-1],[b,y,w=0]=points[i]
 if(t<=b){
 const r=(t-a)/(b-a)
 return x+(y-x)*r*r*(3-2*r)+(b-a)*r*(1-r)*(v*(1-r)-w*r)
 }
 }
 return points.at(-1)[1]
}
const hermite=(p0,p1,t0,t1,u)=>p0+(p1-p0)*u*u*(3-2*u)+u*(1-u)*((1-u)*t0-u*t1)
function legKey(k,L,flow){
 const thigh=series(k,[[0,-.046,-4.65],[.109,-.371],[.233,-.304,1.34],[.338,-.086,2.8],[.529,.792,4.35],[.704,1.533],[.924,1.076,-2.161],[1,1.014]])
 const knee=flow?series(k,[[0,1.03,-4.5],[.102,L?.824:.709],[.207,1.179,5.762],[.337,L?1.905:1.796],[.472,L?1.851:1.754,-.539],[.713,L?1.684:1.58,-1.9],[.938,.936,-2.5],[1,1.124,8]]):series(k,[[0,1.03,-4.5],[.102,L?.806:.664],[.217,1.268,5.91],[.334,L?1.976:1.856],[.485,L?1.898:1.807,-.532],[.713,L?1.684:1.58,-1.9],[.938,.936,-2.5],[1,1.124,8]])
 return [thigh,knee]
}
function flightLeg(k,L,flow){
 if(!flow)return legKey(k,L,false)
 let a=0,b=0
 for(let i=-3;i<=3;i++){
 const w=[20,15,6,1][Math.abs(i)]/64
 const [x,y]=legKey(clamp(k+i*.022),L,true)
 a+=w*x;b+=w*y
 }
 return [a,b]
}
export function propulsion(r,t,version,rate=1){
 const {root,j,light:L,s,a,b,h}=r
 const driveArms=version>=24,flow=version>=21,sweep=version>=18,recoil=version>=15,arc=version>=12,glide=version%3===0,quick=version%3===2,steps=(glide?L?3.12:2.88:quick?L?5.68:5.19:L?4.73:4.32)
 const v=12.5,D=2*v/(steps*s),span=arc?(L?1.071:1.133):glide?1.057:.972
 const d=span/D,p=t*rate*steps/2%1,w=p*T,hip=cos(w-.12),load=cos(2*w-2*T*d*.38)
 const bounce=glide?.132:quick?.052:.083
 const baseH=h+(arc?.779:.752)*(a+b)-(driveArms?.018:0)
 const height=baseH+bounce*(1-load)*.5
 const yaw=.24*hip,lean=(L?1.055:1.023)+(recoil?.067:0)+(driveArms?L?.099:.058:0)+.038*cos(2*w-T*d-.83)
 root.rotation.set(0,yaw,0)
 root.position.set(0,s*(height-j('hip.L').position.y),0)
 const chest=q(-lean,-(driveArms?.018:.022)*hip).multiply(q(0,-(sweep?.092:.127)*sin(w-.21)))
 j('spine').quaternion.copy(root.quaternion).invert().multiply(chest)
 j('head').quaternion.copy(chest).invert().multiply(q(-.115+.019*cos(2*w-T*d-1.31),0,.009*sin(w-.55)))
 const support=[],pivots={}
 let reach=0
 for(let i=0;i<2;i++){
 const side=i?'R':'L',sg=i?1:-1,get=k=>j(k+'.'+side),phase=(p+i/2)%1
 const sole=profile(get('ankle')),stance=phase<d
 const arm=phase*T,drive=cos(arm-(recoil?glide?2.289:2.172:glide?1.96:1.76))
 let theta,air=0,x0=span*(arc?.305:.373),advance
 if(stance){
 const k=phase/d
 theta=series(k,[[0,-.079,-.28],[.32,-.115],[.52,-.128,-.18],[1,-.568,-1.17]])
 advance=x0-D*phase
 support.push(side)
 }else{
 const k=(phase-d)/(1-d),dist=D-span,f=(1-d)/d
 theta=series(k,[[0,-.568,-1.17*f],[.193,-1.18],[.48,-.78,1.4],[.798,.155],[.948,-.013,-1.25],[1,-.079,-.28*f]])
 advance=series(k,[[0,x0-span,-dist],[.138,-1.031],[.31,-.926,1.35],[.51,-.36,3.8],[.835,.576],[1,x0,-dist]])
 air=series(k,[[0,0],[.11,.143,1.68],[.376,L?.542:.534],[.646,.39,-.81],[.862,.153,-1.37],[1,0]])
 }
 if(arc&&!stance){
 // 给离地和入地各留一段与支撑同速的扫地轨迹，中段切到大腿主导的自由摆动。
 const k=(phase-d)/(1-d),tail=k*(D-span),lead=(1-k)*(D-span)
 const next=lead<tail,near=next?lead:tail
 const f=(1-d)/d
 theta=series(k,[[0,-.568,-1.17*f],[.158,-1.08],[.38,-.87,1.83],[.713,-.145,1.53],[.863,.094],[.952,-.012,-1.08],[1,-.079,-.28*f]])
 if(recoil)theta=series(k,[[0,-.568,-1.17*f],[.137,-1.133],[.285,-1.031,1.41],[.53,-.638,1.66],[.739,-.138,1.96],[.854,.112],[.952,-.012,-1.08],[1,-.079,-.28*f]])
 let thigh=recoil?series(k,[[0,-.046,-4.65],[.107,-.365],[.224,-.244,1.784],[.328,.089,3.985],[.512,.869,3.97],[.713,1.514],[.887,1.112,-2.44],[1,1.014]]):series(k,[[0,-.042,-4.65],[.142,-.435],[.361,.069,3.16],[.565,1.062,4.35],[.731,1.58],[.895,1.12,-2.14],[1,1.044]])
 let knee=recoil?series(k,[[0,1.03,-4.5],[.104,L?.852:.694],[.214,1.309,6.022],[.324,L?2.03:1.907],[.499,L?1.91:1.83,-.385],[.709,L?1.67:1.588,-1.74],[.886,1.016,-3.87],[.958,.913],[1,1.128,8]]):series(k,[[0,1.03,-4.5],[.151,L?.718:.591],[.335,1.39,3.44],[.53,L?1.9:1.79],[.717,L?1.75:1.62],[.893,1.015,-3.8],[.961,.888],[1,1.128,8]])
 if(sweep)[thigh,knee]=flightLeg(k,L,flow)
 const fkx=a*sin(thigh)+b*sin(thigh-knee),fky=a*cos(thigh)+b*cos(thigh-knee)
 const shape=sole(theta),hipZ=sin(yaw)*get('hip').position.x
 const swept=x0+(next?lead:-span-tail)
 const u=clamp((near-(next?.141:.126))/(next?.328:.44)),blend=u*u*(3-2*u)
 const clearance=(next?.279:.256)*near*near/(near+.139)
 advance=swept+(fkx+hipZ-shape.forward-swept)*blend
 air=clearance+(height-fky-shape.height-clearance)*blend
 if(sweep&&next){
 // Match both value and velocity before touching down. The end of the
 // trajectory is still an exact swept path over the rolling contact patch.
 const start=flow&&glide?.742:.709,stop=1-.116/(D-span)
 if(k<=start){
 advance=fkx+hipZ-shape.forward
 air=height-fky-shape.height
 }else if(k<stop){
 const at=u=>{
 const phase=d+(1-d)*u,w=T*phase
 const y=.24*cos(w-.12),z=sin(y)*get('hip').position.x
 const H=baseH+bounce*(1-cos(2*w-2*T*d*.38))*.5
 const [A,B]=flightLeg(u,L,flow)
 const F=a*sin(A)+b*sin(A-B),V=a*cos(A)+b*cos(A-B)
 const angle=series(u,[[0,-.568,-1.17*f],[.137,-1.133],[.285,-1.031,1.41],[.53,-.638,1.66],[.739,-.138,1.96],[.854,.112],[.952,-.012,-1.08],[1,-.079,-.28*f]])
 const sh=sole(angle),n=(1-u)*(D-span)
 return u<.85?[F+z,H-V]:[x0+n+sh.forward,sh.height+.279*n*n/(n+.139)]
 }
 const left=at(start),l=at(start-.0001),right=at(stop),r=at(stop+.0001)
 const z=(k-start)/(stop-start),step=(stop-start)*1e4
 const lift=i=>hermite(left[i],right[i],(left[i]-l[i])*step,(r[i]-right[i])*step,z)
 advance=lift(0)-shape.forward
 air=lift(1)-shape.height
 if(flow&&glide){
 const dx=advance+shape.forward-hipZ
 const limit=height-shape.height-Math.sqrt(max(.015,((a+b)*.959)**2-dx**2))
 const width=.086
 air=max(limit,air)+max(0,width-Math.abs(limit-air))**2/(4*width)
 }
 }
 }
 }
 const shape=sole(theta)
 if(stance)pivots[side]=shape.pivot
 const x=advance+shape.forward,z=-x+sin(yaw)*get('hip').position.x
 const dx=get('hip').position.x*(1-cos(yaw)),down=height-shape.height-air
 const len=hypot(z,down,dx)
 reach=max(reach,len-a-b)
 let bend=acos(clamp((len*len-a*a-b*b)/(2*a*b),-.9999,.9999))
 const maxBend=flow?(L?1.912:1.805):sweep?(L?1.81:1.712):L?1.87:1.76
 const pad=sweep?.094:.13
 if(bend>maxBend)bend=maxBend+pad*Math.tanh((bend-maxBend)/pad)
 const pitch=atan2(-z,hypot(down,dx))+atan2(b*sin(bend),a+b*cos(bend))
 const leg=new Quaternion().setFromEuler(new Euler(pitch,0,atan2(dx,down),'ZXY'))
 get('hip').quaternion.copy(root.quaternion).invert().multiply(leg)
 get('knee').rotation.set(-bend,0,0)
 get('ankle').quaternion.copy(leg).multiply(get('knee').quaternion).invert().multiply(q(theta))
 if(!L)get('wing').rotation.set(-.24,sg*.21,get('wing').rotation.z)
 if(version>=27){
 const style=version>=30?raised:patterns
 const a=armDrive(arm,sg,(glide?2.289:2.172)-(version>=30?.133:0),L?style.Interceptor:style.Ranger)
 get('shoulder').quaternion.copy(chest).invert().multiply(a.shoulder)
 get('elbow').rotation.set(a.elbow,0,0)
 get('hand').quaternion.copy(a.wrist)
 get('pauldron').rotation.x=.55*(a.swing+lean)
 }else{
 const strong=driveArms?max(0,drive):0
 const swing=driveArms?-.303+(L?1.189:1.256)*drive-.053*sin(2*arm-.75):recoil?-.296+(L?1.149:1.258)*drive-.063*sin(2*arm-.831):-.308+(L?1.12:1.22)*drive-.055*sin(2*arm-.23)
 get('shoulder').quaternion.copy(chest).invert().multiply(q(swing,-sg*.131*strong,sg*(.31+.032*sin(arm+.23)+.033*strong)))
 get('elbow').rotation.set(driveArms?1.342+.443*cos(arm-2.164)+.054*sin(2*arm-.78):recoil?1.267+.323*cos(arm-2.305):1.218+.33*cos(arm-1.94),0,0)
 if(driveArms)get('hand').rotation.set(-.056+.11*sin(arm-1.44),sg*(.078+.126*strong),sg*(-.105+.108*sin(arm-.223)))
 else get('hand').rotation.set(-.178+.182*sin(arm-.56),0,0)
 get('pauldron').rotation.x=.55*(swing+lean)
 }
 }
 root.updateMatrixWorld(true)
 return {phase:p,steps:steps*rate,distance:v*t*rate,support,pivots,reach,jet:0,u:t-.6,stop:0}
}
