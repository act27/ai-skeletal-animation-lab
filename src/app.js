import {identities,models,title,choices,family,target} from './lab-options.js'
import {plan,sequence,presets,parse} from './sequence.js'
import {compile} from './prompt.js'
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {rig,pose,point,V,smooth} from './motion.js'
const el=id=>document.getElementById(id)
const canvas=el('stage'),ctx=canvas.getContext('2d')
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.23
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const scene=new T.Scene()
const pm=new T.PMREMGenerator(renderer)
scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture
scene.environmentIntensity=.78
scene.background=new T.Color(0x25303f)
scene.fog=new T.FogExp2(0x25303f,.085)
function light(x,y,z,color,i){
 let l=new T.DirectionalLight(color,i);l.position.set(x,y,z);scene.add(l);return l
}
const key=light(4,7,-4,0xffe8da,3.3)
key.castShadow=true
key.shadow.mapSize.set(1024,1024)
Object.assign(key.shadow.camera,{top:3,bottom:-3,left:-3,right:3,near:.1,far:18})
key.shadow.normalBias=.015
light(-3,3,1,0xb3deff,2.2)
let floor=new T.Mesh(new T.PlaneGeometry(150,150),new T.MeshStandardMaterial({color:0x354154,roughness:1}))
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor)
let grid=new T.GridHelper(60,120,0x738598,0x64798c)
grid.position.y=.002;grid.material.transparent=true;grid.material.opacity=.32;scene.add(grid)
const rigs={}
const actors=typeof __LAB_ACTORS__==='undefined'?['NovaGrip','NovaPro','Nova']:__LAB_ACTORS__
if(!actors.length)throw Error('找不到可用的角色模型')
el('actor').replaceChildren(...actors.map(name=>new Option(identities[name],name)))
await Promise.all(actors.map(async name=>{
 const blob=await fetch('/assets/'+name+'.glb')
 if(!blob.ok)throw Error('模型未能加载 '+name)
 const r=rigs[name]=await rig(name,await blob.arrayBuffer())
 r.display??=r.root;scene.add(r.display);r.display.visible=false
 // Seeking and changing asset variants must not inherit the previously drawn pose.
 const bind=[]
 r.display.traverse(o=>{if(o.isBone||o.userData.joint||o===r.root)bind.push([o,o.position.clone(),o.quaternion.clone()])})
 r.prepare=()=>{for(let [o,p,q] of bind){o.position.copy(p);o.quaternion.copy(q)}}
}))
let custom={actions:parse(presets.连段),duration:3}
const cache=new Map()
function motionPlan(name,mode){
 if(!presets[mode]&&mode!=='自编')return null
 const key=name+mode
 if(!cache.has(key))cache.set(key,plan(rigs[name],mode==='自编'?custom.actions:parse(presets[mode]),mode==='自编'?custom.duration:3))
 return cache.get(key)
}
function camera(view,aspect,r,f,mode,ver){
 const ortho=['侧面','背面'].includes(view),fly=mode==='点火',s=r.s
 let height=(fly?3.55:r.human?2.28:2.95)*s
 let c=ortho?new T.OrthographicCamera(-height*aspect/2,height*aspect/2,height/2,-height/2,.01,80):new T.PerspectiveCamera(48,aspect,.01,80)
 let center=new V(0,s*(fly?1.57:r.human?.945:1.21),0)
 c.position.copy(center).add(new V(...({'侧面':[4,0,0],'背面':[0,0,4],'跟拍':[.54,.65,3.42],'斜前':[2.42,.39,-2.74]})[view]).multiplyScalar(s))
 c.lookAt(center)
 if(fly&&view==='跟拍'){
 // Use an image-space vertical shift for the kick, independent of pelvis motion.
 let k=smooth(f.u/.22),release=smooth((f.u-.22)/.79)
 c.fov=58+16*k-6*release
 c.position.set(.3*s,2.46*s,s*(2.65+.75*k))
 c.lookAt(0,1.67*s,0)
 c.updateProjectionMatrix();c.updateMatrixWorld()
 let m=point(r.root).lerp(point(r.j('shoulder.L')).lerp(point(r.j('shoulder.R')),.5),.5)
 let target=ver===0?.51+.15*smooth(f.u/.06)-.15*smooth((f.u-.06)/.35):.51+.227*k-.177*release
 let dy=(1-m.project(c).y)/2-target
 c.setViewOffset(1000*aspect,1000,0,dy*1000,1000*aspect,1000)
 }
 c.updateProjectionMatrix();c.updateMatrixWorld()
 return c
}
function render({name=actors[0],modelA=name,mode='冲刺',view='背面',base=0,t=0,width=1440,height=720,guides=true,labels=true,version=8,bones=false,sync='time'}={}){
 const w=base<0?width:width/2,h=height
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
 if(renderer.domElement.width!==w||renderer.domElement.height!==h)renderer.setSize(w,h,false)
 const info=[],phaseLock=mode==='冲刺'&&sync==='phase'&&base>=0
 const ratio=phaseLock?pose(rigs[name],0,mode,version).steps/pose(rigs[modelA],0,mode,base).steps:1
 for(let [index,ver] of (base<0?[version]:[base,version]).entries()){
 const main=base<0||index===1,actor=main?name:modelA,r=rigs[actor]
 r.prepare();r.display.visible=true
 const timeline=motionPlan(actor,mode)
 const localTime=t*(main?1:ratio)
 const f=timeline?sequence(timeline,localTime,!main):pose(r,localTime,mode,ver)
 grid.position.z=f.distance%.5
 const cam=camera(view,w/h,r,f,mode,ver)
 renderer.render(scene,cam)
 ctx.save();ctx.translate(w*index,0);ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();ctx.drawImage(renderer.domElement,0,0)
 const project=v=>{v.project(cam);return [(v.x+1)*w/2,(1-v.y)*h/2]}
 const at=k=>point(r.j(k))
 const torso=point(r.root).lerp(at('shoulder.L').lerp(at('shoulder.R'),.5),.5)
 const head=project(at('head')),scale=h/600
 const joints=['shoulder.L','shoulder.R','hip.L','hip.R','knee.L','knee.R','ankle.L','ankle.R'].map(k=>project(at(k)))
 const pivots=[]
 for(let side of f.support){
 const p=f.pivots?.[side]
 const bone=(p&&r.human?'toe.':'ankle.')+side
 const hit=r.j(bone).localToWorld(new V(...(p||[0,-r.h,-.08])))
 pivots.push({side,bone,y:hit.y,xy:project(hit)})
 }
 info.push({ver,actor,localTime,steps:f.steps,pivots,act:f.act,attack:f.attack,distance:f.distance,screen:project(torso)[1]/h,joints,head,support:f.support,phase:f.phase})
 if(bones){
 ctx.lineWidth=2.8*scale;ctx.lineJoin='round'
 for(let [side,col] of [['L','#6ddaff'],['R','#ffb569']]){
 ctx.strokeStyle=ctx.fillStyle=col
 let pts=['ankle','knee','hip','shoulder','elbow','hand'].map(n=>project(at(n+'.'+side)))
 ctx.beginPath()
 pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke()
 for(let [x,y] of pts){ctx.beginPath();ctx.arc(x,y,3.2*scale,0,Math.PI*2);ctx.fill()}
 }
 }
 if(guides){
 if(view==='侧面'&&mode!=='点火'){
 ctx.strokeStyle='#acc4d1a8';ctx.lineWidth=scale
 for(let i=-8;i<=8;i++){
 let [px,py]=project(new V(0,0,i*.25+f.distance%1))
 ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px,py+(i%4===0?11:5)*scale);ctx.stroke()
 }
 }

 let x=project(new V(0,1,0))[0]
 ctx.lineWidth=1.3*scale;ctx.strokeStyle='#a5f5edaa';ctx.setLineDash([6*scale,6*scale])
 ctx.beginPath();ctx.moveTo(x,h*.11);ctx.lineTo(x,h*.92);ctx.stroke();ctx.setLineDash([])
 ctx.fillStyle='#ffad51';ctx.beginPath();ctx.arc(...head,4*scale,0,Math.PI*2);ctx.fill()
 for(let {xy:[u,v]} of pivots){
 ctx.fillStyle='#71ffcf';ctx.beginPath();ctx.ellipse(u,v,22*scale,3*scale,0,0,Math.PI*2);ctx.fill()
 }
 }
 if(labels){
 ctx.fillStyle='#0a111ace';ctx.fillRect(0,0,w,45*scale)
 ctx.font='600 '+16*scale+'px system-ui';ctx.fillStyle=main?'#79f3cf':'#ffc18b'
 ctx.fillText((main?'B  ':'A  ')+(timeline?(main?'交接':'硬切')+' · '+f.act:mode==='点火'?(main?'延后回升':'过早回升'):title(actor,ver)),18*scale,29*scale)
 ctx.textAlign='right';ctx.fillStyle='#f3f6fa';ctx.fillText(identities[actor]+'   /   '+mode+'   /   '+view,w-17*scale,29*scale)
 ctx.font=14*scale+'px monospace'
 let tag=mode==='点火'?'投影 '+(100*info.at(-1).screen).toFixed(1)+'%':f.support.map(x=>x==='L'?'左':'右').join(' + ')||'腾空'
 ctx.fillText(tag+'   '+(mode==='冲刺'?(f.phase*100).toFixed(1)+'%   ':'')+localTime.toFixed(3)+' s',w-18*scale,h-16*scale)
 if(index){ctx.fillStyle='#101419';ctx.fillRect(0,0,3,h)}
 }
 ctx.restore();r.display.visible=false
 }
 return info
}
let running=true,frame=0,lap=0,last=performance.now(),count=360,actions=[]
let previousFamily='',previousMode=''
function choose(id,items,value){
 const box=el(id)
 box.replaceChildren(...items.map(([v,l])=>new Option(l,v)))
 box.value=String(value)
 if(box.selectedIndex<0)box.selectedIndex=0
}
function controls(){
 const sprint=el('mode').value==='冲刺',pair=el('pair').value!=='-1'
 el('versionWrap').hidden=!sprint;el('modelWrap').hidden=!sprint||!pair
 el('sync').hidden=!sprint||!pair;el('cycles').hidden=!sprint
}
function setTimeline(req={}){
 const mode=el('mode').value,name=el('actor').value
 const schedule=motionPlan(name,mode),sprint=mode==='冲刺'
 const isSame=previousFamily===family(name)&&previousMode===mode
 const single=el('pair').value==='-1'
 const base=req.base??(single?-1:isSame?+el('pair').value:sprint?8:0)
 const vs=choices(name)
 const variant=req.version!=null||req.gear!=null||!isSame?target(name,req):+el('version').value
 const list=schedule||mode==='点火'?[[0,schedule?'硬切':'提前回升']]:
 [...(sprint?vs:[8]),7,6,5,4,3,2,1,0].map(n=>[n,'V'+n+'　'+title(name,n)])
 list.push([-1,'只看 B'])
 choose('pair',list,base)
 choose('version',vs.map(n=>[n,'V'+n+'　'+title(name,n)]),variant)
 choose('modelA',[['same','同模型'],...models(name).filter(k=>rigs[k]).map(k=>[k,identities[k]])],isSame?el('modelA').value:'same')
 if(req.sync)el('sync').value=req.sync
 previousFamily=family(name);previousMode=mode
 controls()
 count=Math.round((schedule?.duration||3)*120)
 actions=schedule?.actions|| (mode==='点火'?[{at:0,name:'悬停'},{at:.6,name:'点火'},{at:.82,name:'回升'},{at:1.61,name:'平飞'}]:[{at:0,name:mode}])
 el('time').max=count-1
 el('cues').replaceChildren(...actions.map(({name,at},i)=>{
 let b=document.createElement('button')
 b.textContent=name+'　'+at.toFixed(2)+'s'
 b.style.flex=((actions[i+1]?.at??count/120)-at)+' 1 0'
 b.onclick=()=>seek(Math.ceil(at*120-1e-5))
 return b
 }))
}
function show(){
 const n=Math.floor(frame),t=(n+lap)/120
 el('time').value=n;el('counter').textContent=t.toFixed(3)+' s   '+n+' / '+(count-1)
 const name=el('actor').value,mode=el('mode').value
 const frames=render({name,modelA:mode==='冲刺'&&el('modelA').value!=='same'?el('modelA').value:name,
 mode,view:el('view').value,base:+el('pair').value,guides:el('guides').checked,
 version:mode==='冲刺'?+el('version').value:8,sync:el('sync').value,bones:el('bones').checked,t})
 const info=frames.at(-1)
 if(mode==='冲刺'){
 const board=el('cycles')
 if(board.childElementCount!==frames.length)board.replaceChildren(...frames.map(()=>document.createElement('span')))
 board.classList.toggle('single',frames.length===1)
 frames.forEach((f,i)=>{
 const line=(i===frames.length-1?'B':'A')+'　'+f.steps.toFixed(2)+' 步/秒 · 周期 '+(100*f.phase).toFixed(1)+'% · '+f.localTime.toFixed(3)+' s'
 board.children[i].textContent=line
 })
 }
 const event=actions.findLastIndex(e=>e.at<=t+1e-8)
 for(let i=0;i<actions.length;i++)el('cues').children[i].classList.toggle('active',i===event)
 el('event').textContent=actions[event].name+'　'+info.distance.toFixed(2)+' m　'+(info.support.map(x=>x==='L'?'左脚':'右脚').join(' · ')||'无计划支撑')
}
function play(v){last=performance.now();running=v;el('play').textContent=v?'暂停':'播放'}
function seek(n){play(false);lap=0;frame=((n%count)+count)%count;show()}
el('play').onclick=()=>play(!running)
el('time').oninput=e=>seek(+e.target.value)
function advance(d){
 const cycle=['冲刺','跑步','慢走'].includes(el('mode').value)
 play(false)
 const t=Math.floor(frame)+d
 if(cycle&&t>=count)lap+=count
 if(cycle&&t<0)lap=Math.max(0,lap-count)
 frame=(t+count)%count;show()
}
el('prev').onclick=()=>advance(-1);el('next').onclick=()=>advance(1)
document.onkeydown=e=>{if(e.target.matches('input[type=text],#words,select')||e.metaKey||e.ctrlKey)return
 if(e.code==='Space'){e.preventDefault();play(!running)}
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();advance(e.code==='ArrowLeft'?-1:1)}}
for(let id of ['actor','mode','view','pair','version','sync','modelA','guides','bones'])el(id).onchange=()=>{
 if(id==='mode'||id==='actor'){
 if(id==='mode')frame=0
 lap=0
 if(el('mode').value==='点火')el('view').value='跟拍'
 setTimeline()
 }
 controls();show()
}
function apply(text){
 const req=compile(text)
 const actor=req.name||el('actor').value
 if(!Object.hasOwn(rigs,actor))throw Error('本地未安装该角色，请选择可用模型')
 if(req.mode==='冲刺')target(actor,req)
 if(req.base>0&&(req.mode!=='冲刺'||![1,2,3,4,5,6,7,...choices(actor)].includes(req.base)))throw Error('该角色没有此对照版本')
 if(req.mode==='自编'){custom=req;cache.clear()}
 for(let [key,id] of Object.entries({name:'actor',view:'view',rate:'rate',mode:'mode'}))if(req[key]!=null)el(id).value=req[key]
 setTimeline(req)
 frame=0;lap=0;play(true);show()
 el('hint').textContent='回放 '+actions.map(e=>e.name).join(' → ')+'　·　'+(count/120).toFixed(2)+' 秒'
 return req
}
el('prompt').onsubmit=e=>{e.preventDefault();try{apply(el('words').value)}catch(error){el('hint').textContent=error.message+'。请用逗号分隔，动作后可写持续秒数。'}}
function tick(now){
 if(running){
 frame+=Math.max(0,Math.min(100,now-last))*.12*+el('rate').value
 if(frame>=count){
 if(['冲刺','跑步','慢走'].includes(el('mode').value))lap+=count
 frame%=count
 }
 show()
 }
 last=now;requestAnimationFrame(tick)
}
window.lab={render,canvas,rigs,camera,pose,apply,seek,play,show}
if(!location.search.includes('capture'))requestAnimationFrame(tick)
setTimeline();show()
