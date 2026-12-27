import {loadLive} from '../src/core/live-motion.js'
import {newRoom} from '../src/core/motion-room.js'
import {presets,compileIntents} from '../src/core/intents.js'
import {color,title} from './native-stage.js'
import {recorder} from './encode.js'
import {Vector3} from 'three'
const W=1920,H=1080,viewHeight=875
function avg(frames,i,fn,sigma){
 let value=new Vector3(),sum=0
 for(let k=-Math.ceil(sigma*2.8);k<=Math.ceil(sigma*2.8);k++){
  const u=i+k
  if(u<0||u>=frames.length)continue
  const weight=Math.exp(-.5*(k/sigma)**2)
  value.addScaledVector(fn(frames[u]),weight);sum+=weight
 }
 return value.multiplyScalar(1/sum)
}
function run(live,text){
 const {motor,lib,db}=live,program=compileIntents(text),events=program.events,frames=[]
 motor.reset()
 let index=0
 for(let i=0;i<program.total;i++){
  if(index+1<events.length&&events[index+1].frame===i)index++
  const event=events[index],cmd=event.frame===i&&!(i===0&&event.cmd==='stop')?event.cmd:null
  const cut=motor.step(cmd),label=db.at(motor.i).label
  frames.push({body:motor.displayed.slice(),heading:motor.heading,center:lib.center(),state:db.contact[motor.i],name:lib.clips.get(label).meta.name,index,cut,label,age:motor.clock-motor.enter})
 }
 return {program,frames,moves:motor.moves,inputs:motor.inputs}
}
function strip(g,program,row,i){
 const x=52,y=1002,w=W-2*x
 for(let [j,event] of program.events.entries()){
  const a=x+event.frame/program.total*w,d=event.length/program.total*w
  const active=j===row.index
  g.fillStyle=active?'#73e4c0':j<row.index?'#304943':'#24323e'
  g.fillRect(a,y,d-3,38)
  title(g,event.name,a+d/2-1,y+26,d<61?16:21,active?'#102c2a':j<row.index?'#c0dcd8':'#b0c3d0',560,'center')
 }
 g.fillStyle='#fff';g.fillRect(x+w*i/program.total-1,y-5,2,48)
}
function mapPath(g,frame,rows,i){
 const x=W-248,y=115,w=206,h=205
 g.fillStyle='rgba(16,28,38,.75)';g.fillRect(x,y,w,h)
 const path=rows.map(r=>r.center)
 const U=path.map(q=>-q.x),V=path.map(q=>-q.z)
 const mid=a=>(Math.max(...a)+Math.min(...a))*.5
 const amp=a=>Math.max(...a)-Math.min(...a)
 const u=mid(U),v=mid(V),s=150/Math.max(3,amp(U),amp(V))
 const px=k=>x+w/2+s*(U[k]-u),py=k=>y+h/2+s*(V[k]-v)
 for(let [n,c] of [[path.length,'#94a8b4'],[i+1,'#75e8c8']]){
  g.strokeStyle=c;g.lineWidth=3;g.beginPath()
  for(let j=0;j<n;j++)g.lineTo(px(j),py(j))
  g.stroke()
 }
 g.save();g.translate(px(i),py(i));g.rotate(-frame.heading);g.fillStyle='white'
 g.beginPath();g.moveTo(0,-12);g.lineTo(7,8);g.lineTo(0,5);g.lineTo(-7,8);g.closePath();g.fill();g.restore()
}
export async function study(mode){
 const live=await loadLive(),canvas=document.createElement('canvas'),sheet=document.createElement('canvas'),screen=document.createElement('canvas')
 canvas.width=W;canvas.height=H
 const room=newRoom(screen);room.renderer.setPixelRatio(1);room.renderer.setSize(W,viewHeight,false)
 room.camera.aspect=W/viewHeight;room.camera.updateProjectionMatrix()
 const contexts=[0,1,2].map(n=>run(live,presets[n][1]))
 room.bind(live.lib)
 const g=canvas.getContext('2d');sheet.width=1620;sheet.height=1216
 const book=sheet.getContext('2d')
 const rec=mode==='still'?null:recorder(canvas,60,15000000),timeline=[]
 for(let [n,{program,frames,moves,inputs}]of contexts.entries()){
  const samples=[.17,.455,.655,.84].map(k=>Math.floor(k*frames.length))
  const desc=['转身中刹停，再次起步','跑动下蹲，压低起跑','右转后连续折返'][n]
  timeline.push({title:desc,program,moves,inputs,output:(rec?.count||0)/60,frames:frames.length})
  room.setPath(frames.filter((s,i)=>i%3===0).map((q,i)=>avg(frames,3*i,r=>r.center,11)))
  room.show(true,false)
  for(let [i,r]of frames.entries()){
   const pick=samples.indexOf(i)
   if(!rec&&pick<0)continue
   const center=avg(frames,i,v=>v.center,8).setY(0)
   const dir=avg(frames,i,v=>new Vector3(Math.sin(v.heading),0,Math.cos(v.heading)),22)
   const yaw=(n===0?-1.27:n===1?-.93:-2.13)+Math.atan2(dir.x,dir.z)
   live.bank.apply(r.body)
   room.draw(center,yaw,r.state,{pitch:.069,dist:5.42})
   g.fillStyle='#101921';g.fillRect(0,0,W,H)
   g.drawImage(screen,0,81)
   title(g,'动作打断    /    0'+(n+1),43,54,27,color.teal,650)
   title(g,desc,W/2,56,31,color.white,600,'center')
   title(g,'原速     ·     '+(i/60).toFixed(2)+' s      /      '+(frames.length/60).toFixed(2)+' s',W-47,53,23,color.muted,550,'right')
   g.fillStyle='rgba(16,28,38,.80)';g.fillRect(41,117,326,133)
   title(g,'当前指令',65,151,19,color.muted)
   title(g,program.events[r.index].name,65,195,31,color.teal,610)
   title(g,r.label+'    '+r.name,65,231,19,color.white,500)
   title(g,'估计支撑    '+['腾空','左脚','右脚','双脚'][r.state],W-48,919,20,'#132c34',640,'right')
   title(g,'输入时间线      ·      片段内连续演算',53,987,19,color.muted)
   title(g,'Open Motion Project   /   ACCAD, The Ohio State University    ·    CC BY 3.0       /       Grab3D    ·    CC0',W-52,987,18,color.muted,500,'right')
   strip(g,program,r,i)
   mapPath(g,r,frames,i)
   if(pick>=0)book.drawImage(canvas,n*540,pick*304,540,304)
   if(rec)await rec.next(i===0)
  }
 }
 return {timeline,notes:'同一实时动作控制器按输入逐帧演算。三次独立重置，镜头跟随使用离线双向平滑，人物控制不预读后续指令。'+JSON.stringify(live.lib.entry.credit),sheet:sheet.toDataURL('image/jpeg',.94),result:rec?await rec.finish():null}
}
