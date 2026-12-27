// Selectable camera QA. Check real scene triangles against the live simulation, not the physics blocks.
import fs from 'node:fs'
import {build} from 'esbuild'
import {gameTask} from './games.js'
const [tag='当前',step='12',aspect='16:9',mode='全',source='回绳五']=process.argv.slice(2)
const route=JSON.parse(fs.readFileSync('实验/再次抓绳-'+source+'.json')).records.find(r=>r.lane==='灯塔'&&r.gap===0&&r.offset===367).config
const [w,h]=aspect.split(':').map(Number)
const bundle=(await build({entryPoints:['tools/ray-ranges.js'],write:false,platform:'browser',bundle:true,format:'iife'})).outputFiles[0].text
await gameTask('traverse',async page=>{
 await page.evaluate(bundle)
 const data=await page.evaluate(({step,route,mode})=>{
 const game=window.traverse,{sim,view:{scene,camera},aim}=game
 const rays=new window.Raycaster(),r=sim.r,axis=camera.position.clone()
 const out=[]
 for(let [j,cfg] of [{lane:'海岬'},{lane:'礁岸'},{lane:'灯塔'},route].entries()){
 game.start(cfg)
 const objects=[],actors=new Set()
 r.actor.traverse(o=>actors.add(o))
 scene.traverseVisible(o=>{
 if(!o.isMesh||o.material?.transparent||actors.has(o)||o.material?.isShaderMaterial||o.renderOrder>0)return
 o.geometry.computeBoundingBox();window.testRanges(o);objects.push(o)
 })
 for(let n=0;n<1500&&sim.id!=='fail'&&sim.id!=='finish';n++){
 game.step();if(n%step)continue
 const p=(k,y=0)=>{const q=r.j(k).getWorldPosition(axis.clone());q.y+=y;return q}
 const spots=[p('head',.09),p('spine',.224),p('root'),p('hand.L'),p('hand.R'),p('ankle.L'),p('ankle.R')]
 for(let m of (mode==='全'?['追随','侧面','背后','斜前','全景']:mode.split(','))){
 document.querySelector('#camera').value=m;aim();scene.updateMatrixWorld()
 const blocked=[],hits=[],off=[]
 let max=0
 for(let [i,a] of spots.entries()){
 const ndc=a.clone().project(camera)
 max=Math.max(max,Math.abs(ndc.x),Math.abs(ndc.y))
 if(ndc.z< -1||ndc.z>1||Math.abs(ndc.x)>1||Math.abs(ndc.y)>1)off.push(i)
 const d=axis.subVectors(a,camera.position)
 rays.far=d.length()-(i<=2?.177:.096)
 rays.set(camera.position,d.normalize())
 const h=rays.intersectObjects(objects,false)[0]
 if(h){
 blocked.push(i)
 hits.push([h.object.material.color?.getHexString()||'?',...h.point.toArray().map(n=>+n.toFixed(2)),+h.distance.toFixed(2)])
 }
 }
 out.push({lane:j<3?sim.c.name:'落回',m,tick:sim.tick,id:sim.id,max:+max.toFixed(4),blocked,off,hits})
 }
 }
 }
 return out
 },{route,step:+step,mode})
 fs.writeFileSync('实验/越障机位-'+tag+'.json',JSON.stringify({step:+step,aspect,mode,data}))
 for(let m of new Set(data.map(r=>r.m))){
 const rs=data.filter(r=>r.m===m)
 const bad=rs.filter(r=>r.blocked.length>=3||r.blocked.includes(0))
 const unique=[...new Set(bad.map(r=>r.lane+' '+r.id+' '+r.hits[0][0]))]
 console.log(m,rs.length,'出框',rs.filter(r=>r.off.length).length,'遮头或挡3处',bad.length,'半身以上',rs.filter(r=>r.blocked.length>=4).length,'最大画幅',Math.max(...rs.map(r=>r.max)).toFixed(2),unique.slice(0,8).join(' | '))
 }
},{profile:'camera-qa',width:Math.round(800*w/h),height:800})
