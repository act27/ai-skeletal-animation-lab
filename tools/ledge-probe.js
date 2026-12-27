import {athlete} from './athlete.js'
import {Traverse} from '../src/traverse/sim.js'
import {v} from '../src/core/math.js'
import {skinCloud} from './skins.js'
const [lane='灯塔',offset='108',side='L',model='拟合/手部/指节二.glb']=process.argv.slice(2)
const r=await athlete(model),s=new Traverse(r,{from:'绳摆',lane,release:5})
const i=side==='L'?0:1,re=new RegExp('^(Grip[0-3]|Thumb|Glove|Sleeve)'+side)
let entries=[]
r.display.traverse(o=>{if(o.isSkinnedMesh&&re.test(o.name))entries.push([o.name,skinCloud(r,q=>q===o)])})
while(s.id!=='swing'&&s.tick<600)s.step()
for(let a=1;a<+offset;a++)s.step()
s.input('grip',false);s.step()
let n=s.tick
console.log('release',s.tick,s.state.forecast)
let g=s.c.geometry[3]
while(s.id==='free'&&s.tick-n<280){
 s.step()
 let depth=-10,what,local
 for(let [name,c] of entries){
 let p=c.points()
 for(let j=0;j<p.length;j+=3){
 let d=Math.min(g.h-p[j+1],-p[j+2]-g.a)
 if(depth<d){depth=d;what=name;local=r.j('hand.'+side).worldToLocal(v().fromArray(p,j))}
 }
 }
 let h=s.goal.hands[i]
 if(depth>-.04)console.log(s.tick,(s.age/(s.state.forecast?.gripTime||1)).toFixed(3),what,(1000*depth).toFixed(2),local.toArray().map(x=>Math.round(1000*x)).join('/'),(h.p.y-g.h).toFixed(3),((h.pin??1)*100).toFixed(1))
}
