import {gameTask} from './games.js'
import {build} from './motor-replay.js'
import {instantiate,liveProfiles} from '../src/core/live-motion.js'
import {presets,compileIntents} from '../src/core/intents.js'
import {sessionFor} from '../src/core/live-session.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const bank=await build(),info=JSON.parse(fs.readFileSync('assets/motion/sole.json')),motor=instantiate(bank,info,liveProfiles["07"])
const local=sessionFor({bank,lib:bank.lib,db:bank.db,motor,profile:"07"})
const name=process.argv[2]||'连续动作'
const results={programs:[],screens:[],checks:0,worst:0}
assert.equal(compileIntents('先走两秒半紧接着跑一秒然后急停半秒').total,240)
assert.throws(()=>compileIntents('跑，飞起来，停'))
assert.throws(()=>compileIntents('左转0秒'))
function same(a,b){
 assert.equal(a.index,b.index)
 assert.equal(a.frame,b.frame)
 assert.equal(a.contact,b.contact)
 assert(b.world.every(v=>v===0))
 const err=Math.max(...a.pose.map((p,k)=>Math.abs(p-b.pose[k])))
 assert(err<.00001,'difference '+err+' frame '+a.frame)
 results.worst=Math.max(results.worst,err);results.checks++
}
await gameTask('live',async p=>{
 const snapshot=async suffix=>{
  const box=await p.evaluate(()=>({width:document.documentElement.scrollWidth,client:innerWidth,height:innerHeight,world:live.report().world,view:document.querySelector('#view').width}))
  assert(box.width<=box.client+1);results.screens.push({suffix,...box})
  await p.screenshot({path:'实验/'+name+'-'+suffix+'.jpg',type:'jpeg',quality:90,fullPage:true})
 }
 const seek=f=>p.evaluate(f=>live.seek(f),f)
 const info=()=>p.evaluate(()=>live.report())
 for(const [n,[title,words]] of presets.entries()){
  local.run(words)
  const start=await p.evaluate(n=>live.choose(n,false),n)
  same(local.row,start)
  const frames=[...new Set([0,1,12,55,122,189,251,302,325,351,411,487,540,586,657,740,810,local.total].filter(f=>f<=local.total))]
  for(const f of frames){
   if(f===189)await p.click('#views [data-key="back"]')
   if(f===251)await p.click('#views [data-key="oblique"]')
   same(local.seek(f),await seek(f))
   if(n===0&&f===251)await snapshot('首屏')
   if(n===1&&f===251){await p.click('#skel');await snapshot('下蹲');await p.click('#skel')}
  }
  const tr=await p.evaluate(()=>live.trace())
  assert.deepEqual(tr.events,local.save().events)
  assert.deepEqual(tr.moves.map(m=>[m.frame,m.target,m.wait??null]),local.save().moves.map(m=>[m.frame,m.target,m.wait??null]))
  results.programs.push({title,total:tr.total,cuts:tr.moves.length})
  console.log('对照',title,tr.total,tr.moves.length)
 }
 await p.evaluate(()=>live.choose(0,false));local.run(presets[0][1])
 await seek(534);local.seek(534)
 await p.keyboard.press('r')
 await p.evaluate(()=>live.pause(true))
 let current=await info()
 assert(current.manual&&current.cmd==='run')
 local.interrupt('run')
 same(local.seek(current.frame),current)
 const saved=await p.evaluate(()=>{live.seek(600);live.interrupt('left',false);live.seek(644);live.interrupt('stop',false);live.seek(718);return live.trace()})
 local.seek(600);local.interrupt('left');local.seek(644);local.interrupt('stop')
 same(local.seek(718),await info())
 assert.equal(saved.controller,'07')
 await p.select('#profile','06')
 const other=await build();const old=sessionFor({bank:other,lib:other.lib,db:other.db,motor:instantiate(other,JSON.parse(fs.readFileSync('assets/motion/sole.json'))),profile:'06'})
 old.restore({...saved,controller:'06'})
 same(old.seek(718),await info())
 assert.equal((await info()).profile,'06')
 await p.select('#profile','07')
 same(local.row,await info())
 assert.equal(saved.events.at(-1).frame,644)
 assert.equal(saved.events.at(-1).cmd,'stop')
 await p.evaluate(s=>live.restore(s),saved)
 same(local.row,await seek(718))
 await p.keyboard.press('ArrowLeft')
 assert.equal((await info()).frame,717)
 await p.click('#next');assert.equal((await info()).frame,718)
 same(local.seek(310),await seek(310))
 await p.evaluate(()=>live.interrupt('back',false))
 same(local.interrupt('back'),await info())
 assert.equal((await p.evaluate(()=>live.trace().events.at(-1).frame)),310)
 await p.evaluate(()=>live.seek(397));same(local.seek(397),await info())
 await snapshot('改写')
 await p.evaluate(()=>live.execute('跑1.75秒，右跨2.5秒，停2秒'))
 await seek(120)
 await snapshot('制动')
 await p.evaluate(s=>live.restore(s),saved)
 await seek(310);await p.evaluate(()=>live.interrupt('back',false));await seek(397)
 await p.evaluate(()=>{document.querySelector('#words').value='先走然后瞬移'})
 await p.click('#run');assert(await p.evaluate(()=>!document.querySelector('#error').hidden))
 same(local.row,await info())
 await p.evaluate(()=>live.choose(0,false))
 await p.setViewport({width:390,height:844,deviceScaleFactor:1})
 await p.waitForFunction(()=>document.querySelector('#view').width<520)
 await seek(251);await snapshot('窄屏')
 await p.click('#keys [data-key="around"]')
 await p.waitForFunction(()=>live.report().frame>259)
 await p.click('#play')
 current=await info()
 assert.equal(current.cmd,'around')
 assert(current.manual&&!current.playing)
 await p.setViewport({width:1024,height:705,deviceScaleFactor:1})
 await p.waitForFunction(()=>document.querySelector('#view').width>620)
 await snapshot('小窗')
 await p.select('#presets','1')
 await p.select('#rate','0.5')
 await p.click('#play')
 await p.waitForFunction(()=>live.report().frame>15)
 await p.click('#play')
 const before=await info()
 await p.keyboard.press('Space');await p.waitForFunction(f=>live.report().frame>=f+7,{},before.frame);await p.keyboard.press('Space')
 assert(!(await info()).playing)
 results.replayed=saved.events;results.lastFrame=(await info()).frame
 console.log('通过',results.checks,results.worst)
},{profile:'live-qa',width:1440,height:850})
fs.writeFileSync('实验/'+name+'-回放验证.json',JSON.stringify(results,null,2))
