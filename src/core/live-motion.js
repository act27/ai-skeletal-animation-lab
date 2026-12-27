import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {makeLibrary} from './take-library.js'
import {motionIndex} from './match-index.js'
import {poseBank} from './motor-pose.js'
import {MotionMotor} from './motion-motor.js'
import {footResolver} from './contact-motor.js'
export const playConfig={anchor:.82,predict:true,horizon:7,gather:true,leg:.063,root:.092,feasible:true}
export function instantiate(bank,info,options={}){
 const opt={...playConfig,...options}
 const resolver=opt.free?null:footResolver(bank,info,opt)
 return new MotionMotor(bank,{...opt,resolver})
}
export async function loadLive(){
 const home='/assets/motion/'
 const get=async (name,raw=false)=>{
  const response=await fetch(home+name)
  if(!response.ok)throw Error('找不到 '+name)
  return raw?response.arrayBuffer():response.json()
 }
 const [g,cat,meta,index,info]=await Promise.all([new GLTFLoader().loadAsync(home+'gray.glb'),get('catalog.json'),get('locomotion.json'),get('locomotion.bin',true),get('sole.json')])
 const db=motionIndex(meta,index),lib=makeLibrary(g,cat.actors[0]),bank=poseBank(lib,db)
 const motor=instantiate(bank,info)
 return {db,lib,bank,info,motor}
}
// 已录制的控制器保留独立配置。旧记录没有 controller 字段，按 06 重放。
export const liveProfiles={
 '06':{route:null},
 '07':{route:'stride',air:true,arc:true,limit:.25}
}
