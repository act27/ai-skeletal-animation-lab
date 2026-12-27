// 完整模拟、重放一致性、命中停顿与关节控制。所有结果均来自同一 GLB 的离线回放。
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {athlete} from './athlete.js'
import {v,rad} from '../src/core/math.js'
import {Arena} from '../src/arena/sim.js'
import {routines} from '../src/arena/moves.js'
import {Traverse} from '../src/traverse/sim.js'
import {lanes} from '../src/traverse/course.js'
const [tag='表演一',path='assets/Harbor.glb']=process.argv.slice(2)
const heroes=[await athlete(path),await athlete(path)],arena=new Arena(heroes)
function stamp(r){
 const q=r.act
 const eyes=['L','R'].map(s=>r.j('eye.'+s).quaternion.clone())
 const out={...q.weights,closure:q.lid,pitch:q.eyes[0][0]/rad,yaw:q.eyes[0][1]/rad,energy:q.heat}
 for(let [k,x] of Object.entries(out)){
 assert(Number.isFinite(x),k+' 非有限值')
 if(k!=='pitch'&&k!=='yaw')assert(x>-.00001&&x<1.00001,'权重 '+k)
 }
 return {out,eyes}
}
function take(s,r,n,c){
 s.reset(c)
 const rec=[],peak={},worst={},angles=[]
 let prev,maxErr=0,blink=0,freezes=0,j=0
 function high(k,x){if(!(peak[k]>=x)){peak[k]=x;worst[k]=j}}
 for(j=0;j<n;j++){
 const stopped=s.freeze>0
 s.step()
 const {out,eyes}=stamp(r)
 if(stopped){
 freezes++;assert.deepEqual(out,prev.out);assert.deepEqual(eyes,prev.eyes)
 }
 if(prev){
 for(let [i,q] of eyes.entries())high('eyeStepDeg',q.angleTo(prev.eyes[i])/rad)
 for(let k of ['Blink','Pain','Focus','Inhale','Exert','Smile'])high(k+'Delta',Math.abs(out[k]-prev.out[k]))
 if(out.closure>=.985&&prev.out.closure<.985)blink++
 }
 for(let [k,x] of Object.entries(out))high(k,Math.abs(x))
 const e=r.j('eye.L'),p=e.getWorldPosition(v()),axis=e.localToWorld(v(0,0,-.5)).sub(p)
 if(r.act.goal){
 let error=axis.angleTo(r.act.goal.clone().sub(p))/rad
 high('eyeError',error)
 angles.push(error)
 }
 const label=s.fighters?s.fighters[0].action?.id||'idle':s.id
 rec.push({j,label,clock:s.time,...out,err:angles.at(-1)})
 prev={out,eyes}
 }
 if(s instanceof Traverse)assert.equal(s.id,"finish",c.lane+" 需要实际完成路线")
 const ordered=angles.sort((a,b)=>a-b)
 return {rec,freezeTicks:freezes,blink,peak,worst,errors:[.5,.95,.99].map(k=>ordered[Math.floor(ordered.length*k)])}
}
const tests={}
function check(name,sim,r,n,c){
 const t=take(sim,r,n,c),again=take(sim,r,n,c)
 assert.deepEqual(again,t)
 tests[name]=t
 console.log(name,'freeze',t.freezeTicks,'blinks',t.blink,'error',t.errors.map(x=>x.toFixed(1)).join('/'),'peak',t.peak.eyeError.toFixed(1),'@',t.worst.eyeError,'step',t.peak.eyeStepDeg.toFixed(2))
}
for(let routine of Object.keys(routines))check(routine,arena,heroes[0],830,{routine,mode:'对练'})
check('静立',arena,heroes[0],720,{})
const sea=new Traverse(heroes[0])
for(let lane of Object.keys(lanes))check(lane,sea,heroes[0],1500,{lane})
fs.writeFileSync('实验/表演校验-'+tag+'.json',JSON.stringify({path,tests},(_,x)=>typeof x==='number'?+x.toFixed(5):x))
