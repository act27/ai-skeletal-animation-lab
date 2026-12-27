// 时间顺序动态规划，约束手掌从承重到换撑不偏航。改变初始握向，比较一阶、二阶转角代价。
// 在离线扫描的角度格点上计算，输出来自该段的候选形状，尚需用真实骨架复测。
import fs from 'node:fs'
const [label='攀上方位一',out=label,maxLeft='.69',maxRight='.6']=process.argv.slice(2)
const data=JSON.parse(fs.readFileSync('实验/肘面-'+label+'.json'))
const rows=[]
for(let i=0;i<2;i++){
 const frames=data.filter(x=>x.time<=+(i?maxRight:maxLeft))
 for(let yaw of new Set(frames[0].options[i].map(x=>x.yaw))){
 const layers=frames.map(r=>r.options[i].filter(x=>x.yaw===yaw))
 let dp=layers[0].map(x=>({p:null,x,cost:x.score}))
 for(let k=1;k<layers.length;k++){
 const t=layers[k],next=new Map()
 for(let a of dp) for(let x of t){
 const delta=x.angle-a.x.angle
 if(Math.abs(delta)>21)continue
 const d0=a.p?a.x.angle-a.p.x.angle:delta
 const smooth=(delta/7.5)**2+((d0-delta)/5.6)**2
 const cost=a.cost+smooth+x.score
 let key=x.angle+'/'+a.x.angle
 if(!next.has(key)||cost<next.get(key).cost)next.set(key,{p:a,x,cost})
 }
 dp=[...next.values()]
 }
 let path=[],q=dp.toSorted((a,b)=>a.cost-b.cost)[0],cost=q.cost
 while(q){path.unshift(q.x);q=q.p}
 let peak={}
 for(let key of ['dev','flex','pron','pen'])peak[key]=Math.max(...path.map(a=>key==='pen'?a[key]:Math.abs(a[key])))
 rows.push({i,yaw,cost:cost/path.length,peak,path:path.map((a,j)=>[frames[j].time,a.angle])})
 }
}
fs.writeFileSync('实验/肘面规划-'+out+'.json',JSON.stringify(rows,(_,a)=>typeof a==='number'?+a.toFixed(5):a,2))
for(let i=0;i<2;i++)for(let k of rows.filter(a=>a.i===i).toSorted((a,b)=>a.cost-b.cost).slice(0,3))console.log(i,k.yaw,k.cost.toFixed(1),Object.values(k.peak).map(n=>n.toFixed(1)).join(' '),k.path.map(([t,n])=>n).join('/'))
