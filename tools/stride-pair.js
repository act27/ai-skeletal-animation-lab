import {booth,color,title,native} from './native-stage.js'
import {openTake,floorTicks} from './accad-stage.js'
import {soleBinding} from '../src/core/shoe-bind.js'
import {playback} from '../src/core/retarget.js'
import {sampleTrajectory} from '../src/core/recorded.js'
import {stepPlan} from '../src/core/compare-steps.js'
import report from '../实验/ACCAD-同速同相.json' with {type:'json'}
import {recorder} from './encode.js'
const W=1920,H=1080,w=957,h=871,fps=60
const shots=[
 ['m-B3-A','自然走','speed',1,-1.40,'侧面',.38],
 ['p-C3-A','常速跑','speed',1,-1.52,'侧面',.28],
 ['m-C03-A','快速跑','speed',1,-1.31,'侧面',.60],
 ['m-B3-A','自然走','phase',.65,-.56,'前侧',.31,4],
 ['p-C3-A','常速跑','phase',.50,-1.50,'侧面',.63],
 ['m-C03-A','快速跑','phase',.45,-2.67,'后侧',.52],
 ['m-B3-A','自然走','phase',1,Math.PI,'背面',.67],
 ['p-C3-A','常速跑','phase',.72,-.68,'前侧',.19],
 ['m-C03-A','快速跑','phase',.72,-1.59,'侧面',.31]]
const url='/.local/studio/drive/man-in-t-shirt-lab_'
const number=n=>String(n).padStart(2,'0')
function label(g,x,tone,text){
 g.fillStyle='rgba(14,24,34,.81)'
 g.fillRect(x+25,114,302,49)
 title(g,text,x+42,147,23,tone,620)
}
function rail(g,x,k,u,max){
 const l=x+42,r=x+w-42,y=1004
 g.fillStyle='#334554';g.fillRect(l,y,r-l,4)
 g.fillStyle=k?color.teal:color.amber
 const pct=Math.min(1,u/max)
 g.fillRect(l,y,(r-l)*pct,4)
 for(let j=0;j<=Math.floor(max*2+.001);j++){
  const q=j/2/max,p=l+(r-l)*q
  g.fillStyle=pct+.001>=q?k?color.teal:color.amber:'#6b808e'
  g.beginPath();g.arc(p,y+2,Math.abs(q-pct)<.019?8:5,0,2*Math.PI);g.fill()
  title(g,j%2?'右':'左',p,993,17,Math.abs(q-pct)<.035?color.white:color.muted,480,'center')
 }
 g.fillStyle=color.white;g.fillRect(l+(r-l)*pct-1.5,y-7,3,18)
}
export async function study(mode){
 const room=booth(w,h),canvas=document.createElement('canvas'),sheet=document.createElement('canvas'),actors={},clips={}
 const ticks=floorTicks(room.scene),lab=(await native('man-in-t-shirt')).actor
 lab.traverse(m=>{if(m.isSkinnedMesh)soleBinding(m)})
 room.scene.add(lab);lab.visible=false
 for(let [key,{name,labGround}] of Object.entries(report.pairs)){
  const real=await openTake(key,'full',actors,'dense'),old=await fetch(url+name+'.json').then(r=>r.json())
  old.ground=labGround
  const plan=stepPlan(old,real.clip)
  room.scene.add(real.actor);real.actor.visible=false
  clips[key]={real,plan,old,play:playback(lab,old)}
 }
 canvas.width=W;canvas.height=H;sheet.width=1680;sheet.height=945
 const g=canvas.getContext('2d'),paper=sheet.getContext('2d')
 const timeline=[]
 const rec=mode==='still'?null:recorder(canvas,fps,16800000)
 for(let [i,[key,action,style,rate,yaw,view,spot,until]]of shots.entries()){
  const {real,plan:p,old,play}=clips[key],duration=until?p.events[until].time:p.seconds
  const speed=style==='speed',frames=Math.round(duration*fps/rate)+1,choose=Math.round((frames-1)*spot)
  timeline.push({key,action,view,style,rate,start:(rec?.count||0)/fps,frames,sourceStart:p.start,sourceEnd:p.start+duration,velocity:speed?p.speed:null,labPlayback:speed?p.rate:null,labStepsPerMin:speed?p.spmLab:null,realStepsPerMin:p.spmReal,yaw})
  for(let j=rec?0:choose;j<frames;j+=rec?1:frames){
   const t=duration*j/(frames-1),labT=p.oldTime(t,style),realT=t+p.start,realZ=p.z0+p.speed*t,labZ=p.cam(t,style)
   const phase=p.phaseAt(t)
   const span=speed?Math.max(p.oldTime(duration,style)/old.period,p.phaseAt(duration)):p.phaseAt(duration)
   g.fillStyle='#101922';g.fillRect(0,0,W,H)
   title(g,number(i+1)+'    /    '+number(shots.length)+'          '+(speed?'同速对照':'落脚对齐'),38,56,29,color.teal,600)
   title(g,action+'    ·    '+view,W/2,59,34,color.white,610,'center')
   title(g,speed?'平均速度    '+p.speed.toFixed(2)+'   米 / 秒':(rate===1?'原速':rate.toFixed(2)+' 倍速')+'    ·    左右脚逐次对齐',W-38,56,24,color.muted,530,'right')
   for(let k of [0,1]){
    const x=k*(w+6),a=k?real.actor:lab,offset=k?realZ:labZ
    if(k){
     real.seek(realT);a.position.z=-offset
    }else{play(labT,true);a.position.z-=offset}
    ticks.position.z=k?p.z0-realZ:-labZ
    a.visible=true
    a.updateMatrixWorld(true)
    const center=k?sampleTrajectory(real.clip,realT):{x:0,z:labZ}
    room.shadow.position.set(center.x,.0006,center.z-offset)
    const img=room.render(yaw,1.15,.925,key==='m-B3-A'?(Math.abs(Math.sin(yaw))<.8?5.53:5.28):5.58)
    g.drawImage(img,x,84)
    label(g,x,k?color.teal:color.amber,k?'B     真人动捕  ·  ACCAD':'A     原有步态  ·  V8')
    rail(g,x,k,k?phase:labT/old.period,span)
    title(g,k?'Open Motion Project   /   ACCAD, The Ohio State University   ·   CC BY 3.0':'Grab3D     灰衫角色    /    同一模型与鞋底权重',x+38,1054,k?18:20,color.muted,500)
    const text=speed?Math.round(k?p.spmReal:p.spmLab)+' 步 / 分':k?'以演员为基准':'按落脚调整时序'
    title(g,text,x+w-38,1054,21,k?color.teal:color.amber,570,'right')
    a.visible=false
   }
   if(j===choose)paper.drawImage(canvas,i%3*560,Math.floor(i/3)*315,560,315)
   if(rec)await rec.next(j===0)
  }
 }
 return {timeline,sheet:sheet.toDataURL('image/jpeg',.966),notes:'ACCAD / The Ohio State University, Open Motion Project, CC BY 3.0 https://creativecommons.org/licenses/by/3.0/ https://accad.osu.edu/research/motion-lab/mocap-system-and-data · 本机改编重定向，A 为 V8 旧步态，B 为升采样后重解接触的真人动捕。第一组起点同为左脚计划/估计着地，以实测平均速度统一行进，保留各自步幅。第二组只对齐两侧着地事件，不保证速度相同。同一模型、同样的鞋底蒙皮，站姿高度只给旧动作调常量。',result:rec?await rec.finish():null}
}
