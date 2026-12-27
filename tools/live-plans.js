import {build,replay,summarize} from './motor-replay.js'
import {footResolver} from '../src/core/contact-motor.js'
import {playConfig} from '../src/core/live-motion.js'
import {presets,compileIntents} from '../src/core/intents.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const bank=await build(),info=JSON.parse(fs.readFileSync('assets/motion/sole.json'))
const results=[]
for(let [name,text] of presets){
 const plan=compileIntents(text),seq=plan.events.map(({frame,cmd})=>[frame,cmd]).filter(([f,c])=>!(f===0&&c==='stop'))
 seq.push([plan.total,null])
 const cases={}
 for(let [key,config]of [['old',{blind:true,snap:true}],['inertia',{blind:true}],['mixed',playConfig]]){
  const solver=key==='mixed'?footResolver(bank,info,config):null
  const r=replay(bank,seq,{...config,resolver:solver}),m=summarize(r)
  m.delay=r.inputs.filter(v=>v.committed!=null).map(v=>v.committed-v.at)
  m.maxAllFloorMM=Math.min(...r.rows.flatMap(row=>row.y))
  m.requested=r.inputs.length
  m.superseded=r.inputs.filter(v=>v.superseded!=null).length
  m.footSlipFull=Math.max(...r.rows.slice(1).flatMap(t=>t.slide.map(n=>n??0)))
  assert(r.rows.every(row=>[...row.flex,...row.y,...row.head.toArray()].every(Number.isFinite)))
  cases[key]={summary:m,moves:r.moves,inputs:r.inputs}
  console.log(name,key,'foot',m.footSlipFull.toFixed(1),'entry',m.hipDeltaMMEntry[2],'support',m.supportHeight[2],'knee',m.kneeStep[2],'floor',m.maxAllFloorMM.toFixed(2),m.delay.join('.'))
 }
 results.push({name,text,plan,cases})
 fs.writeFileSync('实验/中文指令回放-'+(process.env.TAG||'一')+'.json',JSON.stringify(results,null,2))
}
