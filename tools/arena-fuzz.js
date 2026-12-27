import * as T from 'three'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {rig} from '../src/motion.js'
import {v,rng} from '../src/core/math.js'
import {Arena,DT} from '../src/arena/sim.js'
import {moves} from '../src/arena/moves.js'
const nTrials=+(process.argv[2]||80), seed=+(process.argv[3]||47)
const rnd=rng(seed)
const rigs=await Promise.all([0,1].map(async()=>{
 let r=await rig('Nova',fs.readFileSync(process.env.ACTOR_PATH||'assets/NovaGrip.glb').buffer)
 r.actor=new T.Group();r.actor.add(r.display)
 return r
}))
const sim=new Arena(rigs)
const events=['light','light','kick','burst','slip','block','flash','rise']
const keys=['W','A','S','D']
const modes=['固定','移动','对练']
const pick=a=>a[Math.floor(rnd()*a.length)]
const N=720
const records=[]
for(let i=0;i<nTrials;i++){
 const schedule=[]
 for(let tick=Math.round(42*rnd());tick<650;tick+=Math.round(6+rnd()**1.5*89))schedule.push({tick,id:pick(events),dir:rnd()>.5?-1:1})
 if(i%3!==0)for(let tick=30;tick<600;tick+=Math.round(48+rnd()*145)){
 let k=pick(keys);schedule.push({tick,id:'+'+k},{tick:tick+Math.round(18+rnd()*93),id:'-'+k})
 }
 schedule.sort((a,b)=>a.tick-b.tick)
 records.push({mode:pick(modes),distance:1.01+rnd()*1.67,schedule,stop:i%5!==0})
}
const joints=['hip.L','hip.R','knee.L','knee.R','ankle.L','ankle.R','shoulder.L','shoulder.R','elbow.L','elbow.R','head','spine']
function inspect(index,show=false){
 const config=records[index]
 sim.reset(config)
 let last=[{},{}]
 const maximum={},at={},bad={},limits={ang:24,leg:1,arm:7,drop:9,pierce:.4,locked:.04,hand:18,head:8,actor:6,follow:6,combat:1,lift:1.2,carry:1.2,impact:1.2,guard:1.2,drift:.2}
 const track=(k,x,n,f,key='')=>{
 assert(Number.isFinite(x))
 if((maximum[k]??-1)<x){maximum[k]=x;at[k]=[n,f.index,f.action?.id,key]}
 if(x>limits[k])bad[k]=(bad[k]||0)+1
 }
 for(let n=0;n<N;n++){
 sim.step()
 for(let f of sim.fighters){
 const prev=last[f.index],now={}
 for(let k of joints){
 let q=now[k]=f.r.j(k).quaternion.clone()
 if(prev[k])track('ang',q.angleTo(prev[k])*180/Math.PI,n,f,k)
 }
 for(let i=0;i<2;i++){
 let s=i?'R':'L',k='foot'+s,ankle=f.r.j('ankle.'+s)
 let pivot=f.r.j('toe.'+s).localToWorld(v(0,-.038,-.009))
 let heel=ankle.localToWorld(v(0,-.096,.063))
 let contact=f.currentGoal.feet[i].fixed&&f.anchors[i].y<.0001
 now[k]={pivot,contact,h:Math.min(pivot.y,heel.y)}
 if(contact)track('drift',100*pivot.distanceTo(f.anchors[i]),n,f,s)
 track('pierce',-100*Math.min(pivot.y,heel.y),n,f,s)
 if(prev[k]?.contact&&contact)track('locked',pivot.distanceTo(prev[k].pivot),n,f,s)
 track('leg',f.pose.legs[i].miss*100,n,f,s)
 track('arm',f.pose.arms[i].miss*100,n,f,s)
 track('follow',f.deviation[i]*100,n,f,s)
 const a=f.action,m=moves[a?.id]
 let active=a&&m.damage&&(m.limb===s||m.limb==='wave'&&i)&&sim.time-a.at>=m.hit-.066&&sim.time-a.at<=m.hit+m.active
 track('combat',active?f.deviation[i]*100:0,n,f,s)
 now[s]=f.hitPoints[s]
 if(prev[s])track('hand',prev[s].distanceTo(now[s])/DT,n,f,s)
 }
 const a=f.action,id=a?.id,age=sim.time-(a?.at||0),m=moves[id]
 const gap=Math.min(now.footL.h,now.footR.h)*100
 const flying=id==='rise'&&age>.154&&age<.81
 const hop=flying||id==='slip'||id==='flash'
 track('lift',hop?0:gap,n,f)
 track('carry',id==='kick'&&age>.215&&age<.594?now.footL.h*100:0,n,f)
 track('impact',!flying&&m?.damage&&age>m.hit-.045&&age<m.hit+.045?gap:0,n,f)
 track('guard',!a||id==='block'?gap:0,n,f)
 now.hp=f.hitPoints.head
 if(prev.hp)track('head',prev.hp.distanceTo(now.hp)/DT,n,f)
 now.pos=f.pos.clone()
 if(prev.pos)track('actor',prev.pos.distanceTo(now.pos)/DT,n,f)
 track('drop',f.pose.drop*100,n,f)
 if(show&&n>=+process.argv[6]-6&&n<=+process.argv[6]+6){
 const pk=joints.map(k=>[k,prev[k]?Math.round(prev[k].angleTo(now[k])*180/Math.PI):0]).sort((a,b)=>b[1]-a[1])[0]
 console.log(n,f.index,f.action?.id,(sim.time-f.action?.at).toFixed(2),f.step?.i,pk.join('/'),'arm',f.pose.arms.map(a=>a.length.toFixed(2)).join(' '),'leg',f.pose.legs.map(a=>a.length.toFixed(2)).join(' '),'foot',f.currentGoal.feet.map(ft=>ft.p.toArray().map(u=>u.toFixed(2)).join(',')).join('  '),'hip',f.pose.pelvis.toArray().map(u=>u.toFixed(2)).join(' '))
 }
 last[f.index]=now
 }
 }
 let hits=sim.events.filter(e=>['命中','格挡'].includes(e.event))
 assert.equal(hits.length,new Set(hits.map(e=>e.token)).size)
 for(let e of sim.events.filter(e=>e.event==='撤销'))assert(!hits.some(h=>h.token===e.token))
 for(let e of hits)assert(e.age>=moves[e.id].hit-.066&&e.age<=moves[e.id].hit+moves[e.id].active)
 if(show)console.log(sim.events.map(e=>e.tick+e.event+e.id).join(' '))
 return {index,maximum,at,bad,hits:hits.length,cancel:sim.events.filter(e=>e.event==='撤销').length,whiff:sim.events.filter(e=>e.event==='挥空').length,expired:sim.events.filter(e=>e.event==='过期').length,events:sim.events.map(e=>[e.tick,e.who,e.id,e.event,e.token])}
}
if(process.argv[5]!==undefined)inspect(+process.argv[5],true)
else{
 const results=records.map((_,i)=>inspect(i))
 const max={}
 for(let k of Object.keys(results[0].maximum)){
 let a=results.map(r=>r.maximum[k]||0).sort((x,y)=>x-y)
 let worst=results.find(r=>r.maximum[k]===a.at(-1))
 max[k]={p50:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],peak:a.at(-1),trial:worst?.index,at:worst?.at[k],trials:results.filter(r=>r.bad[k]).length}
 }
 let totals=Object.fromEntries(['hits','cancel','whiff','expired'].map(k=>[k,results.reduce((a,b)=>a+b[k],0)]))
 console.table(max);console.log(totals)
 for(let i=0;i<Math.min(5,nTrials);i++)assert.deepStrictEqual(results[i],inspect(i))
 fs.writeFileSync('实验/训练场随机-'+(process.argv[4]||seed)+'.json',JSON.stringify({seed,N,max,totals,records,results},(_,x)=>typeof x==='number'?+x.toFixed(6):x))
}
