import {browserTask} from './browser.js'
import fs from 'node:fs'
await browserTask(async page=>{
 const rows=await page.evaluate(async()=>{
 const {PoseLandmarker,FilesetResolver}=await import('/node_modules/@mediapipe/tasks-vision/vision_bundle.mjs')
 const files=await FilesetResolver.forVisionTasks('/node_modules/@mediapipe/tasks-vision/wasm')
 const detector=await PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'/.local/pose.task',delegate:'CPU'},runningMode:'IMAGE',numPoses:1,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5})
 let results=[]
 for(let name of Object.keys(lab.rigs))for(let view of ['斜前','侧面','背面'])for(let mode of ['慢走','冲刺']){
 const samples=[]
 const steps=lab.pose(lab.rigs[name],0,mode).steps
 for(let i=0;i<12;i++){
 let [{joints}]=lab.render({name,view,mode,base:-1,width:512,height:512,labels:false,guides:false,t:i/(6*steps)})
 let lm=detector.detect(lab.canvas).landmarks[0]
 if(!lm){samples.push(null);continue}
 let landmarks=[11,12,23,24,25,26,27,28].map(k=>[lm[k].x*512,lm[k].y*512,lm[k].visibility])
 const errors=swap=>joints.map(([x,y],j)=>Math.hypot(x-landmarks[j^swap][0],y-landmarks[j^swap][1]))
 samples.push({joints,landmarks,px:errors(0),swapped:errors(1)})
 }
 results.push({name,view,mode,samples})
 }
 detector.close()
 return results
 })
 function median(a){a.sort((x,y)=>x-y);return a.length?Number(((a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2).toFixed(1)):null}
 const summary=rows.map(({name,view,mode,samples})=>{
 const valid=samples.filter(Boolean)
 return {name,view,mode,detected:valid.length,medianPx:median(valid.flatMap(x=>x.px)),swapPx:median(valid.flatMap(x=>x.swapped)),anklePx:median(valid.flatMap(x=>x.px.slice(-2)))}
 })
 console.table(summary)
 fs.writeFileSync('实验/视觉识别.json',JSON.stringify({summary,rows},(_,x)=>typeof x==='number'?+x.toFixed(3):x))
})
