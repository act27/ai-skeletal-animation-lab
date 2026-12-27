/** 项目内生成标准 glTF 2.0 角色动作副本。保留原贴图、原网格与原两段动作；修正骨权重、切线、根层级。
 * 只处理已验证的三套 Grab3D CC0 人物和 OSU Open Motion Project CC BY 3.0。外来绑定不得悄悄套用。 */
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import * as Mikk from 'three/addons/libs/mikktspace.module.js'
import {targetAsset} from './accad-retarget.js'
import {grabNames} from '../src/core/retarget.js'
import validate from 'gltf-validator'
process.env.BIND_SOLE='1'
const base='.local/resources/rigs/grab/',output='assets/motion/',read=f=>JSON.parse(fs.readFileSync(f))
fs.mkdirSync(output,{recursive:true})
const digest=data=>createHash('sha256').update(data).digest('hex')
const tags={A:['man-in-t-shirt','gray','灰衫'],B:['woman-in-sweater','sweater','针织衫'],C:['jungle-explorer','explorer','户外服']}
const actions={
 A1:'站立调整',B1:'站立起步',B2:'走到停稳',B3:'自然走',B4:'开始倒走',B5:'倒走停下',B6:'倒走',B7:'倒走后转身',B8:'倒走再前进',B9:'走路左转 90°',B10:'走路左转 45°',B11:'走路左转 135°',B12:'走路右转 90°',B13:'走路右转 45°',B14:'走路右转 135°',B15:'走路掉头',B16:'连续转向',B22:'向左侧步',B23:'向右侧步',B24:'走到下蹲',B25:'蹲姿起步',
 C1:'从站立起跑',C2:'跑步急停',C3:'跑步',C4:'跑转走',C5:'走转跑',C6:'向后起跑',C7:'倒跑',C8:'倒跑停下',C9:'倒跑转身',C10:'倒跑急停前冲',C11:'跑步左转 90°',C12:'跑步左转 45°',C13:'跑步左转 135°',C14:'跑步右转 90°',C15:'跑步右转 45°',C16:'跑步右转 135°',C17:'跑步掉头',C24:'快速向左侧步',C25:'快速向右侧步',C26:'跑到下蹲',C27:'蹲姿起跑'
}
const attribution={author:'Open Motion Project, ACCAD / The Ohio State University',origin:'https://accad.osu.edu/research/motion-lab/mocap-system-and-data',license:'CC BY 3.0',licenseURL:'https://creativecommons.org/licenses/by/3.0/',changes:'Body and joint frame calibration, skeletal retargeting, contact estimation, resampling, ankle and root offsets, inverse kinematics. No endorsement implied.'}
function fixSkin(doc,bin,mesh){
 const primitive=doc.meshes[0].primitives[0],attr=primitive.attributes
 const geometry=mesh.geometry
 const id=doc.accessors[attr.JOINTS_0],weight=doc.accessors[attr.WEIGHTS_0]
 assert.equal(id.componentType,5121);assert.equal(weight.componentType,5126)
 const idx=geometry.attributes.skinIndex,weights=geometry.attributes.skinWeight
 assert.equal(idx.count,id.count)
 let worst=0,count=0,after=0
 for(let j=0;j<id.count;j++){
  const offset=a=>(a.byteOffset||0)+doc.bufferViews[a.bufferView].byteOffset+j*doc.bufferViews[a.bufferView].byteStride
  const io=offset(id),wo=offset(weight)
  const sum=new Map()
  let raw=0
  for(let a=0;a<4;a++){
   raw+=bin.readFloatLE(wo+4*a)
   let k=idx.getComponent(j,a),w=weights.getComponent(j,a)
   if(w>0)sum.set(k,(sum.get(k)||0)+w)
  }
  if(Math.abs(1-raw)>.00001)count++
  worst=Math.max(worst,Math.abs(1-raw))
  const pairs=[...sum].sort((a,b)=>b[1]-a[1]),norm=pairs.reduce((acc,x)=>acc+x[1],0)
  assert(norm>0&&pairs.length<=4)
  let total=0
  for(let a=0;a<4;a++){
   let [k,w]=pairs[a]||[0,0]
   bin.writeUInt8(k,io+a);bin.writeFloatLE(w/norm,wo+4*a)
   total+=bin.readFloatLE(wo+4*a)
  }
  after=Math.max(after,Math.abs(1-total))
 }
 const skinNode=doc.nodes.findIndex(n=>n.skin===0)
 const parent=doc.nodes.find(n=>n.children?.includes(skinNode))
 assert(parent.name==='Armature'&&doc.scenes.length===1)
 parent.children=parent.children.filter(i=>i!==skinNode)
 doc.scenes[0].nodes.push(skinNode)
 return {count,threshold:.00001,maxDeviation:worst,after,shoe:mesh.userData.soleBinding}
}
function tangents(mesh,tag,doc,bin){
 const geo=mesh.geometry,n=geo.attributes.position.count
 const indices=geo.index.array
 function expand(attr,size){
  let v=new Float32Array(indices.length*size)
  for(let i=0;i<indices.length;i++)for(let k=0;k<size;k++)v[i*size+k]=attr.getComponent(indices[i],k)
  return v
 }
 const raw=Mikk.generateTangents(expand(geo.attributes.position,3),expand(geo.attributes.normal,3),expand(geo.attributes.uv,2))
 // MikkTSpace 给出每个三角形角点的切线。只在同一索引出现不兼容切线时复制该顶点，原索引不变。
 const result=new Float32Array((n+indices.length)*4),norm=geo.attributes.normal
 let extra=[],alt=new Map(),empty=0
 const pr=doc.meshes[0].primitives[0],idx=doc.accessors[pr.indices],vID=doc.accessors[pr.attributes.POSITION].bufferView
 const view=doc.bufferViews[vID],stride=view.byteStride,end=(view.byteOffset||0)+view.byteLength
 assert.equal(idx.componentType,5125);assert.equal(view.byteLength,n*stride)
 const offset=doc.bufferViews[idx.bufferView].byteOffset+(idx.byteOffset||0)
 for(let i=0;i<indices.length;i++){
  let src=indices[i],a=i*4,j=src*4
  const nx=norm.getX(src),ny=norm.getY(src),nz=norm.getZ(src)
  let x=raw[a],y=raw[a+1],z=raw[a+2],w=-raw[a+3],dot=x*nx+y*ny+z*nz
  x-=nx*dot;y-=ny*dot;z-=nz*dot
  if(!(Math.hypot(x,y,z)>1e-5)){
   empty++
   if(Math.abs(nx)>.8){x=ny;y=-nx;z=0}else{x=0;y=nz;z=-ny}
  }
  const length=Math.hypot(x,y,z);assert(length>0&&Math.abs(w)===1)
  x/=length;y/=length;z/=length
  const same=k=>result[k+3]===w&&x*result[k]+y*result[k+1]+z*result[k+2]>.999999
  if(result[j+3]&&!same(j)){
   const group=alt.get(src)||[]
   let newId=group.find(q=>same(q*4))
   if(newId===undefined){newId=n+extra.length;extra.push(src);group.push(newId);alt.set(src,group)}
   bin.writeUInt32LE(newId,offset+i*4)
   j=newId*4
  }
  if(!result[j+3]){result[j]=x;result[j+1]=y;result[j+2]=z;result[j+3]=w}
 }
 const insert=Buffer.alloc(extra.length*stride)
 for(let i=0;i<extra.length;i++){
  const start=(view.byteOffset||0)+extra[i]*stride
  bin.copy(insert,i*stride,start,start+stride)
 }
 for(let k of Object.values(pr.attributes)){
  const acc=doc.accessors[k]
  assert(acc.bufferView===vID&&acc.count===n)
  acc.count+=extra.length
 }
 for(let v of doc.bufferViews)if((v.byteOffset||0)>=end)v.byteOffset+=insert.length
 view.byteLength+=insert.length
 const tangent=result.slice(0,4*(n+extra.length))
 for(let i=3;i<tangent.length;i+=4)assert.equal(Math.abs(tangent[i]),1)
 console.log(tag,'tangent seams',extra.length,'fallback',empty)
 return {data:Buffer.concat([bin.subarray(0,end),insert,bin.subarray(end)]),tangent,splits:extra.length,empty}
}
function append(doc,bin){
 let parts=[bin],length=bin.length
 function accessor(values,type,components,extra={},vertex=false){
  assert(values instanceof Float32Array&&values.length%components===0)
  if(length%4){const pad=Buffer.alloc(4-length%4);parts.push(pad);length+=pad.length}
  const blob=Buffer.from(values.buffer,values.byteOffset,values.byteLength)
  const bufferView=doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:blob.length,...vertex?{target:34962}:{}})-1
  parts.push(blob);length+=blob.length
  return doc.accessors.push({type,componentType:5126,count:values.length/components,bufferView,...extra})-1
 }
 function finish(){
  doc.buffers[0].byteLength=length
  let str=Buffer.from(JSON.stringify(doc))
  str=Buffer.concat([str,Buffer.alloc((4-str.length%4)%4,32)])
  const pre=Buffer.alloc(20),chunk=Buffer.alloc(8)
  pre.write('glTF');pre.writeUInt32LE(2,4);pre.writeUInt32LE(28+str.length+length,8);pre.writeUInt32LE(str.length,12);pre.write('JSON',16)
  chunk.writeUInt32LE(length);chunk.write('BIN\0',4)
  return Buffer.concat([pre,str,chunk,...parts])
 }
 return {accessor,finish}
}
function events(contact){
 const arr=[]
 for(let i=0;i<contact.length;i++){
  const state=Number(contact[i][0])+2*Number(contact[i][1])
  if(!i||state!==arr.at(-1)[1])arr.push([i,state])
 }
 return arr
}
function addMotion(doc,api,c,source,method){
 const {n,hz,label,frames}=c,keys=Object.values(grabNames)
 assert(c.soleBinding&&c.ground===0&&n===frames.length&&frames[0].length===3+keys.length*4)
 const t=Float32Array.from({length:n},(_,i)=>i/hz)
 const input=api.accessor(t,'SCALAR',1,{min:[0],max:[t[n-1]]})
 const channels=[],samplers=[]
 function channel(node,path,at,width){
  const data=new Float32Array(n*width)
  for(let i=0;i<n;i++){
   const start=i*width
   let w=1
   if(width===4){
    const r=frames[i].slice(at,at+4);w=1/Math.hypot(...r)
    if(i&&r.reduce((v,f,k)=>v+f*data[start-4+k],0)<0)w=-w
   }
   for(let k=0;k<width;k++)data[start+k]=frames[i][at+k]*w
  }
  const output=api.accessor(data,'VEC'+width,width),k=doc.nodes.findIndex(b=>b.name===node)
  assert(k>=0)
  const sampler=samplers.push({input,output,interpolation:'LINEAR'})-1
  channels.push({sampler,target:{node:k,path}})
 }
 channel(keys[0],'translation',0,3)
 keys.forEach((key,k)=>channel(key,'rotation',3+4*k,4))
 // 原包所有骨均有平移、旋转和缩放键。Blender 直接切换 Action 会遗留没被新轨道覆盖的值。
 // 将不应运动的通道也明确写出首尾两键，这样从原生 run 切入时不会带入额外的肢段平移。
 const restInput=api.accessor(new Float32Array([0,t[n-1]]),'SCALAR',1,{min:[0],max:[t[n-1]]})
 for(let node of doc.skins[0].joints){
  const bind=doc.nodes[node]
  for(let [path,defaults] of [['translation',[0,0,0]],['rotation',[0,0,0,1]],['scale',[1,1,1]]]){
   if(channels.some(a=>a.target.node===node&&a.target.path===path))continue
   const v=bind[path]||defaults
   const output=api.accessor(new Float32Array([...v,...v]),'VEC'+v.length,v.length)
   const sampler=samplers.push({input:restInput,output,interpolation:'LINEAR'})-1
   channels.push({sampler,target:{node,path}})
  }
 }
 const id=c.id.replace(/^([ABC])0/,'$1')
 const name=label.startsWith('m-C03')?'快速跑':label.startsWith('p-B3')?'快走':actions[id]
 assert(name,label)
 const meta={label,name,actor:c.person,source:c.file,sourceSHA256:c.sha256,sourceHz:c.parentHz||hz,hz,n,seconds:(n-1)/hz,method,folder:source,events:events(c.contact)}
 doc.animations.push({name:label,channels,samplers,extras:meta})
 return meta
}
async function exportModel(id){
 const [tag,file,title]=tags[id],owner=read(base+tag+'.json')
 const input=fs.readFileSync(base+tag+'-rigged.glb')
 assert.equal(digest(input),owner.sha256)
 const end=20+input.readUInt32LE(12),doc=JSON.parse(input.subarray(20,end)),bin=Buffer.from(input.subarray(end+8))
 assert.equal(doc.buffers.length,1);assert.equal(doc.meshes[0].primitives.length,1)
 const {mesh}=await targetAsset(tag),changes=fixSkin(doc,bin,mesh)
 const mapped=tangents(mesh,tag,doc,bin)
 changes.seamVertices=mapped.splits;changes.tangentFallback=mapped.empty
 const api=append(doc,mapped.data)
 doc.meshes[0].primitives[0].attributes.TANGENT=api.accessor(mapped.tangent,'VEC4',4,{},true)
 const credit={model:{author:'Grab3D',url:owner.page,license:'CC0 1.0',licenseURL:'https://creativecommons.org/publicdomain/zero/1.0/',originalSHA256:owner.sha256,changes:'Normalized weights, shoe and shin reassignment, MikkTSpace tangents, mesh reparenting. Original walk/run retained.'},motions:attribution,events:'[sample, bit mask], left=1 right=2. Estimated from motion, not measured force.'}
 doc.asset={...doc.asset,generator:'Local motion research / Three.js',copyright:'Open Motion Project by ACCAD / The Ohio State University, CC BY 3.0. Grab3D model CC0.',extras:credit}
 let clips=[]
 for(let src of ['dense','dense2',...(id==='A'?['dense3']:[])]){
  const folder='.local/studio/'+src+'/'
  const labels=fs.readdirSync(folder).filter(k=>k.endsWith('-'+id+'-full.json')).map(k=>k.slice(0,-10))
  if(src==='dense3'&&labels.length!==32)throw Error('移动扩展样本尚未全部烘焙')
  for(let label of labels){
   const method=['f-C02-B','f-C03-B','f-C04-B','f-C05-B','m-C14-C'].includes(label)?'anchored':'full'
   const clip=read(folder+label+'-'+method+'.json')
   assert.equal(clip.label,label)
   clips.push(addMotion(doc,api,clip,src,method))
  }
 }
 assert(clips.length>0)
 const defaultId={A:'m-C05-A',B:'f-B03-B',C:'p-C1-C'}[id]
 const initial=doc.animations.findIndex(a=>a.name===defaultId)
 assert(initial>1)
 doc.animations.unshift(...doc.animations.splice(initial,1))
 const result=api.finish()
 const report=await validate.validateBytes(result,{maxIssues:100})
 const {numErrors,numWarnings,numInfos,messages}=report.issues
 console.log(id,file,clips.length,result.byteLength,numErrors,numWarnings,numInfos,messages.slice(0,3).map(m=>[m.code,m.message.slice(0,90)]))
 fs.writeFileSync('实验/角色打包验证-'+id+'.json',JSON.stringify({name:file,sha256:digest(result),changes,issues:report.issues,validator:report.validatorVersion,clips:clips.map(c=>c.label)},null,2))
 assert.equal(numErrors,0)
 fs.writeFileSync(output+file+'.glb',result)
 return {id,file:file+'.glb',sha256:digest(result),bytes:result.byteLength,title,tag,credit,clips}
}
const actors=[]
for(let id of process.argv.length>2?process.argv.slice(2):Object.keys(tags))actors.push(await exportModel(id))
if(actors.length===3)fs.writeFileSync(output+'catalog.json',JSON.stringify({revision:1,actors},null,2))
