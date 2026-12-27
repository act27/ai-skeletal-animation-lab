/** 用原始 glTF 层级采样，保存骨点与世界旋转，先不对骨长做缩放。 */
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as T from 'three';
import fs from 'node:fs';
const root='.local/samples/k/',out='.local/studio/';
async function read(path){let b=fs.readFileSync(path);return new GLTFLoader().register(()=>({name:'noMaterials',loadMaterial:async()=>new T.MeshBasicMaterial()})).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')}
const avatar=await read(root+'KinemIQ_Mannequin.glb'),nodes=[]
avatar.scene.traverse(o=>{if(o.isBone)nodes.push(o)})
function take(){avatar.scene.updateMatrixWorld(true);return Object.fromEntries(nodes.map(b=>[b.name,[...b.getWorldPosition(new T.Vector3()).toArray(),...b.getWorldQuaternion(new T.Quaternion()).toArray()].map(v=>+v.toFixed(7))]))}
const rest=take()
for(const clipName of (process.argv.length>2?process.argv.slice(2):['Walk_forwards','Run_jog_forwards','Run_sprint','Idle_relaxed','Punch_jab_left_2'])){
 const g=await read(root+'GLB/'+clipName+'.glb'),anim=g.animations[0],mixer=new T.AnimationMixer(avatar.scene),action=mixer.clipAction(anim);
 action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play()
 const hz=30,frames=[]
 for(let i=0;i<=Math.round(anim.duration*hz);i++){mixer.setTime(Math.min(anim.duration,i/hz));frames.push(take())}
 mixer.stopAllAction();console.log(clipName,anim.duration,frames.length,frames[0].foot_l.slice(0,3),frames.at(-1).foot_l.slice(0,3))
 fs.writeFileSync(out+clipName+'.json',JSON.stringify({name:clipName,rest,frames,hz}))
}
