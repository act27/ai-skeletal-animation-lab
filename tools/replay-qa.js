// Real Chromium keydown / keyup / pointer events. Simulation time is stepped explicitly.
import {gameTask} from './games.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const tag=process.argv[2]||'最新'
const rows=[]
for(let id of ['arena','traverse'])await gameTask(id,async page=>{
 const call=(fn,...args)=>page.evaluate(fn,...args)
 await call(id=>{
  const game=window[id],sim=game.sim
  window.G={game,sim,stamp(){
   const pos=p=>p.toArray().map(n=>+n.toFixed(6))
   const goals=d=>[pos(d.pelvis),...d.feet.map(f=>pos(f.p)),...d.hands.map(h=>pos(h.p))]
   return {tick:sim.tick,keys:[...sim.keys],inputs:sim.inputs.map(e=>[e.tick,e.id,e.dir,e.take]),events:sim.events.map(e=>[e.tick,e.type||e.event,e.label||e.id]),pose:sim.fighters?sim.fighters.map(f=>[pos(f.pos),f.action?.id,...f.anchors.map(pos),f.yaw,f.lastD?.lx,f.lastD?.ry]):goals(sim.goal),assist:sim.assist??sim.config.reachAssist}
  }}
 },id)
 const start=config=>call(c=>G.game.start(c),config)
 const to=t=>call(t=>{while(G.sim.tick<t)G.game.step();G.game.draw();return G.stamp()},t)
 const down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k),press=k=>page.keyboard.press(k),click=x=>page.click('#'+x)
 const replay=()=>click('replay')
 const check=(name,x,y)=>{
  const fields=Object.keys(x).filter(k=>JSON.stringify(x[k])!==JSON.stringify(y[k]))
  rows.push({id,name,ok:fields.length===0,fields,...(fields.length?{x,y}:{})})
 }
 const truth=(name,z)=>check(name,{value:true},{value:z})
 const cfg=id==='arena'?{mode:'移动'}:{auto:false,lane:'礁岸'}
 await start(cfg)
 await to(20);await down('w');await to(47)
 if(id==='traverse'){await click('assist');await to(51);await click('assist')}
 await up('w');await to(66);await press(id==='arena'?'j':'Space')
 await to(99);await down('a');await to(142);await up('a')
 if(id==='arena')await press('k')
 const reference=await to(205)
 await replay();await to(36);await replay()
 check('中途反复重放',reference,await to(205))
 await start(cfg)
 await down('w');await to(64);await up('w');await to(101);await down('a');await to(156);await up('a');await to(200)
 await replay();await to(42);await press(id==='arena'?'j':'Space')
 let fork=await to(230)
 truth('接管清除旧键',fork.keys.length===0)
 await replay();check('分支可再次复现',fork,await to(230))
 await start(cfg);await down('d');await to(54);await replay();await up('d')
 let held=await to(16)
 truth('旧按键抬起不截断重放',held.keys.includes('D'))
 truth('按住时录制也能在末尾松开',!(await to(92)).keys.length)
 await start(cfg);await down('a');await to(19);await call(()=>dispatchEvent(new Event('blur')))
 truth('失焦松开',!(await to(25)).keys.length);await up('a')
 if(id==='traverse'){
  await start({auto:true,lane:'灯塔',reachAssist:true})
  await to(52);await click('assist');await to(213)
  await down('w');await to(284);await up('w');await to(300);await click('assist');let ref=await to(428)
  await replay();let phase=await to(170)
  truth('辅助切换保留时刻和演练控制权',!phase.assist&&await call(()=>G.sim.auto))
  check('辅助切换重放',ref,await to(428))
  await start({auto:false,reachAssist:false,from:'绳摆'})
  await press('e');await to(138);await down('w');await to(235);await press('Space')
  let f=await to(483);await up('w')
  truth('过早抓握不可永久生效',f.events.some(x=>x[1]==='接绳'&&x[2]==='错过'))
  await start(cfg);await down('w');await down('ArrowUp');await to(24);await up('w')
  truth('多来源同键释放其一仍前进',(await to(40)).keys.includes('W'));await up('ArrowUp')
 }
},{profile:'replay-'+id,width:1250,height:804})
// Exercise the actual animation frame loop too. Capture mode intentionally never auto-advances.
await gameTask('arena',async page=>{
 const info=await page.evaluate(()=>{
  arena.start({mode:'固定',schedule:[{tick:25000,id:'light'}]})
  const t=performance.now()
  document.querySelector('#replay').click()
  return {ms:performance.now()-t,tick:arena.sim.tick,left:arena.loop.skipping}
 })
 rows.push({id:'arena',name:'长空白分批快进',ok:info.ms<150&&info.tick===0&&info.left===24974,info,fields:['ms','tick','left']})
 await page.waitForFunction(()=>arena.sim.tick>20)
 await page.keyboard.press('k')
 const fork=await page.evaluate(()=>({left:arena.loop.skipping,schedule:arena.sim.schedule.length,id:arena.sim.inputs.at(-1)?.id}))
 rows.push({id:'arena',name:'快进时可立即接管',ok:fork.left===0&&fork.schedule===0&&fork.id==='kick',info:fork,fields:['left','schedule','id']})
 await page.evaluate(()=>{arena.start({mode:'移动',schedule:[{tick:860,id:'light'}]});document.querySelector('#replay').click()})
 await page.waitForFunction(()=>arena.sim.tick>865)
 const end=await page.evaluate(()=>({accepted:arena.sim.inputs[0]?.tick,left:arena.loop.skipping}))
 rows.push({id:'arena',name:'快进保留原始输入帧',ok:end.accepted===860&&end.left===0,info:end,fields:['accepted','left']})
},{profile:'replay-live',capture:false,width:1280,height:800})
fs.writeFileSync('实验/重放-'+tag+'.json',JSON.stringify(rows,null,1))
console.log('通过',rows.filter(r=>r.ok).length,'/',rows.length)
for(let r of rows)if(!r.ok)console.log(r.id,r.name,r.fields.join('/'))
if(process.argv.includes('assert'))assert(rows.every(r=>r.ok))
