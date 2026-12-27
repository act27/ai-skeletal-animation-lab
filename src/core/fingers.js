import table from '../data/grasp.json' with {type:'json'}
import {lerp,clamp,rad,rotation,Q} from './math.js'
export function fit(radius){
 const data=table.fits,key=Object.keys(data).map(Number)
 const rr=clamp(radius,key[0],key.at(-1))
 const k=Math.max(1,key.findIndex(x=>x>=rr)),lo=key[k-1],hi=key[k]
 const blend=(a,b)=>a.map((n,i)=>lerp(n,b[i],(rr-lo)/(hi-lo)))
 const wrist=blend(data[lo].wrist,data[hi].wrist)
 const angles=data[lo].angles.map((a,i)=>blend(a,data[hi].angles[i]))
 return {lateral:wrist[0]*.001,reach:wrist[1]*.001,tilt:wrist[2],angles}
}
const {angles,wrist}=table.climb
export const ropeFit={lateral:wrist[0]*.001,reach:wrist[1]*.001,tilt:wrist[2],angles}
export function distributeTwist(get){
 const hand=get('hand').quaternion
 // Remove the roll from the hand before applying a fraction of the remaining wrist bend.
 const angle=Math.atan2(hand.y*(hand.w<0?-1:1),Math.abs(hand.w))*2
 const q=rotation(0,angle)
 get('rollA').rotation.set(0,angle*.317,0)
 get('rollB').rotation.set(0,angle*.643,0)
 get('rollC').quaternion.copy(q)
 get('carpal').quaternion.copy(q).slerp(hand,.36)
}
const open=[[0,1,1],[.6,1.8,1],[.7,2,1.5],[1.5,2.5,1.8]]
const fist=[[66,98,62],[72,106,64],[75,103,68],[74,99,63]]
export function fingers(get,sg,curl=1,load=0,form=ropeFit,flat=0,press=0,prepare=0){
 const state=clamp(curl),hold=clamp(load)
 for(let k=0;k<4;k++){
 const flex=form.angles[k]
 for(let j=0;j<3;j++){
 const bone=get('finger'+k+['','_mid','_end'][j])
 const support=[[8.7,-2.4,-3],[7.7,-1.9,-3],[8.2,-2.5,-3],[9.0,-2,-3]]
 const bend=lerp(lerp(lerp(open[k][j],fist[k][j],state),flex[j],hold),support[k][j],flat)-(j===0?press*6.52:0)
 const spread=(1-hold)*(1-state)*(1.5-k)*.024
 bone.rotation.set(j===0?spread:0,0,-sg*bend*rad)
 }
 }
 const opp=[lerp(8,46,state),lerp(7,25,state),lerp(4,20,state)]
 const closed=[48.4,15,-20]
 for(let j=0;j<3;j++){
 let thumb=get('thumb'+['','_mid','_end'][j])
 const flex=lerp(lerp(lerp(opp[j],[73,3,-18][j],prepare),closed[j],hold),[-1,1.5,1][j],flat)*rad
 thumb.rotation.set(j===0?lerp(lerp(.37-.49*state,-.25,prepare),-.25,hold):0,0,-sg*flex,'XZY')
 }
}
