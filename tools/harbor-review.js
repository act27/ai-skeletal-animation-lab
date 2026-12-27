import {isolatedView,getBase64,putMedia} from './isolated-view.js'
const [id='雾港一',where='角色',mode='whole',scale=1]=process.argv.slice(2)
await isolatedView('portrait',`
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {rig,pose,point} from './src/motion.js'
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
const scene=new T.Scene(),pm=new T.PMREMGenerator(renderer)
scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.67
scene.background=new T.Color(0x26353e)
for(const [x,y,z,c,v] of [[-2.7,3,-3,0xffecd6,2.19],[2.3,.25,-2,0xaddfff,.77],[.54,1.35,2,0x90dcff,3.1],[-3,.1,2,0xffd499,1.3]]){
 let key=new T.DirectionalLight(c,v);key.position.set(x,y,z);scene.add(key)
}
window.shot=async function(b64,mode,s){
 const r=await rig('Nova',Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer)
 scene.add(r.display)
 const out=document.createElement('canvas'),g=out.getContext('2d'),cb=mode=='face'||mode=='keys'
 const w=Math.round(s*(cb?450:357)),h=Math.round(s*(cb?510:561)),N=cb?3:4,rows=mode==='keys'?2:1
 out.width=w*N;out.height=h*rows
 renderer.setSize(w,h)
 const cam=new T.PerspectiveCamera(cb?16:22,w/h,.01,60)
 const fov=cam.fov*Math.PI/180
 const snaps=[]
 for(let i=0;i<N*rows;i++){
 let yaw=[0,-.78,-1.52,Math.PI][i],tgt=new T.Vector3(0,.931,0),size=2.057,alt=0
 if(cb){tgt.set(0,1.693,-.047);size=.378;alt=i==1?.014:-.005}
 if(mode==='keys'){
 yaw=i%3===2?-.59:.024
 r.display.traverse(o=>{if(o.morphTargetInfluences){
 const vals=[{}, {Blink:1}, {Focus:1}, {Exert:1}, {Pain:1}, {Smile:1}][i]
 for(let [k,ix] of Object.entries(o.morphTargetDictionary))o.morphTargetInfluences[ix]=vals[k]||0
 }})
 }
 if(mode==='whole'&&i>=2){
 pose(r,i===2?.16:.284,'冲刺',12)
 tgt.z=-.05
 yaw=i===2?1.76:2.85
 }
 if(mode==='up'){
 r.j('shoulder.L').rotation.set(2.84,.3,.05)
 r.j('shoulder.R').rotation.set(1.51,-.25,1.01)
 r.j('elbow.R').rotation.set(1.1,0,0)
 r.j('spine').rotation.set(.13,.55,.2)
 tgt.set(0,1.36,0);size=1.16
 }
 const l=size/(2*Math.tan(fov*.5))
 cam.position.copy(tgt).add(new T.Vector3(Math.sin(yaw)*l,alt,-Math.cos(yaw)*l));cam.lookAt(tgt)
 renderer.render(scene,cam);g.drawImage(renderer.domElement,i%N*w,Math.floor(i/N)*h)
 if(!i)snaps.push(renderer.info.render)
 }
 return {jpg:out.toDataURL('image/jpeg',.963),info:snaps[0]}
}`,async p=>{
 const {jpg,info}=await p.evaluate((...args)=>window.shot(...args),getBase64('拟合/人物/'+id+'.glb'),mode,+scale)
 putMedia('实验/'+where+'-'+id+'.jpg',jpg);console.log(id,where,info.triangles,info.calls)
})
