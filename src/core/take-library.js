import {AnimationMixer,LoopOnce,Vector3} from 'three'
import {links} from './retarget.js'
/** 只读标准 glTF 动作。显式控制时间，支持向后拖动和任意顺序逐帧采样。 */
export function makeLibrary(gltf,entry){
 const root=gltf.scene,mixer=new AnimationMixer(root)
 const bones=links(root),clips=new Map()
 const animations=new Map(gltf.animations.map(c=>[c.name,c]))
 for(const meta of entry.clips){
  const clip=animations.get(meta.label)
  if(!clip||Math.abs(clip.duration-meta.seconds)>1e-5)throw Error('找不到正确的动作 '+meta.label)
  clips.set(meta.label,{meta,clip})
 }
 let current=null,action=null
 function seek(id,seconds){
  const take=clips.get(id)
  if(!take)throw Error('缺少动作 '+id)
  if(take!==current){
   mixer.stopAllAction()
   action=mixer.clipAction(take.clip).reset()
   action.setLoop(LoopOnce,1);action.clampWhenFinished=true;action.play();action.paused=true
   current=take
  }
  const {meta}=take
  action.enabled=true;action.paused=true;action.time=Math.min(meta.seconds,Math.max(0,seconds))
  mixer.update(0);root.updateMatrixWorld(true)
  return contactAt(meta,action.time)
 }
 function stop(){mixer.stopAllAction();current=null;action=null}
 function dispose(){
  stop();mixer.uncacheRoot(root)
  const textures=new Set()
  root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.skeleton?.dispose();for(let m of Array.isArray(o.material)?o.material:[o.material]){for(let v of Object.values(m))if(v?.isTexture)textures.add(v);m.dispose()}}})
  for(let t of textures){t.dispose();t.source?.data?.close?.()}
 }
 return {root,entry,clips,bones,mixer,seek,stop,dispose,center:()=>bones.thigh_l.getWorldPosition(new Vector3()).lerp(bones.thigh_r.getWorldPosition(new Vector3()),.5)}
}
export function contactAt(meta,t){
 let i=0,frame=Math.round(Math.max(0,t)*meta.hz)
 while(i+1<meta.events.length&&meta.events[i+1][0]<=frame)i++
 return meta.events[i][1]
}
