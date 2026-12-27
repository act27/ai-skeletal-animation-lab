// 用保存的按键序列重放。蒙皮权重非负且归一，每个点均在其影响骨局部包围盒变换后的凸包内。
// node tools/traverse-penetration.js 结果名 输入名 随机数 [序号串] [verify]
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {athlete} from './athlete.js'
import {Traverse} from '../src/traverse/sim.js'
import {skinCloud} from './skins.js'
import {Vector3} from 'three'
const [tag='手动一',from='二十压',count='90',only='',verify='']=process.argv.slice(2)
const history=JSON.parse(fs.readFileSync('实验/越障手动-'+from+'.json'))
const source=history.records,r=await athlete(process.env.ACTOR_PATH||history.model),sim=new Traverse(r)
function chunk(name){
 const side=RegExp('(?:shoe|Instep|tights|Glove|Grip[0-3]|Thumb|Sleeve)(L|R)').exec(name)?.[1]||''
 return (/^(Track|Instep)/.test(name)?'鞋':/^(Glove|Thumb|Grip)/.test(name)?'手':/^Sleeve/.test(name)?'臂':/^Kinetic/.test(name)?'腿':/Aero|Visor|Comms/.test(name)?'头':'胸')+side
}
const clouds=new Map(),total={frames:0,vertices:0,materialized:0,tests:0,maxWeightError:0}
r.display.traverse(o=>{
 if(!o.isSkinnedMesh)return
 const label=chunk(o.name),{position:p,skinWeight:w,skinIndex:ix}=o.geometry.attributes
 const box=clouds.get(label)||new Map()
 total.vertices+=p.count
 for(let i=0;i<p.count;i++){
 const pos=new Vector3().fromBufferAttribute(p,i).applyMatrix4(o.bindMatrix)
 let sum=0
 for(let k=0;k<4;k++){
 const wt=w.getComponent(i,k)
 assert(wt>=0)
 if(wt===0)continue
 sum+=wt
 const j=ix.getComponent(i,k),b=o.skeleton.bones[j]
 const local=pos.clone().applyMatrix4(o.skeleton.boneInverses[j])
 const a=box.get(b)||[Infinity,-Infinity,Infinity,-Infinity,Infinity,-Infinity]
 a[0]=Math.min(a[0],local.x);a[1]=Math.max(a[1],local.x)
 a[2]=Math.min(a[2],local.y);a[3]=Math.max(a[3],local.y)
 a[4]=Math.min(a[4],local.z);a[5]=Math.max(a[5],local.z)
 box.set(b,a)
 }
 total.maxWeightError=Math.max(Math.abs(1-sum),total.maxWeightError)
 }
 clouds.set(label,box)
})
assert(total.maxWeightError<.000002)
const parts=[]
for(let [k,bounds] of clouds){
 const cloud=skinCloud(r,o=>chunk(o.name)===k)
 const boxes=[...bounds].map(([b,[x,X,y,Y,z,Z]])=>[b,(x+X)*.5,(y+Y)*.5,(z+Z)*.5,(X-x)*.5,(Y-y)*.5,(Z-z)*.5])
 parts.push({k,cloud,boxes})
}
assert.equal(total.vertices,parts.reduce((n,p)=>n+p.cloud.n,0))
const {abs,max,min}=Math
function probe(xyz,g){
 let err=0,index=-1
 for(let i=0;i<xyz.length;i+=3){
 const h=g.h-xyz[i+1]
 if(h<=err)continue
 const s=-xyz[i+2]
 if(s<=g.a+err||s>=g.b-err)continue
 const depth=min(h,s-g.a,g.b-s,g.half-abs(xyz[i]-g.x))
 if(depth>err){err=depth;index=i}
 }
 return [err,index]
}
function inspect(index){
 const rec=source[index]
 sim.reset(rec.config)
 let peak=0,at=null,hits=0,unmatched=0,skipped=0,checks=0,per={},phases={}
 for(let t=0;t<rec.t;t++){
 if(sim.id==='fail')break
 const phase=sim.id
 sim.step()
 if(t%30===0){
 const row=[sim.id,...sim.position.toArray().map(x=>Math.round(x*1e5)),...r.j('hand.R').quaternion.toArray().map(x=>Math.round(x*1e4))]
 if(row.some((x,i)=>x!==rec.hash[t/30]?.[i]))unmatched++
 }
 total.frames++
 for(let {k,cloud,boxes} of parts){
 let left=Infinity,right=-Infinity,bottom=Infinity,back=Infinity,front=-Infinity
 for(let [bone,x,y,z,X,Y,Z] of boxes){
 const m=bone.matrixWorld.elements
 const px=m[0]*x+m[4]*y+m[8]*z+m[12],rx=abs(m[0])*X+abs(m[4])*Y+abs(m[8])*Z
 const py=m[1]*x+m[5]*y+m[9]*z+m[13],ry=abs(m[1])*X+abs(m[5])*Y+abs(m[9])*Z
 const s=-(m[2]*x+m[6]*y+m[10]*z+m[14]),rs=abs(m[2])*X+abs(m[6])*Y+abs(m[10])*Z
 left=min(left,px-rx);right=max(right,px+rx);bottom=min(bottom,py-ry);back=min(back,s-rs);front=max(front,s+rs)
 }
 let xyz=null
 for(let g of sim.c.geometry){
 const skip=bottom>g.h+.0001||left>g.x+g.half+.0001||right<g.x-g.half-.0001||front<g.a-.0001||back>g.b+.0001
 checks++
 if(skip)skipped++
 if(skip&&verify!=='verify')continue
 if(!xyz){xyz=cloud.points();total.materialized+=cloud.n}
 total.tests+=cloud.n
 const [err,id]=probe(xyz,g)
 if(skip)assert.equal(err,0,'包围盒漏报')
 if(err<=0)continue
 const key=k+'-'+g.id,cm=err*100
 if(cm>.5){hits++;phases[phase]=(phases[phase]||0)+1}
 if((per[key]?.[0]||0)<cm)per[key]=[cm,sim.tick,phase]
 if(cm>peak){peak=cm;at=[sim.tick,phase,k,g.id,...xyz.slice(id,id+3),sim.x,sim.s]}
 }
 }
 }
 const result={index,kind:rec.kind,lane:rec.config.lane,peak,at,hits,per,phases,checks,skipped,unmatched}
 if(peak>.5||verify)console.log(index,rec.kind,result.lane,peak.toFixed(3),at?.slice(0,4).join('/'),hits,unmatched)
 return result
}
const ids=only?only.split(',').map(Number):source.slice(0,48).map((_,i)=>i)
if(!only)for(let i=0,n=Math.min(+count,source.length-48);i<n;i++)ids.push(48+Math.floor((source.length-48)*(i+.5)/n))
let rows=[]
for(let i of ids)rows.push(inspect(i))
const failures=rows.filter(r=>r.peak>.5).length
console.log(JSON.stringify(total),rows.length,'组',failures,'组穿入超 5mm',rows.filter(r=>r.unmatched).length,'组轨迹与来源不同')
fs.writeFileSync('实验/越障网格-'+tag+'.json',JSON.stringify({from,model:process.env.ACTOR_PATH||history.model,total,rows},(_,x)=>typeof x==='number'?+x.toFixed(8):x))
