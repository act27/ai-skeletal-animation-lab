// A/B 控制变量。左和中使用完全相同的旧程序，中和右保留同一写实网格与骨长。
import * as T from 'three'
import {booth,color,title,native} from './native-stage.js'
import {rig,pose} from '../src/motion.js'
import {playback} from '../src/core/retarget.js'
import {recorder} from './encode.js'
const W=1920,H=1080,w=636,h=891
const palette=['#f4c491','#f4c491','#8ee9c8']
const tag='man-in-t-shirt',dir='/.local/studio/drive/'
const actions=[['慢走','walk','m_walk_neutral',3.3],['常速跑','run','m_run_neutral',3.12],['快跑','fast','m_run_fast_01',2.64]]
const shots=[
 [0,-.74,'前侧',1,0.18],[0,-Math.PI/2,'侧面',1,.50],
 [1,-.74,'前侧',1,.43],[1,-Math.PI/2,'侧面',1,.53],
 [2,-.68,'前侧',1,.21],[2,-Math.PI/2,'侧面',1,.08],
 [0,Math.PI,'背面',1,.64],[1,Math.PI,'背面',1,.45],[2,Math.PI,'背面',1,.27]]
export async function study(mode){
 let room=booth(w,h)
 const [A,B,C]=await Promise.all([fetch('/assets/Harbor.glb').then(a=>a.arrayBuffer()).then(b=>rig('Harbor',b)),native(tag),native(tag)])
 const all=[A.display,B.actor,C.actor]
 A.display.rotation.y=Math.PI
 for(let a of all){room.scene.add(a);a.visible=false}
 const clips={}
 for(let [label,key,reference] of actions)for(let t of ['lab_'+key,reference]){
  let clip=await fetch(dir+tag+'-'+t+'.json').then(q=>q.json())
  clips[t]={clip,play:playback(t.startsWith('lab')?B.actor:C.actor,clip)}
 }
 const canvas=document.createElement('canvas'),sheet=document.createElement('canvas')
 canvas.width=W;canvas.height=H;sheet.width=1800;sheet.height=1014
 const g=canvas.getContext('2d'),book=sheet.getContext('2d')
 const fps=60,rec=mode==='still'?null:recorder(canvas,fps,16700000),labels=['原角色 · 旧动作','灰衫 · 旧动作','灰衫 · 参考动作']
 const timeline=[]
 for(let i=0;i<shots.length;i++){
  let [id,yaw,side,rate,snap]=shots[i],[label,key,reference,seconds]=actions[id]
  let old=clips['lab_'+key],other=clips[reference]
  const n=Math.round(seconds*fps),pick=Math.round(snap*fps)
  timeline.push({id:i+1,start:(rec?.count||0)/fps,frames:n,label,side,rate,periods:[old.clip.period,other.clip.period]})
  for(let j=rec?0:pick;j<n;j+=rec?1:n){
   let t=j*rate/fps
   g.fillStyle='#111b24';g.fillRect(0,0,W,H)
   title(g,'基础动作     /     换模型与换动作',40,59,28,color.teal,650)
   title(g,label+'     ·     '+side,W/2,63,38,color.white,700,'center')
   title(g,'原速    ·    保留各自步频            0'+(i+1)+' / 09',W-42,60,25,color.muted,570,'right')
   const orig=pose(A,t,['慢走','跑步','冲刺'][id],id===2?12:8,1)
   old.play(t);other.play(t)
   for(let k=0;k<3;k++){
    let model=all[k],x=642*k;model.visible=true
    let dist=side==='侧面'?(id===2?6.48:id===1?6.11:5.68):id===2?5.99:5.62
    g.drawImage(room.render(yaw,1.06,.92,dist),x,92)
    let spm=Math.round(k===2?120/other.clip.period:120/old.clip.period)
    title(g,['A','B','C'][k],x+35,1039,28,palette[k],700)
    title(g,labels[k],x+83,1039,30,color.white,600)
    title(g,spm+' 步 / 分',x+w-37,1037,24,color.muted,510,'right')
    model.visible=false
   }
   g.fillStyle=color.teal;g.fillRect(0,H-5,(i+j/(n-1))*W/shots.length,5)
   if(j===pick)book.drawImage(canvas,(i%3)*600,338*Math.floor(i/3),600,338)
   if(rec)await rec.next(j===0)
  }
 }
 return {sources:['Harbor V8, V8, V12','Grab3D + same pose','Grab3D + Microsoft Rocketbox'],timeline,notes:'原速、周期不同，按各片段全周期鞋底最低点施加一次常量高度对齐。',sheet:sheet.toDataURL('image/jpeg',.95),result:rec?await rec.finish():null}
}
