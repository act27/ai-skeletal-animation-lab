import {athlete} from './athlete.js'
import {Steps} from '../src/traverse/pose.js'
import {DT} from '../src/traverse/course.js'
import {placeBody,soleAt} from '../src/core/body.js'
import {v,rad} from '../src/core/math.js'
import {shoe} from './skins.js'
const r=await athlete(),feet=[shoe(r,0),shoe(r,1)]
const ds=+(process.argv[2]||4.13);let s=0,run=new Steps(0,0,0,0),last
for(let n=0;n<700;n++){
 s+=ds*DT
 let d=run.update(n*DT,0,s,0,0,ds,ds)
 let p=placeBody(r,d),f=d.feet[0],h=feet[0].minY(),pivot=soleAt(r,0)
 let u=run.phase%2,diff=last?last.distanceTo(pivot):0
 if(n>360&&(p.legs[0].miss>.0004||h<-.001||h<.0035&&diff>.002||n%9===0))console.log(n,u.toFixed(2),...[p.pelvis.y,p.drop,-s-f.p.z,f.p.y,f.toe,h,p.legs[0].miss,diff].map(x=>Math.round(x*1000)))
 if(n>360+2/run.rate/DT)break
 last=pivot
}
