import {athlete} from './athlete.js'
import {v,rad,Q} from '../src/core/math.js'
import {Traverse} from '../src/traverse/sim.js'
import {ropeGrip} from '../src/traverse/swing.js'
import {ropeFit} from '../src/core/fingers.js'
const [model='拟合/手部/指节一.glb',lane='礁岸',offset='0',end='921',by='42']=process.argv.slice(2)
let r=await athlete(model),s=new Traverse(r,{lane,release:8,from:'绳摆'})
function dump(t){
 let info=[]
 for(let i of [0,1]){
 let w=i?'R':'L',hand=r.j('hand.'+w),upper=r.j('shoulder.'+w),elbow=r.j('elbow.'+w)
 let axis=ropeGrip(s.c,i,s.theta),dif=axis.axisPoint.clone().sub(hand.localToWorld(axis.socket.clone())).length()*1000
 let p=hand.localToWorld(v(0,-.07,0)).sub(hand.getWorldPosition(v())).normalize(),f=hand.getWorldPosition(v()).sub(elbow.getWorldPosition(v())).normalize()
 info.push([s.pose.arms[i].length*1000,s.pose.arms[i].flex/rad,dif,p.angleTo(f)/rad,hand.quaternion.angleTo(new Q())/rad].map(x=>x.toFixed(1)).join('/'))
 }
 console.log(t,(s.theta/rad).toFixed(1),...info)
}
console.log('帧 摆角 左右各为 上臂+前臂/屈肘/轴心偏离mm/腕弯曲/腕总转角')
for(let j=0;j<+end;j++){s.step();if(['swing','leap'].includes(s.id)&&s.tick%+by===0&&s.tick>=+offset)dump(s.tick)}
