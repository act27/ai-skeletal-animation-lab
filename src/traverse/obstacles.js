import {clear} from './clearance.js'
import {v,PI,clamp,lerp,ease,env,rotation,sample,hermite} from '../core/math.js'
import {pt,station,DT,G} from './course.js'
import {arm,foot,planted,palm,template,around,sign,blend,blendFoot,blendArm,line,sides} from './pose.js'
const {sin,cos,max,min}=Math
// Mirror the complete action at the outside lane, so the supporting hand
// always rests on solid geometry. Directions and pole vectors mirror too.
function reflect(d){
 const point=p=>{const q=p.clone();q.x*=-1;return q}
 const spin=([x,y,z])=>[x,-y,-z]
 const limbs=a=>[...a].reverse().map(f=>{
 let v={...f,p:point(f.p)}
 if(f.pole)v.pole=point(f.pole)
 if(f.clav)v.clav=spin(f.clav)
 if(f.q){v.q=f.q.clone();v.q.y*=-1;v.q.z*=-1}
 return v
 })
 return {...d,pelvis:point(d.pelvis),hip:spin(d.hip),chest:spin(d.chest),look:spin(d.look),feet:limbs(d.feet),hands:limbs(d.hands)}
}
export function vault(a,t){
 if(a.mark.x<-.631)return reflect(outsideVault({...a,origin:reflect(a.origin),mark:{...a.mark,x:-a.mark.x}},t))
 return outsideVault(a,t)
}
function outsideVault(a,t){
 const {origin,mark}=a,{x,top:h,start:s}=mark
 const point=(l,y,z)=>pt(x+l,y,s+z)
 const u=a.u,xx=origin.pelvis.x-x
 const [dx,y,ds,tilt,yaw,bank]=sample([
 [0,xx,origin.pelvis.y,-u,-.46,0,0],
 [.106,-.024,.786,-.823,-.628,.024,.143],
 [.218,.043,h+.096,-.435,-.847,-.104,.265],
 [.317,.105,h+.316,-.139,-.901,-.267,.688],
 [.433,.138,h+.463,.258,-.558,-.385,1.004],
 [.547,.131,h+.421,.625,-.163,-.201,.773],
 [.688,.065,h+.171,1.033,-.056,.107,.238],
 [.79,.016,.835,1.341,-.43,.114,-.03],
 [.864,0,.741,1.557,-.63,.211,-.055],
 [.994,0,.865,1.979,-.496,.055,-.015]
 ],t)
 const d=template(point(dx,y,ds),[tilt*.33,yaw+.304*env(t,.131,.373,.45,.825),bank*.764],
 [tilt,yaw,bank],[-.143-.306*env(t,.051,.219,.32,.537)-.168*env(t,.398,.617,.722,.91),yaw*.384,bank*.27])
 if(t>.864)d.pelvis.z=-(s+hermite(1.557,1.979,2.873,3.41,clamp((t-.864)/.136),.136))
 const left=planted(point(-.115,0,-.974),0,-.725*ease(t,.097,.222))
 const feet=[
 [[.123,-.127,.146,-.988,-.41],[.237,-.06,.414+.327*(h-.87),-.854,-1.04],[.346,.288,h-.241,-.593,-1.145],[.453,.647,h+.213,-.152,-.692],[.534,.691,h+.242,.156,-.288],[.621,.674,h+.181,.581,-.183],[.756,.313,.56,1.137,-.75],[.848,-.068,.319,1.661,-.573],[.956,-.116,.133,2.084,-.103],[.994,-.124,.096,2.193,0]],
 [[0,.151,.245,-1.24,-.536],[.131,.267,.451,-.968,-.834],[.234,.501,h-.021,-.49,-.647],[.346,.736,h+.211,-.06,-.388],[.483,.81,h+.25,.511,-.19],[.576,.596,h+.115,.97,.16],[.704,.238,.419,1.393,.16],[.788,.139,.096,1.557,0]]
 ]
 d.feet=sides.map(i=>{
 const [l,y,z,p]=sample(feet[i],t)
 const sw=foot(point(l,y,z),p,-.286*env(t,.17,.347,.521,.756),.34*env(t,.236,.421,.539,.731),
 v(.17*sign(i)+.51*env(t,.184,.343,.561,.772),.697*env(t,.151,.323,.581,.79),-1))
 if(!i)return blendFoot(blendFoot(left,sw,ease(t,.139-.135*(h-.87),.244-.181*(h-.87)),0),planted(point(-.124,0,2.193),0),ease(t,.946,.994),0)
 let plant=planted(point(.139,0,1.557),1,-.697*ease(t,.884,1))
 return blendFoot(sw,plant,ease(t,.742,.793),1)
 })
 let pre=arm(point(-.462,h+.189,-.065),0,.03)
 const brace=palm(point(-.393,h+.04618,.248),0)
 brace.press=1
 const trail=arm(around(d.pelvis,...sample([[.41,-.511,-.218,-.083],[.561,-.763,.071,-.121],[.704,-.536,.181,.005],[.821,-.313,.112,.274],[.994,-.201,.235,.463]],t)),0,.213)
 let support=blendArm(pre,brace,ease(t,.137,.251),0)
 d.hands[0]=blendArm(support,trail,ease(t,.37,.576),0)
 const ext=env(t,.092,.273,.383,.746)
 d.hands[1]=arm(around(d.pelvis,.287-.089*ext,.197+.375*ext-.141*env(t,.49,.673,.762,.965),.339-.535*env(t,.204,.472,.62,.931)),1,.191,.097)
 return clear(blend(origin,d,ease(t,0,.084),{legs:[ease(t,0,.101),ease(t,0,.156)],arms:[ease(t,0,.154),ease(t,0,.193)]}),0)
}
export function edgeGrip(mark,i){
 const h=palm(holdPoint(mark,i),i)
 h.q.premultiply(rotation(0,sign(i)*Math.PI*24/180))
 h.roll=-sign(i)*Math.PI*(i?54:36)/180
 return h
}
export function holdPoint(mark,i){
 return pt(mark.x+sign(i)*.255,mark.top+.04618,mark.start+.022)
}
function wallFoot(x,h,s,i,offset=0){
 let side=sign(i)
 let out=foot(pt(x+side*.227,h-(i?1.293:1.465)+offset,s-.0964),PI/2,0,0,v(side*1.46,.155,-.225))
 out.tag='墙面'
 return out
}
export function hang(mark,seconds=0,intent=0,shift=0){
 const {x,top:h,start:s}=mark
 const wave=sin(seconds*3.73)
 const p=pt(x+shift,h-.846+.013*wave,s-.435-.016*sin(seconds*4.1))
 const d=template(p,[-.088,.136,.036],[-.272+.017*wave,.025,-.042*intent],[.15+.098*intent,.243*intent,.03])
 d.hands=sides.map(i=>edgeGrip(mark,i))
 d.feet=sides.map(i=>wallFoot(x,h,s,i))
 return d
}
export function reach(a,t){
 const {mark,origin,u}=a,{x,top:h,start:s}=mark
 const point=(l,y,z)=>pt(x+l,y,s+z)
 const [l,y,z,tilt,yaw,roll]=sample([
 [0,origin.pelvis.x-x,origin.pelvis.y,-u,-.42,0,0],
 [.117,-.061,.718,-.704,-.656,-.228,.064],
 [.242,-.042,h-.772,-.472,-.292,-.325,.087],
 [.352,.007,h-.627,-.411,-.19,.03,.023],
 [.49,.028,h-.747,-.371,-.138,.167,-.013],
 [.625,-.008,h-.852,-.413,-.239,.046,.062],
 [.804,0,h-.846,-.435,-.272,.025,0]
 ],t)
 let d=template(point(l,y,z),[tilt*.254,.138,.024],[tilt,yaw,roll],[.305*env(t,.034,.21,.331,.581)+.077,0,0])
 d.feet=sides.map(i=>{
 const side=sign(i)
 let ground=planted(point(side*.129,0,i?-.97:-.79),i,-.791*ease(t,.083,.227))
 const sw=foot(point(side*.208,(i?.481:.316)+(h-1.69)*.998,i?-.275:-.464),i?-.339:-.86,-side*.214,0,v(side*1.11,.146,-.334))
 let lifted=blendFoot(ground,sw,ease(t,i?.061:.136-.177*(h-1.72),i?.328:.371-.136*(h-1.72)),i)
 return blendFoot(lifted,wallFoot(x,h,s,i),ease(t,i?.281:.382,i?.483:.632),i)
 })
 d.hands=sides.map(i=>{
 const side=sign(i)
 let free=arm(around(d.pelvis,side*.437,.368,.284),i,.172)
 let lead=arm(point(side*.311,Math.min(h+.153,y+1.047),-.036),i,.028,.257)
 let moving=blendArm(free,lead,ease(t,i?.086:.084,i?.264:.227),i)
 return blendArm(moving,edgeGrip(mark,i),ease(t,i?.233:.197,i?.367:.302),i)
 })
 d=blend(origin,d,ease(t,0,.091),{legs:[ease(t,0,.124),ease(t,0,.151)],arms:[ease(t,0,.176),ease(t,0,.147)]})
 return clear(blend(d,hang(mark),ease(t,.675,.804)),0,s)
}
export function climb(a,t){
 const {mark,origin}=a,{x,top:h,start:s}=mark
 const point=(l,y,z)=>pt(x+l,h+y,s+z)
 const [l,y,z,tilt,yaw,roll]=sample([
 [0,0,-.846,-.435,-.272,0,0],
 [.126,.031,-.863,-.437,-.279,.124,-.073],
 [.307,.034,-.676,-.388,-.26,.263,-.121],
 [.436,-.023,-.391,-.435,-.282,.026,.021],
 [.59,-.079,-.065,-.394,-.768,-.19,.144],
 [.755,-.122,.258,-.225,-1.164,-.287,.248],
 [.908,-.041,.451,-.017,-1.236,-.143,.426],
 [1.068,.093,.583,.268,-1.131,.203,.223],
 [1.18,.126,.701,.459,-.847,.208,.107],
 [1.346,.042,.844,.786,-.494,.04,.037]
 ],t)
 const d=template(point(l,y,z),[tilt*.367,.223-.439*env(t,.301,.709,.817,1.143),roll*.506],
 [tilt,yaw,roll],[.237-.562*env(t,.187,.564,.805,1.18)-.165*ease(t,.903,1.28),yaw*.464,-roll*.125])
 d.hands=sides.map(i=>{
 const side=sign(i),brace=edgeGrip(mark,i)
 if(!i)brace.roll+=.784*ease(t,.427,.734)
 const extension=i?[.339,.129,-.044]:sample([[.728,-.45,-.041,.187],[.941,-.616,.025,.216],[1.071,-.578,.112,.396],[1.293,-.269,.229,.51]],t)
 const end=arm(around(d.pelvis,...extension),i,.282)
 // Keep the trailing hand on the lip while the other reaches over the top.
 if(i){
 const set=palm(point(.259,.04618,.074),i)
 set.press=1
 set.q.premultiply(rotation(0,.318))
 set.roll=-.93
 const lift=blendArm(brace,set,ease(t,.342,.528),i)
 const unload=env(t,.342,.436,.445,.528)
 if(unload>0)lift.p.y+=.061*unload
 brace.p=lift.p;brace.q=lift.q;brace.roll=lift.roll;brace.press=lift.press
 if(unload>0)delete brace.tag
 }
 const time=i?.637:.552,duration=i?.212:.242
 const u=ease(t,time,time+duration)
 const result=blendArm(brace,end,u,i)
 if(t>time&&u<1){
 result.p.y+=.066*env(t,time,time+.075,time+.093,time+duration)
 result.pin=1-ease(t,time+.007,time+duration*.604)
 }
 return result
 })
 if(t>1.18)d.pelvis.z=-(s+hermite(.459,.786,1.776,2.51,clamp((t-1.18)/.166),.166))
 let footpath=[
 [[.4,-.246,-1.202,-.109,1.377],[.536,-.244,-.884,-.127,1.289],[.723,-.234,-.516,-.108,1.001],[.904,-.259,-.237,-.336,-.466],[1.069,-.233,.138,-.186,-.768],[1.199,-.177,.239,.253,-.433],[1.346,-.126,.144,.975,.01]],
 [[.303,.216,-1.332,-.099,1.575],[.481,.252,-.88,-.229,.832],[.635,.459,-.338,-.383,-.39],[.781,.516,.127,-.26,-.129],[.956,.352,.226,.166,-.073],[1.043,.228,.101,.357,-.017]]
 ]
 d.feet=sides.map(i=>{
 let [x,y,z,p]=sample(footpath[i],t)
 const amp=env(t,i?.217:.5,i?.613:.85,i?.903:1.17,i?1.143:1.382)
 let brace=1-ease(t,i?.348:.407,i?.536:.548)
 let sw=foot(point(x,y,z),p,-sign(i)*amp*.412,0,v(sign(i)*(.218+1.591*amp+1.28*brace),.135+.637*amp,-1+.56*amp+.742*brace))
 let plant=planted(point(i?.228:-.126,0,i?.357:.975),i,i?-.437*ease(t,1.242,1.37):0)
 let m=blendFoot(wallFoot(mark.x,h,s,i),sw,ease(t,i?.174:.173,i?.413:.375),i)
 return blendFoot(m,plant,ease(t,i?.977:1.278,i?1.051:1.346),i)
 })
 let result=blend(origin,d,ease(t,0,.128))
 result.feet=result.feet.map((f,i)=>t<(i?.779:1.071)?clear({feet:[f]},null,s).feet[0]:clear({feet:[f]},h).feet[0])
 return result
}
export function drop(a,t){
 const {mark,origin}=a,{x,top:h,start:s}=mark
 let u=clamp(t/.59)
 const y=lerp(origin.pelvis.y,.757,ease(t,0,.373))+.117*ease(t,.393,.59)
 const d=template(pt(x,y,s-.465-.453*ease(u)),[-.133,0,0],[-.221-.376*env(t,.101,.347,.401,.59),0,0],[.072,0,0])
 d.feet=sides.map(i=>planted(pt(x+.147*sign(i),0,s-.741-.136*sign(i)),i))
 d.hands=sides.map(i=>arm(around(d.pelvis,sign(i)*.371,.13+.445*(1-u),.241),i))
 // Unload the palms, clear the ledge with the fingertips, only then fold the wrists.
 const delay=[.02,.053]
 const out=blend(origin,d,ease(t,0,.18),{arms:[ease(t,.02,.293),ease(t,.053,.334)],legs:[ease(t,0,.367),ease(t,0,.324)]})
 out.hands=out.hands.map((w,i)=>{
 const v=t-delay[i]
 if(v<=0||v>.2)return w
 const p=w.p.clone()
 p.z+=.103*env(v,0,.087,.098,.20)
 p.y+=.046*env(v,0,.052,.087,.163)
 return {...w,p}
 })
 return clear(out,0,s)
}
