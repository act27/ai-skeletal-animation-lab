/** 先在原动捕映射上插值，再逐帧读取变形网格。支撑区间按源帧闭区间继承，禁止借缩短支撑来降低误差。 */
import fs from 'node:fs'
import {targetAsset} from './accad-retarget.js'
import {cubicTrack} from '../src/core/motion-sample.js'
import {localSample,midpoint,bonePoints} from '../src/core/retarget.js'
import {soleSensor} from './skin-contact.js'
const dir=process.argv[2]||'shoes',src='.local/studio/'+dir+'/',dstDir='.local/studio/'+(process.env.ACC_DIR||'dense')+'/',hz=Number(process.env.BAKE_HZ||120)
if(src===dstDir||!['dense','dense2','dense60','denseB','dense2B','dense3'].includes(process.env.ACC_DIR||'dense'))throw Error('必须新建输出目录')
fs.mkdirSync(dstDir,{recursive:true})
const files=fs.readdirSync(src).filter(f=>f.endsWith('-raw.json')).map(f=>f.slice(0,-9))
const labels=process.argv.length>3?process.argv.slice(3):files
const cache={}
process.env.BIND_SOLE='1'
for(let label of labels){
 const orig=JSON.parse(fs.readFileSync(src+label+'-raw.json'))
 const contacts=JSON.parse(fs.readFileSync(src+label+'-schedule.json')).contacts
 if(!orig.soleBinding)throw Error('需要已校正鞋底的源片')
 const rate=Math.max(hz,orig.hz)/orig.hz
 if(!Number.isInteger(rate))throw Error('只支持整数升采样')
 const n=(orig.n-1)*rate+1
 if(rate===1){
  for(let k of ['raw','measure','schedule'])fs.copyFileSync(src+label+'-'+k+'.json',dstDir+label+'-'+k+'.json')
  const schedule=JSON.parse(fs.readFileSync(dstDir+label+'-schedule.json'))
  fs.writeFileSync(dstDir+label+'-keep.json',JSON.stringify({contacts:schedule.contacts,parentHz:orig.hz,parent:dir}))
  continue
 }
 if(!cache[orig.tag]){
  const t=await targetAsset(orig.tag)
  cache[orig.tag]={...t,sole:soleSensor(t.mesh)}
 }
 const {scene,dst,sole}=cache[orig.tag]
 const clip={...orig,n,hz,frames:[],centers:[],parentHz:orig.hz,parent:dir}
 const {seek}=cubicTrack(scene,{...orig,ground:0})
 const rows=[],C=[]
 for(let i=0;i<n;i++){
  seek(i/hz)
  let pts=bonePoints(dst.joints),hip=midpoint(pts).toArray()
  clip.frames.push(localSample(dst))
  clip.centers.push(hip)
  const x=i/rate,L=contacts[Math.floor(x)],R=contacts[Math.ceil(x)]
  C.push([L[0]&&R[0],L[1]&&R[1]])
  rows.push({i,hip,soles:sole.measure(),joints:Object.fromEntries(Object.entries(pts).map(([k,v])=>[k,v.slice(0,3)]))})
 }
 const save=(type,data)=>fs.writeFileSync(dstDir+label+'-'+type+'.json',JSON.stringify(data))
 save('raw',clip)
 save('keep',{parent:dir,parentHz:orig.hz,contacts:C})
 save('measure',{tag:clip.tag,hz,ratio:clip.ratio,tracker:sole.summary,rows})
 console.log(label,orig.hz,hz,n)
 dst.reset()
}
