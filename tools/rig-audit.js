import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import fs from 'node:fs'
const dir='.local/resources/rigs/grab/'
for(let tag of process.argv.slice(2)){
 const b=fs.readFileSync(dir+tag+'-rigged.glb')
 const g=await new GLTFLoader().register(()=>({name:'geometryOnly',loadMaterial:async()=>new T.MeshBasicMaterial()})).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
 let m,actor=g.scene;actor.traverse(o=>{if(o.isSkinnedMesh)m=o})
 let mixer=new T.AnimationMixer(actor),bones=m.skeleton.bones
 function read(){actor.updateMatrixWorld(true);return Object.fromEntries(bones.map(o=>[o.name,o.getWorldPosition(new T.Vector3()).toArray().map(v=>+v.toFixed(4))]))}
 let rest=read()
 let geometry=m.geometry;console.log(tag,geometry.attributes.position.count,geometry.attributes.uv.count,JSON.stringify(Object.fromEntries(Object.entries(rest).filter(x=>x[0].startsWith('Left')||['Hips','Head'].includes(x[0])))))
 let out={rest,animations:{}}
 for(const anim of g.animations){
  let action=mixer.clipAction(anim);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play()
  let frames=[];for(let i=0;i<=Math.round(anim.duration*24);i++){
   mixer.setTime(Math.min(i/24,anim.duration));frames.push(read())
  }
  console.log(anim.name,anim.duration,frames[0].Hips,frames.at(-1).Hips,frames[0].LeftFoot,frames[0].LeftToeBase)
  out.animations[anim.name]={duration:anim.duration,frames}
  mixer.stopAllAction()
 }
 fs.writeFileSync(dir+tag+'-bones.json',JSON.stringify(out))
}
