import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {v,rotation,PI,lerp,rad,clamp} from '../src/core/math.js'
import {athlete,tint} from '../src/core/body.js'
import {Arena} from '../src/arena/sim.js'
import {Traverse} from '../src/traverse/sim.js'
import {ropePoint} from '../src/traverse/rope.js'
import {recorder} from './encode.js'
const W=1440,H=810,px='#83ecd6',white='#eff4f2',warm='#ffba65',soft='#b0c1c7'
const reel=[
 {name:'扭身出拳',cfg:{routine:'三段压制',mode:'对练'},span:[18,168],speed:.5,az:-.64,note:'先盯住对手，出拳时呼气。看两拳之间嘴和眉有没有复位。',pick:98},
 {name:'受击反应',cfg:{mode:'对练'},span:[160,260],speed:.32,az:.59,note:'接触后闭眼、收眉，身体被带开，再重新找回对手。',pick:207},
 {name:'撑过台沿',cfg:{lane:'海岬'},span:[368,601],speed:.62,az:.61,note:'双手负重，膝盖越过台沿后抬眼寻找下一个目标。',pick:520},
 {name:'绳摆松手',cfg:{lane:'海岬'},span:[735,956],speed:.52,az:.071,note:'由握位移向落台，观察松手后的眼神和着地缓冲。',pick:827},
 {name:'跑后站定',cfg:{lane:'海岬'},span:[1044,1552],speed:1,az:.21,note:'减速后仍有呼吸，眼神和面部肌肉逐渐放松。',pick:1229},
 {name:'截断反击',cfg:{routine:'截断反击',mode:'对练'},span:[21,382],speed:1,az:.62,note:'以原速回看撤招、反打、腾空和命中停顿。',pick:148}
]
function label(g,s,x,y,sz,col=white,bold=500,align='left'){
 g.fillStyle=col;g.textAlign=align;g.font=bold+' '+sz+'px -apple-system,system-ui';g.fillText(s,x,y)
}
function scene(env){
 const s=new T.Scene();s.environment=env;s.environmentIntensity=.58;s.background=new T.Color(0x213341)
 for(let [x,y,z,c,l] of [[-3.05,3.6,-3.84,0xffefd7,2.236],[3.12,1.41,-2.2,0xaddfff,.89],[.97,2.23,2.82,0x8fe5ff,2.69],[-2,1,2,0xfbc7af,1.46]]){
 const light=new T.DirectionalLight(c,l);light.position.set(x,y,z);s.add(light)
 }
 return s
}
function bar(g,x,y,w,k,title,val,col=px){
 label(g,title,x,y,18,soft)
 label(g,Math.round(val*100)+'%',x+w,y,18,white,510,'right')
 g.fillStyle='#2b424e';g.fillRect(x,y+11,w,5);g.fillStyle=col;g.fillRect(x,y+11,w*val,5)
}
export async function study(mode='still'){
 const can=document.createElement('canvas');can.width=W;can.height=H
 const g=can.getContext('2d'),book=document.createElement('canvas');book.width=1440;book.height=1215
 const sheet=book.getContext('2d')
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
 renderer.setSize(708,532)
 const cam=new T.PerspectiveCamera(22,708/532,.02,110)
 const pm=new T.PMREMGenerator(renderer),room=pm.fromScene(new RoomEnvironment(),.04).texture
 const scenes=await Promise.all([true,false].map(async acting=>{
 const space=scene(room),hero=await athlete('Harbor'),op=await athlete('NovaGrip')
 hero.hasEyes=acting
 space.add(hero.actor)
 const match=new Arena([hero,op]),park=new Traverse(hero)
 const line=new T.Mesh(new T.CylinderGeometry(.016,.016,1,14),new T.MeshStandardMaterial({color:0xe5b269}))
 space.add(line)
 const tail=Array.from({length:11},(_,i)=>{
 const r=i===10?.028:i===9?.025:.016
 const o=new T.Mesh(new T.CylinderGeometry(r,r,1,12),new T.MeshStandardMaterial({color:i>8?0x974f2b:0xe9c084}))
 space.add(o);return o
 })
 const ground=new T.GridHelper(22,44,0x3c5e66,0x334959)
 space.add(ground)
 return {space,hero,op,match,park,line,ground,tail}
 }))
 const rec=mode==='still'?null:recorder(can,60),shots=[]
 for(let [i,clip] of reel.entries()){
 const {name,cfg,note,span:[a,b],az,speed,pick}=clip,course=!!cfg.lane
 for(let set of scenes){
  set.sim=course?set.park:set.match
  set.sim.reset(cfg)
  set.line.visible=name==='绳摆松手'
  set.ground.visible=!course
  set.tail.forEach(o=>o.visible=set.line.visible)
 }
 const total=rec?Math.round((b-a)/2/speed)+1:1
 let got=false
 for(let k=0;k<total;k++){
 const t=rec?Math.min(b,a+Math.round(k*speed*2)):pick
 for(let {sim} of scenes)while(sim.tick<t)sim.step()
 const {sim,hero:r}=scenes[0],h=r.j('head').getWorldPosition(v())
 const at=h.clone().add(v(0,-.042,-.022))
 const heading=(course?0:sim.fighters[0].yaw)+PI+az
 cam.position.copy(at).add(v(Math.sin(heading)*1.409,.039,Math.cos(heading)*1.409));cam.lookAt(at)
 g.fillStyle='#0c1923';g.fillRect(0,0,W,H)
 for(let j=0;j<2;j++){
 const x=9+714*j,{space,sim:s,line,tail}=scenes[1-j]
 if(line.visible){
 const p=s.c.anchor,end=ropePoint(s.c,s.theta,.239,s.yawRope)
  for(let n=0;n<tail.length;n++){
 const o=tail[n],a=s.tail.points[n],b=s.tail.points[n+1]
 o.position.copy(a).lerp(b,.5);o.scale.y=a.distanceTo(b)+.003
 o.quaternion.setFromUnitVectors(v(0,1,0),a.clone().sub(b).normalize())
 }
 line.position.copy(p).lerp(end,.5)
 line.scale.y=p.distanceTo(end)
 line.quaternion.setFromUnitVectors(v(0,1,0),p.clone().sub(end).normalize())
 }
 renderer.render(space,cam);g.drawImage(renderer.domElement,x,59)
 label(g,j?'B    视线、呼吸与表情':'A    只有身体动作',x+16,39,23,j?px:warm,600)
 label(g,j?'陆澈  /  表演层':'同帧，同镜头',x+688,39,18,soft,520,'right')
 }
 const weights=r.act.weights
 label(g,String(i+1).padStart(2,'0'),29,651,21,px,630)
 label(g,name,86,651,26)
 label(g,note,28,704,21,soft)
 const starts=[766,987,1208]
 for(let [j,[a,b,c]] of [['专注',weights.Focus,px],['呼气发力',weights.Exert,warm],['受击',weights.Pain,'#f47d70'],['吸气',weights.Inhale,'#74c5e6'],['闭眼',r.act.lid,white],['放松微笑',weights.Smile,px]].entries()){
 bar(g,starts[j%3],j<3?629:692,181,0,a,b,c)
 }
 g.fillStyle='#28414c';g.fillRect(22,738,1396,3);g.fillStyle=px;g.fillRect(22,738,1396*clamp((t-a)/(b-a)),3)
 label(g,course?'潮线  /  海岬':'回声  /  对练',26,785,18,soft)
 label(g,(speed===1?'原速':speed+' 倍速')+'      '+t+' 帧  ／  120 Hz',1410,785,18,white,560,'right')
 if(!got&&t>=pick){sheet.drawImage(can,(i%2)*720,Math.floor(i/2)*405,720,405);got=true}
 if(rec)await rec.next(k===0)
 }
 shots.push({...clip,total})
 }
 return {shots,result:rec?await rec.finish():null,sheet:book.toDataURL('image/jpeg',.965)}
}
