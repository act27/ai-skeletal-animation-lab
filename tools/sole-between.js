/** 实际运行时插值 + Three.js 的蒙皮求值，不读求解器内存中的目标距离。
 * 边界跨帧一律记为转换，仅两端均接触的区间用于滑程统计。保留原采样、60 和 240 Hz 三组结果。 */
import fs from 'node:fs'
import {targetAsset} from './accad-retarget.js'
import {soleSensor} from './skin-contact.js'
import {track} from '../src/core/recorded.js'
import {cubicTrack} from '../src/core/motion-sample.js'
const kind=process.env.PLAY_MODE||'linear'
const play={linear:track,cubic:cubicTrack}[kind]
if(!play)throw Error(kind)
process.env.BIND_SOLE='1'
const caches={},stats=a=>{if(!a.length)return []
 const z=a.slice().sort((a,b)=>a-b)
 return [0,.5,.95,1].map(q=>{const i=q*(z.length-1),a=Math.floor(i),u=i-a;return +(z[a]*(1-u)+z[Math.ceil(i)]*u).toFixed(4)})}
function compare(clip,list,hz){
 const {contact,n}=clip,dt=240/hz,scale=240/clip.hz
 const abs=[],gaps=[],paths=[],peaks=[],touches=[]
 let worst=0,wtime=0,side=0,nUnder=0,nFoot=0
 for(let k=0;k<2;k++){
  let length=0,steps=0
  function finish(){if(steps)paths.push(length);length=steps=0}
  for(let i=0;i<list.length;i+=dt){
   const a=Math.floor(i/scale),b=Math.ceil(i/scale)
   const p=list[i][k],h=p.low*1000
   if(h<worst){worst=h;wtime=i;side=k}
   if(h< -1)nUnder++
   nFoot++
   if(contact[a][k]&&contact[b][k])abs.push(Math.abs(h))
   if(!contact[a][k]&&!contact[b][k]){
    const border=Math.ceil(clip.hz*.06)
    let interior=a>=border&&b+border<n
    for(let j=a-border;j<=b+border&&interior;j++)if(contact[j][k])interior=false
    if(interior){
     gaps.push(h)
     if(h<1)touches.push([k,+(i/240).toFixed(5),+h.toFixed(4)])
    }
   }
   if(!i)continue
   let all=true
   for(let j=Math.floor((i-dt)/scale);j<=b;j++)if(!contact[j][k])all=false
   if(!all){finish();continue}
   const old=list[i-dt][k].markers
   const next=p.markers,depth=old.map((a,z)=>a[1]+next[z][1])
   const id=depth.indexOf(Math.min(...depth))
   const dist=Math.hypot(next[id][0]-old[id][0],next[id][2]-old[id][2])*1000
   steps++;length+=dist;peaks.push(dist*hz)
  }
  finish()
 }
 return {hz,under1mm:nUnder,footSamples:nFoot,underFraction:+(nUnder/nFoot).toFixed(6),worstMM:+worst.toFixed(4),worstFoot:'LR'[side],time:+(wtime/240).toFixed(6),sourceFrame:+(wtime/scale).toFixed(3),withinSupportAbsMM:stats(abs),samplesSwingInterior:gaps.length,nearFloorSwing:touches.length,firstInterior:touches.slice(0,3),swingFloorMM:stats(gaps),steps:paths.length,pathMM:stats(paths),speedMMs:stats(peaks)}
}
const reports={},folder=process.argv[2]||'shoes',mode=process.argv[3]||'full',source='.local/studio/'+folder+'/'
const all=fs.readdirSync(source).filter(x=>x.endsWith('-'+mode+'.json')).map(s=>s.slice(0,-mode.length-6))
for(const label of (process.argv.length>4?process.argv.slice(4):all)){
 const clip=JSON.parse(fs.readFileSync(source+label+'-'+mode+'.json'))
 if(!clip.soleBinding||240%clip.hz)throw Error(label)
 if(!caches[clip.tag]){
  const c=await targetAsset(clip.tag)
  caches[clip.tag]={...c,sensor:soleSensor(c.mesh)}
 }
 let {scene,sensor,dst}=caches[clip.tag]
 const player=play(scene,clip),samples=[]
 const last=(clip.n-1)*(240/clip.hz)
 for(let i=0;i<=last;i++){
  player.seek(i/240)
  samples.push(sensor.measure())
 }
 dst.reset()
 const rows=[clip.hz,60,240].map(hz=>compare(clip,samples,hz))
 reports[label]={file:clip.file,sourceHz:clip.hz,source:rows[0],fps60:rows[1],fps240:rows[2]}
 console.log(label,rows.map(v=>[v.worstMM,v.pathMM[1],v.nearFloorSwing].join('/')).join('  '))
 const dest='实验/ACCAD-回放插值-'+folder+'-'+mode+'-'+kind+'.json'
 const prev=fs.existsSync(dest)?JSON.parse(fs.readFileSync(dest)):{schema:1,quantiles:[0,.50,.95,1],items:{}}
 Object.assign(prev.items,reports)
 fs.writeFileSync(dest,JSON.stringify(prev,null,2))
}
