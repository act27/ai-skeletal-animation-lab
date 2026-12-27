/** ACCAD/The Ohio State University, Open Motion Project CC BY 3.0. 只做底层读入，保持原采样点。 */
import {BVHLoader} from 'three/addons/loaders/BVHLoader.js'
import * as T from 'three'
import fs from 'node:fs'
export const accadRoot='.local/resources/accad/'
export const folder=person=>accadRoot+person+'_bvh/'
const v=()=>new T.Vector3(),q=()=>new T.Quaternion()
export const catalog=person=>fs.readdirSync(folder(person)).filter(f=>/\.bvh$/i.test(f)).sort()
export function loadBVH(person,id){
 const take={'Female1_B02':'Female1_B02_WalkToStand.bvh'}[person+'_'+id]
 const matches=catalog(person).filter(f=>take ? f===take : f.startsWith(person+'_'+id+'_')||f.endsWith('_'+id+'.bvh')||f===id)
 if(matches.length!==1)throw Error(person+' '+id+' found '+matches)
 const file=matches[0],raw=fs.readFileSync(folder(person)+file,'utf8')
 const {skeleton,clip}=new BVHLoader().parse(raw),root=skeleton.bones[0]
 const hz=1/Number(raw.match(/Frame Time:\s*([.\d]+)/)[1]),count=clip.tracks[0].times.length
 const mixer=new T.AnimationMixer(root)
 const action=mixer.clipAction(clip);action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play()
 const nodes=Object.fromEntries(skeleton.bones.filter(b=>b.name!=='ENDSITE').map(b=>[b.name,b]))
 const sample=()=>{
  root.updateMatrixWorld(true)
  let f={}
  for(let [k,b] of Object.entries(nodes)){
   f[k]=[...b.getWorldPosition(v()).multiplyScalar(.01).toArray(),...b.getWorldQuaternion(q()).toArray()]
   for(let c of b.children)if(c.name==='ENDSITE')f[k+'End']=[...c.getWorldPosition(v()).multiplyScalar(.01).toArray(),...b.getWorldQuaternion(q()).toArray()]
  }
  return f
 }
 const bind=sample()
 function at(i){mixer.setTime(clip.tracks[0].times[i]);return sample()}
 return {file,hz,count,bind,at,nodes,raw,clip,root}
}
if(process.argv[1]?.endsWith('/accad-bvh.js')){
 const [person='Male1',id='B3']=process.argv.slice(2),g=loadBVH(person,id)
 console.log(g.file,g.hz,g.count)
 const poses=[g.bind,g.at(0),g.at(Math.round(g.count/2)),g.at(g.count-1)]
 for(let k of Object.keys(poses[0]).filter(s=>!s.startsWith('Right')))console.log(k,poses.map(f=>f[k].slice(0,3).map(x=>Math.round(100*x)).join(' ')).join(' | '))
}
