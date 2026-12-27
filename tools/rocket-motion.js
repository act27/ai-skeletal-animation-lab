import {FBXLoader} from 'three/addons/loaders/FBXLoader.js'
import * as T from 'three'
import fs from 'node:fs'
const root='.local/resources/rigs/rocket/Assets/'
const sample=f=>root+'Animations/all_animations_max_motextr_xy/'+f+'.max.fbx'
function load(file){
 const b=fs.readFileSync(file),manager=new T.LoadingManager()
 manager.addHandler(/./,{path:'',setPath(s){this.path=s;return this},load:()=>new T.Texture()})
 return new FBXLoader(manager).parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
}
function bind(name){
 return load(root+'Avatars/Adults/'+name+'/Export/'+name+'.fbx')
}
function audit(g){
 g.updateMatrixWorld(true)
 const b=new T.Vector3()
 g.traverse(o=>{if(o.isMesh||o.isBone&&/Pelvis|L_(Thigh|Hand|Finger[012]$|Forearm|Calf|UpperArm|Foot|Toe0$)|_Head/.test(o.name))console.log(o.name,o.type,o.getWorldPosition(b).toArray().map(v=>+v.toFixed(2)),o.geometry?.attributes.position.count||'')})
}
if(process.argv[2]==='audit'){audit(bind('Male_Adult_16'));audit(load(sample('m_walk_neutral_01')))}
const map={pelvis:'Pelvis',spine_01:'Spine',spine_02:'Spine1',spine_03:'Spine2',neck_01:'Neck',Head:'Head'}
for(let s of ['l','r']){
 const side=s.toUpperCase()+'_'
 for(const [k,v] of Object.entries({thigh:'Thigh',calf:'Calf',foot:'Foot',ball:'Toe0',clavicle:'Clavicle',upperarm:'UpperArm',lowerarm:'Forearm',hand:'Hand',thumb_01:'Finger0',index_01:'Finger1',middle_01:'Finger2',pinky_01:'Finger4'}))map[k+'_'+s]=side+v
}
function frame(g){
 g.updateMatrixWorld(true)
 const out={}
 for(const [k,v] of Object.entries(map)){
  const b=g.getObjectByName('Bip01_'+v)
  if(!b)continue
  const pos=b.getWorldPosition(new T.Vector3()).multiplyScalar(.01),q=b.getWorldQuaternion(new T.Quaternion())
  out[k]=[...pos.toArray(),...q.toArray()].map(v=>+v.toFixed(7))
 }
 return out
}
if(process.argv[2]!=='audit'){
 const pose={f:frame(bind('Female_Adult_08')),m:frame(bind('Male_Adult_16'))}
 for(let file of fs.readdirSync(root+'Animations/all_animations_max_motextr_xy').filter(f=>f.endsWith('.max.fbx'))){
 let name=file.split('.')[0],rest=pose[name[0]],group=load(sample(name)),clip=group.animations[0],mixer=new T.AnimationMixer(group),frames=[],hz=30
 const a=mixer.clipAction(clip);a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play()
 for(let i=0;i<=Math.round(hz*clip.duration);i++){mixer.setTime(Math.min(i/hz,clip.duration));frames.push(frame(group))}
 const delta=new T.Vector3().fromArray(frames.at(-1).pelvis).sub(new T.Vector3().fromArray(frames[0].pelvis))
 const cycle=Math.round((frames.length-1)/hz*1000)/1000
 console.log(name,cycle,(delta.z/cycle).toFixed(2),Math.round(120/cycle),frames[0].thigh_l.slice(0,3),Math.round((frames[0].foot_l[2]-frames[0].pelvis[2])*100))
 fs.writeFileSync('.local/studio/'+name+'.json',JSON.stringify({source:'Microsoft Rocketbox',name,hz,rest,frames}))
 }
}
if(process.argv[2]==='sole'){
 const read=(f)=>JSON.parse(fs.readFileSync('.local/studio/'+f+'.json'))
 for(let name of process.argv.slice(3)){
 const target=bind(name.startsWith('m_')?'Male_Adult_16':'Female_Adult_08'),g=load(sample(name))
 let mesh;target.traverse(o=>{if(o.isSkinnedMesh)mesh=o})
 let v=new T.Vector3(),ids=[[],[]];target.updateMatrixWorld(true)
 for(let i=0;i<mesh.geometry.attributes.position.count;i++){
 mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);if(v.y<22)ids[+(v.x<0)].push(i)
 }
 let clip=g.animations[0],data=read(name)
 clip.tracks=clip.tracks.filter(tr=>target.getObjectByName(tr.name.split('.')[0]))
 let mixer=new T.AnimationMixer(target),a=mixer.clipAction(clip);a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play()
 let soles=[],worst=0
 for(let i=0;i<data.frames.length;i++){
 mixer.setTime(Math.min(clip.duration,i/30));target.updateMatrixWorld(true)
 const compare=frame(target)
 for(let k of ['pelvis','foot_l','foot_r','hand_l','hand_r'])worst=Math.max(worst,new T.Vector3().fromArray(compare[k]).distanceTo(new T.Vector3().fromArray(data.frames[i][k])))
 soles.push(ids.map(parts=>{
 let lo=[Infinity,0,0]
 for(let j of parts){
 mesh.getVertexPosition(j,v).applyMatrix4(mesh.matrixWorld);if(v.y<lo[0])lo=[v.y,v.x,v.z]
 }
 return lo.map(x=>+(x*.01).toFixed(6))
 }))
 }
 const heights=soles.map(pair=>Math.round(Math.min(...pair.map(x=>x[0]))*1000))
 console.log('SOLES',name,ids.map(ids=>ids.length),Math.round(worst*1000),heights.join(' '))
 fs.writeFileSync('.local/studio/'+name+'-sole.json',JSON.stringify({soles,worst}))
 }
}
