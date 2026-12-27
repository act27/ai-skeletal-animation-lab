// Release on the second arc, land on the take-off side, then try the moving rope.
// node tools/regrasp.js 标签 [每隔几段回摆] [逗号分隔重试帧] [skin] [前推二十,后拉十八] [海岬:370]
import fs from 'node:fs'
import {athlete} from './athlete.js'
import {Traverse,DT} from '../src/traverse/sim.js'
import {v,rad} from '../src/core/math.js'
import {integrate} from '../src/traverse/course.js'
import {ropePoint} from '../src/traverse/rope.js'
import {skinCloud,glove} from './skins.js'
import {ropeDist} from './rope-dist.js'
const [tag='当前',stride='10',intervals='0,51,167,382',detail='quick',sources='前推二十,后拉十八',pick]=process.argv.slice(2)
const entries=sources.split(',').flatMap(source=>JSON.parse(fs.readFileSync('实验/松绳扫描-'+source+'.json')).rounds.filter(e=>e.type==='return').filter((e,i)=>pick?pick===e.lane+':'+e.offset:i%+stride===0))
const r=await athlete(),s=new Traverse(r)
const groups=detail==='skin'?{left:glove(r,0),right:glove(r,1),sleeve:skinCloud(r,o=>/Sleeve/.test(o.name)),mask:skinCloud(r,o=>/Aero|Visor|Neck|Race|Binding|Comms/.test(o.name))}:null
const bones=['root','spine','neck','head',...['clavicle','shoulder','elbow','hand','hip','knee','ankle','toe','carpal'].flatMap(b=>[b+'.L',b+'.R'])].map(k=>({k,b:r.j(k)}))
const records=[]
function retry(e,gap){
 const {lane,offset,dir}=e,config={lane,from:'绳摆',release:5}
 s.reset(config)
 while(s.id!=='swing'&&s.tick<730)s.step()
 if(dir)s.input(dir>0?'+W':'+S',false)
 for(let i=1;i<offset;i++)s.step()
 s.input('grip',false);s.step()
 if(dir)s.input(dir>0?'-W':'-S',false)
 while(s.id!=='run'&&s.tick<1600&&s.id!=='fail')s.step()
 if(s.id!=='run'||s.level!==s.c.high)throw Error('首次落回失败 '+lane+':'+offset)
 const begin=s.tick
 let ask=null,launch=null,catchAt=null,leg=''
 const peak={},at={},bad={}
 const measure=(k,x,where='',limit=1e9)=>{
 if(!Number.isFinite(x))throw Error(k+' '+s.tick)
 if(!(peak[k]>=x)){peak[k]=x;at[k]=[s.tick,s.id,where]}
 if(x>limit)bad[k]=(bad[k]||0)+1
 }
 let prev=s.velocity.clone()
 for(let {b} of bones)b._check=b.quaternion.clone()
 for(let n=0;n<1510;n++){
 if(n===gap)s.input('+W')
 if(s.id==='run'&&n>=gap&&s.c.brink-s.s<1.38&&ask==null){s.input('act');ask=s.tick}
 if(s.id==='swing'&&s.theta>.466&&s.omega>0)s.input('act')
 if(s.id==='hang'&&s.age>.26)s.input('act')
 const old=s.id,loose=s.loose,c=s.c,angle=s.theta
 const exp=loose?ropePoint(c,integrate(s.theta,s.omega,c.rope,{drag:.32})[0],0,integrate(s.yawRope,s.kickRope,c.rope,{drag:1.76})[0]):null
 const lastTip=ropePoint(c,s.theta,0,s.yawRope)
 s.step()
 if(s.id==='leap'&&launch==null)launch=s.tick
 if(s.id==='swing'&&catchAt==null)catchAt=s.tick
 if(catchAt==null||s.tick-catchAt<=92){
 const tip=ropePoint(c,s.theta,0,s.yawRope)
 if(loose)measure('jump',1000*tip.distanceTo(exp),angle,.01)
 measure('lineV',tip.distanceTo(lastTip)/DT,'',7.5)
 measure('dv',s.velocity.distanceTo(prev),'',2)
 measure('root',s.velocity.length(),'',9)
 measure('tail',1000*s.tail.maxStretch,'',4)
 for(let {k,b} of bones){
 measure('angle',b.quaternion.angleTo(b._check)/rad,k,25)
 b._check.copy(b.quaternion)
 }
 for(let i of [0,1]){
 measure('arm',s.pose.arms[i].miss*1000,i,19)
 measure('leg',s.pose.legs[i].miss*1000,i,4)
 }
 for(let h of s.contacts)if(h.type==='绳索')measure('pin',h.actual.distanceTo(ropePoint(c,s.theta,h.i?.144:0,s.yawRope))*1000,h.i,2)
 if(groups&&launch&&(s.tick-launch)>48)for(let [k,g] of Object.entries(groups)){
 const [d,count,vertex,part]=ropeDist(g.points(),s)
 measure(k,-d,part,2)
 }
 if(pick&&launch&&s.tick-launch>59&&(!catchAt||s.tick<catchAt+13)){
 console.log(s.tick,s.id,+(s.theta/rad).toFixed(2),+s.yawRope.toFixed(3),+s.velocity.length().toFixed(2),+s.velocity.distanceTo(prev).toFixed(2),s.pose.arms.map(a=>+(a.miss*1000).toFixed(1)).join('/'),groups?Object.values(groups).map(g=>+(-ropeDist(g.points(),s)[0]).toFixed(1)).join(' '):'')
 }
 }
 prev.copy(s.velocity)
 if(s.id==='fail'||s.id==='finish'||(s.id==='run'&&s.level===c.landing&&s.age>.22))break
 if(s.id==='free'&&old==='leap')break
 }
 let result=['finish','run'].includes(s.id)&&s.level===s.c.landing?'过岸':s.id
 return {lane,offset,dir,gap,begin,ask,launch,wait:launch-ask,catchAt,result,plan:s.events.findLast(q=>q.type==='预判'),peak,at,bad,config:{...config,schedule:s.inputs},events:s.events.filter(q=>q.tick>=begin).map(q=>[q.tick,q.label])}
}
for(let e of entries)for(let gap of intervals.split(',').map(Number))records.push(retry(e,gap))
fs.writeFileSync('实验/再次抓绳-'+tag+'.json',JSON.stringify({sources,detail,records},(_,x)=>typeof x==='number'?+x.toFixed(6):x))
console.log(records.length,'抓到',records.filter(r=>r.catchAt).length,'过岸',records.filter(r=>r.result==='过岸').length,'最长等待帧',Math.max(...records.map(r=>r.wait)))
for(let k of [...new Set(records.flatMap(r=>Object.keys(r.peak)))]){
 let vals=records.filter(r=>r.peak[k]!=null).sort((a,b)=>b.peak[k]-a.peak[k]),w=vals[0]
 console.log(k,records.filter(r=>r.bad[k]).length,w.peak[k].toFixed(3),w.lane,w.offset,w.gap,w.at[k].join('/'))
}
