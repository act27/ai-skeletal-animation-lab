import {v,rotation,PI,clamp,lerp,sample,smooth,ease,env} from '../core/math.js'
import {footTarget} from '../core/body.js'
const {sin,cos}=Math
const light={active:.07,freeze:.032,radius:.092,range:1.1}
export const moves={
 jab:{...light,title:'探拳',duration:.44,commit:.068,hit:.145,exit:.223,damage:12,limb:'L',kind:'light'},
 cross:{...light,title:'后手直击',duration:.51,commit:.113,hit:.206,exit:.289,damage:18,limb:'R',kind:'light',freeze:.048},
 hook:{...light,title:'旋身摆拳',duration:.71,commit:.142,hit:.284,exit:.437,damage:29,limb:'L',kind:'light',freeze:.068},
 kick:{title:'横扫',duration:.91,commit:.194,hit:.382,active:.114,exit:.594,damage:35,limb:'foot',radius:.119,freeze:.074,kind:'heavy'},
 rise:{title:'升空膝击',duration:1.04,commit:.158,hit:.368,active:.168,exit:.846,damage:37,limb:'knee',radius:.154,freeze:.068,kind:'skill'},
 burst:{title:'震地波',duration:1.35,commit:.341,hit:.59,active:.37,exit:.872,damage:43,limb:'wave',freeze:.061,kind:'skill'},
 flash:{title:'穿风掌',duration:.81,commit:.167,hit:.324,active:.105,exit:.474,damage:31,limb:'R',radius:.125,freeze:.075,kind:'skill'},
 slip:{title:'侧闪',duration:.585,commit:.032,hit:.166,active:0,exit:.28,damage:0,kind:'dodge'},
 block:{title:'架势',duration:.48,commit:0,hit:.12,exit:.09,active:0,kind:'guard'},
 recoil:{title:'受击',duration:.455,commit:0,hit:.065,exit:.276,active:0,kind:'reaction'}
}
export const controls={KeyJ:'light',KeyK:'kick',KeyL:'flash',KeyU:'rise',KeyI:'burst',Space:'slip',ShiftLeft:'block',ShiftRight:'block'}
// Read the command stream in simulation time. It is also used by the replay tests.
export const routines={
 '三段压制':[[.27,'light'],[.48,'light'],[.79,'light'],[1.54,'kick'],[2.63,'flash'],[3.62,'burst']],
 '截断反击':[[.3,'kick'],[.424,'slip'],[.665,'flash'],[1.12,'light'],[1.43,'light'],[1.86,'rise'],[2.95,'block'],[3.375,'kick']],
 '腾跃震地':[[.22,'light'],[.45,'light'],[.78,'rise'],[1.72,'flash'],[2.28,'burst'],[3.69,'kick']]
}
export const stand=[[-.137,0,-.19],[.166,0,.208]]
// The record is deliberately flat so transition offsets can carry per-channel velocities.
// All hand targets are knuckles. Flying foot targets are ankle centres.
export const fields=['x','y','z','hx','hy','hz','cx','cy','cz','nx','ny','nz',
 'lx','ly','lz','rx','ry','rz','lp','rp','la','ra','lroll','rroll','lk','rk','lh','rh',
 'footX','footY','footZ','footPitch','footYaw','footRoll','kneeX','kneeY','kneeZ','lift','air',
 'rearX','rearY','rearZ','rearPitch','rearLift','elbowL','elbowR','shoulderL','shoulderR','open','kneeLift']
