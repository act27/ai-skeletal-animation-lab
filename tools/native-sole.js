import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import fs from 'node:fs'
const dir='.local/resources/rigs/grab/'
for(let tag of process.argv.slice(2)){
 const b=fs.readFileSync(dir+tag+'-rigged.glb')
 const g=await new GLTFLoader().register(()=>({name:'geometryOnly',loadMaterial:async()=>new T.MeshBasicMaterial()})).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
 let m,actor=g.scene;actor.traverse(o=>{if(o.isSkinnedMesh)m=o});actor.updateMatrixWorld(true)
 const out={},vv=new T.Vector3(),ids=[[],[]],n=m.geometry.attributes.position.count,box=new T.Box3()
 for(let i=0;i<n;i++){
 m.getVertexPosition(i,vv).applyMatrix4(m.matrixWorld);box.expandByPoint(vv);if(vv.y<.235)ids[+(vv.x<0)].push(i)
 }
 out.rest=box;console.log(tag,box.min.y,box.max.y,ids.map(a=>a.length))
 let mixer=new T.AnimationMixer(actor)
 for(let clip of g.animations){
 let action=mixer.clipAction(clip);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play()
 let frames=[];for(let i=0;i<=Math.round(clip.duration*48);i++){
 mixer.setTime(Math.min(i/48,clip.duration));actor.updateMatrixWorld(true)
 frames.push(ids.map(indices=>{
 let lo=[99]
 for(let j of indices){
 m.getVertexPosition(j,vv).applyMatrix4(m.matrixWorld);if(vv.y<lo[0])lo=[vv.y,vv.z,vv.x,j]
 }
 return lo
 }))
 }
 let heights=frames.map(f=>Math.min(f[0][0],f[1][0]))
 let ground=Math.min(...heights)
 out[clip.name]={ground,frames}
 console.log(clip.name,ground,Math.max(...heights),heights.filter(y=>y<ground+.015).length,heights.length)
 mixer.stopAllAction()
 }
 fs.writeFileSync(dir+tag+'-sole.json',JSON.stringify(out))
}
