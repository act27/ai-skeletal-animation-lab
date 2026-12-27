import fs from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {anatomical,segmentEnds,localSample,interpolate,bonePoints,midpoint} from '../src/core/retarget.js'
const root='.local/studio/',source='.local/resources/rigs/grab/'
const v=()=>new T.Vector3()
const argument=process.argv.slice(2),requested=argument.length?argument:['man-in-t-shirt']
const out=root+'drive/'
fs.mkdirSync(out,{recursive:true})
const round=x=>+x.toFixed(5)
const sub=(p,a,b)=>v().fromArray(p[a]).sub(v().fromArray(p[b]))
const range=a=>[Math.min(...a),Math.max(...a)].map(round)
const angle=(f,p,k)=>sub(f,p+'_'+k,segmentEnds[p]+'_'+k)
const degrees=x=>x*180/Math.PI
const flex=(f,k,p1,p2)=>degrees(angle(f,p1,k).angleTo(angle(f,p2,k)))
function probes(scene){
 let mesh;scene.traverse(b=>{if(b.isSkinnedMesh)mesh=b})
 let ids=[[],[]],vec=v(),attr=mesh.geometry.attributes.position,feet=[0,0]
 for(let i=0;i<attr.count;i++){
 mesh.getVertexPosition(i,vec).applyMatrix4(mesh.matrixWorld)
 if(vec.y<.19){let side=+(vec.x<0);feet[side]++
 if(vec.y<.079||i%6===0)ids[side].push(i)}
 }
 function ground(){
 return ids.map(parts=>{
 let lo=[Infinity]
 for(let i of parts){
 mesh.getVertexPosition(i,vec).applyMatrix4(mesh.matrixWorld)
 if(vec.y<lo[0])lo=[vec.y,vec.z,vec.x,i]
 }
 return lo
 })
 }
 return {ground,feet,test:ids.map(x=>x.length)}
}
async function load(tag){
 const b=fs.readFileSync(source+tag+'-rigged.glb')
 let g=await new GLTFLoader().register(()=>({name:'transferGeometry',loadMaterial:async()=>new T.MeshBasicMaterial()})).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
 return g.scene
}
for(let tag of requested){
 const dst=anatomical(await load(tag)),sensor=probes(dst.scene)
 const report={tag,meters:dst.size,probes:sensor.test,shots:{}}
 for(let name of ['lab_walk','m_walk_neutral','lab_run','m_run_neutral','lab_fast','m_run_fast_01']){
  const data=JSON.parse(fs.readFileSync(root+name+'.json','utf8'))
  let {draw,ratio}=dst.prepare(data),sourceN=data.frames.length-1,period=sourceN/data.hz
  let clip={tag,name,period,frames:[]}
  const n=Math.max(sourceN,Math.round(period*80))
  let residual=0,drift=0,heights=[],ground=Infinity,knees=[],elbows=[],hip=[],head=[],spans=[],rows=[]
  for(let j=0;j<=n;j++){
   const src=interpolate(data,sourceN*j/n)
   draw(src)
   const pts=bonePoints(dst.joints),center=midpoint(pts)
   const row=localSample(dst).concat(round(center.z))
   clip.frames.push(row)
   let soles=sensor.ground(),low=Math.min(...soles.map(o=>o[0]))
   ground=Math.min(low,ground);heights.push(low)
   hip.push(center.y);head.push(pts.Head[0])
   for(let k of 'lr'){
    for(let p in segmentEnds){
     let x=angle(pts,p,k)
     residual=Math.max(residual,degrees(x.angleTo(angle(src,p,k))))
     drift=Math.max(drift,Math.abs(x.length()-angle(dst.bind,p,k).length()))
    }
    knees.push(flex(pts,k,'thigh','calf'));elbows.push(flex(pts,k,'upperarm','lowerarm'))
   }
   spans.push(Math.abs(pts.hand_l[0]-pts.hand_r[0]))
   rows.push([j,soles,center.toArray(),pts.Head.slice(0,3)])
  }
  clip.distance=clip.frames.at(-1).at(-1);clip.ground=ground
  const summary={period,ratio,distance:clip.distance,ground,peakAir:Math.max(...heights)-ground,kneeDegrees:range(knees),elbowDegrees:range(elbows),hipY:range(hip),headX:range(head),handsWidth:range(spans),degrees:residual,metersLengths:drift}
  report.shots[name]=summary
  console.log(name,'err',residual.toFixed(4),'heel',Math.round(1000*ground),'air',Math.round(1000*summary.peakAir),'knee',summary.kneeDegrees.map(Math.round),'elbow',summary.elbowDegrees.map(Math.round),'hipY',range(hip))
  fs.writeFileSync(out+tag+'-'+name+'.json',JSON.stringify(clip))
  fs.writeFileSync(out+tag+'-'+name+'-samples.json',JSON.stringify(rows))
  dst.reset()
 }
 fs.writeFileSync('实验/动作迁移-'+tag+'.json',JSON.stringify(report,null,2))
}
