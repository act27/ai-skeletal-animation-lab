import fs from 'node:fs'
import * as T from 'three'
import {targetAsset,loaderFor}from './accad-retarget.js'
import {capture,quant,footHeight}from './accad-read.js'
import {bonePoints,localSample,midpoint}from '../src/core/retarget.js'
import {soleSensor}from './skin-contact.js'
export const store='.local/studio/'+(process.env.ACC_DIR||'accad')+'/'
fs.mkdirSync(store,{recursive:true})
export const mapping={m:'Male1',p:'Male2',f:'Female1'}
export const wardrobe={A:'man-in-t-shirt',B:'woman-in-sweater',C:'jungle-explorer'}
export const getKey=(person,clip,tag)=>Object.keys(mapping).find(k=>mapping[k]===person)+'-'+clip+'-'+Object.keys(wardrobe).find(k=>wardrobe[k]===tag)
export function rawCharacter(input,person,id,tag){
 const label=getKey(person,id,tag)
 const data=capture(person,id,{straight:/^[BC]0?[12345]$/.test(id)})
 const tracker=soleSensor(input.mesh),{draw,ratio}=loaderFor(input,data)
 const frames=[],rows=[]
 for(let i=0;i<data.frames.length;i++){
  const f=data.frames[i]
  draw(f)
  const pts=bonePoints(input.dst.joints),soles=tracker.measure(),hip=midpoint(pts)
  frames.push(localSample(input.dst))
  let source=['l','r'].map(e=>[footHeight(f,e),f['foot_'+e].slice(0,3),f['ball_'+e].slice(0,3),f['tip_'+e].slice(0,3)])
  rows.push({i,hip:hip.toArray(),soles,source,joints:Object.fromEntries(Object.entries(pts).map(([k,p])=>[k,p.slice(0,3)]))})
 }
 const lows=rows.map(r=>Math.min(...r.soles.map(s=>s.low))),ground=quant(lows,.05)
 const clip={label,soleBinding:!!input.mesh.userData.soleBinding,source:data.source,file:data.file,sha256:data.sha256,tag,person,id,ratio,hz:data.hz,ground,n:data.n,frames,centers:rows.map(r=>r.hip)}
 fs.writeFileSync(store+label+'-raw.json',JSON.stringify(clip))
 fs.writeFileSync(store+label+'-measure.json',JSON.stringify({tag,hz:data.hz,calibration:data.pose,speed:data.speed,ratio,tracker:tracker.summary,rows}))
 const span=[0,.05,.5,.95,1].map(p=>Math.round((quant(lows,p)-ground)*1000))
 console.log(label,clip.n,data.speed.toFixed(2),span.join(' '),Math.round(ground*1000))
 input.dst.reset()
 return {label,span,ground,ratio,hz:data.hz,file:data.file,person,tag,frames:data.n}
}
if(process.argv[1]?.endsWith('/accad-bake.js')){
 const jobs=process.argv.slice(2),cache={},summary=[]
 for(let label of (jobs.length?jobs:['m-B3-A','m-C03-A','m-C05-A','m-C04-A','m-B1-A','m-C02-A','p-B3-A','p-C3-A','f-B03-B','f-C03-B'])){
  const [key,id,a]=label.split('-'),tag=wardrobe[a],person=mapping[key]
  if(!cache[a])cache[a]=await targetAsset(tag)
  summary.push(rawCharacter(cache[a],person,id,tag))
 }
 const file='实验/ACCAD-原始鞋底'+(process.env.ACC_DIR||'')+'.json'
 const prev=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{}
 for(let t of summary)prev[t.label]=t
 fs.writeFileSync(file,JSON.stringify(prev,null,2))
}
