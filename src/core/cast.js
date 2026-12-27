import {athlete} from './body.js'
const options=new URLSearchParams(location.search)
const heroes={Harbor:'陆澈',NovaGrip:'NOVA',NovaPro:'分掌',Nova:'初版'}
export const hero=Object.hasOwn(heroes,options.get('actor'))?options.get('actor'):'Harbor'
export async function cast(slot=0){
 const id=slot===0?hero:options.get('rival')==='Harbor'?'Harbor':'NovaGrip'
 const r=await athlete(id)
 r.character=id;r.title=heroes[id]
 return r
}
