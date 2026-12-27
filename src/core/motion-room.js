import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
const v=(...args)=>new T.Vector3(...args)
const vec=b=>b.getWorldPosition(v())
const Y=v(0,1,0),{sin,cos,min,max,PI}=Math
const addMesh=(parent,geo,material)=>{const o=new T.Mesh(geo,material);parent.add(o);return o}
export function newRoom(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true})
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 const scene=new T.Scene(),world=new T.Group(),camera=new T.PerspectiveCamera(24,1,.035,160)
 scene.add(world)
 scene.background=new T.Color(0x617384);scene.fog=new T.FogExp2(0x617384,.053)
 const gen=new T.PMREMGenerator(renderer),studio=new RoomEnvironment()
 const env=gen.fromScene(studio,.04)
 scene.environment=env.texture;scene.environmentIntensity=.48;studio.dispose();gen.dispose()
 const key=new T.DirectionalLight(0xffe4c4,2.45);key.position.set(-3.2,6,3.25)
 const fill=new T.DirectionalLight(0xeaeeff,.6);fill.position.set(1,1.5,3)
 const back=new T.DirectionalLight(0xc8e1ff,2.24);back.position.set(2,3,-4)
 key.castShadow=true;key.shadow.mapSize.set(2048,2048)
 key.shadow.bias=-.0001;key.shadow.normalBias=.002
 const shadowLens=key.shadow.camera
 Object.assign(shadowLens,{near:.25,far:19,left:-2.65,right:2.65,bottom:-2.0,top:2.8});shadowLens.updateProjectionMatrix()
 scene.add(key,fill,back)
 const ground=addMesh(world,new T.PlaneGeometry(180,180),new T.MeshStandardMaterial({color:0x71808e,roughness:.85}))
 ground.rotation.x=-PI/2;ground.receiveShadow=true
 const gridTex=document.createElement('canvas');gridTex.width=gridTex.height=1024
 const ctx=gridTex.getContext('2d')
 for(let i=0;i<8;i++){
  const s=i*128+2
  ctx.fillStyle=i%4===0?'#c6d8de6b':'#ccdade21'
  ctx.fillRect(s,0,i%4===0?2:1,1024);ctx.fillRect(0,s,1024,i%4===0?2:1)
  for(let j=0;j<8;j++)if(i%2===0&&j%2===0){
   const t=j*128+2
   ctx.fillStyle=i%4===0&&j%4===0?'#f6d9a8':'#b8d6e773'
   ctx.fillRect(s-9,t-1,18,2);ctx.fillRect(s-1,t-9,2,18)
  }
 }
 const texture=new T.CanvasTexture(gridTex);texture.colorSpace=T.SRGBColorSpace
 texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(12,12);texture.anisotropy=4
 const marks=addMesh(world,new T.PlaneGeometry(48,48),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,opacity:.59}))
 marks.rotation.x=-PI/2;marks.position.y=.0004
 const stamp=document.createElement('canvas');stamp.width=stamp.height=192
 const cs=stamp.getContext('2d'),fade=cs.createRadialGradient(96,96,0,96,96,96)
 fade.addColorStop(0,'#0c1820bf');fade.addColorStop(.50,'#12233155');fade.addColorStop(1,'#101c2e00');cs.fillStyle=fade;cs.fillRect(0,0,192,192)
 const shadow=addMesh(world,new T.PlaneGeometry(.94,1.07),new T.MeshBasicMaterial({map:new T.CanvasTexture(stamp),transparent:true,opacity:.53,depthWrite:false}))
 shadow.rotation.x=-PI/2
 const overlays=new T.Group();world.add(overlays)
 const footMark=[0x7affd0,0xffbe75].map(color=>{
  const m=addMesh(overlays,new T.RingGeometry(.118,.13,56),new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:T.DoubleSide,opacity:.96,toneMapped:false}))
  m.rotation.x=-PI/2;return m
 })
 let path=null,body=null,lines=null,showPath=true
 const full=new T.Group();scene.add(full)
 const rigLinks=[['pelvis','spine_01'],['spine_01','spine_02'],['spine_02','spine_03'],['spine_03','neck_01'],['neck_01','Head']]
 for(let side of ['l','r'])for(let [a,b]of [['spine_03','clavicle'],['clavicle','upperarm'],['upperarm','lowerarm'],['lowerarm','hand'],['pelvis','thigh'],['thigh','calf'],['calf','foot'],['foot','ball']])rigLinks.push([['spine_03','pelvis'].includes(a)?a:a+'_'+side,b+'_'+side])
 const skeletonPoints=new T.BufferAttribute(new Float32Array(rigLinks.length*6),3)
 const lineGeo=new T.BufferGeometry();lineGeo.setAttribute('position',skeletonPoints)
 const jointDisplay=new T.Points(lineGeo,new T.PointsMaterial({color:0xffc790,size:.028,depthTest:false,depthWrite:false,transparent:true,toneMapped:false}))
 lines=new T.LineSegments(lineGeo,new T.LineBasicMaterial({color:0xa9fff2,depthTest:false,depthWrite:false,transparent:true,toneMapped:false}))
 for(let o of [lines,jointDisplay]){o.frustumCulled=false;o.renderOrder=o===lines?6:7;full.add(o)}
 full.visible=false
 function resize(){
  let w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight)
  const dpr=min(1.75,devicePixelRatio,Math.sqrt(2150000/(w*h)))
  renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)
  camera.aspect=w/h;camera.updateProjectionMatrix()
 }
 function setPath(points){
  if(path){
   overlays.remove(path);path.geometry.dispose();path.material.dispose();path=null
  }
  if(!points?.length)return
  path=new T.Line(new T.BufferGeometry().setFromPoints(points.map(p=>v(p.x,.002,p.z))),new T.LineDashedMaterial({color:0xb4eee0,transparent:true,opacity:.72,depthWrite:false,toneMapped:false,dashSize:.079,gapSize:.063}))
  path.computeLineDistances();overlays.add(path)
 }
 function bind(library){
  if(body?.root)world.remove(body.root)
  body=library
  world.position.set(0,0,0);world.updateMatrixWorld(true)
  body.root.traverse(m=>{if(m.isMesh){
   m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false
   if(m.material.map)m.material.map.anisotropy=4
  }})
  world.add(body.root)
 }
 function draw(center,yaw,contact,options={}){
  const {zoom=1,pitch=.074,height=.914,dist=5.15}=options
  world.position.set(-center.x,0,-center.z);world.updateMatrixWorld(true)
  // 长时间手动移动时，让地板按整张 4 米纹理滚动，标线相对角色不能漂移。
  if(options.rolling){
   for(const floor of [ground,marks]){floor.position.x=4*Math.round(center.x/4);floor.position.z=4*Math.round(center.z/4)}
  }
  const radius=dist*zoom*max(1,.995/camera.aspect)
  const hor=cos(pitch)*radius
  camera.position.set(sin(yaw)*hor,height+sin(pitch)*radius,cos(yaw)*hor)
  camera.lookAt(0,height,0)
  const hip=body.center().sub(world.position)
  shadow.position.set(hip.x,.001,hip.z)
  footMark.forEach((m,k)=>{
   m.visible=!!(contact&(1<<k))
   if(!m.visible)return
   const s=k?'r':'l',a=vec(body.bones['foot_'+s]),b=vec(body.bones['ball_'+s])
   m.position.copy(a.lerp(b,.47)).sub(world.position).setY(.003)
  })
  if(full.visible){
   for(let [i,pair] of rigLinks.entries())for(let k=0;k<2;k++){
    const a=vec(body.bones[pair[k]])
    skeletonPoints.setXYZ(i*2+k,a.x,a.y,a.z)
   }
   skeletonPoints.needsUpdate=true
  }
  renderer.render(scene,camera)
  // 摄像机补偿只属于渲染。下一拍求解脚底与骨架位置时必须回到真实世界坐标。
  if(options.restore){world.position.setScalar(0);world.updateMatrixWorld(true)}
 }
 const show=(active,bones)=>{overlays.visible=showPath=!!active;full.visible=!!bones}
 resize()
 return {renderer,world,scene,camera,resize,show,setPath,bind,draw}
}
export function measureTake(library,label){
 const meta=library.clips.get(label).meta,samples=[],face=[],hz=30
 const n=Math.round(meta.seconds*hz)
 for(let i=0;i<=n;i++){
  library.seek(label,meta.seconds*i/n)
  const center=library.center()
  const left=vec(library.bones.upperarm_l).sub(vec(library.bones.upperarm_r)).setY(0).normalize()
  const hips=vec(library.bones.thigh_l).sub(vec(library.bones.thigh_r)).setY(0).normalize()
  face.push(left.add(hips).normalize().cross(Y));samples.push(center.setY(0))
 }
 const average=(rows,sigma)=>{
  const radius=Math.ceil(sigma*2.7)
  return rows.map((curr,i)=>{
   let sum=0,p=v()
   for(let k=-radius;k<=radius;k++){
    let j=i+k,idx=max(0,min(n,j)),w=Math.exp(-.5*(k/sigma)**2)
    p.addScaledVector(rows[idx],w)
    if(idx!==j){
     const margin=min(n,6),q=idx===0?margin:n-margin
     p.addScaledVector(rows[q].clone().sub(rows[idx]),w*(j-idx)/(q-idx))
    }
    sum+=w
   }
   return p.divideScalar(sum)
  })
 }
 const track=average(samples,.18*hz),direction=average(face,.20*hz)
 const bounds=new T.Box3().setFromPoints(track),mid=bounds.getCenter(v()),extent=bounds.getSize(v()).length()
 const at=(arr,s)=>{
  const t=max(0,min(n,s*n/meta.seconds)),i=min(n-1,Math.floor(t))
  return arr[i].clone().lerp(arr[i+1],t-i)
 }
 return {track,mid,extent,pose:t=>{
  const a=max(0,t-.09),b=min(meta.seconds,t+.09)
  const f=at(direction,t)
  return {pos:at(track,t),yaw:Math.atan2(f.x,f.z),speed:at(track,b).distanceTo(at(track,a))/max(.001,b-a)}
 }}
}
