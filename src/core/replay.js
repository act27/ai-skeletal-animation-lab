// Inputs are timestamped in simulation ticks. Only the performer can fork a take.
// Keyboard aliases and pointers keep independent ownership of each held action.
export function controlsFor(send){
 const held=new Map()
 const active=k=>Array.from(held.values()).includes(k)
 function release(source){
  const k=held.get(source)
  if(k){held.delete(source);if(!active(k))send('-'+k)}
 }
 function press(source,k){
  if(held.get(source)===k)return
  release(source)
  const already=active(k)
  held.set(source,k)
  if(!already)send('+'+k)
 }
 addEventListener('blur',()=>{for(let source of [...held.keys()])release(source)})
 return {press,release,clear(){held.clear()}}
}

export function replayOf(sim){
 const schedule=sim.inputs.map(e=>({...e}))
 // Snapshot during a sustained press: at the recorded end the actor must release it.
 for(let key of sim.keys)schedule.push({tick:sim.tick,id:'-'+key})
 return {...structuredClone(sim.config),schedule}
}

export function disengage(sim){
 sim.schedule=[]
 for(let key of [...sim.keys])sim.input('-'+key)
}
