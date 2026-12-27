import {targetAsset}from './accad-retarget.js'
import {wardrobe,store}from './accad-bake.js'
import {track}from '../src/core/recorded.js'
import {localSample,midpoint,bonePoints}from '../src/core/retarget.js'
import {solveContact}from '../src/core/plant.js'
import {soleSensor}from './skin-contact.js'
import fs from 'node:fs'
const read=f=>JSON.parse(fs.readFileSync(store+f+'.json','utf8'))
const all=fs.readdirSync(store).filter(k=>k.endsWith('-schedule.json')).map(k=>k.split('-schedule')[0])
const jobs=process.argv.slice(2).length?process.argv.slice(2):all
let cached={}
for(let label of jobs){
 const plan=read(label+'-schedule'),source=read(label+'-raw')
 const tag=source.tag
 if(!!source.soleBinding!==(process.env.BIND_SOLE==='1'))throw Error('角色蒙皮与动作校准不一致 '+label)
 if(!cached[tag]){
  let asset=await targetAsset(tag)
  cached[tag]={...asset,measure:soleSensor(asset.mesh).measure}
 }
 const {scene,dst,mesh,measure}=cached[tag]
 source.ground=0
 const {seek}=track(scene,source)
 for(let method of (process.env.SOLVE_METHODS||'level,planted').split(',')){
  const limits=plan[method]
  let rows=[],maxErr=0
  const result={...source,frames:[],centers:[],ground:0,method,contact:plan.contacts}
  for(let i=0;i<source.n;i++){
   seek(i/source.hz)
   const err=solveContact(dst.joints,limits.pelvis[i],limits.ankle[i])
   maxErr=Math.max(err,maxErr)
   scene.updateMatrixWorld(true)
   let f=bonePoints(dst.joints),hip=midpoint(f).toArray()
   result.frames.push(localSample(dst));result.centers.push(hip)
   rows.push({soles:measure(),err,hip,joints:Object.fromEntries(Object.entries(f).map(([k,v])=>[k,v.slice(0,3)]))})
  }
  fs.writeFileSync(store+label+'-'+method+'.json',JSON.stringify(result))
  fs.writeFileSync(store+label+'-'+method+'-stats.json',JSON.stringify({label,tag,method,rows,hz:result.hz}))
  console.log(result.label,method,'reach mm',Math.round(maxErr*100000)/100)
  dst.reset()
 }
}
