import {gameTask} from './games.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const target=process.argv[2]||'真人动作台'
const catalog=JSON.parse(fs.readFileSync('assets/motion/catalog.json'))
await gameTask('motion',async p=>{
 p.setDefaultTimeout(35000)
 const log=[]
 const snapshot=async name=>p.screenshot({path:'实验/'+target+'-'+name+'.jpg',type:'jpeg',quality:90})
 const inspect=async()=>p.evaluate(()=>({state:motion.draw(),width:document.documentElement.scrollWidth,win:innerWidth,items:document.querySelectorAll('#list button').length,title:document.querySelector('#title').textContent}))
 const first=await inspect();console.log(first)
 assert.equal(first.state.label,'m-C05-A')
 await p.evaluate(()=>motion.seek(212))
 await snapshot('全景')
 await p.click('#next')
 assert.equal((await inspect()).state.frame,213)
 await p.keyboard.press('ArrowLeft')
 assert.equal((await inspect()).state.frame,212)
 await p.click('#skel')
 await p.click('#views [data-key="side"]')
 await snapshot('骨架')
 await p.click('#skel')
 await p.type('#filter','转')
 assert((await inspect()).items>=5)
 await p.click('#list [data-key="m-C11-A"]')
 await p.click('#views [data-key="path"]')
 await p.evaluate(()=>motion.seek(116))
 await snapshot('转向')
 for(const item of catalog.actors){
  await p.evaluate(async id=>await motion.actor(id),item.id)
  for(const take of item.clips){
   const info=await p.evaluate(c=>{
    motion.choose(c.label)
    const a=motion.seek(Math.round(.43*c.n)),end=motion.seek(c.n-1),zero=motion.seek(0)
    const rect=document.querySelector('#view').getBoundingClientRect()
    return {a,end,zero,width:rect.width,height:rect.height}
   },take)
   assert.equal(info.a.label,take.label);assert.equal(info.end.frame,take.n-1);assert.equal(info.zero.state,take.events[0][1])
   log.push(info)
  }
  await p.evaluate(id=>{motion.view('oblique');motion.choose(id);motion.seek(80)},item.clips[0].label)
  await snapshot(item.id)
 }
 await p.setViewport({width:392,height:830,deviceScaleFactor:1})
 await p.evaluate(()=>{motion.choose('p-B3-C');motion.seek(196)})
 await p.waitForFunction(()=>document.querySelector('#view').width<700)
 const phone=await inspect();console.log('phone',phone);assert(phone.width<=phone.win+1)
 await snapshot('手机')
 await p.setViewport({width:1320,height:820,deviceScaleFactor:1})
 await p.click('#actors [data-key=A]')
 await p.waitForFunction(()=>motion.ready&&motion.draw().label==='m-C05-A')
 await p.click('#play')
 await p.waitForFunction(()=>motion.draw().seconds>.16)
 await p.click('#play')
 await p.click('#loop')
 const result=await p.evaluate(async()=>{
  motion.choose('m-C03-A')
  motion.seek(175);motion.play(true)
  await new Promise(r=>setTimeout(r,550))
  return motion.draw()
 })
 assert.equal(result.frame,180)
 fs.writeFileSync('实验/'+target+'-检查.json',JSON.stringify({first,phone,end:result,log},null,2))
 console.log('ok',log.length)
},{profile:'check-motion-page',width:1366,height:848})
