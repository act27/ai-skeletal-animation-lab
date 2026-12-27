/** 锁定同一段原始真人前奏与输入帧。人物接收当前帧的指令，成片可用前后帧做跟拍。 */
import {loadLive} from '../src/core/live-motion.js'
import {newRoom} from '../src/core/motion-room.js'
import {commands} from '../src/core/motion-motor.js'
import {runCase,challenges} from './route-cases.js'
import {color,title} from './native-stage.js'
import {recorder} from './encode.js'
import * as T from 'three'
const W=1920,H=1080,w=957,h=813,y=124
const captions=['右脚发力中，要求右跨','腾空中改向左跨','下蹲未完，要求重新站起','倒走中，改向前走','左跨指令发出 0.38 秒后叫停','刚要起身，改成掉头']
const shots=[
 [0,'back',-62,155,1],[0,'low',-15,56,3],
 [1,'back',-66,160,1],[1,'low',-16,53,3],
 [2,'side',-81,112,1],[2,'near',-10,46,3],
 [3,'side',-64,203,1],[4,'back',-58,145,1],[5,'side',-81,170,1]
]
function trackCenter(frames,i){
 const p=new T.Vector3()
 let sum=0
 for(let k=-18;k<=18;k++){
  const r=frames[i+k];if(!r)continue
  const weight=Math.exp(-.5*(k/7)**2)
  p.addScaledVector(r.pos,weight);sum+=weight
 }
 return p.divideScalar(sum).setY(0)
}
function markFloor(world){
 const bars=new T.Group()
 const mat=new T.MeshBasicMaterial({color:0xceeee3,transparent:true,opacity:.64,toneMapped:false,depthWrite:false})
 for(const vertical of [true,false]){
  const obj=new T.Mesh(new T.PlaneGeometry(vertical?.013:9,vertical?9:.013),mat)
  obj.rotation.x=-Math.PI/2;obj.position.y=.002;bars.add(obj)
 }
 world.add(bars)
}
function commandAt(test,f){
 if(f<0)return '共同前奏'
 const cmd=test.more?.findLast(([k])=>f>=k)?.[1]??test.cmd
 if(cmd==='stop'&&test.mode==='crouch')return '站起'
 return commands[cmd]
}
function statusLabel(r,source){
 return r.phase?r.phase+'　·　'+r.source.split('-')[1]:r.source.split('-')[1]+'　'+source.lib.clips.get(r.source).meta.name
}
export async function study(mode){
 const source=await loadLive(),screen=document.createElement('canvas'),canvas=document.createElement('canvas'),book=document.createElement('canvas')
 canvas.width=W;canvas.height=H;book.width=1536;book.height=216*shots.length
 const runs=challenges.map(t=>['original','stride'].map(name=>runCase(source,t,name)))
 const room=newRoom(screen)
 room.renderer.setPixelRatio(1);room.renderer.setSize(w,h,false);room.camera.aspect=w/h;room.camera.updateProjectionMatrix()
 room.bind(source.lib);room.show(false,false);markFloor(room.world)
 const g=canvas.getContext('2d'),small=book.getContext('2d'),rec=mode==='still'?null:recorder(canvas,60,15000000)
 const timeline=[]
 let count=0
 for(let [shot,[index,view,start,stop,repeat]] of shots.entries()){
  const test=challenges[index],pair=runs[index],low=view==='low',back=view==='back'
  const samples=[start+4,3,Math.min(22,stop),stop-5]
  timeline.push({shot:shot+1,seconds:count/60,index,view,start,stop,repeat,test,results:pair.map(({name,moves,metrics})=>({name,moves,metrics}))})
  for(let f=start;f<=stop;f++){
   const select=samples.indexOf(f),i=test.lead+f
   if(!rec&&select<0){count+=repeat;continue}
   g.fillStyle='#101a22';g.fillRect(0,0,W,H)
   const o=pair[0].frames[i],n=pair[1].frames[i]
   if(f<=0&&o.body.some((x,j)=>x!==n.body[j]))throw Error('前奏有差异')
   const avg=trackCenter(pair[0].frames,i).lerp(trackCenter(pair[1].frames,i),.5)
   const cue=commandAt(test,f)
   title(g,'连续动作    /    '+String(shot+1).padStart(2,'0'),40,47,23,color.muted,620)
   title(g,captions[index],W/2,49,32,color.white,660,'center')
   title(g,(repeat===1?'原速':'1/3  速度')+'     ·     '+(f<0?'−':'+')+(Math.abs(f)/60).toFixed(2)+' s',W-43,48,24,color.muted,570,'right')
   for(let k=0;k<2;k++){
    const data=pair[k],r=data.frames[i],x=k*(W-w),accent=k?color.teal:color.amber
    const local=trackCenter(data.frames,i)
    let center=avg.clone(),yaw=-Math.PI/2,dist=5.73,pitch=.08,height=.91
    if(back){
     center.x=test.sign*(index===4?.19:.63);center.z=local.z
     yaw=Math.PI;dist=6.81;pitch=.18
    }else if(low){
     center=local;yaw=test.sign>0?-1.97:-1.24
     dist=3.82;pitch=.09;height=.609
    }else if(view==='near'){
     yaw=-1.1;dist=5.44;pitch=.07
    }else if(index===3){
     center.lerp(local,.19);dist=6.74;pitch=.085
    }else if(index===5){
     dist=6.13;yaw=-1.19
    }
    source.bank.apply(r.body)
    room.draw(center,yaw,r.state,{dist,pitch,height,rolling:true,restore:true})
    g.drawImage(screen,x,y)
    title(g,k?'B    承重与制动修正':'A    第六组控制器',x+40,101,25,accent,650)
    title(g,statusLabel(r,source),x+w-38,100,21,color.muted,520,'right')
    const line=test.sign?'横移  '+Math.abs(r.dx).toFixed(2)+' m     ·     前进  '+r.dz.toFixed(2)+' m':index===3?'向前位移  '+r.dz.toFixed(2)+' m':'髋高变化  '+(r.dy>=0?'+':'')+r.dy.toFixed(2)+' m'
    g.fillStyle='rgba(13,27,38,.74)';g.fillRect(x+27,y+23,low?294:329,47)
    title(g,low?'膝角变化  '+r.bend.toFixed(1)+'° / 帧':line,x+43,y+54,21,color.white,560)
    const span=data.frames.slice(test.lead,Math.max(test.lead,i+1))
    const slip=Math.max(0,...span.map(t=>t.slide)),peak=Math.max(0,...span.map(t=>t.bend))
    title(g,'单帧膝角峰值    '+peak.toFixed(1)+'°',x+38,977,21,color.white,550)
    title(g,'支撑点单帧滑移峰值    '+slip.toFixed(1)+' mm',x+w-39,977,21,color.white,550,'right')
   }
   const bw=198,bx=(W-bw)/2
   g.fillStyle=f<0?'#243440':'#80e1c2';g.fillRect(bx,80,bw,37)
   title(g,cue,W/2,106,21,f<0?color.white:'#103029',680,'center')
   const u=t=>46+(W-92)*(t-start)/(stop-start)
   g.fillStyle='#384855';g.fillRect(46,1008,W-92,5)
   g.fillStyle=color.teal;g.fillRect(46,1008,u(f)-46,5)
   for(const tick of [0,...(test.more??[]).map(e=>e[0])]){g.fillStyle=color.amber;g.fillRect(u(tick)-2,1000,4,21)}
   title(g,'金线为输入时刻    ·    地面十字固定在场景里    ·    支撑由动捕估算',44,1052,18,color.muted)
   title(g,'Open Motion Project    /    ACCAD, The Ohio State University   ·   CC BY 3.0       /       Grab3D   ·   CC0',W-44,1052,17,color.muted,500,'right')
   if(select>=0)small.drawImage(canvas,select*384,216*shot,384,216)
   if(rec)for(let k=0;k<repeat;k++)await rec.next(f===start&&k===0)
   count+=repeat
  }
 }
 return {timeline,notes:'固定源帧及触发前姿势，同一指令，独立运行。前后跟拍和慢放使用离线读帧。第 2、4 镜为腿部近景。'+JSON.stringify(source.lib.entry.credit),result:rec?await rec.finish():{frames:count},sheet:book.toDataURL('image/jpeg',.955)}
}
