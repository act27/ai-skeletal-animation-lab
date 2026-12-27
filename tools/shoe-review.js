import {isolatedView,getBase64,putMedia} from './isolated-view.js'
const [label='分掌',names='原版,硬区,分掌',version='12']=process.argv.slice(2)
await isolatedView('shoe-review',`
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {rig,pose,point} from './src/motion.js'
const canvas=document.createElement('canvas'),g=canvas.getContext('2d')
const w=460,h=332
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.setSize(w,h)
renderer.outputColorSpace=T.SRGBColorSpace
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15
const scene=new T.Scene()
const pm=new T.PMREMGenerator(renderer)
scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture
scene.environmentIntensity=.8;scene.background=new T.Color(0x203045)
for(let [x,y,z,c,v] of [[-2,4,-3,0xfff3dd,3.1],[2,1,1.4,0xb3eeff,2.4],[-3,.4,2,0xffdc9f,1.1]]){
 let key=new T.DirectionalLight(c,v);key.position.set(x,y,z);scene.add(key)
}
const cam=new T.OrthographicCamera(-.238,.238,.238*h/w,-.238*h/w,.001,50)
const grid=new T.GridHelper(2,40,0xffcc97,0x445768)
scene.add(grid)
const phases=[.06,.186,.231,.92]
window.sheet=(n)=>{canvas.width=phases.length*w;canvas.height=n*h}
window.draw=async function(base64,name,j,version){
 const file=Uint8Array.from(atob(base64),s=>s.charCodeAt(0))
 const r=await rig('Nova',file.buffer)
 scene.add(r.display)
 r.display.traverse(o=>{if(o.isMesh)o.visible=/^(Track_shoeL|InstepL|Kinetic_tightsL)/.test(o.name)})
 for(let i=0;i<phases.length;i++){
 const phase=phases[i]
 const f=pose(r,phase*2/4.59,'冲刺',version)
 const ank=point(r.j('ankle.L')),toe=point(r.j('toe.L'))
 const at=ank.clone().lerp(toe,.52)
 at.y+=.007
 if(i<3)at.y=Math.max(.094,at.y)
 else at.y-=.015
 cam.position.copy(at).add(new T.Vector3(...(i===0?[1,.23,-.82]:i===3?[-1,-.44,-.32]:[1,.018,-.08])))
 cam.lookAt(at)
 grid.position.z=(f.distance%.05)
 grid.visible=i!==3
 renderer.render(scene,cam)
 g.drawImage(renderer.domElement,i*w,j*h)
 g.fillStyle='#86f3db';g.font='600 16px system-ui'
 g.fillText(name+'  ·  '+ (phase*100).toFixed(1)+'%',i*w+12,j*h+22)
 }
 scene.remove(r.display)
}
window.snapshot=()=>canvas.toDataURL('image/jpeg',.96)
`,async p=>{
 let list=names.split(',')
 await p.evaluate(n=>window.sheet(n),list.length)
 for(let [j,id] of list.entries()){
 const file=id==='原版'?'assets/Nova.glb':'拟合/鞋底/'+id+'.glb'
 await p.evaluate((...args)=>window.draw(...args),getBase64(file),id,j,+version)
 }
 putMedia('实验/鞋底回看-'+label+'.jpg',await p.evaluate(()=>window.snapshot()))
})
