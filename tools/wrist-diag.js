// Swing/twist of the modeled wrist relative to the hinge, plus room around the shoulders.
import {athlete} from './athlete.js'
import {Traverse} from '../src/traverse/sim.js'
import {Q,v,rad} from '../src/core/math.js'
const [model='拟合/手部/指节一.glb',from='起点',low=0,high=1050,interval=25,release=.475]=process.argv.slice(2)
const r=await athlete(model),s=new Traverse(r,{from,release:+release})
let before=[]
console.log('帧 动作 L/R 各为 旋前 偏摆 屈伸 总角 单帧角 肘在肩外(cm)')
for(let t=1;t<=+high;t++){
 s.step()
 const info=[t,s.id]
 for(let i=0;i<2;i++){
 const side=i?'R':'L',sg=i?1:-1,h=r.j('hand.'+side),q=h.quaternion.clone(),tw=Math.atan2(q.y*(q.w<0?-1:1),Math.abs(q.w))*2
 const swing=new Q().setFromAxisAngle(v(0,1,0),-tw).multiply(q)
 const u=v(swing.x,swing.y,swing.z).normalize().multiplyScalar(2*Math.acos(Math.min(1,Math.abs(swing.w)))*(swing.w<0?-1:1)/rad)
 const hand=r.j('shoulder.'+side).getWorldPosition(v()),elbow=r.j('elbow.'+side).getWorldPosition(v()),dj=sg*(elbow.x-hand.x)
 info.push([tw/rad,u.x,-sg*u.z,q.angleTo(new Q())/rad,q.angleTo(before[i]||new Q())/rad,dj*100].map(x=>Math.round(x)).join('/'))
 before[i]=q
 }
 if(t>=+low&&(t-(+low))%+interval===0)console.log(...info)
}
