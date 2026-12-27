/** 从现有真人片段选择可取消的制动、起身和收步。标注窗口只适用于灰衫 Male1。
 * 借鉴运动图与惯性过渡代价，不使用未到达的用户指令。 */
const {abs,min,max,round}=Math
const id=i=>i.split('-')[1]
const key=(code,a,b)=>[[code,a,b]]
const side=new Set(['sideL','sideR'])
const lowSources=new Set(['B24','B25','C26','C27'])
function at(db,i,k){return db.matrix[i*27+k]*db.scale[k]+db.offset[k]}
export function routeIntent(m,i,initial,automatic,follow=false){
 if(automatic||!m.settings.route)return initial
 const {db,bank}=m
 const {cmd}=initial,code=id(db.at(i).label)
 const speed=db.root[4*i+3],fwd=at(db,i,14),lr=at(db,i,12)
 const h=bank.row(i)[1],phase=(i-db.at(i).start)/db.hz
 const extended=['settle','sustain'].includes(m.settings.route)
 // 下蹲起跑已经进入高速时也可能髋低。用片内阶段和水平速度共同判断是否仍有起身的需要。
 const lowTime=code==='C27'?phase<1.23:code==='C26'?phase>2.1:true
 const deep=lowSources.has(code)&&h<.87&&(!extended||lowTime&&speed<1.24)
 const out={...initial}
 const replace=(stages,next=initial.next)=>Object.assign(out,{stages,next,turn:0,deadline:0})
 const bridge=(name,span,until,minimum,maximum)=>{
  replace(span,'stop')
  out.bridge={name,until,minimum,maximum}
 }
 if(deep){
  if(cmd==='run')replace(key('C27',.62,1.47),'run')
  else if(cmd==='walk')replace(key('B25',.81,2.41),'walk')
  else if(cmd==='crouch')replace(key('B24',5.48,7.8),'crouch')
  else if(!follow)bridge('起身',key('B25',.72,2.22),2.31,8,91)
 }else if(!follow&&(side.has(cmd)||cmd==='back')&&speed>1.46&&fwd>1.02){
  bridge('制动',key('C02',.48,1.72),1.95,10,51)
 }else if(!follow&&(side.has(cmd)||cmd==='back')&&speed>.72&&fwd>.52){
  bridge('收步',key('B2',4.39,5.65),5.78,6,26)
 }else if(cmd==='back'){
  replace(key('B4',1.77,2.70),'back')
 }else if(cmd==='crouch'&&speed<.45){
  replace(key('B24',5.21,5.63),'crouch')
 }else if(cmd==='stop'&&m.mode==='back'&&fwd<-.2){
  replace(key('B5',5.42,6.96),'stop')
 }else if((cmd==='run'||cmd==='walk')&&m.mode==='back'&&fwd<-.12){
  replace(cmd==='run'?key('C10',2.06,2.78):key('B8',5.25,6.86))
 }else if(cmd==='run'&&m.mode==='crouch'){
  replace(speed<.43?key('C01',.87,1.43):speed<2.35?key('C05',.68,1.34):key('C03',.02,.75),'run')
 }else if(cmd==='walk'&&m.mode==='crouch'){
  replace(speed<.43?key('B1',2.72,3.22):speed<1.68?key('B3',.12,4.28):key('C04',.21,1.48),'walk')
 }else if(cmd==='stop'&&speed>1.08&&fwd>.77){
  replace(key('C02',.43,2.33),'stop')
 }else if(cmd==='stop'&&(code==='C24'||code==='C25')&&Math.abs(lr)>.1){
  // 收侧步沿原片继续，不倒退到走路停止的动作。
  const t=(i-db.at(i).start)/db.hz
  if(t<2.45)replace(key(code,t,min(t+.115,2.52)),'stop')
 }
 const trial=m.settings.route
 if(!['bridge','shape'].includes(trial)){
  const stage=out.stages[0][0]
  if(stage==='B15')out.stages=key('B15',3.72,5.5)
  if(stage==='C17')out.stages=key('C17',.06,1.25)
  if(stage==='C02'&&speed>2.5)out.stages=key('C02',.03,1.42)
  if(stage==='B4')out.stages=key('B4',1.56,2.93)
  if(stage==='C27'&&h<.64)out.stages=key('C27',.79,1.25)
  if(stage==='B25'&&h<.64)out.stages=key('B25',1.07,1.65)
  if(stage==='C24')out.stages.push(['B22',1.56,2.28])
  if(stage==='C25')out.stages.push(['B23',.16,.94])
  if(stage==='B9')out.stages=key('B9',3.8,5.25)
  if(stage==='B12')out.stages=key('B12',3.46,4.76)
  out.phase=true
 }
 if(['steer','plant','brisk','stride','link','carry','settle','sustain'].includes(trial)){
  if(out.bridge?.name==='制动'){
   out.stages=key('C02',speed>=3?.55:.93,1.89)
   Object.assign(out.bridge,{until:1.91,minimum:12,maximum:36})
   if(side.has(cmd)&&trial==='plant'){
    out.stages=key(cmd==='sideL'?'C11':'C14',.33,.77)
    Object.assign(out.bridge,{until:1.12,minimum:18,maximum:38,name:'切向'})
   }
  }
  if(out.bridge?.name==='收步')Object.assign(out.bridge,{minimum:6,maximum:17})
  if(side.has(cmd)&&out.bridge&&out.bridge.name!=='起身'&&trial!=='plant')out.steer=cmd==='sideL'?1:-1
  if(out.stages[0][0]==='B8')out.stages=key('B8',5.98,6.87)
  if(out.stages[0][0]==='C10')out.stages=key('C10',2.28,2.9)
  if(cmd==='stop'&&out.stages[0][0]==='B2')out.stages=key('B2',4.88,5.92)
  if(cmd==='stop'&&out.stages[0][0]==='C02')out.stages=key('C02',.73,2.27)
  if(cmd==='crouch'&&out.stages[0][0]==='C26')out.stages=key('C26',.49,1.52)
  if(cmd==='around'&&out.stages[0][0]==='C17')out.stages=key('C17',.39,1.22)
  if(cmd==='left'&&out.stages[0][0]==='C11')out.stages=key('C11',.27,.73)
  if(cmd==='right'&&out.stages[0][0]==='C14')out.stages=key('C14',.27,.73)
 }
 if(['brisk','stride','link','carry','settle','sustain'].includes(trial)&&side.has(cmd)&&!out.bridge){
  // 一次输入对应一次侧跨。先区分单步与大幅闪避，再在同一用途里比较支撑相位。
  const left=cmd==='sideL'
  if(follow&&m.follow?.name!=='起身'){
   out.stages=left?key('B22',1.88,2.51):key('B23',.49,1.10)
   if(['link','carry','settle','sustain'].includes(trial)){
    out.stages=left?key('B22',1.60,2.51):key('B23',.2,1.10)
   }
  }else if(['stride','link','carry','settle','sustain'].includes(trial)){
   out.stages=left?key('B22',1.62,2.39):key('B23',.22,.97)
  }
 }
 if(extended){
  const step=code==='B22'||code==='B23'
  const moving=step&&speed>.20&&(code==='B22'?phase<3.38:phase<1.97)
  if(moving&&cmd==='stop'){
   replace(key(code,phase,phase),'stop')
   out.bridge=null
  }else if(moving&&!follow&&['walk','back','sideL','sideR','run'].includes(cmd)){
   const foot=code==='B22'?1:2
   let n=1
   while(n<23&&i+n<db.at(i).end-3&&!(db.contact[i+n]&foot))n++
   if(n>2){
    bridge('落脚',key(code,phase,phase),phase+n/db.hz,3,23)
    out.steer=0
   }
  }
  if(follow&&m.follow?.name==='落脚'&&cmd==='walk')replace([['B1',2.69,3.57],['B3',.11,4.68]],'walk')
  if(trial==='sustain')out.plantCost=contactMismatch(m,i)
 }
 if(trial!=='bridge'&&trial!=='phase')out.detail=poseCost(m,i)
 return out
}
export function dueFor(m,intent,j,range){
 const b=intent.bridge
 if(!b)return null
 let n=max(b.minimum,min(b.maximum,range.start+round(b.until*m.db.hz)-j))
 if(['stride','brisk','link','carry','settle','sustain'].includes(m.settings.route)&&intent.steer){
  const stance=intent.steer>0?2:1,goal=n
  let best=Infinity
  const carry=['carry','settle','sustain'].includes(m.settings.route)
  const low=max(9,n-9),high=min(range.end-4-j,n+(carry?23:12))
  for(let span=low;span<=(carry||m.settings.route==='link'?high:min(range.end-4-j,n+12));span++){
   const q=j+span,c=m.db.contact[q],d=m.db.contact[q+2]
   const depart=c&stance?0:c?4:8
   const score=depart+(d&stance?0:d?1.7:3)+.17*abs(span-goal)+.9*max(0,m.db.root[q*4+3]-.88)
   // 搜索边界固定，不能用不断变化的最优帧缩小搜索区间。
   const score2=score+(carry?((c&stance)?0:13)+((d&stance)?0:4):0)
   if(score2<best){best=score2;n=span}
  }
 }
 return {due:m.clock+min(n,range.end-3-j),cmd:intent.cmd,started:m.clock,name:b.name}
}
// 关节代价同时看姿势和速度。近似面积来自 Holden 的临界阻尼偏移积分，增加位置项以免符号抵消。
// 足踝位置和速度是同一根朝向下的米制特征，髋高、膝弯、摆臂来自本机的角色姿势。
export function poseCost(m,i){
 const {db,bank}=m,a=bank.row(i),knee=[11,19],arms=[7,8,15,16]
 const lambda=2*Math.LN2/(m.settings.leg??.063)
 const q=db.query(i),source=db.at(i)
 const sq=x=>x*x
 const diff=(a,b,k)=>{
  const n=3+k*4
  let v=a[n]*b[n]+a[n+1]*b[n+1]+a[n+2]*b[n+2]+a[n+3]*b[n+3]
  return max(0,1-v*v)
 }
 return j=>{
  const b=bank.row(j)
  let cost=sq((a[1]-b[1])/.045)
  for(let k=0;k<6;k++){
   const dx=q[k]-at(db,j,k),dv=q[k+6]-at(db,j,k+6)
   cost+=sq((dx+dv/(2*lambda))/(k%3===1?.085:.156))
  }
  for(let k of knee)cost+=diff(a,b,k)*8
  for(let k of arms)cost+=diff(a,b,k)*1.22
  const goal=db.at(j)
  for(let n=1;n<=6&&i+n<source.end&&j+n<goal.end;n++){
   const x=db.contact[i+n],y=db.contact[j+n]
   if(x===y)continue
   const weight=(7-n)/6
   cost+=weight*(x&&y&&!(x&y)?2.8:!x&&y?1.75:.35)
  }
  return cost
 }
}

