import * as T from 'three'
import {mesh,radialMap} from '../core/scenery.js'
import {v,PI,tau,clamp,rng,ease,env} from '../core/math.js'
import {moves} from './moves.js'
const {cos,sin}=Math
function translucent(color,opacity=1){return new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false})}
export function effects(scene,sim){
 const group=new T.Group();scene.add(group)
 const ring=mesh(group,new T.RingGeometry(.921,1,96),translucent(0xa0ffdf),[0,.018,0],[-PI/2,0,0])
 const core=mesh(group,new T.RingGeometry(.991,1,96),translucent(0xb6ffe9),[0,.019,0],[-PI/2,0,0])
 const halo=new T.Sprite(new T.SpriteMaterial({map:radialMap(1.8),color:0xffbd68,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
 group.add(halo)
 const spark=new T.BufferGeometry(),pts=new T.BufferAttribute(new Float32Array(6*34),3)
 spark.setAttribute('position',pts)
 const lines=new T.LineSegments(spark,new T.LineBasicMaterial({color:0xffcb78,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
 lines.frustumCulled=false;group.add(lines)
 let trailGeo=new T.BufferGeometry(),tail=new T.BufferAttribute(new Float32Array(6*20),3),tri=[],colors=[]
 for(let i=0;i<20;i++){
 if(i){let n=i*2;tri.push(n-2,n-1,n,n,n-1,n+1)}
 const a=1-i/20;colors.push(.17*a,.92*a,.87*a,.031*a,.15*a,.135*a)
 }
 trailGeo.setAttribute('position',tail);trailGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));trailGeo.setIndex(tri)
 const ribbon=mesh(group,trailGeo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,opacity:.59,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false}));ribbon.frustumCulled=false
 const spot=new T.PointLight(0x6fffe7,0,1.6,1.87);group.add(spot)
 let trace=[],wave=null,last=null
 function track(){
 const player=sim.fighters[0],a=player.action,m=moves[a?.id],age=sim.time-a?.at
 if(m&&m.kind==='skill'&&m.limb==='wave'&&a.epicentre&&wave?.token!==a.token)wave={token:a.token,at:a.at+m.hit,p:a.epicentre.clone().setY(.022)}
 if(!sim.freeze&&m?.damage&&m.limb!=='wave'&&age>m.hit-.17&&age<m.hit+.14){
 const point=player.hitPoints[m.limb]
 const node=player.r.j(({L:'elbow.L',R:'elbow.R',foot:'knee.R',knee:'hip.R'})[m.limb])
 if(trace[0]?.token!==a.token)trace=[]
 trace.unshift({at:sim.time,token:a.token,p:point.clone(),q:point.clone().lerp(node.getWorldPosition(v()),m.kind==='light'?.31:.51)})
 }
 if(trace.length>20)trace.length=20
 trace=trace.filter(e=>sim.time-e.at<.144)
 const e=sim.events.findLast(e=>e.point)
 if(e&&(!last||last.token!==e.token))last=e
 }
 function draw(enabled){
 group.visible=enabled
 if(!enabled)return 0
 let t=sim.time-(wave?.at??-2)
 ring.visible=core.visible=t>=0&&t<=.426
 if(ring.visible){
 let r=.08+8.5*t
 for(let m of [ring,core]){
 m.position.copy(wave.p);m.scale.setScalar(r*(m===ring?1:1.043))
 m.material.opacity=(1-ease(t,.072,.426))*(m===ring?.52:.937)
 }
 }
 ribbon.visible=trace.length>=2
 if(ribbon.visible){
 for(let i=0;i<20;i++){
 let p=trace[Math.min(i,trace.length-1)]
 tail.setXYZ(i*2,...p.p.toArray());tail.setXYZ(i*2+1,...p.q.toArray())
 }
 tail.needsUpdate=true
 ribbon.material.opacity=.63*(1-ease(sim.time-trace[0].at,0,.14))
 }
 spot.intensity=0
 const a=sim.fighters[0].action
 if(a&&moves[a.id].kind==='skill'){
 let hit=moves[a.id].hit,dt=sim.time-a.at
 spot.position.copy(sim.fighters[0].hitPoints[moves[a.id].limb==='knee'?'knee':'R'])
 spot.intensity=1.6*env(dt,.033,hit-.04,hit,hit+.181)
 }
 const live=sim.elapsed-(last?.tick??-120)/120
 halo.visible=lines.visible=live>=0&&live<.282
 if(!halo.visible)return 0
 const pos=v(...last.point),c=last.damage>0?0xffbe74:0x8af1fc
 const random=rng(3109+last.token),k=1-ease(live,.038,.282)
 halo.position.copy(pos);halo.scale.setScalar(.395+.98*live)
 halo.material.opacity=1-ease(live,0,.112);halo.material.color.set(c)
 lines.material.opacity=.94*k;lines.material.color.set(c)
 for(let i=0;i<34;i++){
 let dir=v(random()-.5,random()-.32,random()-.5).normalize(),d=(.069+live*3.41)*(.364+random()*.54)
 let p=pos.clone().addScaledVector(dir,d);p.y-=live*live*1.58
 pts.setXYZ(2*i,...p.toArray());pts.setXYZ(2*i+1,...p.addScaledVector(dir,-k*(.027+random()*.118)).toArray())
 }
 pts.needsUpdate=true
 return Math.min(1,last.damage/24)*Math.max(0,1-live/.217)**2
 }
 return {track,draw,reset(){trace=[];wave=last=null}}
}
