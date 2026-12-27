// 每个可接受松绳输入的固定物理帧扫描一次。任何错例都可由 lane、offset 和 direction 重放。
import fs from 'node:fs'
import {athlete} from './athlete.js'
import {Traverse,DT} from '../src/traverse/sim.js'
import {lanes,integrate,pendulum} from '../src/traverse/course.js'
import {shoe,glove,skinCloud} from './skins.js'
import {v,rad} from '../src/core/math.js'
const [label='初测',mode='out',stride='1',total='auto',pick='',start='1',direction='0']=process.argv.slice(2)
const r=await athlete(),sim=new Traverse(r)
const clouds=Object.entries({left:shoe(r,0),right:shoe(r,1),leftHand:glove(r,0),rightHand:glove(r,1),
 body:skinCloud(r,o=>/Race|Binding|Visor|Aero|Neck|Comms/.test(o.name)),
 legs:skinCloud(r,o=>o.name.startsWith('Kinetic')),arms:skinCloud(r,o=>o.name.startsWith('Sleeve'))})
const bones=['spine','head',...['arm','shoulder','elbow','hand','hip','knee','ankle','toe'].filter(k=>k!=='arm').flatMap(k=>[k+'.L',k+'.R'])]
const clipped=(p,g)=>Math.min(g.h-p.y,g.half-Math.abs(g.x-p.x),-p.z-g.a,g.b+p.z)
const rounds=[]
function run(lane,offset,dir){
 sim.reset({lane,from:'绳摆',release:5})
 let attempts=0
 while(sim.id!=='swing'&&attempts++<500)sim.step()
 if(sim.id!=='swing')throw Error(lane+'未能到绳')
 const grab=sim.tick
 if(dir)sim.input(dir>0?'+W':'+S',false)
 for(let i=1;i<offset;i++)sim.step()
 sim.input('grip',false)
 sim.step()
 const mark=sim.events.findLast(x=>x.type==='松手')
 if(!mark)return {lane,offset,dir,type:sim.id,grab}
 const info={lane,offset,dir,grab,theta:mark.angle,w:mark.omega,type:mark.label,gap:mark.forecast.gap,velocity:mark.velocity}
 const peak={},at={}
 const capture=(k,x,where='')=>{
 if(!Number.isFinite(x))throw Error(k+' '+sim.tick)
 if(!(peak[k]>=x)){peak[k]=x;at[k]=[sim.tick,sim.id,where]}
 }
 let lastV=sim.velocity.clone(),last=bones.map(k=>r.j(k).quaternion.clone()),lastP=sim.position.clone()
 let boundaries=sim.c.geometry.filter(g=>g.id==='finish'||g.id==='terrace')
 for(let n=0;n<300;n++){
 if(['fail','finish','hang'].includes(sim.id)&&n>=1||sim.id==='run'&&sim.age>.55)break
 sim.step()
 const d=sim.position.distanceTo(lastP)
 capture('rootStep',100*d)
 capture('dv',lastV.distanceTo(sim.velocity))
 capture('velocity',sim.velocity.length())
 lastV.copy(sim.velocity);lastP.copy(sim.position)
 for(let i=0;i<bones.length;i++){
 const q=r.j(bones[i]).quaternion
 capture('deg',last[i].angleTo(q)/rad,bones[i])
 last[i].copy(q)
 }
 for(let i=0;i<2;i++){
 const leg=sim.pose.legs[i],arm=sim.pose.arms[i]
 capture('arm',arm.miss*100,i);capture('leg',leg.miss*100,i)
 }
 for(let q of sim.contacts)capture('pin',q.p.distanceTo(q.actual)*100,q.type+q.i)
 for(let g of boundaries){
 const y=sim.position.y-g.h,ds=Math.max(g.a-sim.s,sim.s-g.b)
 if(y>1.2||ds>1.54)continue
 // 粗筛不靠根判定。只有整块网格都远离平台时才跳过。
 for(let [name,cloud] of clouds){
 if(mode!=='full'){
 let radius=/Hand/.test(name)?.165:.257
 let targets=name==='left'||name==='right'?['ankle.'+(name==='left'?'L':'R')]:name.endsWith('Hand')?['hand.'+(name.startsWith('left')?'L':'R')]:
 name==='body'?['head','spine','neck','root']:name==='legs'?['hip.L','hip.R','knee.L','knee.R','ankle.L','ankle.R']:['shoulder.L','shoulder.R','elbow.L','elbow.R','hand.L','hand.R']
 if(targets.every(k=>clipped(r.j(k).getWorldPosition(v()),g)<-radius))continue
 }
 let xyz=cloud.points(),penetration=0
 for(let i=0;i<xyz.length;i+=3){
 const h=g.h-xyz[i+1]
 if(h<=0)continue
 const s=-xyz[i+2]
 const z=Math.min(s-g.a,g.b-s)
 if(z<=0)continue
 penetration=Math.max(penetration,Math.min(h,z,g.half-Math.abs(g.x-xyz[i])))
 }
 capture('inside',100*penetration,name+':'+g.id)
 if(sim.id!=='fail')capture('live',100*penetration,name+':'+g.id)
 }
 }
 }
 return {...info,peak,at,end:sim.id}
}
for(let lane of (pick?[pick]:Object.keys(lanes))){
 const before=rounds.length
 let cap=total==='auto'?220:+total
 for(let off=+start;off<=cap;off+=+stride){
 let result=run(lane,off,+direction)
 if((total==='auto'&&result.w<0)||result.type==='fail')break
 rounds.push(result)
 }
 const subset=rounds.slice(before)
 const worst=k=>subset.reduce((m,b)=>(b.peak?.[k]||0)>(m?.peak?.[k]||0)?b:m,null)
 console.log(lane,subset.length,Object.fromEntries(['land','rescue','fall'].map(g=>[g,subset.filter(r=>r.type===g).length])))
 for(let k of ['deg','arm','leg','pin','live','dv']){
 const w=worst(k)
 if(w)console.log(k,+w.peak[k].toFixed(3),w.offset,w.type,w.at[k].join('/'),subset.filter(x=>x.peak[k]>({deg:25,arm:2,leg:1,pin:.5,live:.5,dv:2}[k])).length)
 }
}
fs.writeFileSync('实验/松绳扫描-'+label+'.json',JSON.stringify({mode,stride:+stride,model:process.env.ACTOR_PATH||'assets/NovaGrip.glb',rounds},(_,x)=>typeof x==='number'?+x.toFixed(6):x,2))
