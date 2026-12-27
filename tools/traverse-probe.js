// 指定上一组控件日志，打印单侧手臂角变化、掌心目标到墙沿、最深受侵网格材料点及误差。单位 cm。
import fs from 'node:fs'
import {athlete} from './athlete.js'
import {Traverse} from '../src/traverse/sim.js'
import {glove,shoe} from './skins.js'
import {v,rad} from '../src/core/math.js'
const [tag='二十压',index=35,a=409,b=432,side=0,part='hand']=process.argv.slice(2)
const h=JSON.parse(fs.readFileSync('实验/越障手动-'+tag+'.json')),q=h.records[+index],r=await athlete(process.env.ACTOR_PATH||h.model)
const s=new Traverse(r,q.config),i=+side,u=i?'R':'L',arm=part==='hand',m=(arm?glove:shoe)(r,i),top=r.j((arm?'shoulder.':'hip.')+u)
const f=p=>p.toArray().map(n=>(n*100).toFixed(1)).join('/')
let last=top.quaternion.clone()
console.log('tick state age 向量(手心-肩/足-髋) 肩/髋角 屈角 目标差 目标相对墙 侵入 该点相对墙')
for(let n=1;n<=+b;n++){
 s.step()
 if(n>=+a){
 const contact=arm?s.goal.hands[i]:s.goal.feet[i],joint=arm?s.pose.arms[i]:s.pose.legs[i],t=top.getWorldPosition(v()),limb=contact.p.clone().sub(t)
 const g=s.c.geometry[s.s<s.c.lip+1.8?1:s.s>s.c.brink+1.12?3:2]
 const ground=v(g.x,g.h,-g.a),xyz=m.points()
 let depth=-Infinity,point
 for(let j=0;j<xyz.length;j+=3){
 let d=Math.min(g.h-xyz[j+1],-xyz[j+2]-g.a,g.b+xyz[j+2],g.half-Math.abs(xyz[j]-g.x))
 if(d>depth){depth=d;point=j}
 }
 console.log(n,s.id,s.age.toFixed(3),f(limb),(top.quaternion.angleTo(last)/rad).toFixed(1),(joint.flex/rad).toFixed(1),(joint.miss*100).toFixed(2),f(contact.p.clone().sub(ground)),(100*depth).toFixed(1),f(v().fromArray(xyz,point).sub(ground)))
 }
 last.copy(top.quaternion)
}
