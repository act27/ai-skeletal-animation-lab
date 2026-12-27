import * as T from 'three'
import {clamp,v,lerp} from './math.js'
export const el=id=>document.getElementById(id)
export const capture=new URLSearchParams(location.search).has('capture')
export function viewport(){
 const canvas=el('viewport')
 const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:capture,powerPreference:'high-performance'})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.035,180)
 let zoom=1,azimuth=0,lift=0,drag=null,scale=1
 function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight
 renderer.setPixelRatio(capture?1:Math.min(devicePixelRatio,1.8,Math.max(1,Math.sqrt(2400000/(w*h))))*scale)
 renderer.setSize(w,h,false)
 camera.aspect=w/h;camera.updateProjectionMatrix()
 }
 addEventListener('resize',resize)
 canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]})
 canvas.addEventListener('pointermove',e=>{
 if(!drag)return
 azimuth-=.008*(e.clientX-drag[0]);lift=clamp(lift+.006*(e.clientY-drag[1]),-.235,1.07)
 drag=[e.clientX,e.clientY]
 })
 canvas.addEventListener('lostpointercapture',()=>drag=null)
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(.00073*e.deltaY),.54,2.2)},{passive:false})
 el('camera').onchange=()=>{azimuth=lift=0;zoom=1}
 resize()
 return {scene,camera,renderer,canvas,
 reset(){azimuth=lift=0;zoom=1},
 resolution(k){scale=k;resize()},
 frame(at,rot,tilt,distance,fov=35){
 const y=rot+azimuth,x=clamp(tilt+lift,-.138,1.44)
 const d=distance*zoom*Math.max(1,1.1/camera.aspect)
 camera.fov=fov
 camera.position.copy(at).add(v(Math.sin(y)*Math.cos(x),Math.sin(x),Math.cos(y)*Math.cos(x)).multiplyScalar(d))
 camera.lookAt(at);camera.updateProjectionMatrix();camera.updateMatrixWorld()
 },
 render(){renderer.render(scene,camera)}
 }
}
export function fixedLoop(api,dt=1/120){
 let skip=0,paused=false,acc=0,last=performance.now(),fps=60,stats=[],lastDraw=0
 function pause(p){paused=p;el('pause').textContent=p?'继续':'暂停';last=performance.now();acc=0}
 const step=()=>{pause(true);api.step();api.draw()}
 el('pause').onclick=()=>pause(!paused)
 el('step').onclick=step
 function update(now){
 let delta=Math.max(0,now-last)/1000;last=now
 if(skip>0&&!paused&&!document.hidden){
 const deadline=performance.now()+6
 do{api.step();skip--}while(skip>0&&performance.now()<deadline)
 acc=0;delta=0
 }
 if(!paused&&!document.hidden){
 acc+=Math.min(delta,.1)*+el('speed').value
 while(acc+1e-9>=dt){api.step();acc-=dt}
 }
 if(!paused||now-lastDraw>32){api.draw();lastDraw=now}
 if(delta>0&&delta<.25){stats.push(delta);if(stats.length>100)stats.shift();fps=stats.length/stats.reduce((s,n)=>s+n,0)}
 requestAnimationFrame(update)
 }
 const keys=e=>{
 if(e.target.matches('select,input')||e.altKey||e.ctrlKey||e.metaKey)return
 if(e.code==='KeyP'){e.preventDefault();pause(!paused)}
 if(e.code==='Period'){e.preventDefault();step()}
 }
 addEventListener('keydown',keys)
 if(!capture)requestAnimationFrame(update)
 document.addEventListener('visibilitychange',()=>{last=performance.now();acc=0})
 return {pause,step,seekAhead(n){skip=Math.max(0,Math.floor(n))},get skipping(){return skip},get paused(){return paused},get fps(){return fps}}
}
export function wireOverlay(scene,r,color){
 const pairs=[]
 r.root.traverse(o=>{if(o.isBone&&o.parent.isBone&&!o.name.includes('finger'))pairs.push([o,o.parent])})
 const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(6*pairs.length),3)
 g.setAttribute('position',pos)
 const l=new T.LineSegments(g,new T.LineBasicMaterial({color,transparent:true,opacity:.92,depthTest:false,depthWrite:false,toneMapped:false}))
 l.frustumCulled=false;l.renderOrder=80;scene.add(l)
 return show=>{
 l.visible=show
 if(!show)return
 for(let i=0;i<pairs.length;i++)for(let k=0;k<2;k++){let p=pairs[i][k].getWorldPosition(v());pos.setXYZ(i*2+k,p.x,p.y,p.z)}
 pos.needsUpdate=true
 }
}
