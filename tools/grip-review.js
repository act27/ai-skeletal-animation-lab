import {isolatedView,getBase64,putMedia} from './isolated-view.js'
const [label='指节',names='指节一',frames='840',view='手']=process.argv.slice(2)
await isolatedView('grip-review',`
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {rig} from './src/motion.js'
import {v,rotation} from './src/core/math.js'
import {Traverse} from './src/traverse/sim.js'
import {Arena} from './src/arena/sim.js'
import {sleeve,tailStart,tailCount,thickness} from './src/traverse/rope.js'
import {mesh} from './src/core/scenery.js'
const canvas=document.createElement('canvas'),g=canvas.getContext('2d'),w=412,h=348
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.setSize(w,h);renderer.outputColorSpace=T.SRGBColorSpace
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.14
const scene=new T.Scene(),pm=new T.PMREMGenerator(renderer)
scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture
scene.environmentIntensity=.69;scene.background=new T.Color(0x223247)
for(let [x,y,z,c,d] of [[-2,4,-3,0xfff3dd,3],[2,1,1.4,0xb3eeff,2.34],[-3,.4,2,0xffdc9f,1.13]]){
 let key=new T.DirectionalLight(c,d);key.position.set(x,y,z);scene.add(key)
}
let steel=new T.MeshStandardMaterial({color:0x6d99a7}),ropes=new T.Group()
scene.add(ropes)
const mat=c=>new T.MeshStandardMaterial({color:c})
const hmat={ivory:mat(0xf1ddae),dark:mat(0x485564),orange:mat(0xff8c3d)}
let wall=mesh(scene,new T.BoxGeometry(5.54,1.72,5.81),steel,[0,.86,-9.94-5.81/2])
window.sheet=n=>{canvas.width=4*w;canvas.height=n*h}
window.draw=async (base64,name,j,frame,view)=>{
 const file=Uint8Array.from(atob(base64),s=>s.charCodeAt(0))
 let r=await rig('Nova',file.buffer),actor=new T.Group();r.actor=actor;actor.add(r.display);scene.add(actor)
 let s
 const fight=view==='拳'
 if(fight){
 let m=await rig('Nova',file.buffer);m.actor=new T.Group();m.actor.add(m.display)
 s=new Arena([r,m]);s.reset({routine:'三段压制'})
 }else{s=new Traverse(r)}
 for(let t=0;t<frame;t++)s.step()
 let target,range=.46
 wall.visible=!fight&&frame>300&&frame<575
 ropes.clear();ropes.visible=!fight&&!wall.visible
 if(fight){target=r.j('hand.L').localToWorld(v(0,-.057,0));range=.315}
 else if(wall.visible){target=r.j('hand.L').localToWorld(v(0,-.075,0));range=.327}
 else{
 const t=s.theta
 let pole=new T.Group();ropes.add(pole)
 pole.position.copy(s.c.anchor);pole.rotation.set(t,0,s.yawRope,'XYZ')
 let L=s.c.rope+tailStart
 mesh(pole,new T.CylinderGeometry(thickness,thickness,L,24),hmat.orange,[0,-L/2,0])
 for(let [u,d,h,k] of sleeve)mesh(pole,new T.CylinderGeometry(d,d,h,26),hmat[k],[0,-s.c.rope-u,0])
 for(let k=0;k<tailCount;k++){
 let a=s.tail.points[k],b=s.tail.points[k+1],len=a.distanceTo(b),d=k===10?.028:k===9?.025:thickness
 let tip=mesh(ropes,new T.CylinderGeometry(d,d,len+.004,16),k===9?hmat.dark:hmat.orange)
 tip.position.lerpVectors(a,b,.5);tip.quaternion.setFromUnitVectors(v(0,1,0),a.clone().sub(b).normalize())
 }
 target=pole.localToWorld(v(0,-s.c.rope-.07,0))
 }
 if(view==='上身'){range=1.23;target=r.j('head').localToWorld(v(0,.051,-.063))}
 const cam=new T.OrthographicCamera(-range/2,range/2,range*h/(2*w),-range*h/(2*w),.001,10)
 const views=[[-1,.51,-.62],[1,.38,-.43],[-.34,.18,-1],[.417,1.13,.51]]
 if(wall.visible)views.splice(0,4,[-1,.21,.5],[1,.46,.39],[.03,1,-.09],[.453,.051,1])
 for(let i=0;i<4;i++){
 cam.position.copy(target).add(v(...views[i]));cam.lookAt(target);renderer.render(scene,cam)
 g.drawImage(renderer.domElement,i*w,j*h)
 g.fillStyle='#99f4df';g.font='600 16px system-ui'
 g.fillText(name+'    /    '+frame,i*w+12,j*h+23)
 }
 scene.remove(actor)
}
window.snapshot=()=>canvas.toDataURL('image/jpeg',.96)
`,async p=>{
 const list=names.split(','),times=frames.split(',').map(Number)
 await p.evaluate(n=>window.sheet(n),list.length*times.length)
 let j=0
 for(let id of list)for(let frame of times){
 const path=id==='老版'?'assets/NovaPro.glb':'拟合/手部/'+id+'.glb'
 await p.evaluate((...x)=>window.draw(...x),getBase64(path),id,j++,frame,view)
 }
 putMedia('实验/指节回看-'+label+'.jpg',await p.evaluate(()=>window.snapshot()))
})
