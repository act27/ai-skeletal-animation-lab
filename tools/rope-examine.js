import fs from 'node:fs'
import {athlete} from './athlete.js'
import {Traverse} from '../src/traverse/sim.js'
import {v,rad} from '../src/core/math.js'
import {ropePoint} from '../src/traverse/rope.js'
import {skinCloud,glove} from './skins.js'
import {ropeDist} from './rope-dist.js'
const [tag,lane,offset,gap,range='-14:54',step='1',dir]=process.argv.slice(2)
const [start,stop]=range.split(':').map(Number)
const row=JSON.parse(fs.readFileSync('实验/再次抓绳-'+tag+'.json')).records.find(r=>r.lane===lane&&r.offset===+offset&&r.gap===+gap&&(dir==null||+dir===r.dir))
const r=await athlete(),s=new Traverse(r,row.config)
const groups={left:glove(r,0),sleeve:skinCloud(r,o=>/Sleeve/.test(o.name))}
const fix=n=>+n.toFixed(2)
const left=r.j('hand.L'),head=r.j('head')
console.log('相对帧 状态 前摆角 角速 侧摆角 伸臂误差 头距 腕距 左掌与袖间隙/碰撞段/左腕局部点mm')
for(let i=0;i<row.catchAt+stop;i++){
 s.step()
 const m=s.tick-row.catchAt
 if(m<start||(m-start)%+step!==0)continue
 const top=s.tail.points[0],hand=left.getWorldPosition(v())
 console.log(m,s.id,fix(s.theta/rad),fix(s.omega),fix(s.yawRope/rad),fix(s.pose.arms[0].miss*1000),fix(top.distanceTo(head.getWorldPosition(v()))),fix(top.distanceTo(hand)),...Object.values(groups).map(g=>{
 const pts=g.points(),[d,n,l,p,k]=ropeDist(pts,s)
 const w=left.worldToLocal(v(...pts.slice(k,k+3))).multiplyScalar(1000)
 return [fix(d),p,...w.toArray().map(Math.round)].join('/')
 }))
}
