import * as T from 'three'
import {booth,title,native,color}from './native-stage.js'
import {soleBinding}from '../src/core/shoe-bind.js'
import {track,sampleTrajectory} from '../src/core/recorded.js'
import {recorder}from './encode.js'
const root='/.local/studio/accad/',tags={A:'man-in-t-shirt',B:'woman-in-sweater',C:'jungle-explorer'}
export async function openTake(key,mod='raw',actors={},source='accad'){
 const id=key.at(-1)
 const clip=await fetch('/.local/studio/'+source+'/'+key+'-'+mod+'.json').then(q=>{if(!q.ok)throw Error(key+' / '+mod);return q.json()})
 if(!actors[id])actors[id]=(await native(tags[id])).actor
 const actor=actors[id]
 actor.traverse(o=>{if(o.isSkinnedMesh&&clip.soleBinding&&!o.userData.soleBinding)soleBinding(o)})
 return {actor,...track(actor,clip),key,id,mod}
}
export function floorTicks(scene){
 const grid=new T.Group(),base=new T.MeshStandardMaterial({color:0xb4cfda,roughness:1}),orange=new T.MeshStandardMaterial({color:0xfdb670})
 function strip(w,d,x,z,mat){
  const m=new T.Mesh(new T.PlaneGeometry(w,d),mat)
  m.rotation.x=-Math.PI*.5;m.receiveShadow=true;m.position.set(x,.001,z);grid.add(m)
 }
 for(let k of [-1,1]){
  strip(.009,70,k*.53,0,base)
  for(let n=-80;n<81;n++){
   let strong=n%4===0
   strip(strong?.108:.053,strong?.012:.007,k*.53,n*.25,strong?orange:base)
  }
 }
 scene.add(grid)
 return grid
}
export function follow(take,t,phi,r,angleOpts={}){
 const {actor,clip}=take
 take.seek(t)
 const v=sampleTrajectory(clip,t),center=clip.aim?sampleTrajectory(clip,t,'aim'):v
 const x=angleOpts.lock?center.x:0,z=center.z
 actor.position.set(-x,-clip.ground,-z);actor.updateMatrixWorld(true)
 if(r.grid)r.grid.position.set(-x,0,-z)
 r.shadow.position.set(v.x-x,.0006,v.z-z)
 const dist=angleOpts.dist||5.42
 return r.render(phi,angleOpts.high??1.13,angleOpts.aim??.91,dist)
}
const list=[
 ['m-B3-A','走路',.39],['m-B3-A','走路',.66],['p-B3-A','快走',.32],['f-B03-B','慢走',.56],
 ['m-C03-A','跑步',.27],['p-C3-A','常跑',.58],['m-C03-A','快跑',.59],['f-C03-B','快跑',.84],
 ['m-C05-A','走转跑',.48],['m-C04-A','跑转走',.43],['m-C02-A','跑停',.52],['m-B1-A','起步',.23]]
export async function study(mode){
 const W=1480,H=1266,w=W/4,h=H/3,canvas=document.createElement('canvas')
 canvas.width=W;canvas.height=H;let g=canvas.getContext('2d')
 const room=booth(w*2,h*2);room.grid=floorTicks(room.scene)
 let cache={},models={}
 for(let [nm] of list)if(!cache[nm]){
  let take=await openTake(nm,mode==='still'?'raw':mode,models)
  cache[nm]=take;if(!take.actor.parent){room.scene.add(take.actor);take.actor.visible=false}
 }
 for(let i=0;i<list.length;i++){
  const [nm,label,u]=list[i],a=cache[nm]
  const x=i%4*w,y=Math.floor(i/4)*h
  a.actor.visible=true
  const view=follow(a,a.duration*u,[-.81,-1.53,-2.61,-.72][i%4],room,{lock:true,dist:5.55})
  g.drawImage(view,x,y,w,h)
  g.fillStyle='#101a23c9';g.fillRect(x,y,165,27);title(g,nm+'   '+label,x+11,y+19,14,color.white,570)
  a.actor.visible=false
 }
 return {takes:list,sheet:canvas.toDataURL('image/jpeg',.965)}
}