export function neutral(clock,phase=0){
 const a=clock*3.2+phase,b=clock*5.56+phase
 return {x:-.013+.013*sin(a),y:.881+.009*sin(b)+.008*cos(a),z:-.025+.013*sin(a+.45),
 hx:-.02,hy:-.209+.027*sin(a),hz:.004, cx:-.193+.022*cos(a),cy:-.362+.035*sin(b-.18),cz:.041+.01*cos(a),
 nx:-.076+.019*sin(b-.4),ny:.022*sin(a-.18),nz:0,
 lx:-.156+.015*sin(a),ly:1.467+.019*sin(b-.55),lz:-.481+.025*cos(a-.45),
 rx:.132,ry:1.443+.013*cos(a+.3),rz:-.361+.017*sin(a-.55),
 lp:0,rp:-.044,la:.036,ra:-.43,lroll:0,rroll:0,lk:-.15,rk:.46,lh:0,rh:0,
 footX:.166,footY:.096,footZ:.208,footPitch:0,footYaw:0,footRoll:0,kneeX:.41,kneeY:0,kneeZ:-1,lift:0,air:0,
 rearX:-.137,rearY:.096,rearZ:-.19,rearPitch:0,rearLift:0,elbowL:.52,elbowR:.55,shoulderL:0,shoulderR:0,open:0,kneeLift:0}
}
function target(d,k,p,t){for(let i=0;i<3;i++){const f=k+'xyz'[i];d[f]=lerp(d[f],p[i],t)}}
function add(d,fields,values,amp){fields.forEach((k,i)=>d[k]+=values[i]*amp)}
const trunk=['x','y','z','hy','cx','cy','cz']
const both=(d,p,q,t)=>{target(d,'l',p,t);target(d,'r',q,t)}
function strike(d,id,t){
 const {hit:h,duration:end}=moves[id],jab=id==='jab',hook=id==='hook'
 const sign=id==='cross'?1:-1,active=sign===1?'r':'l',rear=sign===1?'l':'r'
 const wind=env(t,0,h*.4,h*.4,h*.9)
 const hip=env(t,.006,h*.74,h+.015,end*.78)
 const turn=env(t,h*.18,h*.89,h+.026,end*.902)
 const hit=env(t,h*.34,h,h+.012,end*.827)
 const exhale=env(t,h*.67,h+.015,h+.074,end)
 const strength=jab?.72:hook?1.09:1
 d.y-=wind*(jab?.026:.078);d.z+=wind*(jab?.015:.056)
 d.x+=sign*.042*wind
 d.hy+=sign*(-.18*wind+(sign===1?.635:.235)*hip)
 d.cy+=sign*(-.28*wind+(sign===1?.95:hook?.67:.354)*turn)
 d.cx+=.084*wind-(.15*turn+.034*exhale)*strength
 d.cz+=sign*(.104*wind-.112*turn)
 d.z-=.115*hip*strength
 d.x-=sign*(hook?.119:.056)*hip
 d.y+=exhale*.022
 d.ny-=sign*.061*turn
 d.nx-=.027*turn
 d.rp-=hip*(sign===1?.57:.215);d.ra+=hip*(sign===1?.42:.13)
 d.la+=sign*.13*hip
 if(hook){
 const [x,y,z]=sample([[0,d.lx,d.ly,d.lz],[h*.38,-.436,1.27,-.244],[h*.59,-.544,1.36,-.496],[h*.82,-.322,1.46,-.845],[h,.041,1.458,-.959],[h+.066,.327,1.385,-.748],[.51,.089,1.254,-.516],[end,d.lx,d.ly,d.lz]],t)
 Object.assign(d,{lx:x,ly:y,lz:z,elbowL:.56+hit*1.65})
 }else{
 target(d,active,[sign*.236,1.332,jab?-.361:-.276],wind)
 target(d,active,[sign*.025,jab?1.468:1.407,jab?-1.01:-1.067],hit)
 }
 target(d,rear,[-sign*.14,1.487,-.356],.9*turn)
 d[sign>0?'shoulderR':'shoulderL']+=sign*.24*turn
}
function sweep(d,t){
 const wind=env(t,0,.154,.16,.335),turn=env(t,.085,.34,.443,.792)
 const impact=env(t,.217,.382,.409,.661),recoil=env(t,.398,.57,.588,.864)
 add(d,trunk,[-.112,-.068,.052,-.38,.043,-.27,.15],wind)
 add(d,trunk,[-.118,.015,-.132,1.18,.193,.545,.372],turn)
 d.y+=.027*impact-.108*recoil
 d.cz-=.15*recoil;d.cy-=.39*impact
 d.ny+=.055*turn;d.nz=.096*turn;d.nx-=.099*turn
 d.la=-.16+1.19*turn;d.lp=-.18*impact
 both(d,[-.188,1.537,-.353],[.378,1.18,-.178],wind)
 both(d,[-.372,1.368,-.449],[.347,1.131,.275],turn)
 d.rx+=.176*env(t,.422,.594,.687,.796);d.ry-=.103*env(t,.469,.599,.671,.82)
 d.lift=env(t,.071,.177,.626,.763)
 const [x,y,z,p,yaw,roll,kx,ky,kz]=sample([
 [0,.166,.096,.208,-.04,-.43,0,.45,0,-1],
 [.116,.206,.154,.176,-.33,-.27,0,.57,0,-1],
 [.208,.359,.53,.012,-.76,-.09,-.06,1.18,.66,-.63],
 [.285,.512,.936,-.303,-.96,.27,-.663,.75,1,-.56],
 [.382,-.026,1.302,-.963,-1.18,.4,-.838,.15,1,-.58],
 [.458,-.376,1.138,-.737,-1.035,.84,-.665,-.135,1,-.65],
 [.57,.103,.647,-.405,-.795,.336,-.17,.688,.42,-1],
 [.706,.181,.182,.108,-.186,-.122,0,.42,0,-1],
 [.772,.166,.096,.208,0,-.43,0,.46,0,-1]
 ],t)
 Object.assign(d,{footX:x,footY:y,footZ:z,footPitch:p,footYaw:yaw,footRoll:roll,kneeX:kx,kneeY:ky,kneeZ:kz})
}
function rising(d,t){
 const coil=env(t,0,.132,.135,.248),launch=env(t,.127,.324,.442,.741),land=env(t,.653,.804,.83,1.04)
 const lift=clamp((t-.206)/.548)
 d.air=4*.369*lift*(1-lift)
 add(d,trunk,[-.067,-.164,.077,-.238,-.322,-.196,.024],coil)
 add(d,trunk,[-.042,.059,-.211,.745,.242,.674,.245],launch)
 add(d,trunk,[-.036,-.186,-.111,.127,-.376,.221,-.085],land)
 d.y+=d.air
 d.rp-=.62*coil;d.lp-=.38*coil
 d.lift=env(t,.105,.207,.697,.805)
 d.rearLift=env(t,.153,.221,.692,.754)
 d.kneeLift=launch
 let [x,y,z,p,kx,kz]=sample([[0,.166,.096,.208,0,.4,-1],[.125,.211,.239,.245,-.68,.56,-1],[.251,.164,.556,-.128,-1.12,.21,-1],[.376,.045,1.046,-.442,-1.28,.17,-1],[.516,.121,.977,-.401,-1.19,.21,-1],[.675,.157,.496,-.071,-.835,.32,-1],[.792,.17,.098,.181,-.08,.43,-1]],t)
 Object.assign(d,{footX:x,footY:y,footZ:z,footPitch:p,kneeX:kx,kneeZ:kz,kneeY:launch*1.05})
 const [rx,ry,rz,rp]=sample([[.153,-.137,.096,-.19,0],[.21,-.146,.16,-.138,-.48],[.379,-.211,.637,.281,-1.08],[.52,-.235,.711,.198,-.938],[.674,-.158,.282,-.148,-.434],[.754,-.137,.096,-.19,0]],t)
 Object.assign(d,{rearX:rx,rearY:ry,rearZ:rz,rearPitch:rp})
 both(d,[-.457,.95,-.281],[.488,.976,-.099],coil)
 both(d,[-.165,1.696,-.534],[.29,1.112,.092],launch)
 both(d,[-.281,1.033,-.594],[.304,.874,-.517],land)
 d.lx-=.173*env(t,.107,.18,.21,.287)
 d.rx+=.192*env(t,.149,.208,.251,.32)+.197*env(t,.5,.59,.68,.785)
 d.ly+=d.air;d.ry+=d.air
 d.nx-=.18*launch
}
function wave(d,t){
 let wind=env(t,0,.306,.314,.545),drive=env(t,.337,.548,.607,.924),soak=env(t,.47,.593,.633,1.14),recovery=env(t,.718,.951,1.008,1.342)
 add(d,trunk,[.065,.065,.028,-.194,.283,-.328,-.044],wind)
 add(d,trunk,[-.033,-.349,-.065,.42,-.935,.946,-.312],drive)
 add(d,trunk,[.023,-.118,-.025,.05,-.203,.065,-.077],soak)
 d.nx-=.58*drive+.145*soak
 d.rp-=.5*drive
 const [x,y,z]=sample([[0,d.rx,d.ry,d.rz],[.147,.41,1.72,.253],[.321,.237,2.015,.105],[.41,.236,1.442,-.56],[.501,.191,.674,-.731],[.592,.122,.0085,-.526],[.645,.122,.0085,-.526],[.725,.161,.189,-.543],[.86,.25,.68,-.345],[1.014,.35,.929,-.26],[1.35,d.rx,d.ry,d.rz]],t)
 Object.assign(d,{rx:x,ry:y,rz:z})
 target(d,'l',[-.273,1.589,-.587],wind)
 target(d,'l',[-.673,.851,.08],drive)
 target(d,'l',[-.321,.964,-.495],recovery)
 d.open=.025*soak
}
function dash(d,t){
 const coil=env(t,0,.132,.152,.312),thrust=env(t,.133,.314,.371,.654),follow=env(t,.32,.427,.44,.793)
 add(d,trunk,[.075,-.139,.122,-.454,-.172,-.487,.094],coil)
 add(d,trunk,[-.073,-.055,-.229,.873,-.344,1.117,-.205],thrust)
 d.x-=follow*.044;d.y-=follow*.058
 d.rp-=.73*thrust
 d.nx-=.11*thrust
 d.ra+=.53*thrust
 both(d,[-.297,1.425,-.603],[.437,.969,.145],coil)
 both(d,[-.311,1.108,.282],[.002,1.174,-1.249],thrust)
 d.open=thrust
 d.shoulderR=.26*thrust
 d.lx-=.21*env(t,.142,.204,.232,.318)+.285*env(t,.364,.5,.551,.703);d.ly-=.129*env(t,.4,.517,.535,.706)
}
function evade(d,t,dir){
 const a=env(t,0,.171,.208,.573),load=env(t,0,.084,.096,.213)
 add(d,trunk,[dir*.128,-.196,.019,-dir*.356,-.39,-dir*.694,-dir*.263],a)
 d.x-=dir*.069*load;d.y-=.047*load
 d.nx-=.155*a
 both(d,[-.124+dir*.139,1.16,-.54],[.154+dir*.128,1.173,-.454],a)
}
export function evaluate(clock,action,opts={}){
 let d=neutral(clock,opts.phase)
 let age=action?Math.max(0,clock-action.at):0
 let move=moves[action?.id],id=action?.id
 if(move){
 switch(id){
 case 'jab':case 'cross':case 'hook':strike(d,id,age);break
 case 'kick':sweep(d,age);break
 case 'rise':rising(d,age);break
 case 'burst':wave(d,age);break
 case 'flash':dash(d,age);break
 case 'slip':evade(d,age,action.dir||1);break
 case 'block':{
 let a=env(age,0,.086,.286,move.duration)
 add(d,trunk,[-.014,-.068,.054,-.16,-.176,-.088,.031],a)
 both(d,[-.063,1.474,-.414],[.074,1.452,-.462],a);break}
 case 'recoil':{
 let a=env(age,0,.11,.119,.449)
 d.z+=.116*a;d.cy+=.52*a;d.cx+=.218*a;d.nx+=.359*a;d.ny+=.28*a
 d.ly-=.176*a;d.ry-=.145*a;d.lz+=.234*a;d.rz+=.29*a;break}
 }
 }
 let walk=opts.walk||0
 d.y-=.042*walk;d.cx-=.121*walk
 d.z-=.025*walk
 return d
}
// Match outgoing pose and velocity in target space, then constrain the limbs once.
export function startOffset(old,previous,target,dt,window){
 if(!old)return null
 const offsets={}
 for(let key of fields){
 let speed=previous?(old[key]-previous[key])/dt:0
 let value=old[key]-target[key]
 // Bound velocity carry when it would send an endpoint far past a reversal.
 const allowed=.055+Math.min(1,Math.abs(value))*.42
 offsets[key]=[value,clamp(speed*window,-allowed*5,allowed*5)]
 }
 return {window,offsets}
}
export function applyOffset(d,offset,t){
 if(!offset||t>=offset.window)return d
 let u=clamp(t/offset.window)
 for(let field of fields){
 let [a,b]=offset.offsets[field]
 d[field]+=a*(1-smooth(u))+b*u*(1-u)**2
 }
 return d
}
export function toBody(d,feet){
 let goals=feet.map((ground,i)=>{
 const k=i?'r':'l',p=Math.min(0,d[k+'p']),yaw=d[k+'a'],weight=clamp(i?d.lift:d.rearLift)
 const f=footTarget(ground,{pitch:p,yaw,roll:d[k+'roll']})
 f.pole=v(d[k+'k'],.01,-1)
 f.fixed=weight<.001;f.support=1-ease(weight,.13,.79)
 if(weight>0){
 f.p.lerp(i?v(d.footX,d.footY,d.footZ):v(d.rearX,d.rearY,d.rearZ),weight)
 f.q.slerp(i?rotation(d.footPitch,d.footYaw,d.footRoll):rotation(d.rearPitch),weight)
 f.pole.lerp(i?v(d.kneeX,d.kneeY,d.kneeZ):v(-.34,0,-1),weight)
 f.toe*=1-weight
 // Clear the front edge as ankle pitch takes over from the toe joint.
 const tip=v(0,-.038,-.08).applyQuaternion(rotation(f.toe)).add(v(0,-.058,-.123)).applyQuaternion(f.q)
 const heel=v(0,-.096,.067).applyQuaternion(f.q)
 f.p.y=Math.max(f.p.y,-tip.y,-heel.y)
 }
 return f
 })
 return {pelvis:v(d.x,d.y,d.z),hip:[d.hx,d.hy,d.hz],chest:[d.cx,d.cy,d.cz],look:[d.nx,d.ny,d.nz],
 feet:goals,hands:[
 {p:v(d.lx,d.ly,d.lz),route:true,elbow:d.elbowL,clav:[0,d.shoulderL,.025],curl:1-.74*d.open},
 {p:v(d.rx,d.ry,d.rz),route:true,elbow:d.elbowR,clav:[0,d.shoulderR,-.025],curl:1-.87*d.open}
 ]}
}
