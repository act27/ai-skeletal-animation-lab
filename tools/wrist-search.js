// 在同一组世界握点与肩位下，搜索绕绳角与肘的环绕角，保留前臂旋转、腕偏摆和折腕的代价。
import {athlete} from './athlete.js'
import {Traverse} from '../src/traverse/sim.js'
import {Q,v,rad,rotation,clamp} from '../src/core/math.js'
import {ropeFit} from '../src/core/fingers.js'
import {Matrix4} from 'three'
import fs from 'node:fs'
let [label='初测',model='拟合/手部/指节一.glb',out='']=process.argv.slice(2)
const r=await athlete(model),s=new Traverse(r,{from:'绳摆',release:8})
const sample=[[],[]],X=[v(-1,0,0),v(1,0,0)],A=.306,B=.259
for(let f=1;f<=1000;f++){
 s.step()
 if(s.id!=='swing'||s.age<.067||s.tick%14)continue
 const theta=s.theta
 for(let i=0;i<2;i++){
 let shoulder=r.j(i?'shoulder.R':'shoulder.L').getWorldPosition(v())
 let point=s.c.ropePoint(theta,s.c.rope+(i?.144:0))
 const offset=point.sub(shoulder).applyQuaternion(rotation(-theta))
 sample[i].push({offset,theta,frame:f})
 }
}
const {abs,min,max,cos,sin,sqrt,acos}=Math,rect=x=>max(0,x)
function assess(i,yaw,phi,seg=sample[i]){
 const sg=i?1:-1
 const arm=rotation(0,sg*yaw).multiply(rotation(Math.PI/2+ropeFit.tilt))
 const wrist=v(sg*ropeFit.lateral,ropeFit.reach,0).applyQuaternion(arm)
 const stats={},average={},where={},items=[]
 let total=0
 for(let {offset,theta,frame} of seg){
 const dir=offset.clone().add(wrist)
 const dist=dir.length()
 dir.normalize()
 const L=clamp(dist,.178,(A+B)*.995)
 const proj=(L*L+A*A-B*B)/(2*L),height=sqrt(max(0,A*A-proj**2))
 const pole=v(0,-1,.773).applyQuaternion(new Q().setFromUnitVectors(X[i],dir))
 pole.addScaledVector(dir,-pole.dot(dir)).normalize().applyAxisAngle(dir,sg*phi)
 const joint=dir.clone().multiplyScalar(proj).addScaledVector(pole,height)
 const lower=dir.clone().multiplyScalar(L-proj).addScaledVector(pole,-height).normalize().negate()
 const x=pole.clone().cross(dir).normalize(),z=x.clone().cross(lower)
 const local=new Q().setFromRotationMatrix(new Matrix4().makeBasis(x,lower,z)).invert().multiply(arm)
 const tw=Math.atan2(local.y*(local.w<0?-1:1),abs(local.w))*2
 const swing=rotation(0,-tw).multiply(local)
 const w=v(swing.x,swing.y,swing.z).normalize().multiplyScalar(2*acos(min(1,abs(swing.w)))*(swing.w<0?-1:1)/rad)
 const wt=tw/rad,side=joint.x*sg*100,lift=joint.y*100,fore=-joint.z*100
 const turn=rect(abs(wt)-77),dev=rect(abs(w.x)-27),bend=rect(abs(w.z)-50)
 const miss=rect(dist-L)*1000
 const cost=(wt/100)**2+(w.x/32)**2+(w.z/55)**2+(dev/8)**2+(bend/13)**2+(turn/26)**2+miss**2+(rect(-side-6)/3)**2+(rect(-fore-4)/7)**2
 const point={twist:wt,dev:w.x,bend:-sg*w.z,side,fore,lift,miss,cost}
 for(let [k,b] of Object.entries(point)){
 if(stats[k]==null||abs(b)>abs(stats[k])){stats[k]=b;where[k]=frame}
 average[k]=(average[k]||0)+b/seg.length
 }
 items.push(point)
 total+=cost/seg.length
 }
 return {i,yaw,phi,score:total+stats.cost*.62,stats,where,average}
}
const reports=[]
for(let i=0;i<2;i++){
 const full=sample[i],parts=[full,full.filter(k=>k.theta<-.45),full.filter(k=>abs(k.theta)<.16),full.filter(k=>k.theta>.45)]
 for(let [j,subset] of parts.entries()){
 let result=[]
 for(let y=-70;y<=110;y+=5)for(let d=-180;d<180;d+=5)result.push(assess(i,y*rad,d*rad,subset))
 result.sort((a,b)=>a.score-b.score)
 let best=result[0]
 console.log(i,j,'角',Math.round(best.yaw/rad),Math.round(best.phi/rad),'峰值',Object.values(best.stats).map(a=>a.toFixed(1)).join('/'),'均值',Object.values(best.average).map(a=>a.toFixed(1)).join('/'))
 reports.push({i,j,top:result.slice(0,8)})
 if(j===0){let base=assess(i,(i?.49:.338),0);console.log('原',Object.values(base.stats).map(a=>a.toFixed(1)).join('/'))}
 }
}
fs.writeFileSync('实验/腕姿搜索-'+label+'.json',JSON.stringify(reports,(_,x)=>typeof x==='number'?+x.toFixed(5):x,2))
