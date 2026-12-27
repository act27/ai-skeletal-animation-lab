import fs from 'node:fs'
import {rig,point} from '../src/motion.js'
import {placeBody,measure,handAt,soleAt} from '../src/core/body.js'
import {v} from '../src/core/math.js'
import {moves,stand,evaluate,toBody} from '../src/arena/moves.js'
const r=await rig('Nova',fs.readFileSync('assets/Nova.glb').buffer)
let results={}
for(let [id,m] of Object.entries(moves)){
 let row=results[id]={max:{},frames:{}},last,feet=stand.map(a=>v(...a))
 let n=-1
 function peak(key,x){if(!Number.isFinite(x))throw Error(key);if(!(key in row.max)||x>row.max[key]){row.max[key]=x;row.frames[key]=n}}
 for(n=0;n<=Math.ceil(m.duration*120);n++){
 let t=n/120,st=evaluate(t,{id,at:0}),b=toBody(st,feet),p=placeBody(r,b),q=measure(r),cur={}
 for(let k of Object.keys(q)){
 let o=r.j(k)
 let rot=o.quaternion.clone()
 if(last){
 let change=rot.angleTo(last[k].rot)*180/Math.PI
 peak('rot',change)
 if(row.frames.rot===n&&Math.abs(change-row.max.rot)<.0001)row.maxJoint=k
 peak('speed',q[k].distanceTo(last[k].p)*120)
 }
 cur[k]={p:q[k],rot}
 }
 for(let i=0;i<2;i++){
 let h=handAt(r,i),a=p.arms[i],l=p.legs[i]
 peak('handCM',a.miss*100);peak('footCM',l.miss*100)
 peak('knee',-l.flex*180/Math.PI)
 peak('groundCM',Math.max(0,-soleAt(r,i,-.122).y,-soleAt(r,i,.06).y)*100)
 peak('dropCM',p.drop*100)
 peak('handDiff',h.distanceTo(a.end))
 if(n===Math.round(m.hit*120))row['hand'+i]=h.toArray()
 }
 if(n===Math.round(m.hit*120)){
 row.hit={ankle:q['ankle.R'].toArray(),knee:q['knee.R'].toArray(),head:q.head.toArray()}
 }
 last=cur
 }
}
let encoded=JSON.stringify(results,(_,x)=>typeof x==='number'?+x.toFixed(4):x,2)
fs.writeFileSync('实验/出招-'+(process.argv[2]||'当前')+'.json',encoded)
console.table(Object.entries(JSON.parse(encoded)).map(([id,r])=>({id,...r.max,joint:r.maxJoint,n:r.frames.rot,handZ:r.hand1[2]})))
