// 把相邻近地的同一个蒙皮顶点追到初始位置和权重。真实鞋底的误差不等于标记点。
import {athlete} from './athlete.js'
import {shoe} from './skins.js'
import {pose} from '../src/motion.js'
import fs from 'node:fs'
import {Vector3} from 'three'
const [tag='初测',ver='12',filename='assets/Nova.glb']=process.argv.slice(2)
const r=await athlete(filename),s=shoe(r,0),verts=[]
r.display.traverse(o=>{
 if(!o.isSkinnedMesh||!o.name.match(/^(Track_shoeL|InstepL)/))return
 const {position:p,skinIndex:b,skinWeight:w}=o.geometry.attributes
 for(let i=0;i<p.count;i++){
 let weights={}
 for(let k=0;k<4;k++)if(w.getComponent(i,k)>0){
 const bone=o.skeleton.bones[b.getComponent(i,k)];weights[bone.userData.name||bone.name]=w.getComponent(i,k)
 }
 const v=o.getVertexPosition(i,new Vector3()).applyMatrix4(o.matrixWorld)
 verts.push({mesh:o.name,index:i,rest:v.toArray(),weights})
 }
})
const pairs=[],arc=[]
let prev=null
for(let n=0;n<340;n++){
 let f=pose(r,n/120,'冲刺',+ver)
 const p=s.points();let max=0,anchor=null,minimum=Infinity
 for(let i=0;i<p.length;i+=3){
 p[i+2]-=f.distance;minimum=Math.min(minimum,p[i+1])
 if(!prev||!prev.stance||!f.support.includes('L')||p[i+1]>.0035||prev.p[i+1]>.0035)continue
 const dx=p[i]-prev.p[i],dz=p[i+2]-prev.p[i+2],slip=Math.hypot(dx,dz)*1000
 const key=i/3,vert=verts[key]
 const info={n,slip,phase:f.phase,y:p[i+1],oldY:prev.p[i+1],dx,dz,...vert}
 pairs.push(info)
 if(slip>max){max=slip;anchor=info}
 }
 prev={p:p.slice(),stance:f.support.includes('L')}
 if(anchor)arc.push({n,minimum,max,vertex:anchor.index,phase:anchor.phase})
}
pairs.sort((a,b)=>b.slip-a.slip)
const record={tag,ver,filename,n:pairs.length,worst:pairs.slice(0,12),percentiles:{},arc}
for(const [group,predicate] of [['全部',()=>true],['纯趾',p=>p.weights['toe.L']===1],['混合',p=>Object.keys(p.weights).length>1],['纯踝',p=>p.weights['ankle.L']===1]]){
 const a=pairs.filter(predicate).map(p=>p.slip)
 record.percentiles[group]={n:a.length,max:a[0],p95:a[Math.floor(.05*a.length)],mean:a.length?a.reduce((x,y)=>x+y)/a.length:null}
}
fs.writeFileSync('实验/鞋底材料点-'+tag+'.json',JSON.stringify(record,null,2))
console.log(record.worst[0],record.percentiles)
