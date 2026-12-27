// 沿目标连线转动手肘，用原样蒙皮对照代价。按动作段复用一次骨架求解，固定目标手势和位置。
import {athlete} from './athlete.js'
import {Traverse} from '../src/traverse/sim.js'
import {placeBody} from '../src/core/body.js'
import {v,Q,rotation,rad} from '../src/core/math.js'
import {skinCloud} from './skins.js'
import fs from 'node:fs'
const [name='初测',model='拟合/手部/指节二.glb',lane='海岬',kind='climb',gap='3',step='8',yaws='0']=process.argv.slice(2)
const r=await athlete(model),s=new Traverse(r,{lane}),q=[]
const sides=['L','R'],clouds=sides.map(n=>skinCloud(r,o=>o.name.startsWith('Sleeve'+n)||o.name.startsWith('Glove'+n)))
const max=Math.max,abs=Math.abs,min=Math.min,over=x=>max(0,x)
const snapshot=(t,d,arms)=>{
 const data=[[],[]]
 for(let yaw of yaws.split(',').map(Number))for(let n=-Math.floor(137/+step);n<=Math.floor(137/+step);n++){
 let roll=n*(+step)*rad
 let action={...d,hands:d.hands.map((h,i)=>({...h,p:h.p.clone(),q:h.q?rotation(0,(i?1:-1)*yaw*rad).multiply(h.q):null,roll:(i?1:-1)*roll}))}
 placeBody(r,action)
 for(let [i,side] of sides.entries()){
 let sg=i?1:-1,h=r.j('hand.'+side),p=h.getWorldPosition(v()),elbow=r.j('elbow.'+side).getWorldPosition(v())
 const qw=h.quaternion.clone(),tw=Math.atan2(qw.y*(qw.w<0?-1:1),abs(qw.w))*2
 let swing=rotation(0,-tw).multiply(qw)
 let u=v(swing.x,swing.y,swing.z).normalize().multiplyScalar(2*Math.acos(min(1,abs(swing.w)))*(swing.w<0?-1:1)/rad)
 const {x,top,start}=s.state.mark
 let edge=sg*(elbow.x-x),dist=start+elbow.z
 const pt=clouds[i].points()
 let pen=-99
 for(let m=0;m<pt.length;m+=3)pen=max(pen,min(top-pt[m+1],-pt[m+2]-start))
 const flex=-sg*u.z,dev=u.x,pron=tw/rad
 const score=(yaw/48)**2+(dev/32)**2+(flex/65)**2+(pron/95)**2+(over(abs(pron)-94)/16)**2+(over(abs(dev)-31)/8)**2+(over(abs(flex)-71)/7)**2
   +(over(.177-edge)/.022)**2+(over(.049-dist)/.018)**2+(over(pen+.001)*1500)**2+(roll/1.34)**2
 data[i].push({yaw,angle:n*(+step),score,flex,dev,pron,y:elbow.y-top,edge,dist,pen:pen*1000})
 }
 }
 placeBody(r,{...d,hands:d.hands.map(h=>({...h,p:h.p.clone()}))})
 return data
}
for(let tick=0;tick<1100;tick++){
 s.step()
 if(s.id!==kind||s.tick%+gap)continue
 if(!s.last.hands.some(h=>h.flat>.5)) continue
 const a=snapshot(s.age,s.last)
 q.push({tick:s.tick,time:s.age,options:a})
}
const fmt=w=>[w.yaw,w.angle,w.dev,w.flex,w.pron,w.edge*100,w.dist*100,w.pen].map(n=>Math.round(n)).join('/')
for(let w of q){
 let best=w.options.map(a=>a.toSorted((l,r)=>l.score-r.score)[0])
 console.log(w.tick,w.time.toFixed(3),...best.map(fmt))
}
fs.writeFileSync('实验/肘面-'+name+'.json',JSON.stringify(q,(_,x)=>typeof x==='number'?+x.toFixed(6):x))
