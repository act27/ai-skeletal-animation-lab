import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Vector3} from 'three'
// glTF bone roll is a property of the rest bind. Here every animation axis is
// expressed in the same travel frame, so rebind while preserving joint positions.
export async function nova(data){
 const {scene}=await new GLTFLoader().parseAsync(data,'')
 let sleeveProxy
 const nodes={},positions=new Map(),skins=new Set()
 scene.updateMatrixWorld(true)
 scene.traverse(o=>{
 if(Array.isArray(o.userData.sleeveProxy))sleeveProxy=o.userData.sleeveProxy
 if(o.isBone){
 const key=o.userData.name||o.name
 nodes[key]=o;positions.set(o,o.getWorldPosition(new Vector3()))
 }
 if(o.isSkinnedMesh){skins.add(o.skeleton);o.frustumCulled=false;o.castShadow=o.receiveShadow=true}
 })
 for(let [o,p] of positions){
 o.position.copy(p).sub(positions.get(o.parent)||new Vector3())
 o.scale.setScalar(1);o.quaternion.identity()
 }
 scene.updateMatrixWorld(true)
 for(let skin of skins)skin.calculateInverses()
 const j=key=>{if(!nodes[key])throw Error('Nova: missing '+key);return nodes[key]}
 return {root:j('root'),j,hasEyes:!!nodes['eye.L'],sleeveProxy:sleeveProxy||(scene.getObjectByName('Harbor')?[0,-.061,.006,.103]:null),articulated:!!nodes['finger0_mid.L'],hasRoll:!!nodes['rollA.L'],display:scene,light:false,human:true,s:1,h:.096,a:-j('knee.L').position.y,b:-j('ankle.L').position.y}
}
