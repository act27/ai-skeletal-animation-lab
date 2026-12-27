import {athlete} from './athlete.js'
import {Traverse,DT} from '../src/traverse/sim.js'
import {v,rad} from '../src/core/math.js'
const [from,to,inc=1,mode='脚',lane='海岬',start='起点',release=.475]=process.argv.slice(2)
const r=await athlete(),sim=new Traverse(r,{lane,from:start,release:+release})
let prev={},names=['spine','root',...['ankle','knee','hip','toe','shoulder','elbow','hand'].flatMap(k=>[k+'.L',k+'.R'])]
const round=n=>Math.round(n*100)
const arr=p=>[round(p.x),round(p.y),round(-p.z)].join('/')
const pos=p=>arr(p.clone().sub(sim.position))
for(let i=1;i<=+to;i++){
 let id=sim.id,t=sim.age+DT;sim.step()
 let peak=0,which
 for(let k of names){
 const q=r.j(k).quaternion,delta=prev[k]?.angleTo(q)/rad
 if(delta>peak){peak=delta;which=k}
 prev[k]=q.clone()
 }
 if(i<+from||(i-from)%inc)continue
 let key=mode==='手'?'hands':'feet',s=mode==='手'?'arms':'legs'
 console.log(i,id,t.toFixed(3),arr(sim.position),Math.round(peak)+'°'+which, '下沉'+round(sim.pose.drop),sim.goal[key].map((f,j)=>{
 const a=sim.pose[s][j]
 return [f.tag||'-','长'+round(a.length),'偏'+round(a.miss),'末'+pos(f.p),'中'+pos(a.middle),'起'+pos(r.j((mode==='手'?'shoulder':'hip')+(j?'.R':'.L')).getWorldPosition(v()))].join(' ')
 }).join(' | '))
}
