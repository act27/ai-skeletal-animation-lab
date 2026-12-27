import fs from 'node:fs'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {targetAsset} from './accad-retarget.js'
import {soleSensor} from './skin-contact.js'
import {makeLibrary} from '../src/core/take-library.js'
import {track} from '../src/core/recorded.js'
import assert from 'node:assert/strict'
const read=p=>JSON.parse(fs.readFileSync(p))
const cat=read('assets/motion/catalog.json')
const ref={},rows=[]
process.env.BIND_SOLE='1'
const V=()=>new T.Vector3()
function pos(b){return b.getWorldPosition(V())}
for(let entry of cat.actors){
 let b=fs.readFileSync('assets/motion/'+entry.file)
 assert.equal(createHash('sha256').update(b).digest('hex'),entry.sha256)
 let g=await new GLTFLoader().register(()=>({name:'bodyOnly',loadMaterial:async()=>new T.MeshBasicMaterial()})).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
 const lib=makeLibrary(g,entry)
 const {mesh,dst,scene}=await targetAsset(entry.tag)
 let target;lib.root.traverse(o=>{if(o.isSkinnedMesh)target=o})
 const a=soleSensor(mesh),d=soleSensor(target)
 assert.equal(lib.clips.size,entry.clips.length)
 let trials=0,worst=0,skin=0,floor=0
 for(let meta of entry.clips){
  const c=read('.local/studio/'+meta.folder+'/'+meta.label+'-'+meta.method+'.json')
  const example=track(scene,c)
  const n=meta.n-1,stamps=[0,Math.floor(n*.54),n,Math.floor(n*.25)+.5,Math.floor(n*.854),Math.floor(n*.13),Math.floor(n*.622)+.5]
  ref[meta.label]=[]
  for(let i of stamps){
   const time=i/meta.hz
   example.seek(time)
   const mask=lib.seek(meta.label,time)
   const states=c.contact[Math.round(i)]
   assert.equal(mask,+states[0]+2*states[1])
   const bones={}
   for(let [k,joint]of Object.entries(dst.joints)){
    const p=pos(joint),q=pos(lib.bones[k])
    worst=Math.max(worst,p.distanceTo(q))
    bones[joint.name]=p.toArray()
   }
   const soles=a.measure(),other=d.measure()
   const low=Math.min(...soles.map(q=>q.low))
   floor=Math.max(floor,...soles.map((q,k)=>Math.abs(q.low-other[k].low)))
   let verts={}
   const ids=[...soles.map(x=>x.index),...Array.from({length:17},(_,i)=>Math.floor(i/17*mesh.geometry.attributes.position.count))]
   for(let id of ids){
    const p=mesh.getVertexPosition(id,V()).applyMatrix4(mesh.matrixWorld)
    const q=target.getVertexPosition(id,V()).applyMatrix4(target.matrixWorld)
    skin=Math.max(skin,p.distanceTo(q))
    verts[id]=p.toArray()
   }
   ref[meta.label].push({time,bones,low,verts});trials++
  }
 }
 const row={id:entry.id,clips:entry.clips.length,samples:trials,peakJointMM:worst*1e3,peakSkinMM:skin*1e3,peakFloorMM:floor*1e3}
 rows.push(row);console.log(row)
 assert(Math.max(worst,skin,floor)<.0001)
 lib.dispose()
}
fs.writeFileSync('.local/studio/check-motion.json',JSON.stringify(ref))
fs.writeFileSync('实验/GLB逐动作回读-Three.json',JSON.stringify(rows,null,2))
