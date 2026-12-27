/** 两种对照分别控制平均根速度与落脚事件，二者不能互换。步长差异不得用非匀速缩放掩盖。 */
export function stepPlan(lab,real,firstCycle=0,cycles=99){
 const starts=real.contact.flatMap(([l,r],i)=>!i?[]:l&&!real.contact[i-1][0]?[{side:0,i}]:r&&!real.contact[i-1][1]?[{side:1,i}]:[])
 const left=starts.filter(s=>s.side===0)
 const a=left[firstCycle],b=left[Math.min(left.length-1,firstCycle+cycles)]
 if(!a||!b||a===b)throw Error('样本不够一个完整步态周期')
 const events=starts.filter(({i})=>i>=a.i&&i<=b.i).map(({i,side},k)=>{
  if(side!==k%2)throw Error('支撑事件没有交替，需单独编辑')
  return {index:i,side,time:(i-a.i)/real.hz,phase:k*.5}
 })
 const start=a.i/real.hz,end=b.i/real.hz,z0=real.centers[a.i][2],seconds=end-start
 const distance=real.centers[b.i][2]-z0,speed=distance/seconds
 const oldSpeed=lab.distance/lab.period,rate=speed/oldSpeed
 if(!(speed>0)||Math.abs(rate-1)>.35)throw Error('差异过大，请换更接近的样本')
 // 每一脚恰好重合，局部速度使用左右两段斜率的调和平均，经过每个落地事件时速度连续。
 const rates=events.slice(1).map((q,i)=>.5/(q.time-events[i].time))
 const slopes=events.map((q,i)=>i===0?rates[0]:i===rates.length?rates.at(-1):2/(1/rates[i-1]+1/rates[i]))
 function phaseAt(t){
  if(t<=0)return 0
  if(t>=seconds)return events.at(-1).phase
  const k=Math.max(0,events.findIndex(p=>p.time>t)-1)
  const a=events[k],b=events[k+1],d=b.time-a.time,u=(t-a.time)/d
  return a.phase+.5*u*u*(3-2*u)+d*u*(1-u)*((1-u)*slopes[k]-u*slopes[k+1])
 }
 const oldTime=(t,mode)=>mode==='speed'?t*rate:phaseAt(t)*lab.period
 const cam=(t,mode)=>mode==='speed'?t*speed:phaseAt(t)*lab.distance
 return {start,end,z0,seconds,distance,speed,oldSpeed,rate,events,phaseAt,oldTime,cam,spmLab:120*rate/lab.period,spmReal:60*(events.length-1)/seconds}
}
