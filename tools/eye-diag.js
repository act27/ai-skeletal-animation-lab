import {Traverse} from '../src/traverse/sim.js'
import {Arena} from '../src/arena/sim.js'
import {v,rad} from '../src/core/math.js'
import {athlete} from './athlete.js'
const [name='海岬',start=444,end=980,stride=26]=process.argv.slice(2),r=await athlete('assets/Harbor.glb'),duel=['三段压制','腾跃震地','截断反击'].includes(name)
const s=duel?new Arena([r,await athlete('assets/Harbor.glb')]):new Traverse(r)
s.reset(duel?{routine:name,mode:'对练'}:{lane:name})
function angle(dir){return [Math.atan2(dir.y,Math.hypot(dir.x,dir.z))/rad,Math.atan2(-dir.x,-dir.z)/rad].map(Math.round).join('/')}
for(let n=0;n<=+end;n++){
 s.step();if(n<+start||(n-start)%stride)continue
 const eye=r.j('eye.L'),pos=eye.getWorldPosition(v()),axis=eye.localToWorld(v(0,0,-.5)).sub(pos),p=r.act.goal.clone().sub(pos)
 const id=duel?s.fighters[0].action?.id:s.id
 console.log(n,id,'Δ',Math.round(axis.angleTo(p)/rad),'视',angle(axis),'意',angle(p),'差',p.toArray().map(x=>Math.round(x*10)).join(','))
}
