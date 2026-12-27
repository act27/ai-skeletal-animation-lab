// Units: metres, seconds, radians. Right-handed, +Y up, forward -Z.
import * as T from 'three'
export const V=T.Vector3,Q=T.Quaternion, PI=Math.PI, tau=PI*2
export const v=(...args)=>new V(...args)
export const rotation=(x=0,y=0,z=0,order='YXZ')=>new Q().setFromEuler(new T.Euler(x,y,z,order))
export const clamp=(t,a=0,b=1)=>Math.min(b,Math.max(a,t))
export const lerp=(a,b,t)=>a+(b-a)*t
export const smooth=t=>(t=clamp(t),t*t*(3-2*t))
export const ease=(t,a=0,b=1)=>smooth((t-a)/(b-a))
export const quint=t=>(t=clamp(t),t*t*t*(10-15*t+6*t*t))
export const env=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d))
export const damp=(a,b,rate,dt)=>lerp(a,b,1-Math.exp(-dt*rate))
export const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
export const rad=PI/180
export const up=v(0,1,0), right=v(1,0,0), forward=v(0,0,-1)
export const rotate=(p,yaw)=>p.clone().applyAxisAngle(up,yaw)
export function rng(seed=4213){
 return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32)
}
export function hermite(a,b,va,vb,u,duration=1){
 return lerp(a,b,smooth(u))+u*(1-u)*duration*((1-u)*va-u*vb)
}
// Per-channel bounded tangents. Zero the derivative at local extrema.
export function sample(keys,t,tension=.08){
 const n=keys.length
 if(t<=keys[0][0])return keys[0].slice(1)
 if(t>=keys[n-1][0])return keys[n-1].slice(1)
 const i=keys.findIndex(k=>k[0]>t)-1,a=keys[i],b=keys[i+1]
 function tangent(i,k){
  if(i<=0||i>=n-1)return 0
  const [a,b,c]=[keys[i-1],keys[i],keys[i+1]]
  const l=(b[k]-a[k])/(b[0]-a[0]),r=(c[k]-b[k])/(c[0]-b[0])
  return l*r<=0?0:2*l*r/(l+r)*(1-tension)
 }
 const dt=b[0]-a[0],u=(t-a[0])/dt
 return a.slice(1).map((x,k)=>hermite(x,b[k+1],tangent(i,k+1),tangent(i+1,k+1),u,dt))
}
export function softMin(a,b,width=.025){
 return Math.min(a,b)-Math.max(0,width-Math.abs(a-b))**2/(4*width)
}
export function nearSegment(p,a,b){
 const d=b.clone().sub(a)
 return a.clone().addScaledVector(d,clamp(p.clone().sub(a).dot(d)/Math.max(1e-12,d.lengthSq())))
}
export function finite(x){return Number.isFinite(x.x+x.y+x.z)}
