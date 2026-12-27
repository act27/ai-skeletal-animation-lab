// 仅计算本地评估用的关节坐标。不会读取或导出评估人物的网格。
import fs from 'node:fs'
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js'
import * as T from 'three'
import {capture} from './accad-read.js'
import {createHash} from 'node:crypto'
const root='.local/resources/rigs/rocket/Assets/',folder='.local/studio/people/'
fs.mkdirSync(folder,{recursive:true})
const files=['f_walk_neutral','f_run_neutral','f_run_fast_01','f_walk_to_run','f_run_stop','f_run_start']
const map={pelvis:'Pelvis',spine_01:'Spine',spine_02:'Spine1',spine_03:'Spine2',neck_01:'Neck',Head:'Head'}
for(const e of ['l','r']){
 const base=e.toUpperCase()+'_'
 for(const [k,v] of Object.entries({thigh:'Thigh',calf:'Calf',foot:'Foot',ball:'Toe0',clavicle:'Clavicle',upperarm:'UpperArm',lowerarm:'Forearm',hand:'Hand'}))map[k+'_'+e]=base+v
 for(const [n,f] of ['thumb','index','middle','ring','pinky'].entries())for(let j=0;j<4;j++)map[f+(j+1)+'_'+e]=base+'Finger'+n+['','1','2','Nub'][j]
}
function load(path){
 const bytes=fs.readFileSync(root+path),manager=new T.LoadingManager()
 manager.addHandler(/./,{path:'',setPath(v){this.path=v;return this},load:()=>new T.Texture()})
 const gltf=new FBXLoader(manager).parse(Uint8Array.from(bytes).buffer,'')
 const bones={}
 for(const [k,n] of Object.entries(map)){
  const b=gltf.getObjectByName('Bip01_'+n)
  if(!b&&k.includes('4_')&&path.startsWith('Avatars'))continue
  if(!b)throw Error('缺少关节 '+k)
  bones[k]=b
 }
 return {gltf,sha256:createHash('sha256').update(bytes).digest('hex'),frame(){
  gltf.updateMatrixWorld(true)
  return Object.fromEntries(Object.entries(bones).map(([k,b])=>[k,[...b.getWorldPosition(new T.Vector3()).multiplyScalar(.01).toArray(),...b.getWorldQuaternion(new T.Quaternion()).normalize().toArray()].map(v=>+v.toFixed(7))]))
 }}
}
const bind=load('Avatars/Adults/Female_Adult_08/Export/Female_Adult_08.fbx')
const rest=bind.frame(),q=(f,k)=>new T.Quaternion().fromArray(f[k],3),stats=[]
for(const name of files){
 const a=load('Animations/all_animations_max_motextr_xy/'+name+'.max.fbx'),g=a.gltf
 const clip=g.animations[0],mixer=new T.AnimationMixer(g),frames=[],hz=30
 const action=mixer.clipAction(clip);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play()
 for(let i=0;i<=Math.round(hz*clip.duration);i++){
  mixer.setTime(Math.min(i/hz,clip.duration));frames.push(a.frame())
 }
 const parts={}
 for(const e of ['l','r'])for(const f of ['thumb','index','middle','ring','pinky']){
  const relative=s=>q(s,'hand_'+e).invert().multiply(q(s,f+'2_'+e)).normalize()
  const first=relative(frames[0]),rom=Math.max(...frames.map(a=>first.angleTo(relative(a))*180/Math.PI))
  parts[e+f]=+rom.toFixed(3)
 }
 console.log(name,'帧',frames.length,'指节相对手掌最大转角',Math.max(...Object.values(parts)))
 stats.push({name,sha256:a.sha256,relativeAngleDeg:parts,frames:frames.length})
 fs.writeFileSync(folder+name+'.json',JSON.stringify({name,hz,rest,frames,source:'Microsoft Rocketbox',sha256:a.sha256,bindHash:bind.sha256}))
}
for(let n of ['B03','C03','C05','C02']){
 const src=capture('Female1',n,{straight:true})
 fs.writeFileSync(folder+'accad-'+n+'.json',JSON.stringify(src))
}
fs.writeFileSync(folder+'motion-log.json',JSON.stringify(stats,null,2))
