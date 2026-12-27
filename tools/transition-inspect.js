import {makeCases,simulate} from './transition-audit.js'
import {optionsByName} from './route-cases.js'
import {build} from './motor-replay.js'
const bank=await build(),args=process.argv.slice(2).map(Number)
const full=makeCases(Number(process.env.SEED||893),200),end=Math.max(...args)+45
const schedule=full.filter(([f])=>f<end).concat([[end,null]])
const {log,motor}=simulate(bank,schedule,optionsByName[process.env.ROUTE]??{route:process.env.ROUTE||null},!!process.env.FULL)
const mm=v=>Math.round(v*1000)
for(const frame of args){
 const q=motor.moves.findLast(m=>m.frame<=frame+7)
 console.log('input',frame,'cut',q.frame,q.from,q.into,q.speed.toFixed(2),'->',q.entrySpeed.toFixed(2),q.oldContact,q.newContact)
 for(let r of log.slice(frame-1,frame+Number(process.env.N||15)))
 console.log(r.f,r.tag,Math.round(r.t*60),r.contact,mm(r.center.y),r.planar.toFixed(2),r.sole.map(s=>mm(s.low)).join('/'),r.knee.map(x=>Math.round(x)).join('/'),Math.round(r.slide),Math.round(r.drift),Math.round(r.release))
}
