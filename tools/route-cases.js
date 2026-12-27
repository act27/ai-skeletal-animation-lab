import {instantiate} from '../src/core/live-motion.js'
import {probes} from '../src/core/contact-motor.js'
import {V} from '../src/core/motor-pose.js'
export const optionsByName={
 original:{route:null},
 brake:{route:'detail',air:true,arc:true,limit:.215},
 turn:{route:'plant',air:true,arc:true,limit:.25},
 lift:{route:'sustain',air:true,arc:true,limit:.25,flight:.8},
 matchLift:{route:'sustain',air:true,arc:true,limit:.25,airMatch:.91},
 arcLift:{route:'sustain',air:true,arc:true,limit:.25,airMatch:.65,flight:.83},
 settle:{route:'settle',air:true,arc:true,limit:.25},sustain:{route:'sustain',air:true,arc:true,limit:.25},
 link:{route:'link',air:true,arc:true,limit:.25},carry:{route:'carry',air:true,arc:true,limit:.25},
 brisk:{route:'brisk',air:true,arc:true,limit:.25},stride:{route:'stride',air:true,arc:true,limit:.25},
 steer:{route:'steer',air:true,arc:true,limit:.25}
}
export const challenges=[
 {name:'起跑时向右跨',key:'C01',mode:'run',trigger:138,lead:70,cmd:'sideR',tail:157,sign:-1},
 {name:'腾空时向左跨',key:'C01',mode:'run',trigger:146,lead:76,cmd:'sideL',tail:165,sign:1},
 {name:'下蹲未完就要求站起',key:'B24',mode:'crouch',trigger:380,lead:84,cmd:'stop',tail:116,sign:0},
 {name:'倒走时改向前走',key:'B6',mode:'back',trigger:187,lead:68,cmd:'walk',tail:204,sign:0},
 {name:'左跨刚开始又要停',key:'C01',mode:'run',trigger:146,lead:76,cmd:'sideL',tail:166,sign:1,more:[[23,'stop']]},
 {name:'起身时改掉头',key:'B24',mode:'crouch',trigger:380,lead:84,cmd:'stop',tail:177,sign:0,more:[[6,'around']]}
]
export function runCase({bank,lib,db,info},test,name,full=false){
 const options=optionsByName[name]
 if(!options)throw Error(name)
 const m=instantiate(bank,info,options)
 const range=db.byName['m-'+test.key+'-A'],target=range.start+test.trigger
 m.i=target-test.lead;m.mode=test.mode
 m.angle=-db.root[target*4+2]
 const pivot=m.centerAt(target,m.angle)
 m.x=-pivot.x;m.z=-pivot.z;m.heading=m.angle+db.root[m.i*4+2]
 m.prev=m.raw(m.i-1);m.current=m.raw(m.i);m.displayed=m.current.slice()
 bank.apply(m.displayed);m.settings.resolver.reset()
 const inspect=probes(bank,info),bones=lib.bones,schedule=new Map([[0,test.cmd],...(test.more??[])])
 const frames=[]
 const at=b=>b.getWorldPosition(V())
 for(let f=-test.lead;f<=test.tail;f++){
  if(f>-test.lead)m.step(schedule.get(f-1))
  const body=m.displayed.slice(),state=db.contact[m.i],pos=lib.center(),ref=frames.at(-1)
  const sole=full?bank.sensor.measure().map(p=>({low:p.low,marks:p.markers.map(a=>V().fromArray(a))})):inspect()
  const flex=['l','r'].map(k=>{
   const top=at(bones['thigh_'+k]),knee=at(bones['calf_'+k]),end=at(bones['foot_'+k])
   return knee.clone().sub(top).angleTo(end.sub(knee))*180/Math.PI
  })
  let slide=0,physical=0,high=0,bend=0
  if(ref)for(let k=0;k<2;k++){
   const a=sole[k],b=ref.sole[k],cost=a.marks.map((v,i)=>v.y+b.marks[i].y),j=cost.indexOf(Math.min(...cost))
   const d=a.marks[j].clone().sub(b.marks[j]).setY(0).length()*1000
   if((state&ref.state)&(1<<k))slide=Math.max(slide,d)
   if(Math.max(a.low,b.low)<.002)physical=Math.max(physical,d)
   if(state&(1<<k))high=Math.max(high,a.low*1000)
   bend=Math.max(bend,Math.abs(flex[k]-ref.flex[k]))
  }
  const rangeNow=db.at(m.i)
  frames.push({f,body,pos,state,sole,flex,slide,physical,high,bend,heading:m.heading,source:rangeNow.label,sourceFrame:m.i-rangeNow.start,phase:m.moves.at(-1)?.bridge??null})
 }
 const zero=frames[test.lead].pos
 for(const r of frames){
  r.dx=r.pos.x-zero.x;r.dy=r.pos.y-zero.y;r.dz=r.pos.z-zero.z
 }
 const after=frames.slice(test.lead),metrics={}
 for(const key of ['slide','physical','high','bend']){
  const p=after.reduce((a,b)=>a[key]>=b[key]?a:b);metrics[key]=[+p[key].toFixed(3),p.f]
 }
 metrics.whenSide=test.sign?after.find(q=>q.dx*test.sign>.15)?.f??null:null
 metrics.whenUp=test.mode==='crouch'?after.find(q=>q.dy>.32)?.f??null:null
 metrics.travel=['dx','dy','dz'].map(k=>+after.at(-1)[k].toFixed(3))
 return {name,frames,metrics,moves:m.moves.map(o=>({...o,t:o.frame-test.lead}))}
}
