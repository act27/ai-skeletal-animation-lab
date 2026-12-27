import fs from 'node:fs'
const name=process.argv[2];const b=fs.readFileSync(name)
const g=JSON.parse(b.subarray(20,b.readUInt32LE(12)+20))
const totals={}
for(const m of g.meshes){
 const k=m.name.split(/[.| ]/)[0].replace(/[LR]?_.*/,'').replace(/\d[LR]?$/,'').replace(/(Glove|Thumb)[LR]/,'$1')
 let v=totals[k]??={n:0,f:0,p:0,t:0}
 v.n++
 for(let a of m.primitives){
 v.p++
 v.f+=g.accessors[a.indices].count/3
 v.t+=g.accessors[a.attributes.POSITION].count
 }
}
console.log('k objects draws triangles verts')
for(let [k,v] of Object.entries(totals).sort((x,y)=>y[1].f-x[1].f).slice(0,22))console.log(k,v.n,v.p,v.f,v.t)
console.log(g.meshes.length,g.materials.length,g.skins[0].joints.length,g.meshes.flatMap(m=>m.weights||[]).join(','))
