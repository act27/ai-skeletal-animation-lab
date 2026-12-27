/** 用实际蒙皮的后跟、前掌、趾尖跟踪滚动接触。保留末端的世界旋转。
 * 运行时只看由训练轨道提取的候选顶点，离线验收另做全鞋底扫描。 */
import {Vector3} from 'three'
import {solveContact} from './plant.js'
const V=()=>new Vector3(),at=b=>b.getWorldPosition(V()),{max,min}=Math
const clamp=(x,a,b)=>min(b,max(a,x))
export function probes(bank,info){
 if(info.model!==bank.lib.entry.sha256)throw Error('鞋底探针与角色不一致')
 let mesh
 bank.lib.root.traverse(b=>{if(b.isSkinnedMesh)mesh=b})
 const p=V(),read=i=>mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld)
 return ()=>info.feet.map(({ids,refs})=>{
  let low=Infinity
  for(let id of ids)low=min(low,read(id).y)
  const marks=refs.map(arr=>{
   const c=V()
   for(let id of arr)c.add(read(id))
   return c.multiplyScalar(1/arr.length)
  })
  return {low,marks}
 })
}
function planar(a,b){
 const cost=a.marks.map((p,i)=>p.y+b.marks[i].y)
 const k=cost.indexOf(min(...cost))
 return a.marks[k].clone().sub(b.marks[k]).setY(0)
}
export function footResolver(bank,info,settings={}){
 const read=probes(bank,info),bones=bank.lib.bones
 const db=bank.db,ankles=['l','r'].map(s=>['thigh','calf','foot'].map(k=>bones[k+'_'+s]))
 let previous=null,mask=0,shift=[V(),V()],root=0,air=[0,0],blend=[0,0]
 const anchor=settings.anchor??.8,limit=settings.limit??.105,release=settings.release??.053
 const record=[]
 const airData=info.air
 const sourceHeight=(i,k)=>airData.low[2*i+k]*airData.unit
 let lastLow=[0,0],arc=null
 if(settings.air&&(!airData||airData.n!==db.n||airData.hz!==db.hz))throw Error('离地轨迹与角色不匹配')
 function reset(){previous=read();lastLow=previous.map(p=>p.low);arc=null;mask=3;shift=[V(),V()];root=0;air=[0,0];blend=[0,0];record.length=0}
 function cut(from,j,motor,prior){
  if(settings.air)arc=previous.map(({low},k)=>{
   const y0=sourceHeight(j,k),dy=sourceHeight(j+1,k)-y0
   const vy=(low-lastLow[k]-dy)*db.hz
   let landing=1
   while(landing<24&&j+landing<db.at(j).end&&!(db.contact[j+landing]&(1<<k)))landing++
   return {offset:low-y0,v:clamp(vy,-4.2,4.2),landing}
  })
  if(!anchor)return
  let common=mask&db.contact[j],outgoing=previous,lead=0
  if(!common&&settings.predict){
   // 腾空中找同一只脚即将支撑的最近时刻。只匹配两段都还有的未来，不访问下一段不相关片段。
   const maxLead=min(10,db.at(from).end-from-1,db.at(j).end-j-1)
   for(let i=1;i<=maxLead;i++)if(db.contact[from+i]&db.contact[j+i]){
    lead=i;common=db.contact[from+i]&db.contact[j+i];break
   }
   if(lead){
    bank.apply(bank.sample(from+lead,prior.angle,prior.x,prior.z))
    outgoing=read()
   }
  }
  if(!common)return
  bank.apply(motor.raw(j+lead))
  const incoming=read(),delta=V();let count=0
  for(let k=0;k<2;k++)if(common&(1<<k)){delta.add(planar(outgoing[k],incoming[k]));count++}
  if(count){
   delta.multiplyScalar(anchor/count).clampLength(0,settings.maxShift??.125)
   motor.x+=delta.x;motor.z+=delta.z
  }
 }
 function apply(motor){
  const sensor=read(),state=db.contact[motor.i],age=motor.clock-motor.enter
  const target=[],legs=[]
  const priorRoot=root
  let ground=0,c=0
  for(let k=0;k<2;k++){
   const on=state&(1<<k),before=mask&(1<<k)
   let s=shift[k].clone(),low=sensor[k].low
   if(on){
    if(before)s=planar(previous[k],sensor[k]).clampLength(0,limit)
    else s.setY(0)
    if(!before)blend[k]=0
    blend[k]++
    s.y=max(-low,-.09)
    if(settings.gather&&low>.001&&blend[k]<=5){
     const tau=blend[k]/6
     const u=tau*tau*(3-2*tau)
     s.y=-min(low,.001+low*u)
    }
    air[k]=0;ground+=s.y;c++
   }else{
    air[k]++
    const u=1/(release*db.hz)
    s.multiplyScalar(Math.exp(-u*u*air[k]))
    s.y=max(-low,s.y)
    if(settings.air&&arc&&age<=37){
     // 摆动脚沿原表演的离地弧线进入。先延续上一帧高度和速度，再衰减误差。
     const {offset,v}=arc[k],t=age/db.hz
     const r=2*Math.LN2/(settings.airHalf??.066)
     const deviation=(offset*(1+r*t)+v*t)*Math.exp(-r*t)
     const reference=sourceHeight(motor.i,k)
     const bound=max(0,min(reference,reference+deviation))
     const ease=min(1,t/(settings.entryTime??.128))
     const cross=ease*ease*(3-2*ease)
     const track=settings.arc?max(bound,reference*cross):bound
     let goal=track*(settings.airGain??.82)
     if(settings.flight&&age<arc[k].landing){
      const u=min(1,(arc[k].landing-age)/7)
      const damp=u*u*(3-2*u)
      goal=max(goal,min(.5,reference+clamp(deviation,0,.24)*damp*settings.flight))
     }
     const maxLift=(settings.arc?max(shift[k].y,-low):shift[k].y)+(settings.airRate??.024)
     s.y=max(s.y,min(maxLift,goal-low))
    }
   }
   target.push(s)
   const [hip,knee,foot]=ankles[k].map(at)
   const u=knee.clone().sub(hip),v=foot.clone().sub(knee)
   const lp=u.length(),lq=v.length(),span=foot.clone().sub(hip)
   const angle=clamp(.52*u.angleTo(v),.048,.41)
   const length2=lp*lp+lq*lq+2*lp*lq*Math.cos(angle)
   legs.push({span,length2,lp,lq,bend:u.angleTo(v)})
  }
  let aim=c?clamp(.44*ground/c,-.032,.025):0
  root+=(aim-root)*.32
  let ceiling=Infinity
  for(let k=0;k<2;k++){
   const s=target[k],{span,length2}=legs[k],d=span.clone().add(s)
   const feasible=d.y+Math.sqrt(max(0,length2-d.x*d.x-d.z*d.z))
   ceiling=min(ceiling,feasible)
  }
  root=max(-.065,min(root,ceiling))
  let relaxed=0
  if(settings.feasible){
   // 先求不穿地的可达范围。大幅突降会制造整个人的反冲，优先保留骨盆轨迹并释放超出腿长的锚点。
   root=clamp(root,priorRoot-.007,priorRoot+.007)
   for(let k=0;k<2;k++){
    const {span,lp,lq,length2}=legs[k],s=target[k]
    const d=span.clone().add(s);d.y-=root
    if(d.lengthSq()<=length2)continue
    const before=s.clone()
    const maxY=Math.sqrt(length2)
    d.y=clamp(d.y,-maxY,maxY)
    const available=Math.sqrt(Math.max(0,length2-d.y*d.y))
    const factor=clamp(available/Math.max(1e-6,Math.hypot(d.x,d.z)),0,1)
    d.x*=factor;d.z*=factor
    s.copy(d).sub(span);s.y+=root
    relaxed=max(relaxed,s.distanceTo(before))
   }
  }
  const err=solveContact(bones,root,target.map(v=>v.toArray()))
  bank.lib.root.updateMatrixWorld(true)
  lastLow=previous.map(s=>s.low);previous=read();mask=state;shift=target
  record.push({frame:motor.clock,root,ceiling,err,relaxed,low:previous.map(p=>p.low),dist:max(...target.map(q=>q.length()))})
 }
 return {cut,reset,apply,record,airData}
}
