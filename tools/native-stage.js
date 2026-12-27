/** 原包动画审片。不写动画轨，只将每段全周期最低的鞋底对到地面。 */
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {recorder} from './encode.js'
export const names=['man-in-t-shirt','woman-in-sweater','jungle-explorer']
const base='/.local/resources/rigs/grab/'
const W=1920,H=1080,viewW=636,viewH=888
export const color={white:'#eef4f2',muted:'#adc1ca',teal:'#8ee9c8',amber:'#ffbb74'}
export function title(g,t,x,y,size,c=color.white,w=540,align='left'){g.fillStyle=c;g.font=w+' '+size+'px system-ui,-apple-system,sans-serif';g.textAlign=align;g.fillText(t,x,y)}
export function booth(w,h){
 const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
 r.setSize(w,h,false);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.02
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
 const scene=new T.Scene();scene.background=new T.Color(0x536579)
 const gen=new T.PMREMGenerator(r),env=new RoomEnvironment()
 scene.environment=gen.fromScene(env,.04).texture;scene.environmentIntensity=.47;env.dispose();gen.dispose()
 let plane=new T.Mesh(new T.PlaneGeometry(220,220),new T.MeshStandardMaterial({color:0x68798a,roughness:.83}))
 plane.rotation.x=-Math.PI*.5;plane.receiveShadow=true;scene.add(plane)
 scene.fog=new T.FogExp2(0x536579,.055)
 const camera=new T.PerspectiveCamera(22,w/h,.02,120)
 const key=new T.DirectionalLight(0xffedda,2.26)
 key.position.set(-3.4,6,3.7);key.shadow.mapSize.set(2048,2048)
 Object.assign(key.shadow.camera,{left:-1.75,right:1.75,top:2.05,bottom:-1.45,near:1,far:16})
 key.shadow.camera.updateProjectionMatrix()
 key.castShadow=true;key.shadow.normalBias=.0022;key.shadow.bias=-.00008;key.shadow.radius=3
 const rim=new T.DirectionalLight(0xbadfff,2.45);rim.position.set(2,2,-3)
 const fill=new T.DirectionalLight(0xf7ebd1,.54);fill.position.set(2,.7,2.4)
 scene.add(key,rim,fill)
 let stamp=document.createElement('canvas');stamp.width=stamp.height=256;let c=stamp.getContext('2d'),grad=c.createRadialGradient(128,128,0,128,128,127)
 grad.addColorStop(0,'#101c2ce0');grad.addColorStop(.41,'#111c2c7b');grad.addColorStop(1,'#17243300');c.fillStyle=grad;c.fillRect(0,0,256,256)
 const shadow=new T.Mesh(new T.PlaneGeometry(.98,1.46),new T.MeshBasicMaterial({map:new T.CanvasTexture(stamp),transparent:true,opacity:.49,depthWrite:false}))
 shadow.rotation.x=-Math.PI*.5;shadow.position.y=.0004;scene.add(shadow)
 function render(yaw,high=1.085,at=.91,dist=5.05){
 camera.position.set(Math.sin(yaw)*dist,high,Math.cos(yaw)*dist);camera.lookAt(0,at,.012)
 r.render(scene,camera);return r.domElement
 }
 return {r,scene,camera,render,shadow,key}
}
export async function native(tag){
 const [g,sole]=await Promise.all([new GLTFLoader().loadAsync(base+tag+'-rigged.glb'),fetch(base+tag+'-sole.json').then(r=>r.json())])
 const actor=g.scene
 actor.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;o.material.map.anisotropy=4}})
 const mixer=new T.AnimationMixer(actor);let now='',active;
 function show(name,t){
 if(now!==name){mixer.stopAllAction();active=g.animations.find(c=>c.name===name);mixer.clipAction(active).play();now=name}
 actor.position.y=-sole[name].ground;mixer.setTime(t%active.duration)
 actor.updateMatrixWorld(true)
 }
 return {actor,g,sole,mixer,show,tag}
}
export async function study(mode){
 const canvas=document.createElement('canvas'),sheet=document.createElement('canvas')
 canvas.width=W;canvas.height=H;sheet.width=1600;sheet.height=1350
 const g=canvas.getContext('2d'),book=sheet.getContext('2d'),room=booth(viewW,viewH)
 const models=await Promise.all(names.map(native));for(let m of models){room.scene.add(m.actor);m.actor.visible=false}
 const rec=mode==='still'?null:recorder(canvas,48,16800000)
 const shots=[['walk','走路',3,-.66,-.66,1],['run','跑步',3.125,-.72,-.72,1],['walk','走路 · 侧面',3,-Math.PI/2,-Math.PI/2,1],['run','跑步 · 侧面',3.125,-Math.PI/2,-Math.PI/2,1],['walk','走路 · 后侧',3,2.56,3.14,1],['run','跑步 · 后侧',3.125,2.56,3.14,1]]
 const keys=['灰衫男装','针织女装','户外装备']
 const samples=[.18,.64,.25,.37,.15,.54]
 for(let i=0;i<shots.length;i++){
 const [name,label,len,from,to,speed]=shots[i],n=Math.round(len*48)
 let snap=Math.round(samples[i]*48)
 for(let j=rec?0:snap;j<n;j+=rec?1:n){
 const t=j/48,u=j/(n-1),yaw=from+(to-from)*(.5-.5*Math.cos(u*Math.PI))
 g.fillStyle='#101922';g.fillRect(0,0,W,H)
 title(g,'人物试镜     /     Grab3D 原版走跑',42,57,27,color.teal,600)
 title(g,label,W/2,62,38,color.white,690,'center')
 title(g,'正常速度     ·     0'+(i+1)+' / 06',W-42,58,26,color.muted,520,'right')
 for(let k=0;k<3;k++){
 let m=models[k];m.actor.visible=true;m.show(name,t*speed)
 let x=k*642
 g.drawImage(room.render(yaw,1.135,.925,i===3?5.81:5.39),x,92)
 title(g,'0'+(k+1),x+34,1035,26,color.teal,620)
 title(g,keys[k],x+91,1036,28,color.white,610)
 title(g,Math.round(m.sole.rest.max[1]*100)+' cm',x+viewW-40,1035,24,color.muted,510,'right')
 m.actor.visible=false
 }
 g.fillStyle=color.teal;g.fillRect(0,H-5,W*(i+u)/shots.length,5)
 if(j===snap)book.drawImage(canvas,i%2*800,Math.floor(i/2)*450,800,450)
 if(rec)await rec.next(j===0)
 }
 }
 return {assets:names,source:'Grab3D CC0. Native walk/run, per-clip constant ground height. No limb overrides.',shots,result:rec?await rec.finish():null,sheet:sheet.toDataURL('image/jpeg',.968)}
}
