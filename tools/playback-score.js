/** 同一 60 Hz 时间网格下，从实际回放骨架重测髋高、膝部和重心变化。附 240 Hz 对地测量。
 * 保留源动作的起止和接触上下界。只按源时间比较，源帧统计不直接与插帧统计混用。 */
import fs from 'node:fs'
import {targetAsset} from './accad-retarget.js'
import {track} from '../src/core/recorded.js'
import {cubicTrack} from '../src/core/motion-sample.js'
import {Vector3} from 'three'
process.env.BIND_SOLE='1'
const hz=60,V=()=>new Vector3(),pos=b=>b.getWorldPosition(V())
const maxAbs=a=>Math.max(...a.map(x=>Math.abs(x)))
const round=x=>+x.toFixed(4)
const diff=a=>a.slice(1).map((v,i)=>(v-a[i])*hz)
const rms=a=>Math.sqrt(a.reduce((acc,v)=>acc+v*v,0)/a.length)
const cache={}
async function evaluate(clip,fn){
 if(!cache[clip.tag])cache[clip.tag]=await targetAsset(clip.tag)
 const {scene,dst}=cache[clip.tag]
 const play=fn(scene,clip),j=dst.joints
 let height=[],knees=[[],[]],hands=[[],[]]
 for(let f=0;f<=Math.floor(play.duration*hz+.000001);f++){
  play.seek(f/hz)
  height.push((pos(j.thigh_l).y+pos(j.thigh_r).y)/2)
  for(let [k,side] of ['l','r'].entries()){
   let [A,B,C]=['thigh','calf','foot'].map(label=>pos(j[label+'_'+side]))
   knees[k].push(180/Math.PI*B.clone().sub(A).angleTo(C.sub(B)))
   hands[k].push(pos(j['hand_'+side]).sub(pos(j['thigh_'+side])))
  }
 }
 dst.reset()
 return {height,knees,hands}
}
const read=x=>JSON.parse(fs.readFileSync(x)),path=(folder,label,mode)=>'.local/studio/'+folder+'/'+label+'-'+mode+'.json'
const file=(folder,mode,kind)=>'实验/ACCAD-回放插值-'+folder+'-'+mode+'-'+kind+'.json'
let [folder='shoes',dense='dense',mode='full',...keys]=process.argv.slice(2)
const answers={},baseline=read(file(folder,'full','linear')).items
const names=keys.length?keys:Object.keys(baseline)
for(let label of names){
 let base=read(path(folder,label,'raw')),orig=read(path(folder,label,'full'))
 let reference=await evaluate(base,cubicTrack)
 let row={}
 for(let [method,src,version,fn,kind]of [
  ['linear',folder,'full',track,'linear'],['cubic',folder,'full',cubicTrack,'cubic'],['dense',dense,mode,track,'linear']]){
  const actual=read(path(src,label,version))
  if(actual.sha256!==base.sha256||Math.abs((actual.n-1)/actual.hz-(base.n-1)/base.hz)>1e-7)throw Error(label+' 时长或演员变化')
  let step=actual.hz/orig.hz
  for(let i=0;i<actual.n;i++)for(let k=0;k<2;k++){
   const c=orig.contact[Math.floor(i/step)][k]&&orig.contact[Math.ceil(i/step)][k]
   if(c!==actual.contact[i][k])throw Error(label+' 触地变化 '+i)
  }
  const now=await evaluate(actual,fn),cert=read(file(src,version,kind)).items[label]
  const H=now.height.map((y,i)=>y-reference.height[i]),avg=H.reduce((a,b)=>a+b,0)/H.length
  const rel=H.map(x=>(x-avg)*1000),kneeDelta=now.knees.map((v,k)=>v.map((q,i)=>q-reference.knees[k][i]))
  const peakKnee=a=>Math.max(...a.map(v=>maxAbs(diff(diff(v)))))
  const armDrift=now.hands.flatMap((v,k)=>v.map((p,i)=>p.distanceTo(reference.hands[k][i])*1e3))
  const dys=diff(now.height),impulse=diff(dys)
  const plan=read(path(src,label,'schedule'))[version]
  row[method]={foot60MM:cert.fps60.worstMM,foot240MM:cert.fps240.worstMM,slide60MM:cert.fps60.pathMM[1],slide240MM:cert.fps240.pathMM[1],hipRmsMM:round(rms(rel)),hipPeakMM:round(maxAbs(rel)),hipSpeedDeviation:round(maxAbs(diff(H))),verticalAcceleration:round(maxAbs(impulse)),kneeRms:round(rms(kneeDelta.flat())),kneePeak:round(maxAbs(kneeDelta.flat())),kneeAcceleration:round(peakKnee(now.knees)),kneeDiffAcceleration:round(peakKnee(kneeDelta)),armDriftMM:round(maxAbs(armDrift)),lastStepMM:round(plan.linearizationStep*1e3)}
 }
 answers[label]=row
}
const report={folder,dense,mode,hz,reference:'Cubic interpolant, same corrected-weight target and original source motion. Height residual is mean-centered. Units m s degrees, unless suffixed.',items:answers}
const out='实验/ACCAD-同时间重测-'+dense+'-'+mode+'.json'
fs.writeFileSync(out,JSON.stringify(report,null,2))
for(let metric of ['foot240MM','slide60MM','hipPeakMM','kneeRms','kneeAcceleration','lastStepMM']){
 const all=Object.keys(answers)
 console.log(metric,...['linear','cubic','dense'].map(m=>{
  const r=all.map(k=>[k,Math.abs(answers[k][m][metric])]).sort((a,b)=>a[1]-b[1])
  const p=(r[Math.floor((r.length-1)*.5)][1]+r[Math.ceil((r.length-1)*.5)][1])*.5
  return p.toFixed(2)+'/'+r.at(-1)[1].toFixed(2)+'@'+r.at(-1)[0]
 }))
}
