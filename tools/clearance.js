import fs from 'node:fs'
import assert from 'node:assert/strict'
import {build} from './motor-replay.js'
import {probes} from '../src/core/contact-motor.js'
const bank=await build(),db=bank.db
const info=JSON.parse(fs.readFileSync('assets/motion/sole.json'))
const sensor=probes(bank,info)
const height=new Uint16Array(db.n*2)
let worst=0,check=0
for(const r of db.ranges){
 const m=bank.lib.clips.get(r.label).meta
 const stats=JSON.parse(fs.readFileSync('.local/studio/'+m.folder+'/'+m.label+'-'+m.method+'-stats.json'))
 assert.equal(m.n,stats.rows.length)
 for(let i=r.start;i<r.end;i++){
  const row=stats.rows[(i-r.start)*m.hz/db.hz]
  const low=row.soles.map(foot=>foot.low)
  low.forEach((h,k)=>height[i*2+k]=Math.max(0,Math.round(h*1e4)))
  if((i-r.start)%5===0){
   bank.apply(bank.row(i))
   sensor().forEach((s,k)=>{
    worst=Math.max(worst,Math.abs(s.low-low[k]));check++
   })
  }
 }
}
assert(worst<.00001)
info.air={unit:.0001,hz:db.hz,n:db.n,low:[...height]}
fs.writeFileSync('assets/motion/sole.json',JSON.stringify(info))
console.log('height samples',height.length,'checked',check,'max mm',worst*1e3)
