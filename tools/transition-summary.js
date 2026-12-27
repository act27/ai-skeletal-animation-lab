import fs from 'node:fs'
import {metrics,summary} from './transition-audit.js'
const tag=process.env.TAG||'多组'
const seeds=(process.env.SEEDS||'4261 9683 613 79553 40009 93373').split(/[, ]/).filter(Boolean).map(Number)
const paths=(process.env.GROUPS_IN||'多组二 多组三').split(' ')
const chosen=process.argv.slice(2)
const result={seeds,paths,summary:{},basis:'Each request contributes its peak in [1,60] frames, truncated at next command. p50 / p95 / p99 / max. Foot probes, SI converted to mm, kneeflex degrees. Overrides and opposed supports counted separately.'}
const groups=seeds.map(seed=>{
 let runs={},a
 for(let name of paths){
  const file='实验/连续输入全身-'+name+'-'+seed+'.json'
  const data=JSON.parse(fs.readFileSync(file))
  if(a&&a!==JSON.stringify(data.schedule))throw Error('输入不一致 '+file)
  a=JSON.stringify(data.schedule)
  Object.assign(runs,data.runs)
 }
 return runs
})
for(const name of chosen){
 const slices=groups.map(p=>p[name])
 const commands=slices.flatMap((q,k)=>q.perCmd.map(m=>({...m,seed:seeds[k]})))
 const moves=slices.flatMap((q,k)=>q.moves.map(m=>({...m,seed:seeds[k]})))
 const opposite=moves.filter(m=>m.oldContact&&m.newContact&&!(m.oldContact&m.newContact))
 const stats={},worst={}
 for(let k of metrics){
  stats[k]=summary(commands.map(x=>x[k][0]))
  worst[k]=commands.slice().sort((a,b)=>b[k][0]-a[k][0]).slice(0,6).map(e=>[e.seed,e.at,e.cmd,e.from,e.into,...e[k]])
 }
 const superseded=slices.reduce((s,x)=>s+x.superseded,0)
 const bridges=moves.filter(m=>m.bridge).length,completed=moves.filter(m=>m.completion).length
 result.summary[name]={count:commands.length,opposed:opposite.length,opposite,superseded,bridges,completed,stats,worst}
 console.log(name,commands.length,[opposite.length,superseded,bridges,completed].join('/'),['hip','bend','snap','slide','touch','height','release'].map(k=>k+' '+[stats[k][1],stats[k][3]].join('/')).join(' '))
}
fs.writeFileSync('实验/过渡压力汇总-'+tag+'.json',JSON.stringify(result,null,2))
