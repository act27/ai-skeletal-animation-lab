import {athlete} from './athlete.js'
import {Traverse} from '../src/traverse/sim.js'
import {v,rad} from '../src/core/math.js'
import {skinCloud} from './skins.js'
import {ropeDist} from './rope-dist.js'
const [lane='海岬',offset='21',side='L',model='拟合/手部/指节二.glb',dir=0]=process.argv.slice(2)
const r=await athlete(model),s=new Traverse(r,{lane,from:'绳摆',release:4})
const i=side==='L'?0:1,re=new RegExp('^(Grip[0-3]|Thumb|Glove|Sleeve)'+side)
let entries=[]
r.display.traverse(o=>{if(o.isSkinnedMesh&&re.test(o.name))entries.push([o.name,skinCloud(r,q=>q===o)])})
while(s.id!=='swing'&&s.tick<600)s.step()
if(+dir)s.input(dir>0?'+W':'+S',false)
for(let n=1;n<+offset;n++)s.step()
s.input('grip',false)
for(let n=-1;n<37;n++){
 if(n>=0)s.step()
 const h=s.goal.hands[i],best=entries.map(([name,c])=>{
 const p=c.points(),[mm,hit,cnt,k,j]=ropeDist(p,s)
 const xyz=v().fromArray(p,j).sub(s.c.ropePoint(s.theta))
 return {mm,hit,cnt,name,k,xyz}
 }).sort((a,b)=>a.mm-b.mm)[0]
 if(best.mm<14||n<3){
 console.log(s.tick,n,s.id,best.name,best.mm.toFixed(2),['绳身','上环','手柄','下环'][best.k]||'尾'+(best.k-3),...best.xyz.toArray().map(x=>Math.round(x*1000)),(h.load??0).toFixed(2),(h.pin??1).toFixed(2))
 }
}
