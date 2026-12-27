import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {Traverse as Original} from 'old:sim'
import {Traverse} from '../src/traverse/sim.js'
import {v,rotation,up,lerp,ease} from '../src/core/math.js'
import {mesh} from '../src/core/scenery.js'
import {tailCount,tailStart,sleeve,thickness} from '../src/traverse/rope.js'
import {athlete} from '../src/core/body.js'
import {recorder} from './encode.js'
const film=[
 {key:'握绳',span:[776,825],speed:.25,title:'接绳',note:'左手先合，右手跟进。看拇指和四指如何包住握带。',sample:815},
 {key:'头部',span:[788,879],speed:.5,title:'负重摆荡',note:'观察头盔和绳尾的间隙，以及双肩如何承重。',sample:843},
 {key:'松手',span:[845,895],speed:.25,title:'松手',note:'对照指节张开、腕部回正和绳尾的余摆。',sample:863},
 {key:'高台',span:[314,567],speed:.5,title:'借力换撑',note:'右手先向台面深处换撑，左手再卸力离开台沿。',sample:480},
 {key:'全程',span:[709,980],speed:1,title:'原速连贯性',note:'以相同时间轴检查起跳、接绳、松手和落地。',sample:822}
]
const W=1440,H=810,w=710,h=676,pad=6
const css=(n,s=500)=>s+' '+n+'px -apple-system, BlinkMacSystemFont, system-ui, sans-serif'
function drawText(g,text,x,y,n,colour,weight=500,align='left'){
 g.fillStyle=colour;g.font=css(n,weight);g.textAlign=align;g.fillText(text,x,y)
}
const mat=c=>new T.MeshStandardMaterial({color:c,roughness:.52,metalness:.09})
async function stage(old,env){
 const scene=new T.Scene(),r=await athlete(old?'NovaPro':'NovaGrip')
 const sim=new (old?Original:Traverse)(r)
 scene.add(r.actor)
 const c=sim.c
 scene.environment=env;scene.environmentIntensity=.68
 scene.background=new T.Color(0x233647)
 for(let [x,y,z,col,l] of [[-2,4,-3,0xfff7db,3.17],[2,1,1.4,0xb3eeff,1.97],[-3,.4,2,0xffd391,1.25]]){
 const a=new T.DirectionalLight(col,l);a.position.set(x,y,z);scene.add(a)
 }
 const fixture=new T.Group();fixture.position.copy(c.anchor);scene.add(fixture)
 const ropeMat={orange:mat(0xf2993d),ivory:mat(0xffe8b8),dark:mat(0x47555b)}
 const radius=old?.024:thickness,L=c.rope+(old?.81:tailStart)
 mesh(fixture,new T.CylinderGeometry(radius,radius,L,16),ropeMat.orange,[0,-L/2,0])
 const layout=old?[[-.132,.046,.17,'dark'],[.048,.031,.27,'ivory'],[.249,.041,.096,'orange'],[.621,.058,.109,'dark'],[.743,.046,.135,'orange']]:sleeve
 for(let [u,r,h,k] of layout)mesh(fixture,new T.CylinderGeometry(r,r,h,18),ropeMat[k],[0,-c.rope-u,0])
 const tail=[]
 if(!old)for(let i=0;i<tailCount;i++){
 const radius=i===10?.028:i===9?.025:thickness
 tail.push(mesh(scene,new T.CylinderGeometry(radius,radius,1,16),i===9?ropeMat.dark:ropeMat.orange))
 }
 const wall=mat(0x578590),cap=mat(0xe9c282),edge=mat(0x283d4e)
 for(let a of c.geometry){
 const z=-(a.a+a.b)/2
 mesh(scene,new T.BoxGeometry(2*a.half,6+a.h,a.b-a.a),wall,[0,(a.h-6)/2,z])
 mesh(scene,new T.BoxGeometry(2*a.half,.055,.047),cap,[0,a.h-.0275,-a.a-.023])
 mesh(scene,new T.BoxGeometry(2*a.half,.028,.023),edge,[0,a.h-.084,-a.a-.011])
 for(let i=-10;i<=10;i++)mesh(scene,new T.BoxGeometry(.002,.002,a.b-a.a),edge,[i*.25,a.h,z])
 }
 const cam=new T.PerspectiveCamera(31,w/h,.012,40)
 return {sim,cam,scene,show(t,key){
 if(sim.tick>t)sim.reset()
 while(sim.tick<t)sim.step()
 fixture.rotation.set(sim.theta,0,sim.yawRope||0,'XYZ')
 for(let [i,m] of tail.entries()){
 let p=sim.tail.points[i],q=sim.tail.points[i+1]
 m.position.lerpVectors(p,q,.5);m.scale.y=p.distanceTo(q)+.004
 m.quaternion.setFromUnitVectors(up,p.clone().sub(q).normalize())
 }
 let at=c.ropePoint(sim.theta,c.rope+.063),dir=v(.49,.063,-1),d=.919
 if(key==='握绳'){
 const approach=1-ease(t,777,800)
 dir.set(.62,.18,-1);at.x+=.004
 at.z+=.387*approach;at.y-=.026*approach;d+=.518*approach
 }
 if(key==='松手'){dir.set(-1,.147,-.989);at.lerp(r.j('head').getWorldPosition(v()),.369+.413*ease(t,858,888));d=1.52+.93*ease(t,859,891)}
 if(key==='头部'){dir.set(-.52,.145,-1);at.lerp(r.j('head').getWorldPosition(v()),.61);at.y-=.083;d=2.39}
 if(key==='高台'){dir.set(1,.306,.726);const rise=ease(t,454,562);at.copy(v(0,c.high-.124+.994*rise,-c.ledge+.19-.667*rise));d=3.76+.498*rise}
 if(key==='全程'){dir.set(1,.125,.321);at.copy(sim.position);at.y+=.12;at.z-=.261;d=5.85}
 cam.position.copy(at).addScaledVector(dir.normalize(),d)
 cam.lookAt(at)
 }}
}
window.handStudy=async mode=>{
 const gfx=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
 gfx.setSize(w,h);gfx.toneMapping=T.ACESFilmicToneMapping;gfx.toneMappingExposure=1.12
 const rough=new T.PMREMGenerator(gfx),env=rough.fromScene(new RoomEnvironment(),.046).texture
 const scenes=await Promise.all([stage(true,env),stage(false,env)])
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H
 const g=canvas.getContext('2d',{alpha:false})
 const page=document.createElement('canvas');page.width=1280;page.height=1080
 const sheet=page.getContext('2d')
 const rec=mode==='still'?null:recorder(canvas,60)
 const meta=[]
 for(let [i,clip] of film.entries()){
 const {span:[a,b],sample,key,speed,title,note}=clip
 const n=rec?Math.ceil((b-a)/2/speed):1,start=rec?.count||0
 let captured=false
 for(let k=0;k<n;k++){
 const t=rec?Math.floor(a+k*2*speed):sample
 g.fillStyle='#0b1824';g.fillRect(0,0,W,H)
 for(let [j,st] of scenes.entries()){
 st.show(t,key);gfx.render(st.scene,st.cam)
 const x=pad+j*(w+8)
 g.drawImage(gfx.domElement,x,63)
 const colour=j?'#83f2d9':'#f4bd86'
 g.fillStyle=colour;g.fillRect(x+15,25,4,19)
 drawText(g,j?'B    指节与前臂分段':'A    单节手指',x+34,43,20,colour,600)
 drawText(g,j?'柔性绳尾':'直绳尾端',x+w-18,42,17,'#bdcbd1',500,'right')
 }
 g.fillStyle='#294455';g.fillRect(0,740,W,3);g.fillStyle='#7ce4cb';g.fillRect(0,740,Math.max(1,W*(t-a)/(b-a)),3)
 drawText(g,'0'+(i+1),21,785,19,'#7ce4cb',600)
 drawText(g,title,67,785,24,'#fff',640)
 drawText(g,note,232,784,20,'#c5d1d8')
 drawText(g,(speed===1?'原速':speed+' 倍速')+'     /     '+String(t).padStart(4,'0')+' 帧',W-28,785,18,'#c6d7e1',550,'right')
 if(i<4&&!captured&&t>=sample){sheet.drawImage(canvas,(i%2)*640,Math.floor(i/2)*540,640,360);captured=true}
 if(rec)await rec.next(!k)
 }
 meta.push({...clip,start,n,events:scenes.map(a=>a.sim.events.map(e=>[e.tick,e.label]))})
 }
 const by=document.createElement('canvas');by.width=1280;by.height=720
 const gc=by.getContext('2d');gc.drawImage(page,0,0,1280,360,0,0,1280,360);gc.drawImage(page,0,540,1280,360,0,360,1280,360)
 return {clips:meta,result:rec?await rec.finish():null,sheet:by.toDataURL('image/jpeg',.96)}
}
