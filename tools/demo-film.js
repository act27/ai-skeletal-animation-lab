import {gameTask} from './games.js'
import {build} from 'esbuild'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const id=process.argv[2]||'arena'
const title=id==='arena'?'回声训练场':'潮线越障场'
const file='实验/'+title+'-'+(process.argv[3]||'预演')
const script=await build({stdin:{contents:"export * from 'mp4-muxer'",resolveDir:process.cwd()},bundle:true,format:'iife',globalName:'Mux',write:false})
const footage=id==='arena'?[
 {label:'三段压制',view:'环绕',config:{routine:'三段压制'},stop:623,sub:[[0,'探拳起手，后手与摆拳连续发力'],[165,'横扫后接穿风掌'],[424,'震地波，观察命中与靶的反应']]},
 {label:'截断反击',view:'斜前',config:{routine:'截断反击'},stop:518,sub:[[0,'起腿时取消横扫'],[73,'侧闪还在收脚时输入穿风掌'],[134,'接两拳，从双脚蓄力进入膝击'],[339,'落地格挡，再接横扫']]},
 {label:'打断拆解',view:'侧面',config:{routine:'截断反击'},start:19,stop:205,rate:.5,effects:false,sub:[[0,'关闭特效　检查起腿、侧闪和收脚'],[52,'横扫撤销'],[80,'穿风掌已缓冲'],[86,'穿风掌起手，后脚跟进'],[117,'命中，旧招不再判定']]},
 {label:'腾跃震地',view:'跟拍',config:{routine:'腾跃震地',mode:'对练'},stop:553,sub:[[0,'对练靶会移动并还击'],[185,'直拳挥空，穿风掌进场'],[266,'重心下落，右手震地'],[403,'对手的横扫抢先命中，我方起腿被截断']]},
 {label:'蓄力与卸力',view:'环绕',config:{routine:'腾跃震地'},start:84,stop:383,rate:.5,effects:false,sub:[[0,'观察蹬伸、折腿与屈膝落地'],[184,'膝击接穿风掌'],[271,'观察手套和地面的距离']]}
]:[
 {label:'海岬全程',view:'追随',config:{},stop:1164,sub:[[0,'加速接近矮墙'],[102,'单手支撑，双脚从侧方越过'],[276,'双手抓沿，双脚找墙面借力'],[430,'重心越过边缘，踩上高台'],[673,'蹬台接绳，双手分开握住'],[856,'松手，按切线速度飞向对岸'],[959,'屈膝卸力，重新起跑']]},
 {label:'提前松手',view:'侧面',config:{from:'绳摆',release:.18},start:79,stop:658,sub:[[0,'起跳与接绳位置保持不变'],[228,'提前松手，距离不足以站上平台'],[320,'抓住边缘缓冲，再次攀上']]},
 {label:'高墙复看',view:'侧面',config:{lane:'灯塔'},start:252,stop:638,rate:.5,sub:[[0,'改用 1.92 米高台'],[349,'确认手和脚的接触次序'],[446,'观察提膝、压肩和脱手时机']]},
 {label:'绳摆复看',view:'追随',config:{lane:'礁岸'},start:661,stop:978,rate:.5,sub:[[0,'绳索偏在左侧，调整助跑方向'],[774,'双手握绳'],[828,'自由飞行'],[911,'支撑腿承重，另一脚接步']]}
]
const w=1280,h=720,fps=60
await gameTask(id,async p=>{
 await p.evaluate(script.outputFiles[0].text+';window.Mux=Mux')
 const fd=fs.openSync(file+'.tmp','w')
 await p.exposeFunction('writeChunk',s=>fs.writeSync(fd,Buffer.from(s,'base64')))
 let meta
 try{
 meta=await p.evaluate(async({id,title,footage,w,h,fps})=>{
 let game=window[id],mux=new Mux.Muxer({target:new Mux.ArrayBufferTarget(),video:{codec:'avc',width:w,height:h,frameRate:fps},fastStart:'in-memory'})
 const c=document.createElement('canvas');c.width=w;c.height=h
 const g=c.getContext('2d',{alpha:false}),list=[]
 let error,frame=0
 const encoder=new VideoEncoder({output:(c,m)=>mux.addVideoChunk(c,m),error:e=>error=e.message})
 encoder.configure({codec:'avc1.420028',width:w,height:h,framerate:fps,bitrate:8400000,hardwareAcceleration:'prefer-software',latencyMode:'realtime'})
 const G=g.createLinearGradient(0,0,0,h)
 G.addColorStop(0,'#04141db5');G.addColorStop(.155,'#04141d00');G.addColorStop(.78,'#04141d00');G.addColorStop(1,'#03111de0')
 const ink=id==='arena'?'#8effda':'#ffdb90'
 const txt=(s,x,y,size,color='white',weight=600,align='left')=>{g.fillStyle=color;g.textAlign=align;g.font=weight+' '+size+'px system-ui';g.fillText(s,x,y)}
 for(let [i,clip] of footage.entries()){
 const {view,config,label,start=0,stop,rate=1,sub,effects=true}=clip
 document.getElementById('camera').value=view
 game.start(config);game.setEffects?.(effects)
 for(let n=0;n<start;n++)game.step()
 let begin=frame
 for(let k=start;k<stop;k+=2*rate){
 game.draw()
 g.drawImage(game.view.canvas,0,0,w,h)
 g.fillStyle=G;g.fillRect(0,0,w,h)
 txt('0'+(i+1)+'    /    '+title,44,45,18,ink)
 txt(label,44,84,30)
 txt(view+'　'+(rate===1?'原速':'半速'),w-44,51,18,'#f1fdff',550,'right')
 const note=sub.findLast(([t])=>k>=t)
 if(note)txt(note[1],44,h-47,22,'white',520)
 txt((k/120).toFixed(2)+' s',w-44,h-47,18,'#ecfffe',500,'right')
 g.fillStyle='#f0ffff3d';g.fillRect(44,h-26,w-88,2)
 g.fillStyle=ink;g.fillRect(44,h-26,(w-88)*(k-start)/(stop-start),2)
 const item=new VideoFrame(c,{timestamp:Math.round(frame*1e6/fps),duration:Math.round(1e6/fps)})
 encoder.encode(item,{keyFrame:k===start||frame%120===0})
 item.close();frame++
 if(encoder.encodeQueueSize>7)await encoder.flush()
 if(error)throw Error(error)
 for(let l=0;l<rate*2;l++)game.step()
 }
 list.push({label,view,rate,config,begin,end:frame,start,stop,events:game.sim.events})
 }
 await encoder.flush();encoder.close();mux.finalize()
 const b=new Uint8Array(mux.target.buffer)
 for(let i=0;i<b.length;i+=49152)await window.writeChunk(btoa(String.fromCharCode(...b.subarray(i,i+49152))))
 return {id,w,h,fps,frame,duration:frame/fps,list}
 },{id,title,footage,w,h,fps})
 }finally{fs.closeSync(fd)}
 assert(meta.frame>500);fs.renameSync(file+'.tmp',file+'.mp4')
 fs.writeFileSync(file+'.json',JSON.stringify(meta,(_,n)=>typeof n==='number'?+n.toFixed(6):n,2))
 console.log(file,meta.frame,meta.duration)
},{width:w,height:h,profile:'film'})
