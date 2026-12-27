import * as T from 'three'
import {Traverse as Original} from 'old:sim'
import {Traverse} from '../src/traverse/sim.js'
import {athlete} from '../src/core/body.js'
import {v,PI,ease,clamp,lerp} from '../src/core/math.js'
import {harbor} from '../src/traverse/harbor.js'
import {ropePoint} from '../src/traverse/rope.js'
import {integrate} from '../src/traverse/course.js'
import {contactShade} from '../src/core/scenery.js'
import {recorder} from './encode.js'
const W=1440,H=810,w=710,h=664
function txt(g,t,x,y,n,col='#f3f6f9',weight=500,align='left'){
 g.font=weight+' '+n+'px system-ui, sans-serif';g.textAlign=align;g.fillStyle=col;g.fillText(t,x,y)
}
function newCanvas(width,height){
 const el=document.createElement('canvas');el.width=width;el.height=height;return el
}
window.secondStudy=async ({rows,mode})=>{
 const gfx=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
 gfx.setSize(w,h)
 const scene=new T.Scene(),env=harbor(scene,gfx),camera=new T.PerspectiveCamera(39,w/h,.03,136)
 const setups=[]
 for(let j of [0,1]){
 const r=await athlete('NovaGrip'),sim=new (j?Traverse:Original)(r,rows[j].config)
 if(!j)env.setCourse(sim.c)
 scene.add(r.actor)
 const marks=new T.Group();scene.add(marks)
 const shade=contactShade(marks,r,p=>sim.c.floor(p))
 setups.push({sim,shade,r,marks,j,trail:[],peak:0})
 }
 const canvas=newCanvas(W,H),g=canvas.getContext('2d',{alpha:false}),sheet=newCanvas(1440,810),board=sheet.getContext('2d')
 const rec=mode==='film'?recorder(canvas,60,12500000):null
 const clips=[
 {a:506,b:1132,rate:1,title:'回到起跳台',hint:'同一时刻再次请求起跳。观察右侧视线、重心和起跳节奏。',pick:800},
 {a:-58,b:26,rate:.25,title:'接绳前后',hint:'以手掌合拢帧对齐。小圆点每隔 1/30 秒标记一次握点。',pick:-2,relative:true,show:true},
 {a:-26,b:17,rate:.125,title:'握点轨迹',hint:'对比接触前后的握点位移。左侧虚线是单个物理步的校正。',pick:2,relative:true,show:true},
 {a:-29,b:126,rate:.5,title:'承重到松手',hint:'观察身体惯性、双脚跟随和松手后绳索的余摆。',pick:20,relative:true,close:true}
 ]
 const anchors=rows.map(q=>q.catchAt)
 function render(st,t,clip){
 const {sim:s,r,marks,j}=st
 for(let a of setups)a.r.actor.visible=a.marks.visible=a===st
 if(s.tick>t){s.reset(rows[j].config);st.peak=0;st.trail=[];st.break=null}
 const c=s.c
 while(s.tick<t){
 const exp=ropePoint(c,integrate(s.theta,s.omega,c.rope,{drag:.32})[0],0,integrate(s.yawRope,s.kickRope,c.rope,{drag:1.76})[0]),loose=s.loose
 s.step()
 const point=ropePoint(c,s.theta,0,s.yawRope)
 if(loose){
 const delta=exp.distanceTo(point)
 st.peak=Math.max(st.peak,delta)
 if(delta>.005)st.break=[exp,point]
 }
 st.trail.push({tick:s.tick,point})
 if(st.trail.length>41)st.trail.shift()
 }
 env.draw(s);st.shade()
 const cam=clip.show?v(c.hook,c.high+1.71,-c.hookS-.235):s.position.clone()
 if(!clip.show){cam.y+=clip.close?.458:.33;cam.z-=clip.close?.14:.18}
 const d=clip.show?7.41:clip.close?3.68:6.51
 const rot=clip.show?1.534:clip.close?2.044:1.326
 camera.position.copy(cam).add(v(d*Math.sin(rot),clip.show?.19:clip.close?.013:.938,d*Math.cos(rot)))
 camera.lookAt(cam);camera.updateMatrixWorld()
 gfx.render(scene,camera)
 const x=6+j*(w+8),y=65,color=j?'#78f3d3':'#ffbb7e'
 g.drawImage(gfx.domElement,x,y)
 txt(g,j?'B    预测运动握点':'A    假设握点静止',x+16,42,22,color,640)
 const cap=clip.show?'接触 '+(t-anchors[j]>0?'+':'')+(t-anchors[j])+' 帧':(s.state.plan?'等绳回摆':s.name)+'     '+(t/120).toFixed(2)+' 秒'
 txt(g,cap,x+w-18,42,19,'#cedce1',520,'right')
 if(clip.show){
 const project=p=>{p=p.clone().project(camera);return [x+(p.x+1)*w/2,y+(1-p.y)*h/2]}
 g.save();g.beginPath();g.rect(x,y,w,h);g.clip()
 g.lineWidth=1.6;g.strokeStyle='#0d1927';g.fillStyle=color
 for(let q of st.trail)if((q.tick-anchors[j])%4===0){
 g.beginPath();g.arc(...project(q.point),4,0,PI*2);g.fill();g.stroke()
 }
 if(st.break){g.strokeStyle='#fc724c';g.setLineDash([7,5]);g.lineWidth=3;g.beginPath();g.moveTo(...project(st.break[0]));g.lineTo(...project(st.break[1]));g.stroke();g.setLineDash([])}
 g.fillStyle='#0b1726da';g.fillRect(x+16,y+h-55,241,40)
 txt(g,'握点校正  '+(st.peak*100).toFixed(1)+' cm',x+29,y+h-28,20,color,610)
 g.restore()
 }
 }
 for(let [i,clip] of clips.entries()){
 const {a,b,rate,pick}=clip
 const frames=rec?Math.ceil((b-a)/(2*rate)):1
 let taken=false
 for(let n=0;n<frames;n++){
 const step=rec?Math.floor(a+n*2*rate):pick
 g.fillStyle='#0b1824';g.fillRect(0,0,W,H)
 for(let st of setups)render(st,step+(clip.relative?anchors[st.j]:0),clip)
 g.fillStyle='#1c4356';g.fillRect(0,729,W,4);g.fillStyle='#77e3c7';g.fillRect(0,729,W*(step-a)/(b-a),4)
 txt(g,'0'+(i+1),21,782,19,'#7ce4cb',620);txt(g,clip.title,66,783,24,'#f1fffb',650)
 txt(g,clip.hint,265,783,21,'#c3d3df')
 txt(g,clip.rate===1?'原速':clip.rate+' 倍速',W-25,783,19,'#c3d3df',570,'right')
 if(!taken&&step>=pick){board.drawImage(canvas,i%2*720,Math.floor(i/2)*405,720,405);taken=true}
 if(rec)await rec.next(!n)
 }
 }
 for(let st of setups)if(!st.sim.events.some(e=>e.type==='接绳'&&e.tick===anchors[st.j]&&e.label==='成功'))throw Error('动作版本与重放记录不一致')
 return {clips,result:rec?await rec.finish():null,sheet:sheet.toDataURL('image/jpeg',.951),events:setups.map(st=>st.sim.events.map(e=>[e.tick,e.label])),peak:setups.map(st=>st.peak)}
}
