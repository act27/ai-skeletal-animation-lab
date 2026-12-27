import assert from 'node:assert/strict'
import fs from 'node:fs'
import {athlete} from './athlete.js'
import {pose} from '../src/motion.js'
import {resetActing} from '../src/core/acting.js'
import {shoe,glove} from './skins.js'
const [tag='首轮',path='assets/Harbor.glb',control='assets/NovaGrip.glb']=process.argv.slice(2)
const [candidate,r0]=await Promise.all([athlete(path),athlete(control)])
let bones=0,stats={},weighted=new Set(),tris=0,draws=0,maxWeightError=0,counts={}
const out={path,control}
const d0=Math.abs
candidate.display.traverse(o=>{
 if(o.isBone)bones++
 if(!o.isSkinnedMesh)return
 const {position,skinWeight:w,skinIndex:id}=o.geometry.attributes
 const n=position.count
 counts[o.name]=n
 tris+=o.geometry.index.count/3;draws++
 for(let i=0;i<n;i++){
 let sum=0
 for(let c=0;c<4;c++){
 const a=w.getComponent(i,c)
 assert(a>=0)
 sum+=a
 if(a>.0001)weighted.add(o.skeleton.bones[id.getComponent(i,c)].userData.name)
 }
 maxWeightError=Math.max(maxWeightError,d0(sum-1))
 }
 if(!o.morphTargetDictionary)return
 for(let [name,j] of Object.entries(o.morphTargetDictionary)){
 assert.equal(o.morphTargetInfluences[j],0,name+' 默认权重应为零')
 const d=o.geometry.morphAttributes.position[j]
 let lo=Infinity,hi=-Infinity,peak=0,affected=0
 for(let i=0;i<n;i++){
 const len=Math.hypot(d.getX(i),d.getY(i),d.getZ(i))
 if(len<.00001)continue
 lo=Math.min(lo,position.getY(i));hi=Math.max(hi,position.getY(i));peak=Math.max(peak,len);affected++
 }
 stats[o.name+'/'+name]={affected,minHeight:lo,maxHeight:hi,mm:peak*1e3}
 if(name==='Blink')assert(lo>1.65&&hi<1.75,'眨眼影响到眼眶之外')
 }
})
assert.equal(bones,60)
assert(candidate.hasEyes&&candidate.articulated&&candidate.hasRoll)
assert(Math.abs(candidate.sleeveProxy[3]-.103)<1e-6)
for(const n of ['Blink','Focus','Exert','Smile','Pain','EyesUp','EyesDown','Inhale'])assert(Object.keys(stats).some(k=>k.endsWith('/'+n)),n+' 缺失')
for(let k of ['L','R']){
 for(let name of ['shoulder','hand','elbow','rollA','rollB','rollC','ankle','toe','eye','thumb','thumb_mid','thumb_end',...Array.from({length:4},(_,i)=>['finger'+i,'finger'+i+'_mid','finger'+i+'_end']).flat()]){
 assert(weighted.has(name+'.'+k),'无实际蒙皮 '+name+'.'+k)
 }
}
assert(maxWeightError<.00002)
Object.assign(out,{bones,weighted:weighted.size,maxWeightError,tris,draws,counts,stats})
const probes=[candidate,r0].map(r=>[shoe(r,0),shoe(r,1),glove(r,0),glove(r,1)])
const results=[]
for(let [j,part] of ['左鞋','右鞋','左手','右手'].entries()){
 let delta=0,bad=0
 for(let n=0;n<72;n++){
 const t=n/120
 for(let r of [candidate,r0]){pose(r,t,'冲刺',12);r.actor.updateMatrixWorld(true)}
 const [pa,pb]=probes.map(arr=>arr[j].points())
 // A merged GLB changes vertex order. Compare supports of each deformed point set in 26 directions.
 for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
 const len=Math.hypot(x,y,z)
 if(!len)continue
 const extremes=[]
 for(let p of [pa,pb]){
 let h=-Infinity
 for(let i=0;i<p.length;i+=3)h=Math.max(h,x*p[i]+y*p[i+1]+z*p[i+2])
 extremes.push(h/len)
 }
 const d=d0(extremes[0]-extremes[1])
 if(d>delta){delta=d;bad=n}
 }
 }
 results.push({part,total:72*26,mm:delta*1000,frame:bad})
}
out.supports=results
fs.writeFileSync('实验/角色校验-'+tag+'.json',JSON.stringify(out,null,2))
console.log({bones,weighted:weighted.size,maxWeightError,tris,draws,results})
assert(results.every(q=>q.mm<.02))
