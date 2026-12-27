import fs from 'node:fs'
import path from 'node:path'
import {browserTask} from './browser.js'
const [src='实验/动捕标定.mp4',hz='30',prefix='本地动捕',seconds='30']=process.argv.slice(2)
const fps=+hz
if(!/^[\p{L}0-9_-]+$/u.test(prefix)||!(fps>0&&fps<=120)||!(+seconds>0))throw Error('参数错误')
const calibration=src==='实验/动捕标定.mp4'&&fps===30
await browserTask(async page=>{
 const input=await page.evaluateHandle(()=>{let f=document.createElement('input');f.type='file';return f})
 await input.uploadFile(path.resolve(src))
 const output=await page.evaluate(async(input,fps,max,split)=>{
 const {PoseLandmarker,FilesetResolver}=await import('/node_modules/@mediapipe/tasks-vision/vision_bundle.mjs')
 const files=await FilesetResolver.forVisionTasks('/node_modules/@mediapipe/tasks-vision/wasm')
 let video=document.createElement('video')
 video.preload='auto';video.muted=true
 const on=name=>new Promise((res,rej)=>{video['on'+name]=res;video.onerror=()=>rej(Error('无法解码本地视频'))})
 let ready=on('loadeddata')
 video.src=URL.createObjectURL(input.files[0]);await ready
 let detector,rows=[]
 for(let i=0;i<Math.round(Math.min(max,video.duration)*fps);i++){
 if(!detector||(split&&i%48===0)){
 detector?.close()
 detector=await PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'/.local/pose.task',delegate:'CPU'},runningMode:'VIDEO',numPoses:1})
 }
 let done=on('seeked');video.currentTime=Math.min((i+.2)/fps,video.duration-.00001);await done
 let res=detector.detectForVideo(video,Math.round(i*1000/fps))
 let compact=a=>a?.map(p=>[p.x,p.y,p.z,p.visibility])??null
 rows.push({frame:i,t:i/fps,normalized:compact(res.landmarks[0]),relative:compact(res.worldLandmarks[0])})
 }
 detector.close()
 return {width:video.videoWidth,height:video.videoHeight,fps,rows}
 },input,fps,+seconds,calibration)
 if(calibration){
 let {truth}=JSON.parse(fs.readFileSync('实验/动捕标定.json'))
 const summary=[]
 for(let i=0;i<output.rows.length;i+=48){
 const rows=output.rows.slice(i,i+48)
 const metrics=[]
 for(let lag=-4;lag<=4;lag++){
 let errors=[]
 for(let j=4;j<rows.length-4;j++){
 const n=rows[j].normalized
 if(n)[11,12,23,24,25,26,27,28].forEach((idx,k)=>{
 const [x,y]=truth[i+j-lag].joints[k]
 errors.push(Math.hypot(x-n[idx][0]*output.width,y-n[idx][1]*output.height))
 })
 }
 errors.sort((a,b)=>a-b)
 metrics.push({lag,median:errors[Math.floor(errors.length/2)]??null,p90:errors[Math.floor(.9*errors.length)]??null})
 }
 let {view,mode}=truth[i]
 summary.push({view,mode,valid:rows.filter(r=>r.normalized).length,median:metrics[4].median,p90:metrics[4].p90,lag:metrics.filter(m=>m.median!==null).sort((a,b)=>a.median-b.median)[0]?.lag??null})
 }
 output.summary=summary;console.table(summary)
 }
 fs.writeFileSync('实验/'+prefix+'.json',JSON.stringify(output,(_,x)=>typeof x==='number'?+x.toFixed(5):x))
})
