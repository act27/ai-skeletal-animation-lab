// Shoulder is expressed in world axes. Elbow and hand are expressed in the parent frame.
// Both sides share the same time origin, half a stride apart. The rear elbow
// pulls back without following the rotation of the pelvis.
import {rotation} from './core/math.js'
export function armDrive(arm,side,phase,spec){
 const u=arm-phase
 const {cos,sin}=Math
 const drive=cos(u),positive=(drive+1)*.5
 const swing=spec.back+(spec.front-spec.back)*positive-.052*sin(2*arm-.75)
 const shoulder=rotation(swing,side*spec.cross*positive,side*(.316+.033*sin(arm+.23)-spec.adduct*positive))
 const elbow=spec.flex+spec.weight*cos(u-spec.delay)+.053*sin(2*arm-.786)+(spec.carry||0)*sin(u)**2
 const wrist=rotation(-.074+.081*sin(arm-1.44),side*(.054+.107*positive),side*(-.092+.096*sin(arm-.223)))
 return {swing,shoulder,elbow,wrist}
}
export const patterns={
 Ranger:{front:.701,back:-1.607,cross:.093,adduct:.073,weight:.337,flex:1.103,delay:.436},
 Interceptor:{front:.622,back:-1.607,cross:.093,adduct:.018,weight:.337,flex:1.103,delay:.81}
}
export const raised={
 Ranger:{front:.714,back:-1.58,cross:.115,adduct:.034,weight:.144,flex:1.248,delay:-.324,carry:.257},
 Interceptor:{front:.602,back:-1.58,cross:.115,adduct:.034,weight:.209,flex:1.248,delay:-.324,carry:.257}
}
