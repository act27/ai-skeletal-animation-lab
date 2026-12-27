import {fingers,distributeTwist} from './core/fingers.js'
import {athleteSprint} from './sprinter.js'
import {propulsion} from './propulsion.js'
import {nova} from './nova.js'
import * as T from 'three'

const {sin,cos,PI,acos,atan2,hypot,min,max}=Math, tau=PI*2
export const V=T.Vector3, point=o=>o.getWorldPosition(new V)
const mix=(a,b,t)=>a+(b-a)*t
export function smooth(t){t=min(1,max(0,t));return t*t*(3-2*t)}
function curve(t,keys){
 for(let i=1;i<keys.length;i++){
 let [a,x,u=0]=keys[i-1],[b,y,v=0]=keys[i]
 if(t<=b){let k=(t-a)/(b-a);return mix(x,y,smooth(k))+(b-a)*k*(1-k)*((1-k)*u-k*v)}
 }
 return keys.at(-1)[1]
}
export async function rig(name,data){
 if(['Nova','NovaPro','NovaGrip','Harbor'].includes(name))return nova(data)
 // This adapter is optional. Public humanoid builds never load external rigs.
 const {decodeAirframe}=await import('./airframe.local.js').catch(cause=>{
  throw new Error('未安装该模型的本地适配器',{cause})
 })
 const {root,joint:j}=await decodeAirframe(data),light=name==='Interceptor',s=light?.845:1
 root.scale.setScalar(s)
 root.traverse(o=>{if(o.userData.stance)o.rotation.fromArray(o.userData.stance)
 if(o.isMesh){o.material.metalness=.25;o.material.roughness=.52}})
 const sole=j('ankle.L').children.find(o=>o.isMesh).geometry
 sole.computeBoundingBox()
 return {root,j,light,s,h:-sole.boundingBox.min.y,a:-j('knee.L').position.y,b:-j('ankle.L').position.y}
}
export function pump(p,sprint,light=false,human=false){
 // Peak arm drive opposes the ipsilateral knee rather than ankle height.
 const u=tau*(p-(sprint?.275:.286))
 if(!sprint)return -.21+.93*cos(u)+.047*sin(2*u)
 const band=human?1.055:light?1.171:1.258
 return (human?-.11:-.302)+band*cos(u)-.057*sin(2*u+.24)
}
const Q=(x,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
export function pose(r,t,mode='冲刺',version=8,rate=1){
 if(r.human&&mode==='冲刺'&&version>=9)return athleteSprint(r,t,version,rate)
 if(!r.human&&mode==='冲刺'&&version>=9)return propulsion(r,t,version,rate)
 const {root,j,light,s,a,b,h,human}=r,run=mode==='跑步',walk=mode==='慢走',fly=mode==='点火',brake=mode==='急停'
 const steps=human?(walk?1.82:run?3.1:4.55):(walk?1.86:run?(light?3.93:3.71):(light?5.68:5.19))
 const speed=(human?(walk?1.33:run?4.2:8.9):(walk?1.5:run?7.2:12.5))*rate
 const time=t*rate,stop=brake?smooth((time-.72)/.36):0
 let phase=time*steps/2%1,w=phase*tau,c=cos(w),u=time-.6,jet=fly?smooth(u/.42):0
 let yaw=(human?.135:walk?.09:run?.14:.32)*c*(1-stop),lean=(human?(walk?.092:run?.31:.59):walk?.13:run?.57:1.0)+.026*cos(2*w)
 if(fly){lean=.14+1.33*jet;yaw=0}
 lean=mix(lean,.12,stop)
 root.rotation.set(0,yaw,0)
 const hipH=h+(a+b)*(human?(walk?.823:.815):walk?(version>=5?.808:version>=4?.832:.93):run?(version>=4?.795:.83):.795)+.03*(1-cos(2*w-1.3))
 root.position.set(0,s*((fly?(human?1.23:1.68)+.26*jet:mix(hipH,h+.87*(a+b),stop))-j('hip.L').position.y),0)
 const chest=Q(-lean,fly?0:-.028*c*(1-stop),fly?0:.095*sin(w)*(1-stop))
 if(version>=4&&!fly)chest.copy(Q(-lean,-.021*c*(1-stop))).multiply(Q(0,-.116*sin(w)*(1-stop)))
 if(version===0)chest.premultiply(root.quaternion)
 j('spine').quaternion.copy(root.quaternion).invert().multiply(chest)
 const look=Q(-.12-.29*jet)
 if(human){
 const neck=chest.clone().slerp(look,.5)
 j('neck').quaternion.copy(chest).invert().multiply(neck)
 j('head').quaternion.copy(neck).invert().multiply(look)
 }else j('head').quaternion.copy(chest).invert().multiply(look)
 let support=[],reach=0
 for(let i=0;i<2;i++){
 const side=i?'R':'L',sg=i?1:-1,get=n=>j(n+'.'+side),p=(phase+i*.5)%1
 const hip=get('hip'),knee=get('knee'),ankle=get('ankle')
 const D=speed*2/(steps*rate*s),d=human?(walk?.54:run?(version>=7?.235:.275):.185):walk?.59:run?(version>=4?min(.26,.94/D):.30):version>=3?min(.22, .91/D):.24
 const stride=(version<2?.79:1)*D
 const x0=stride*d*(walk?.5:.41),x1=x0-stride*d
 let x,y,foot
 if(p<d){
 x=x0-stride*p;y=0;foot=0
 if(!fly&&stop===0)support.push(side)
 }else{
 let f=(p-d)/(1-d),v=-stride*(1-d)
 x=curve(f,[[0,x1,v],[.13,x1-(walk?.025:human?.095:run?(version>=4?.105:.17):.17)],[.48,walk?0:run?-.08:-.19,walk?1:3],[.86,x0+(walk?.03:.16)],[1,x0,v]])
 y=curve(f,[[0,0],[version>=8&&!walk?(human?.32:run?.35:.40):.32,walk?.105:human?(run?.37:.52):run?.46:light?.79:.74],[.72,walk?.07:human?.22:run?.23:.34,-.55],[1,0]])
 foot=curve(f,[[0,0],[.27,walk?-.22:run?-.83:-1.13],[.78,.12],[1,0]])
 }
 x=mix(x,sg*.14,stop);y*=1-stop;foot*=1-stop
 // Desired ankle is in travel coordinates. Undo hip yaw before solving.
 let z=-x+sin(yaw)*hip.position.x
 let dx=version>=2?hip.position.x*(1-cos(yaw)):z*Math.tan(yaw)
 let down=root.position.y/s+hip.position.y-h-y
 const length=hypot(dx,down,z)
 reach=max(reach,length-a-b)
 let k=acos(T.MathUtils.clamp((length**2-a*a-b*b)/(2*a*b),-.9999,.9999))
 if(version>=5){
   if(!human&&!light)get('wing').rotation.set(version>=6?-.24:0,sg*(version>=6?.21:.17),get('wing').rotation.z)
   const taper=version>=8&&!human&&!fly&&!walk?.59*sin(PI*(p-.574))**2*smooth((p-d)/.143)*(1-smooth((p-.737)/.23)):0
   const limit=(human?2.24:light?1.9:1.77)-taper
   if(k>limit)k=limit+.13*Math.tanh((k-limit)/.13)
 }else if(!human&&!light){get('wing').rotation.x=0;get('wing').rotation.y=0}
 let pitch=atan2(-z,hypot(down,dx))+atan2(b*sin(k),a+b*cos(k))
 let leg=new T.Quaternion().setFromEuler(new T.Euler(pitch,0,atan2(dx,down),'ZXY'))
 if(fly){let lag=smooth((u-.09)/.62);leg=Q(mix(i?.51:.08,-1.32,lag));k=mix(i?.83:.36,.18,lag);foot=-.68-jet*1.03}
 hip.quaternion.copy(root.quaternion).invert().multiply(leg)
 knee.rotation.set(-k,0,0)
 ankle.quaternion.copy(leg).multiply(knee.quaternion).invert().multiply(Q(foot))
 const arm=walk?-.38*cos(tau*p):version>=8?pump(p,!run,light,human):run?-.76*cos(tau*p):curve(p,[[0,-.96],[.21,-.38,5],[.56,1.03],[.82,-.25,-6],[.96,-1],[1,-.96]])
 let swing=fly?-.1-1.29*jet:mix(arm,-.12,stop)
 get('shoulder').quaternion.copy(chest).invert().multiply(Q(swing,0,sg*(walk?.17:.31)))
 get('elbow').rotation.set(fly?.55-.38*jet:mix(walk?.36:1.29+.27*arm,.43,stop),0,0)
 get('hand').rotation.set(-.14+.12*sin(tau*p-.37)+(version>=8&&!fly?.073*sin(tau*(p-.06)):0),0,0)
 if(!human)get('pauldron').rotation.x=.55*(swing+lean)
 else {
 get('clavicle').rotation.set(0,-sg*swing*.12,0)
 get('shoulder').quaternion.premultiply(get('clavicle').quaternion.clone().invert())
 get('toe').rotation.x=fly?0:-.15*sin(PI*max(0,(p-d)/(1-d)))
 if(r.hasRoll)distributeTwist(get)
 if(r.articulated)fingers(get,sg,walk?.258:.582)
 else for(let n=0;n<4;n++)get('finger'+n).rotation.z=-sg*(walk?.25:.85)
 }
 }
 root.updateMatrixWorld(true)
 let distance=speed*t
 if(fly)distance=15*max(0,u)**2
 if(brake){let f=min(1,max(0,(time-.72)/.36));distance=speed/rate*(min(.72,time)+.36*(f-f**3+.5*f**4))}
 return {phase,steps:steps*rate,distance,support,reach,jet,u,stop}
}
