// 叠加在 release-scan 之上，补查握点解锁后容易漏掉的手指、前臂扭转和绳尾。
// node tools/rope-window.js 标签 松绳扫描来源 [步进] [模式] [模型]
import fs from 'node:fs'
import {athlete} from './athlete.js'
import {Traverse} from '../src/traverse/sim.js'
import {v,rad} from '../src/core/math.js'
import {skinCloud,glove} from './skins.js'
import {ropeDist} from './rope-dist.js'
const [label='初测',input='十八测',stride='1',mode='hand',model='拟合/手部/指节二.glb']=process.argv.slice(2)
const r=await athlete(model),s=new Traverse(r)
const data=JSON.parse(fs.readFileSync('实验/松绳扫描-'+input+'.json'))
const hands=[glove(r,0),glove(r,1)],full=mode==='full'
const upper=full?[skinCloud(r,o=>/Sleeve/.test(o.name)),skinCloud(r,o=>/Aero|Visor|Neck|Race|Binding|Comms/.test(o.name))]:null
const groups=['肩肘','手腕','前臂扭转','手指']
const parts=[]
for(let side of ['L','R'])for(let k of ['shoulder','elbow','hand','rollA','rollB','rollC','carpal','finger0','finger1','finger2','finger3','thumb']){
 const group=k==='hand'?1:/roll|carpal/.test(k)?2:/thumb|finger/.test(k)?3:0
 for(let sk of group===3?['','_mid','_end']:['']){
 const b=r.j(k+sk+'.'+side)
 parts.push({b,q:b.quaternion.clone(),k:k+sk+'.'+side,group:groups[group]})
 }
}
function window(e){
 s.reset({lane:e.lane,from:'绳摆',release:5})
 while(s.id!=='swing'&&s.tick<750)s.step()
 if(e.dir)s.input(e.dir>0?'+W':'+S',false)
 for(let i=1;i<e.offset;i++)s.step()
 if(s.id!=='swing')throw Error('出绳前状态变化 '+e.lane+e.offset)
 const peak={},at={},counts={}
 const test=(key,x,label,limit)=>{
 if(!Number.isFinite(x))throw Error(key)
 if(!(peak[key]>=x)){peak[key]=x;at[key]=[s.tick,s.id,label]}
 if(x>limit)counts[key]=(counts[key]||0)+1
 }
 for(let q of parts)q.q.copy(q.b.quaternion)
 s.input('grip',false)
 const begin=s.tick
 for(let n=0;n<(full?49:34);n++){
 s.step()
 for(let {b,q,k,group} of parts){
 test(group,q.angleTo(b.quaternion)/rad,k,25);q.copy(b.quaternion)
 }
 for(let i of [0,1]){
 let group=i?'右手':'左手'
 test(group,-ropeDist(hands[i].points(),s)[0],n,2)
 test('手臂超长',s.pose.arms[i].miss*1000,i,19)
 }
 if(full){
 test('袖口',-ropeDist(upper[0].points(),s)[0],n,2)
 test('头胸',-ropeDist(upper[1].points(),s)[0],n,2)
 }
 test('单节伸缩',s.tail.maxStretch*1000,n,4)
 }
 return {lane:e.lane,offset:e.offset,kind:s.events.findLast(e=>e.type==='松手')?.label,dir:e.dir,begin,peak,at,counts}
}
const records=[]
for(let [i,e] of data.rounds.entries()){
 if(i%+stride!==0||!e.peak)continue
 records.push(window(e))
}
console.log(model,records.length)
for(let key of Object.keys(records[0].peak)){
 const sort=records.toSorted((a,b)=>b.peak[key]-a.peak[key]),w=sort[0]
 console.log(key,sort.filter(q=>q.counts[key]).length,w.peak[key].toFixed(2),w.lane,w.offset,w.kind,w.at[key].join('/'))
}
fs.writeFileSync('实验/松手近景-'+label+'.json',JSON.stringify({model,input,mode,stride:+stride,records},(_,x)=>typeof x==='number'?+x.toFixed(6):x))