// 横移修正仅在制动窗口内累积。先找承力脚，再沿输入时的左右方向偏转。
// 目标偏移受可用步长限制，位移增量以米为单位。新请求切入即撤销未发生的部分。
export function planSteer(m,intent,j,heading){
 if(!intent.steer||!m.follow)return null
 const n=m.follow.due-m.clock
 let first=0
 while(first<Math.min(n,12)&&!m.db.contact[j+first])first++
 let duration=n-first
 if(duration<7)return null
 const reach=Math.min(.46,duration/60*(intent.bridge.name==='收步'?.78:1.02))
 return {n:duration,start:m.clock+first,x:Math.cos(heading)*intent.steer*reach,z:-Math.sin(heading)*intent.steer*reach}
}
export function applySteer(m){
 const a=m.steer
 if(!a)return
 const v=m.clock-a.start
 if(v<0||v>=a.n)return
 const smooth=q=>q*q*(3-2*q)
 const inc=smooth((v+1)/a.n)-smooth(v/a.n)
 m.x+=inc*a.x;m.z+=inc*a.z
}

function contactMismatch(m,i){
 const {db,settings}=m,airData=settings.resolver?.airData
 if(!airData)return null
 const from=db.at(i)
 return j=>{
  let sum=0
  for(let k=0;k<2;k++){
   if(settings.airMatch){
    // 双方都在腾空也要比较鞋底高度和收腿方向。
    const height=f=>airData.low[f*2+k]*airData.unit
    const a=height(i),b=height(j)
    const last=Math.min(7,from.end-i-1,db.at(j).end-j-1)
    if(last>1){
     const next=Math.min(3,last),ea=height(i+next)-a,eb=height(j+next)-b
     const later=height(i+last)-height(j+last)
     const now=a-b
     const error=.7*now*now+1.3*(ea-eb)**2+.36*later*later
     sum+=settings.airMatch*Math.min(63,error/(.072**2))
    }
   }
   for(let n=0;n<=4&&i+n<from.end&&j+n<db.at(j).end;n++){
    if(!(db.contact[j+n]&(1<<k))||db.contact[i+n]&(1<<k))continue
    const h=airData.low[(i+n)*2+k]*airData.unit
    sum+=(5-n)*.10*min(44,(h/.033)**2)
   }
  }
  return sum
 }
}
