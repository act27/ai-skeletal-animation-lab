import {athlete} from './athlete.js'
import {skinCloud} from './skins.js'
import {Traverse} from '../src/traverse/sim.js'
import {ropeDist} from './rope-dist.js'
import {v} from '../src/core/math.js'
const [model='拟合/人物/雾港十一实机.glb',lane='海岬',start='800',end='950']=process.argv.slice(2)
const r=await athlete(model),sim=new Traverse(r)
sim.reset({lane})
let ms=[]
r.display.traverse(o=>{if(o.isSkinnedMesh&&/Sleeve|Clock|Arm_mark|Forearm/.test(o.name))ms.push([o,skinCloud(r,k=>k===o)])})
const worst={}
for(let k=1;k<=+end;k++){
 sim.step()
 if(k<+start)continue
 for(let [o,q] of ms){
 let coords=q.points(),[d,n,_,part,ix]=ropeDist(coords,sim)
 if(d>18||d>=(worst[o.name]?.d??1e5))continue
 let i=ix/3
 let w=o.geometry.attributes.skinWeight,index=o.geometry.attributes.skinIndex
 let bones={}
 for(let j=0;j<4;j++)if(w.getComponent(i,j)>0)bones[o.skeleton.bones[index.getComponent(i,j)].userData.name]=+w.getComponent(i,j).toFixed(3)
 let rest=v().fromBufferAttribute(o.geometry.attributes.position,i).toArray().map(x=>Math.round(x*1000))
 worst[o.name]={k,d:+d.toFixed(3),n,part,rest,bones}
 }
}
console.log(worst)
