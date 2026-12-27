// Rewrite the last contact before a sustained stop and the first one after.
// No foot slides into a new stance. A step may be added only if it can swing.
export function consolidate(legs,states,unit,at){
 const plateaus=[]
 let zero=null
 for(let st of states){
 if(st.v<.0001){if(!zero)zero=st}
 else if(zero){if(st.t-zero.t>=.14)plateaus.push([zero,st]);zero=null}
 }
 if(zero)plateaus.push([zero,states.at(-1)])
 const choices=[]
 for(let [A,B] of plateaus){
 const from=A.t,to=B.t,end=A.distance
 // Use the last braking foot as rear support. Forefoot comes down as
 // velocity approaches zero. Then both anchors survive the entire guard.
 const prior=legs.map(steps=>steps.findLast(e=>e.on>=from-.22&&e.on<=from-.07&&end-at(e.on).distance<unit*.587))
 let rear=(!prior[0]&&!prior[1])?1:(!prior[0]?1:!prior[1]?0:prior[0].on<prior[1].on?0:1)
 choices.push({from,to,rear,end})
 for(let side=0;side<2;side++){
 const back=side===rear
 let before=legs[side].filter(e=>e.on<from-.24&&(e.held||end-at(e.on).distance>unit*.475))
 let onset=back?(prior[side]?.on??from-.136):from-.036
 if(back&&end-at(onset).distance>unit*.57)onset=from-.131
 if(!before.length&&from===states[0].t)onset=from
 // Ensure a real swing remains between the penultimate and settling feet.
 if(before.length){
 let last=before.at(-1)
 last.off=Math.min(last.off,onset-.14)
 if(last.off-last.on<.032)before.pop()
 }
 const anchor=end+(back?-.227:.244)*unit
 const after=legs[side].filter(e=>e.on>=to+.08&&at(e.on).distance-end>unit*.105)
 let release=to+(back?.04:.161)
 if(after.length)release=Math.min(release,after[0].on-.175)
 release=Math.max(to-.035,release)
 // A matching sentinel allows the shared sampler to cover a terminal hold.
 if(!after.length)after.push({on:release+.75,off:release+1,anchor})
 legs[side]=[...before,{on:onset,off:release,anchor,held:true},...after]
 }
 }
 return choices
}
// A speed trough need not be a complete stop. In the walking range keep
// the departing boot until another anchor can take over if it is reachable.
export function bridgeSlow(legs,unit,at){
 const list=legs.flat()
 const end=Math.floor((Math.max(...list.map(e=>e.off))-1)*120)
 const gaps=[]
 let gap
 // Gather holes in the union of contacts, including overlapping double support.
 for(let n=0;n<=end;n++){
 const t=n/120
 if(at(t).v<.3&&!list.some(c=>c.on<=t&&t<=c.off)){
 if(!gap){gap={start:t};gaps.push(gap)}
 gap.end=t
 }else gap=null
 }
 for(let {start,end} of gaps){
 const opts=[]
 for(let steps of legs){
 let i=steps.findLastIndex(c=>c.on<start),a=steps[i],b=steps[i+1]
 if(a&&(!b||b.on-end>.126)){
 let d=Math.abs(a.anchor-at(end).distance)/unit
 if(d<.512)opts.push({score:d+.25*(end-a.off),do:()=>a.off=Math.max(a.off,end)})
 }
 if(b&&(!a||start-a.off>.126)){
 let d=Math.abs(b.anchor-at(start).distance)/unit
 if(d<.512)opts.push({score:d+.25*(b.on-start),do:()=>b.on=Math.min(b.on,start)})
 }
 }
 opts.sort((a,b)=>a.score-b.score)[0]?.do()
 }
}
