/** 用已出现的鞋底最低顶点和分区代表点做运行时碰撞检测。最终评估仍扫描整个鞋底。 */
import fs from 'node:fs'
import {build}from './motor-replay.js'
const b=await build()
const ids=[new Set(),new Set()]
const read=p=>JSON.parse(fs.readFileSync(p))
for(let r of b.db.ranges){
 const meta=b.lib.clips.get(r.label).meta
 const data=read('.local/studio/'+meta.folder+'/'+meta.label+'-'+meta.method+'-stats.json')
 for(let frame of data.rows)frame.soles.forEach((s,i)=>ids[i].add(s.index))
}
const feet=ids.map((s,k)=>({ids:[...s].sort((a,b)=>a-b),refs:b.sensor.summary[k].refs}))
console.log('lowest candidates',feet.map(f=>f.ids.length))
fs.writeFileSync('assets/motion/sole.json',JSON.stringify({model:b.lib.entry.sha256,feet}))
