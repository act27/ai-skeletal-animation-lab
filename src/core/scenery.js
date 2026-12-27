import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {v,rotation,up,rng,tau} from './math.js'
export function atlas(width,height,draw,linear=false){
 let c=document.createElement('canvas');c.width=width;c.height=height
 let g=c.getContext('2d');draw(g,width,height)
 const map=new T.CanvasTexture(c)
 if(!linear)map.colorSpace=T.SRGBColorSpace
 map.anisotropy=8
 return map
}
export function printed(scene,text,point,rot,width,height,options={}){
 const map=atlas(options.width||1024,options.height||256,(g,w,h)=>{
 g.fillStyle=options.ink||'#eff5f3'
 g.textAlign='center';g.textBaseline='middle'
 g.font=(options.weight||800)+' '+h*(options.fontSize||.8)+'px '+(options.font||'system-ui')
 g.fillText(text,w*.5,h*.47,w*.96)
 })
 return mesh(scene,new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map,transparent:true,opacity:options.opacity??.85,depthWrite:false,toneMapped:false}),point,rot)
}
export function mesh(scene,geometry,material,point=[0,0,0],rot=[0,0,0]){
 let m=new T.Mesh(geometry,material)
 m.position.set(...point);m.rotation.set(...rot);scene.add(m);return m
}
export function buildSet(scene){
 const items=new Map(),palette=new Map()
 function material(k){
 if(k instanceof T.Material)return k
 if(!palette.has(k))palette.set(k,new T.MeshStandardMaterial({color:k,metalness:.32,roughness:.6}))
 return palette.get(k)
 }
 function add(g,m,p,rot){
 let mat=material(m)
 if(!items.has(mat))items.set(mat,[])
 g.applyQuaternion(rot?.isQuaternion?rot:rotation(...(rot||[0,0,0]),'XYZ'))
 g.translate(...p);items.get(mat).push(g)
 }
 const box=(p,size,m,rot)=>add(new T.BoxGeometry(...size),m,p,rot)
 const cyl=(p,r,h,m,rot,n=16,top=r)=>add(new T.CylinderGeometry(top,r,h,n),m,p,rot)
 function beam(a,b,w,d,m,round=false){
 a=v(...a);b=v(...b)
 const ray=b.clone().sub(a),mid=a.lerp(b,.5)
 const q=new T.Quaternion().setFromUnitVectors(up,ray.clone().normalize())
 if(round)cyl(mid.toArray(),w,ray.length(),m,q,10)
 else box(mid.toArray(),[w,ray.length(),d],m,q)
 }
 function finish(shadow=false){
 const out=[]
 for(let [mat,geos] of items){
 let geo=mergeGeometries(geos)
 const obj=mesh(scene,geo,mat);obj.receiveShadow=true;obj.castShadow=shadow
 out.push(obj)
 for(let g of geos)g.dispose()
 }
 items.clear()
 return out
 }
 return {box,cyl,beam,add,finish}
}
export const glow=(color,intensity=1)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(intensity),toneMapped:false})
export function environment(scene,renderer,level=.6){
 const pmrem=new T.PMREMGenerator(renderer)
 const room=new RoomEnvironment()
 scene.environment=pmrem.fromScene(room,.046).texture;scene.environmentIntensity=level
 pmrem.dispose();room.dispose()
}
export function keyLight(scene,renderer,{pos=[4,7,-4],color=0xffebd7,power=3,area=6,res=2048}={}){
 const l=new T.DirectionalLight(color,power);l.position.set(...pos)
 l.castShadow=true;scene.add(l,l.target)
 l.shadow.mapSize.set(res,res)
 Object.assign(l.shadow.camera,{top:area,bottom:-area,left:-area,right:area,near:.08,far:65})
 l.shadow.normalBias=.009;l.shadow.bias=-.00012;l.shadow.radius=2.1
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 return l
}
export function radialMap(power=1.7){
 return atlas(128,128,(g,w,h)=>{
 let grad=g.createRadialGradient(64,64,0,64,64,64)
 for(let i=0;i<=16;i++)grad.addColorStop(i/16,'rgba(255,255,255,'+Math.pow(1-i/16,power)+')')
 g.fillStyle=grad;g.fillRect(0,0,w,h)
 })
}
export function contactShade(scene,r,ground=()=>0){
 const mat=new T.MeshBasicMaterial({color:0x020608,map:radialMap(1.4),transparent:true,depthWrite:false})
 const parts=['root','ankle.L','ankle.R'].map((k,i)=>{
 const m=mesh(scene,new T.PlaneGeometry(1,1),mat.clone(),undefined,[-Math.PI/2,0,0])
 m.renderOrder=1
 return ()=>{const b=r.j(k),p=i?b.localToWorld(v(0,-r.h,-.055)):b.getWorldPosition(v())
 const y=ground(p),vY=Math.max(0,p.y-y)
 m.position.set(p.x,y+.003,p.z)
 m.visible=vY<(i?1:2.5)
 m.scale.set(i?.321+.15*vY:1.12,i?.476+.183*vY:1.45,1)
 m.material.opacity=i?.81*Math.exp(-vY*8):.51*Math.exp(-Math.max(0,vY-.7)*1.8)
 if(i){const dir=v(0,0,-1).applyQuaternion(b.getWorldQuaternion(new T.Quaternion()));m.rotation.z=Math.atan2(dir.x,dir.z)}
 }
 })
 return ()=>parts.forEach(f=>f())
}
export function dust(scene,{center=[0,2,0],size=[10,5,10],count=380,tint=0xffecc4,opacity=.31,width=.019}={}){
 let rand=rng(141),geom=new T.BufferGeometry(),arr=[]
 for(let i=0;i<count;i++)for(let k=0;k<3;k++)arr.push(center[k]+(rand()-.5)*size[k])
 geom.setAttribute('position',new T.Float32BufferAttribute(arr,3))
 const particles=new T.Points(geom,new T.PointsMaterial({color:tint,map:radialMap(.65),size:width,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}))
 scene.add(particles)
 return t=>{particles.rotation.y=t*.024;particles.position.y=.137*Math.sin(.38*t)}
}
