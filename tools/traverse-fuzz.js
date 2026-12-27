// node tools/traverse-fuzz.js 标签 [随机条数] [种子] [重放来源] [重放序号] [帧起:帧止]
import fs from 'node:fs'
import {athlete} from './athlete.js'
import {Traverse,DT} from '../src/traverse/sim.js'
import {lanes} from '../src/traverse/course.js'
import {v,rad,rng} from '../src/core/math.js'
import {ball} from '../src/traverse/pose.js'
import {shoe,glove} from './skins.js'
const [tag='初测',count='24',seed='682031',src,index,range]=process.argv.slice(2)
const random=rng(+seed)
const r=await athlete(),sim=new Traverse(r)
const corners=src==='墙角'
const all=[],history=(src&&!corners)?JSON.parse(fs.readFileSync('实验/越障手动-'+src+'.json')).records:null
const joints=['root','spine','neck','head',...['shoulder','elbow','hand','hip','knee','ankle','toe'].flatMap(k=>[k+'.L',k+'.R'])]
const clouds=[shoe(r,0),shoe(r,1),glove(r,0),glove(r,1)]
const times=range?range.split(':').map(Number):null
function scenario(conf,kind,id,original=null){
 sim.reset(conf)
 const peak={},at={},counts={},c=sim.c,hash=[]
 let prev=sim.position.clone(),v0=v(),last=joints.map(k=>r.j(k).quaternion.clone()),rollover=false,action=false
 let due=0,t0=0,manual=kind.startsWith('手')||kind==='落回',extra=kind.startsWith('绕'),frameLimit=kind==='随机'?1200:1640
 const keys=new Set()
 function send(code,on){if(on===keys.has(code))return
 if(on)keys.add(code);else keys.delete(code)
 sim.input((on?'+':'-')+code)
 }
 const capture=(k,x,what='',limit=Infinity)=>{
 if(!Number.isFinite(x))throw Error('数值失效 '+k+' '+sim.tick)
 if(!(peak[k]>=x)){peak[k]=x;at[k]=[sim.tick,sim.id,what]}
 if(x>limit)counts[k]=(counts[k]||0)+1
 }
 let print=[null,null],log=[]
 if(kind==='墙角'||kind==='急反')frameLimit=384
 let entered=null,trigger=null,stop=null
 const goalX=[1.46,1.58,1.71,1.84,2.02,2.179][Math.floor(id/12)%6]
 const fore=[-1.26,-1.041,-.91,-.72,-.54,-.37,-.22,-.05,.27,.53,.72,.98][id%12]
 const side=Math.floor(id/72)%2?'D':'A',back=side==='A'?'D':'A'
 const kind2=Math.floor(id/144)%5

 for(let n=0;n<frameLimit;n++){
 let before=sim.id
 const a=sim.state
 if(!original){
 if(kind==='墙角'){
 if(Math.abs(sim.x)>goalX-.136&&entered===null)entered=n
 if((sim.s>=c.lip+fore||n>188)&&trigger==null)trigger=n
 const t=trigger===null?-1:n-trigger
 const inward=t>=0&&t<(kind2===1?25:kind2===2?47:kind2===3?19:79)
 send('W',t<0||kind2===0||kind2===2||t>48)
 send('S',t>=0&&kind2===4&&t<46)
 send(side,t<0?entered===null:!inward&&t<77)
 send(back,inward)
 if(t===(kind2===3?9:kind2===1?31:57)||n===256)sim.input('act')
 }
 if(kind==='随机'&&n>=due){
 due+=8+Math.floor(random()*40)
 send('W',random()<.805)
 send('S',random()<(sim.id==='hang'?.37:.061))
 let dir=random()
 send('A',dir<.215);send('D',dir>.806)
 if(sim.id==='swing'||random()<(sim.focus?.78:.19))sim.input(random()<.886?'act':'grip')
 }
 if(kind==='接管'&&n===id){sim.input('+W');keys.add('W');manual=true}
 if(manual||extra){
 if(kind==='落回'&&sim.id==='hang'&&!rollover){
 send('W',false);send('S',true);rollover=true
 }else{
 send('S',false);send('W',true)
 }
 if(sim.id==='run'){
 if(extra&&sim.level===c.high){
 const delta=c.hook-sim.x
 send('A',delta<-.168);send('D',delta>.168)
 }else if(extra){
 const k=kind==='绕左'?'A':'D',other=k==='A'?'D':'A'
 send(k,sim.s<c.lip&&Math.abs(sim.x)<1.917)
 send(other,sim.s>c.lip+c.width+.922&&sim.s<c.ledge-1.44&&Math.abs(sim.x)>.14&&Math.sign(sim.x)===(k==='A'?-1:1))
 }
 if(sim.focus?.valid&&sim.focus.distance<1.681&&sim.pending<sim.time&&(!extra||sim.focus.type!=='vault'))sim.input('act')
 }
 if(sim.id==='leap'&&sim.age>.521&&!action){action=true;if(kind!=='手动错过')sim.input('grip')}
 if(sim.id==='swing'&&sim.theta>.455)sim.input('act')
 }
 }
 sim.step()
 const t=sim.tick
 const p=sim.position,delta=p.clone().sub(prev).divideScalar(DT)
 capture('speed',delta.length(),'',9);capture('side',Math.abs(delta.x),'',4.7)
 capture('dv',delta.distanceTo(v0),'',2)
 let key='',angle=0
 for(let i=0;i<last.length;i++){
 const q=r.j(joints[i]).quaternion,d=q.angleTo(last[i])/rad
 if(d>angle){angle=d;key=joints[i]}
 last[i].copy(q)
 }
 capture('angle',angle,key,25)
 for(let i=0;i<2;i++){
 const foot=sim.goal.feet[i]
 capture('leg',sim.pose.legs[i].miss*100,i,.4)
 capture('arm',sim.pose.arms[i].miss*100,i,1.9)
 if(foot.tag==='地面'){
 const probe=r.j(i?'toe.R':'toe.L').localToWorld(v(0,-.038,-.009))
 if(print[i])capture('fixed',probe.distanceTo(print[i])*100,i,.36)
 print[i]=probe
 }else print[i]=null
 }
 for(let ct of sim.contacts)capture('pin',ct.p.distanceTo(ct.actual)*100,ct.type+ct.i,.5)
 if(sim.id==='run'){
 const g=c.geometry[1],radius=.224
 const inside=Math.min(g.half+radius-Math.abs(sim.x),sim.s-g.a+radius,g.b-sim.s+radius)
 capture('hurdle',Math.max(inside,0)*100,'',.01)
 if(sim.s>c.brink&&sim.s<c.far)counts.airWalk=(counts.airWalk||0)+1
 }
 if(times&&t>=times[0]&&t<=times[1]){
 const F=sim.goal.feet
 console.log(t,sim.id,...[p.x,p.y,sim.s,sim.speed,sim.strafe,sim.pose.drop].map(x=>+x.toFixed(3)),angle.toFixed(1)+key,F.map((f,i)=>[f.tag||'-',...f.p.toArray().map(n=>+n.toFixed(2)),+sim.pose.legs[i].miss.toFixed(3)].join('/')).join(' '))
 }
 if(n%30===0)hash.push([sim.id,...p.toArray().map(x=>Math.round(x*1e5)),...r.j('hand.R').quaternion.toArray().map(x=>Math.round(x*1e4))])
 prev=p.clone();v0=delta
 if(sim.id==='finish'&&sim.age>.51||sim.id==='fail')break
 }
 const config={...sim.config,schedule:sim.inputs.map(x=>({...x}))}
 return {id,kind,config,t:sim.tick,result:sim.id,x:sim.x,s:sim.s,events:sim.events.map(e=>[e.tick,e.label]),peak,at,counts,hash}
}
if(history){
 let ids=index?[+index]:history.map((_,i)=>i)
 for(let n of ids){const h=history[n],m=scenario(h.config,h.kind,h.id,h)
 m.same=JSON.stringify(h.hash)===JSON.stringify(m.hash);all.push(m)}
}else if(corners){
 const ref=JSON.parse(fs.readFileSync('实验/固定用例/矮墙急反.json'))
 all.push(scenario(ref,'急反',904,ref))
 for(let lane of Object.keys(lanes))for(let n=0;n<+count;n++)all.push(scenario({lane,auto:false,reachAssist:false},'墙角',n))
}else{
 for(let lane of Object.keys(lanes)){
 for(let kind of ['自动','手动','手动错过','落回','绕左','绕右'])all.push(scenario({lane,auto:kind==='自动',reachAssist:false},kind,all.length))
 for(let n of [20,111,263,333,408,447,681,778,842,933])all.push(scenario({lane},'接管',n))
 }
 for(let n=0;n<+count;n++)all.push(scenario({lane:Object.keys(lanes)[n%3],from:['起点','高墙','绳摆'][Math.floor(n/3)%3],auto:false},'随机',n))
}
if(tag!=='查看')fs.writeFileSync('实验/越障手动-'+tag+'.json',JSON.stringify({seed:+seed,model:process.env.ACTOR_PATH||'assets/NovaGrip.glb',records:all},(_,x)=>typeof x==='number'?+x.toFixed(7):x))
for(let kind of new Set(all.map(c=>c.kind))){
 let g=all.filter(c=>c.kind===kind)
 console.log(kind,g.length,'终点',g.filter(c=>c.result==='finish').length,'落空',g.filter(c=>c.result==='fail').length,...['dv','side','angle','leg','arm','pin','fixed','hurdle'].map(k=>{
 let w=g.reduce((p,c)=>(c.peak[k]||0)>(p.peak[k]||0)?c:p,g[0]);return k+' '+(w.peak[k]||0).toFixed(2)+'@'+all.indexOf(w)}))
}
if(history)console.log('同轨',all.filter(c=>c.same).length,'/',all.length)
