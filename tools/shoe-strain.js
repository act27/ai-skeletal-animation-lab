import fs from 'node:fs'
import {athlete} from './athlete.js'
import {shoe} from './skins.js'
import {pose} from '../src/motion.js'
import {createHash} from 'node:crypto'
import {Vector3} from 'three'
const [tag='权重',items='原版,窄区,硬区,平滑,前移,后移',ver='12']=process.argv.slice(2)
const audit=[]
const len=(p,i,j)=>Math.hypot(p[i]-p[j],p[i+1]-p[j+1],p[i+2]-p[j+2])
const sum=a=>a.reduce((x,y)=>x+y,0)
function quant(a){
 a=a.slice().sort((x,y)=>x-y)
 const k=q=>a[Math.min(a.length-1,Math.floor(q*a.length))]
 return {n:a.length,min:a[0],p01:k(.01),p05:k(.05),median:k(.5),p95:k(.95),p99:k(.99),max:a.at(-1),mean:sum(a)/a.length}
}
for(const id of items.split(',')){
 const path=id==='原版'?'assets/Nova.glb':'拟合/鞋底/'+id+'.glb'
 const r=await athlete(path),sh=shoe(r,0),rest=sh.points().slice(),edges=[],seen=new Set()
 let offset=0
 r.display.traverse(mesh=>{
 if(!mesh.isSkinnedMesh||!mesh.name.match(/^(Track_shoeL|InstepL)/))return
 const index=mesh.geometry.index.array
 for(let n=0;n<index.length;n+=3)for(let s=0;s<3;s++){
 const v=index[n+s],w=index[n+(s+1)%3],a=offset+3*Math.min(v,w),b=offset+3*Math.max(v,w)
 if(seen.has(a*rest.length+b))continue
 seen.add(a*rest.length+b)
 const y=-(rest[a+2]+rest[b+2])/2
 if(y<.064||y>.172)continue
 let l=len(rest,a,b)
 if(l<.001||l>.045)continue
 edges.push({a,b,l,key:mesh.name,layer:(rest[a+1]+rest[b+1])*.5<.030?'sole':'upper'})
 }
 offset+=3*mesh.geometry.attributes.position.count
 })
 if(offset!==rest.length)throw Error('鞋选择不一致')
 const steps=pose(r,0,'冲刺',+ver,1).steps
 let slide=[],height=[],contact=[],lower=[],upper=[],worst={},best={},phase=null,prev=null,union=[]
 let maxStretch=0,maxCompress=0
 for(let n=0;n<=120;n++){
 const time=n*2/steps/120,f=pose(r,time,'冲刺',+ver)
 const p=sh.points(),inContact=f.support.includes('L')
 let bottom=Infinity
 for(let i=0;i<p.length;i+=3){
 p[i+2]-=f.distance;bottom=Math.min(bottom,p[i+1])
 if(inContact&&prev?.inContact&&p[i+1]<=.0035&&prev.p[i+1]<=.0035)
 slide.push(1000*Math.hypot(p[i]-prev.p[i],p[i+2]-prev.p[i+2])*(steps*60/120))
 }
 height.push(1000*bottom)
 if(inContact)contact.push(1000*bottom)
 if(n%2===0){
 for(let e of edges){
 let ratio=len(p,e.a,e.b)/e.l
 if(ratio>maxStretch){maxStretch=ratio;worst={...e,n,ratio}}
 if(1-ratio>maxCompress){maxCompress=1-ratio;best={...e,n,ratio}}
 ;(e.layer==='sole'?lower:upper).push(ratio)
 }
 }
 prev={p:p.slice(),inContact}
 }
 const hash=createHash('sha256').update(fs.readFileSync(path)).digest('hex')
 audit.push({id,path,version:+ver,hash,n:sh.n,edges:edges.length,height:quant(height),stance:quant(contact),speedMmPer120Hz:quant(slide),sole:quant(lower),upper:quant(upper),worst,best})
}
fs.writeFileSync('实验/鞋面形变-'+tag+'.json',JSON.stringify(audit,(_,x)=>typeof x==='number'?+x.toFixed(7):x,2))
for(let a of audit)console.log(a.id,...[a.height.min,a.stance.max,a.speedMmPer120Hz.p95,a.speedMmPer120Hz.max,a.sole.p01,a.sole.p99,a.upper.p01,a.upper.p99,a.best.ratio,a.worst.ratio].map(x=>+x.toFixed(3)))
