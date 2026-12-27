import *as T from 'three'
import {openTake,follow,floorTicks}from './accad-stage.js'
import {color,booth,title}from './native-stage.js'
import {recorder}from './encode.js'
const W=1664,H=960,w=829,h=737,fps=60
const shots=[
 // 动作，屏幕文字，开始，结束，速度，机位，取样
 ['m-B3-A','自然走',.42,3.66,1,-1.29,.73],
 ['p-B3-A','快走',.15,3.60,1,-1.545,.56],
 ['m-C05-A','走转跑',0,null,1,-1.10,.55],
 ['m-C04-A','跑转走',0,null,1,-1.49,.44],
 ['m-C02-A','跑步急停',0,null,1,-.96,.74],
 ['f-B03-B','换演员 · 自然走',3.86,7.54,1,-.73,.32],
 ['p-C3-A','常速跑',0,null,1,-1.49,.28],
 ['m-C03-A','快速跑',0,null,1,-2.77,.39],
 ['f-B03-B','慢放 · 后脚离地',6.35,7.375,.30,-1.55,.55],
 ['m-C05-A','慢放 · 第一步加速',1.02,2.23,.35,-1.45,.54],
]
function drawRail(g,clip,t){
 const start=490,span=W-2*start
 for(let i=0;i<2;i++){
  const y=898+i*22
  title(g,i?'右脚':'左脚',start-16,y+12,16,color.muted,550,'right')
  g.fillStyle='#283948';g.fillRect(start,y,span,13)
  g.fillStyle=i?color.amber:color.teal
  for(let k=0;k<clip.n;k++)if(clip.contact[k][i])g.fillRect(start+Math.floor(k/clip.n*span),y,Math.ceil(span/clip.n),13)
 }
 const active=Math.max(0,Math.min(1,t*clip.hz/(clip.n-1)))
 g.fillStyle='#ffffff';g.fillRect(Math.round(start+span*active),892,2,48)
}
export async function study(mode){
 const room=booth(w,h),canvas=document.createElement('canvas'),sheet=document.createElement('canvas')
 canvas.width=W;canvas.height=H;sheet.width=1500;sheet.height=2165
 room.grid=floorTicks(room.scene)
 const ctx=canvas.getContext('2d'),g=sheet.getContext('2d'),actorsA={},actorsB={},clips={},timeline=[]
 const rec=mode==='still'?null:recorder(canvas,fps,13300000)
 for(let i=0;i<shots.length;i++){
  const [key,label,start,end,rate,yaw,sample]=shots[i]
  if(!clips[key]){
   clips[key]=await Promise.all([openTake(key,'raw',actorsA),openTake(key,'full',actorsB,'shoes')])
   for(let m of clips[key]){room.scene.add(m.actor);m.actor.visible=false}
  }
  const [a,b]=clips[key],clip=b.clip
  if(a.clip.sha256!==b.clip.sha256||a.clip.hz!==b.clip.hz||a.clip.n!==b.clip.n)throw Error('不是同一份原始动捕')
  const stop=end??b.duration
  const n=Math.round((stop-start)/rate*fps)+1,pick=Math.round(sample*(n-1))
  timeline.push({key,label,file:clip.file,hz:clip.hz,start,end:stop,rate,yaw,output:(rec?.count||0)/fps,n})
  for(let j=rec?0:pick;j<n;j+=rec?1:n){
   const t=Math.min(stop,start+j*rate/fps)
   ctx.fillStyle='#101923';ctx.fillRect(0,0,W,H)
   title(ctx,'真人动捕    /    ACCAD',35,54,25,color.teal,620)
   title(ctx,label,W/2,59,34,color.white,680,'center')
   title(ctx,(rate===1?'原速':rate+' 倍速')+'    ·    '+clip.hz+' Hz        '+String(i+1).padStart(2,'0')+' / '+shots.length,W-37,54,22,color.muted,550,'right')
   for(const [k,take]of [a,b].entries()){
    take.actor.visible=true
    const img=follow(take,t,yaw,room,{lock:false,dist:key==='m-C03-A'?5.75:5.38,aim:.912,high:1.12})
    const x=(w+6)*k
    ctx.drawImage(img,x,83)
    take.actor.visible=false
    ctx.fillStyle='#111b24c9';ctx.fillRect(x+20,102,k===0?188:238,45)
    title(ctx,k===0?'A    原始迁移':'B    鞋底与支撑修正',x+38,133,22,k===0?color.amber:color.teal,660)
   }
   title(ctx,'同一动捕  ·  同一帧  ·  同一机位',36,865,21,color.white,610)
   title(ctx,'估算支撑时段',W/2,869,20,color.muted,500,'center')
   title(ctx,clip.file.replace('.bvh',''),W-36,865,20,color.white,540,'right')
   title(ctx,'Open Motion Project   /   CC BY 3.0',36,921,18,color.muted,480)
   title(ctx,'ACCAD   ·   The Ohio State University',W-36,921,18,color.muted,480,'right')
   drawRail(ctx,clip,t)
   if(j===pick)g.drawImage(canvas,i%2*750,Math.floor(i/2)*433,750,433)
   if(rec)await rec.next(j===0)
  }
 }
 return {timeline,notes:'Open Motion Project · ACCAD, The Ohio State University. https://accad.osu.edu/research/motion-lab/mocap-system-and-data · CC BY 3.0 https://creativecommons.org/licenses/by/3.0/ · 出于研究，按站姿和肢段重定向、鞋底接触修正、重放及慢放。角色为 Grab3D CC0。',sheet:sheet.toDataURL('image/jpeg',.956),result:rec?await rec.finish():null}
}
