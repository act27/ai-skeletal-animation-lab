import {rig} from '../src/motion.js'
import {placeBody} from '../src/core/body.js'
import {v} from '../src/core/math.js'
import {moves,stand,toBody,evaluate} from '../src/arena/moves.js'
import fs from 'node:fs'
let r=await rig('Nova',fs.readFileSync('assets/Nova.glb').buffer)
let out={}
for(let [id,m] of Object.entries(moves)){
 let n=0,q=[[],[]];out[id]={}
 for(;n<m.duration*120;n++){
 let st=evaluate(n/120,{id,at:0}),b=toBody(st,stand.map(s=>v(...s))),p=placeBody(r,b)
 for(let i=0;i<2;i++)q[i].push(p.arms[i].length)
 }
 q.forEach((a,i)=>{
 for(let f of ['min','max']){
 let v=Math[f](...a);out[id][(i?'R':'L')+f]=v.toFixed(3)+'@'+a.indexOf(v)
 }
 })
}
console.table(out)
