// Chipped strata and shallow shelves under the pines. Surfaces share one
// material; variation in colour follows height, salt spray and individual facets.
import * as T from 'three'
import {mesh} from '../core/scenery.js'
import {v,tau,lerp,rng,clamp} from '../core/math.js'
export function coast(scene){
 const rand=rng(681021),verts=[],cols=[]
 const tint=(a,b,u)=>new T.Color(a).lerp(new T.Color(b),u)
 function tri(a,b,c,col){
 verts.push(...a.toArray(),...b.toArray(),...c.toArray())
 for(let i=0;i<3;i++)cols.push(col.r,col.g,col.b)
 }
 function band(row,next,col,variance=.23){
 for(let j=0;j<row.length;j++){
 const k=(j+1)%row.length
 const shade=col.clone().multiplyScalar(1+variance*(rand()-.5))
 tri(row[j],next[j],row[k],shade)
 tri(row[k],next[j],next[k],shade.multiplyScalar(.975+rand()*.05))
 }
 }
 function layer(x,z,y,rad,canGrow){
 const n=8+Math.floor(rand()*4),phase=rand()*tau
 const body=tint(0x475667,0x928a77,rand()*.72)
 const top=tint(0x8f9672,0x506b57,rand())
 const foot=-6.28+rand()*.63,slope=(rand()-.5)*.28
 const dirs=Array.from({length:n},(_,j)=>{
 const a=phase+tau*(j+.47*rand())/n,r=.89+rand()*.22
 return [Math.cos(a)*r,Math.sin(a)*r,(rand()-.5)*.227]
 })
 const ledge=clamp(rad*.25,.17,.56)
 function ring(h,f,variation=.05,flat=false){
 return dirs.map(([dx,dz,dy])=>{
 const drift=(h-y)*slope
 const r=rad*(f+(rand()-.5)*variation)
 return v(x+dx*r+drift,h+(flat?0:dy+dx*.112),z+dz*r-.36*drift)
 })
 }
 let prev=ring(foot,1.44)
 const strip=(h,r,col,change,flat)=>{
 const next=ring(h,r,change,flat)
 band(prev,next,col);prev=next
 }
 strip(-4.42,1.34,tint(0x213e42,0x365358,rand()))
 if(y>-3.2)strip(-3.83,1.22,tint(0x335057,0x587275,rand()))
 const high=y-ledge
 if(high>-2.7){
 const count=Math.max(1,Math.floor((y+4.1)/1.62))
 for(let i=1;i<count;i++){
 const h=lerp(-3.61,high,i/count),r=lerp(1.22,1.01,i/count)
 strip(h-.109,r+.036,body.clone().multiplyScalar(.81+rand()*.34),.147)
 strip(h,r-.031,body.clone().multiplyScalar(1.04+rand()*.23),.068)
 strip(h+.128,r+.022,body.clone().multiplyScalar(.71),.065)
 }
 }
 strip(high,1.036,body,.094)
 strip(y-.127,.943,body.clone().multiplyScalar(1.24),.068)
 strip(y-.077,.953,canGrow?tint(0x473e2d,0x364740,rand()):body,.06,true)
 strip(y,.885,canGrow?top:body.clone().multiplyScalar(1.27),.025,true)
 const q=v(x,y,z)
 for(let j=0;j<n;j++)tri(prev[(j+1)%n],prev[j],q,canGrow?top:body)
 }
 function pine(x,z,y,h){
 const r=h*(.133+rand()*.088),a=rand()*tau,lean=(rand()-.5)*.13
 const fill=tint(0x143d3d,0x456951,rand())
 const ring=(k,R,jag=.08)=>Array.from({length:8},(_,i)=>{
 const b=a+i*tau/8,r0=R*r*(.8+rand()*.31)
 return v(x+r0*Math.sin(b)+h*lean*k,y+h*(k+rand()*jag),z+r0*Math.cos(b))
 })
 band(ring(-.065,.087,0),ring(.48,.063),new T.Color(0x564439))
 for(let i=0;i<4;i++){
 const y0=.146+i*.171
 const low=ring(y0,.98-.145*i,.103)
 const peak=ring(y0+.39,.03,.027)
 band(low,peak,fill.clone().multiplyScalar(.73+i*.162),.3)
 }
 }
 function cliff(x,z,w,height){
 const seed=rng(Math.round((x+61)*101+(z+92)*71))
 // A half-open cluster keeps the sea visible between headlands.
 for(let j=0;j<24;j++){
 const a=seed()*tau,d=Math.sqrt(seed())*w,R=w*(.132+seed()*.243)
 const X=x+Math.cos(a)*d,Z=z+Math.sin(a)*d
 const top=height-(d/w)**1.6*3.79+(seed()-.5)*2.18
 if(top< -3.16||Math.abs(X)<11+R*1.4&&Z>-36-R*1.4&&Z<8+R*1.4)continue
 const grass=top>-.91&&seed()>.145
 layer(X,Z,top,R,grass)
 if(grass)for(let m=0;m<Math.floor(1+seed()*4);m++)pine(X+(seed()-.5)*R*.776,Z+(seed()-.5)*R*.82,top,1.06+seed()*3.02)
 }
 }
 for(let args of [[-25,-12,8,2.4],[-36,-30,10,7.8],[-17,-45,7,2.6],[24,-42,10,4.66],[24,15,9,3.6],[-23,15,10,1.4],[25,-17,8,4.1],[22,0,7,2.8],[-16,-27,3.3,-.55]])cliff(...args)
 layer(-22,-15,3.944,2.63,true)
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 geom.setAttribute('color',new T.Float32BufferAttribute(cols,3))
 geom.computeVertexNormals()
 const paint=new T.MeshStandardMaterial({roughness:1,vertexColors:true,side:T.DoubleSide})
 return mesh(scene,geom,paint)
}
