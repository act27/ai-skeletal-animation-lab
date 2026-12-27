// 同一资产原速验片。完全复用运动控制器，未对关节、输入和接触事件做二次修饰。
import * as T from 'three'
import {v,PI,clamp} from '../src/core/math.js'
import {athlete,tint} from '../src/core/body.js'
import {environment,keyLight,contactShade} from '../src/core/scenery.js'
import {pose} from '../src/motion.js'
import {parse,presets,plan,sequence} from '../src/sequence.js'
import {Arena} from '../src/arena/sim.js'
import {moves} from '../src/arena/moves.js'
import {Traverse,labels} from '../src/traverse/sim.js'
import {ropePoint} from '../src/traverse/rope.js'
import {recorder} from './encode.js'
const paired=(...items)=>items.map(([t,id,dir])=>({tick:Math.round(t*120),id,dir}))
const shots=[
 {move:'慢走',name:'慢走',dur:3.7,note:'脚跟落地、重心前移、后脚离地',sample:1.13},
 {move:'跑步',name:'常速跑',dur:3.1,note:'支撑与腾空，肩髋反向摆动',sample:.90},
 {move:'冲刺',name:'全速冲刺',dur:3.3,note:'前掌着地、后蹬、收腿前摆',sample:1.12},
 {seq:'接步',name:'从走到停',dur:3.24,note:'慢走  →  跑步  →  冲刺  →  急停',sample:2.23},
 {seq:'中断',name:'中途改动作',dur:3.18,note:'冲刺  →  急停未完再加速  →  急停  →  出拳转格挡',sample:2.04},
 {duel:{distance:2.05,schedule:paired([.31,'+W'],[.82,'-W'],[1.04,'+S'],[1.59,'-S'],[1.78,'+A'],[2.38,'-A'],[2.47,'+D'],[3.24,'-D'],[3.46,'slip',-1],[4.2,'block'])},name:'脚步与防守',dur:4.93,note:'前移  →  后退  →  左右移步  →  侧闪  →  格挡',sample:2.44,back:true},
 {duel:{routine:'三段压制',mode:'固定'},name:'攻击衔接',dur:5.21,note:'探拳  →  后手直击  →  摆拳  →  横扫  →  穿风掌  →  震地',sample:2.035},
 {duel:{routine:'截断反击',mode:'对练'},name:'打断与反应',dur:4.86,note:'横扫起手撤招  →  侧闪反打  →  升膝  →  格挡与反击',sample:1.96},
 {course:true,name:'连续越障',dur:10.04,note:'助跑  →  撑越矮墙  →  攀上高台  →  跃起抓绳  →  落地',sample:4.07},
 {move:'慢走',speed:.38,name:'慢走复看',dur:3.16,note:'慢放与原速取自同一动作',sample:1.55},
 {move:'冲刺',speed:.25,name:'冲刺复看',dur:3.61,note:'左侧看前掌和膝盖，右侧看脊柱和左右脚宽',sample:1.22},
 {seq:'急停',speed:.5,name:'急停复看',dur:3.24,note:'最后两步与刹停后的重心恢复',sample:2.33}
]
const W=1600,H=900,h=741,w=791,pad=6,fps=60
const paper='#e8efef',fog='#a9bec9',accent='#7ce2c6',gold='#ffc274'
function label(g,t,x,y,size,color=paper,weight=520,align='left'){
 g.textAlign=align;g.fillStyle=color;g.font=weight+' '+size+'px -apple-system, BlinkMacSystemFont, system-ui';g.fillText(t,x,y)
}
function block(scene,dims,p,col,glow=false){
 const m=new T.Mesh(new T.BoxGeometry(...dims),glow?new T.MeshBasicMaterial({color:col}):new T.MeshStandardMaterial({color:col,roughness:.86}))
 scene.add(m);m.position.set(...p);m.receiveShadow=true;return m
}
function obstacle(scene,sim){
 const c=sim.c
 for(const o of c.geometry){
  const y=o.h,l=o.b-o.a
  block(scene,[2*o.half,y+2.5,l],[o.x,(y-2.5)/2,-(o.a+o.b)*.5],0x3d5869)
  block(scene,[2*o.half+.002,.062,l+.004],[o.x,y-.030,-(o.a+o.b)*.5],0xa6b9c2)
  block(scene,[2*o.half+.006,.056,.081],[o.x,y-.095,-o.a-.037],0xf2a143)
  for(let j=o.a+.45;j<o.b-.12;j+=.5)block(scene,[o.half*2,.003,.009],[o.x,y+.001,-j],0x738798)
 }
 const parts=Array.from({length:12},(_,i)=>{
 const r=i===11?.028:i===10?.025:.016
 const obj=new T.Mesh(new T.CylinderGeometry(r,r,1,12),new T.MeshStandardMaterial({color:i>9?0xef7844:0xe8c590}))
 scene.add(obj);return obj
 })
 return ()=>{
 const line=[c.anchor,...sim.tail.points]
 for(let j=0;j<parts.length;j++){
 const a=line[j],b=line[j+1],o=parts[j]
 o.position.copy(a).lerp(b,.5)
 o.scale.y=b.distanceTo(a)+.003;o.quaternion.setFromUnitVectors(v(0,1,0),a.clone().sub(b).normalize())
 }
 }
}
export async function study(mode='still'){
 const canvas=document.createElement('canvas'),sheet=document.createElement('canvas')
 canvas.width=W;canvas.height=H;sheet.width=1440;sheet.height=1080
 const g=canvas.getContext('2d'),book=sheet.getContext('2d')
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
 renderer.setSize(w,h,false)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(25,w/h,.04,130)
 scene.background=new T.Color(0x243442);scene.fog=new T.FogExp2(0x243442,.098)
 const sun=keyLight(scene,renderer,{pos:[4,6,-4],power:2.46,area:3.4,res:1024})
 environment(scene,renderer,.79)
 for(let [x,y,z,c,v] of [[-4,3,-4,0xffefdf,1.63],[-3,2.3,1,0xb9eaff,1.36],[2,.4,4,0xe8eff7,.68]]){
 const l=new T.DirectionalLight(c,v);l.position.set(x,y,z);scene.add(l)
 }
 const ground=new T.Group(),wall=new T.Group()
 scene.add(ground,wall)
 block(ground,[90,.08,110],[0,-.04,-18],0x3a4c5b)
 const grid=new T.GridHelper(88,176,0xb9ced1,0x9ab7cb)
 grid.position.set(0,.001,-18);grid.material.opacity=.58;grid.material.transparent=true;ground.add(grid)
 for(let s of [-1,1])block(ground,[.022,.001,100],[s*.84,.0025,-12],0x6c8c94)
 const r=await athlete('Harbor'),op=await athlete('NovaGrip')
 tint(op,{carbon:0x17232a,woven:0x344850,race:0x298b95,shell:0xa7cbc6,glass:0x132535,mint:0x9bfaea,trim:0x202d32})
 scene.add(r.actor,op.actor)
 const rest=[]
 r.display.traverse(o=>{if(o.isBone)rest.push([o,o.position.clone(),o.quaternion.clone()])})
 const reset=()=>{
 r.actor.position.setScalar(0);r.actor.quaternion.identity()
 for(let [o,p,q] of rest){o.position.copy(p);o.quaternion.copy(q)}
 r.display.traverse(o=>o.morphTargetInfluences?.fill(0))
 r.actor.updateMatrixWorld(true)
 }
 const match=new Arena([r,op]),route=new Traverse(r)
 const drawRope=obstacle(wall,route)
 const shade=contactShade(scene,r,p=>wall.visible?route.c.floor(p):0)
 const other=new T.Group();scene.add(other)
 const shade2=contactShade(other,op)
 const recorderOut=mode==='still'?null:recorder(canvas,fps,14500000)
 const meta=[]
 for(let [j,shot] of shots.entries()){
  const {dur,speed=1,seq,move,course,duel}=shot
  reset()
  wall.visible=!!course;ground.visible=!course
  other.visible=op.actor.visible=!!duel
  if(duel)match.reset(duel)
  if(course)route.reset()
  const track=seq?plan(r,parse(presets[seq]),Math.max(3,dur*speed+.03)):null
  const n=recorderOut?Math.round(dur*fps):1
  const start=recorderOut?.count||0
  let focus,stamped=false
  const events=[]
  for(let k=0;k<n;k++){
   const raw=recorderOut?k/fps:shot.sample,t=raw*speed
   let current='',center,size=2.43,angles=[-PI/2,0],names=['侧面','背面'],tilt=.07
   if(move||seq){
    const p=move?pose(r,t,move,move==='冲刺'?12:8):sequence(track,t)
    r.actor.position.z=-p.distance
    r.actor.updateMatrixWorld(true)
    center=v(0,1.015,-p.distance)
    current=seq?p.act:p.steps.toFixed(2)+' 步 / 秒'
   }else if(duel){
    while(match.tick<Math.round(t*120))match.step()
    const [f,q]=match.fighters
    center=f.pos.clone().lerp(q.pos,.48);center.y=1.036
    const d=f.pos.distanceTo(q.pos)
    size=shot.back?3.92:3.39
    current=moves[f.action?.id]?.title||(f.walk>.15?'移步':'架势')
    angles=[-PI/2,shot.back?.07:2.186];names=['侧面',shot.back?'背面':'斜前']
    shade2()
   }else{
    while(route.tick<Math.round(t*120)){
     route.step()
     const desired=route.position.clone()
     if(!focus)focus=desired
     else focus.lerp(desired,.059)
    }
    center=focus?.clone()||route.position.clone();center.y+=.084
    size=3.39;tilt=.101
    angles=[-PI/2,.69];names=['侧面','斜后']
    current=labels[route.id]||route.id
    drawRope()
   }
   shade()
   sun.target.position.copy(center);sun.position.copy(center).add(v(4,6,-4))
   g.fillStyle='#0d1923';g.fillRect(0,0,W,H)
   for(let i=0;i<2;i++){
    let yaw=angles[i],x=pad+i*(pad+w)
    const distance=size/(2*Math.tan(cam.fov*PI/360))
    cam.position.copy(center).add(v(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt)).multiplyScalar(distance))
    cam.lookAt(center);renderer.render(scene,cam);g.drawImage(renderer.domElement,x,65)
    label(g,names[i],x+w-24,43,21,fog,540,'right')
   }
   label(g,String(j+1).padStart(2,'0')+'   /   12',28,43,21,accent,630)
   label(g,shot.name,163,44,27,paper,670)
   label(g,current,835,43,23,gold,620)
   label(g,speed===1?'原速':speed+' 倍速',1343,43,21,speed===1?accent:gold,620,'right')
   g.fillStyle='#314557';g.fillRect(7,809,W-14,4);g.fillStyle=accent;g.fillRect(7,809,(W-14)*raw/dur,4)
   label(g,shot.note,27,865,23,paper)
   label(g,'基础动作   /   现版实录      '+t.toFixed(2)+' s',W-27,865,20,fog,520,'right')
   if(!stamped&&raw>=shot.sample-.01){
    book.drawImage(canvas,j%3*480,Math.floor(j/3)*270,480,270);stamped=true
   }
   if(current!==events.at(-1)?.move)events.push({k,t,move:current})
   if(recorderOut)await recorderOut.next(k===0)
  }
  meta.push({...shot,start,n,startSeconds:start/fps,events})
 }
 return {meta,result:recorderOut?await recorderOut.finish():null,sheet:sheet.toDataURL('image/jpeg',.965)}
}
