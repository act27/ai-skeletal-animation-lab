import {fingers,distributeTwist} from './core/fingers.js'
import {consolidate,bridgeSlow} from './plants.js'
import * as T from 'three'
import {pose,smooth,V,pump} from './motion.js'
const {min,max,sin,cos,PI,hypot,atan2,acos}=Math, TAU=2*PI
const lerp=(a,b,t)=>a+(b-a)*t
export const presets={
 '连段':'冲刺0.72，急停0.46，出拳0.24，格挡0.35，左拳0.51，冲刺',
 '接步':'慢走0.74，跑步0.64，冲刺0.68，急停',
 '急停':'冲刺0.72，急停',
 '中断':'冲刺0.61，急停0.18，冲刺0.69，急停0.43，出拳0.11，格挡'
}
const aliases={'走':'慢走','步行':'慢走','跑':'跑步','普通跑':'跑步','冲':'冲刺','全速冲刺':'冲刺','刹车':'急停','停':'急停','右拳':'出拳','直拳':'出拳','防守':'格挡'}
export function parse(text){
 let at=0,actions=[]
 for(let token of text.split(/[，,。→、\s]+/).filter(Boolean)){
 let m=token.match(/^(?:然后|再|接)?([\u4e00-\u9fa5]+?)(\d*\.?\d+)?秒?$/)
 if(!m)throw Error('无法读懂「'+token+'」')
 const name=aliases[m[1]]||m[1],duration=m[2]?+m[2]:.6
 if(!['慢走','跑步','冲刺','急停','格挡','出拳','左拳'].includes(name)||duration<.06||duration>15)throw Error('未支持的动作或时长「'+token+'」')
 actions.push({name,at});at+=duration
 }
 if(!actions.length||at>30)throw Error('请编排 0.06 到 30 秒的动作')
 return actions
}
const moves=['慢走','跑步','冲刺']
export function plan(r,actions,duration=3,offset=0){
 const {human:H,light:L,s,a,b}=r,len=a+b
 const presets=H?[[1.33,1.82,.09,.54],[4.2,3.1,.31,.275],[8.9,4.55,.59,.185],[0,2.6,.1,.61]]:
 [[1.5,1.86,.13,.59],[7.2,L?3.93:3.71,.57,.27],[12.5,L?5.68:5.19,1,.19],[0,2.6,.12,.61]]
 function sample(t,instant=false){
 let w=[0,0,0,0],act,guard=0,brake=0
 for(let [i,e] of actions.entries()){
 if(e.at>t&&i>0)break
 act=e
 const age=t-e.at,idx=moves.indexOf(e.name),blend=i===0||instant?1:smooth(age/(idx<0?.38:.41))
 w=w.map((v,k)=>lerp(v,k===(idx<0?3:idx)?1:0,blend))
 guard=lerp(guard,/拳|格挡/.test(e.name)?1:0,instant?1:smooth(age/.18))
 if(e.name==='急停')brake+=smooth(age/.2)*(1-smooth((age-.2)/.34))
 }
 const [v,steps,lean,duty]=presets[0].map((_,j)=>w.reduce((v,p,k)=>v+p*presets[k][j],0))
 return {w,act,v,steps,lean,duty,guard,brake}
 }
 const hz=120,start=-hz*2,end=Math.ceil((duration+2)*hz)
 const states=[]
 for(let i=start;i<=end;i++){
 const t=i/hz,st=sample(t),last=states.at(-1)
 st.t=t;st.phase=last?last.phase+(st.steps+last.steps)/(4*hz):0
 st.distance=last?last.distance+(st.v+last.v)/(2*hz):0
 states.push(st)
 }
 const p0=states[-start].phase-offset,d0=states[-start].distance
 for(let state of states){state.phase-=p0;state.distance-=d0}
 function at(t){return states[Math.max(0,Math.min(states.length-1,Math.round(t*hz)-start))]}
 const legs=[[],[]]
 for(let side=0;side<2;side++){
 let prev
 for(let st of states){
 let n=Math.floor(st.phase+side*.5)
 if(n===prev)continue
 prev=n
 const maxDist=(H?.78:.786)*len*s
 let last=st
 for(let j=Math.round(st.t*hz)+1;j<=end;j++){
 let v=states[j-start]
 if(v.phase-st.phase>st.duty||v.distance-st.distance>maxDist)break
 last=v
 }
 let travel=(last.distance-st.distance),still=1-smooth(travel/(.55*len*s))
 const anchor=st.distance+travel*.45+(side?-1:1)*still*len*s*.16
 legs[side].push({on:st.t,off:last.t,anchor})
 }
 }
 const stops=consolidate(legs,states,s*len,at)
 bridgeSlow(legs,s*len,at)
 return {r,actions,duration,legs,at,sample,stops}
}
function foot(plan,side,st){
 const {r,legs}=plan,{s,a,b,human:H}=r,len=a+b
 const {t,distance}=st
 const i=legs[side].findLastIndex(k=>t>=k.on)
 const left=legs[side][i],right=legs[side][i+1]
 let x=(left.anchor-distance)/s
 if(t<=left.off||!right||Math.abs(right.anchor-left.anchor)<.00001)return {x,y:0,pitch:0,contact:true}
 let q=(t-left.off)/(right.on-left.off)
 // Hermite ends start with exactly the opposite velocity to root motion.
 let step=(right.anchor-left.anchor)/s, lift=smooth(Math.abs(step)/(.77*len))
 let sprint=smooth((Math.abs(step)/len-1.28)/2.7)
 let amp=lerp(.12,H?.61:.54,sprint)*lift*len
 let y=amp*(q<.365?smooth(q/.365):1-smooth((q-.365)/.635))
 let raw=x+step*smooth(q)
 // Limit rear extension during the swing. Ground anchors are left intact.
 let limit=len*.436,extra=len*.079
 if(Math.abs(raw)>limit)raw=Math.sign(raw)*(limit+extra*Math.tanh((Math.abs(raw)-limit)/extra))
 let pitch=lift*(-lerp(.22,1.07,sprint)*smooth(q/.28)*(1-smooth((q-.28)/.5))+.085*sin(PI*smooth((q-.7)/.3)))
 return {x:raw,y,pitch,contact:false}
}
export function baseLeg(r,i,yaw,x,y,foot,dx=0){
 const side=i?'R':'L',{root,j,a,b,h,s}=r,hip=j('hip.'+side)
 const z=-x+sin(yaw)*hip.position.x-root.position.z/s
 dx+=hip.position.x*(1-cos(yaw))-root.position.x/s
 let down=root.position.y/s+hip.position.y-h-y
 let length=hypot(dx,down,z)
 let k=acos(T.MathUtils.clamp((length**2-a*a-b*b)/(2*a*b),-.9999,.9999))
 const cap=r.human?2.23:r.light?1.89:1.77
 if(k>cap)k=cap+.13*Math.tanh((k-cap)/.13)
 let pitch=atan2(-z,hypot(down,dx))+atan2(b*sin(k),a+b*cos(k))
 let leg=new T.Quaternion().setFromEuler(new T.Euler(pitch,0,atan2(dx,down),'ZXY'))
 hip.quaternion.copy(root.quaternion).invert().multiply(leg)
 const knee=j('knee.'+side);knee.rotation.set(-k,0,0)
 j('ankle.'+side).quaternion.copy(leg).multiply(knee.quaternion).invert().multiply(Q(foot))
 return max(0,length-a-b)
}
export function Q(x,y=0,z=0){return new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))}
export function sequence(plan,t,cut=false){
 const {r,actions}=plan,{root,j,s,h,human:H,a,b}=r,len=a+b
 let st=plan.at(t)
 if(cut)st={...st,...plan.sample(t,true)}
 let {w:[walk,run,dash,still],guard,brake,phase,lean,distance,steps,act}=st
 let angle=TAU*phase,c=cos(angle)
 let active=1-still
 const breath=.006*sin(TAU*t*.65)*still
 if(!cut)for(const e of actions){
 if(/拳|格挡/.test(e.name))guard=max(guard,still*smooth((t-e.at+.305)/.305)*(1-smooth((t-e.at-.18)/.12)))
 }
 let pull=0,attack=0,twist=0,push=[0,0]
 for(let [idx,e] of actions.entries()){
 if(!e.name.endsWith('拳')||t<e.at)continue
 const age=t-e.at,next=actions[idx+1]?.at-e.at
 // Cancellation before commit is allowed. After commit finish the extension.
 const weight=cut?+(act===e):1-smooth((age-(next>=.135?max(.245,next):next||1))/.166)
 const load=smooth(age/.104)*(1-smooth((age-.104)/.115))*weight
 const punch=smooth((age-.108)/.127)*(1-smooth((age-.235)/.209))*weight
 let side=e.name==='左拳'?0:1
 push[side]+=punch
 attack+=punch;pull+=load;twist+=(side?1:-1)*(.64*punch-.32*load)
 }
 // Start with all the secondary joints set, even when scrubbing backwards.
 pose(r,0,'冲刺',6)
 const yaw=(walk*.08+run*.14+dash*(H?.135:.28))*c+twist*.55-guard*.12
 root.rotation.set(0,yaw,0)
 let hipH=len*(.8+.103*still-.046*guard+breath-.072*brake-.046*pull+.016*attack)+.025*(1-cos(2*angle-1.3))*active
 const x=.024*sin(angle)*walk+.028*twist,z=(.056*pull-.085*attack)*(.26+.74*still)
 const feet=[foot(plan,0,st),foot(plan,1,st)]
 // Smoothly spend pelvis height before a knee reaches full extension.
 // This constraint is applied to the body once, never by slipping a planted foot.
 for(let i=0;i<2;i++){
 let offset=j(i?'hip.R':'hip.L').position.x,f=feet[i]
 let dz=-f.x+sin(yaw)*offset-z,dx=offset*(1-cos(yaw))-x
 let ceiling=f.y+Math.sqrt(Math.max(.001,(len*.986)**2-dx*dx-dz*dz))
 let radius=.041*len
 hipH=Math.min(hipH,ceiling)-Math.max(0,radius-Math.abs(hipH-ceiling))**2/(4*radius)
 }
 root.position.set(s*x,s*(h+hipH-j('hip.L').position.y),s*z)
 const chest=Q(-lean-breath-.022*cos(2*angle)*active+.16*brake-.13*guard-.135*attack,twist-.18*guard-.023*c*active,-.076*twist).multiply(Q(0,-.115*sin(angle)*active))
 j('spine').quaternion.copy(root.quaternion).invert().multiply(chest)
 const look=Q(-.08,twist*.13)
 if(H){
 const neck=chest.clone().slerp(look,.5)
 j('neck').quaternion.copy(chest).invert().multiply(neck)
 j('head').quaternion.copy(neck).invert().multiply(look)
 }else j('head').quaternion.copy(chest).invert().multiply(look)
 const support=[]
 let reach=0
 for(let i=0;i<2;i++){
 const side=i?'R':'L',sg=i?1:-1,g=n=>j(n+'.'+side)
 let f=feet[i]
 if(f.contact)support.push(side)
 reach=max(reach,baseLeg(r,i,yaw,f.x,f.y,f.pitch))
 const p=min(1,push[i]),limbPhase=phase+i*.5
 const swing=sg*.38*walk*cos(angle)+pump(limbPhase,false,r.light,H)*run+pump(limbPhase,true,r.light,H)*dash-.12*still
 const shoulder=lerp(lerp(swing,.54-.21*pull,guard),1.55,p)
 const elbow=lerp(lerp(.41*walk+1.2*run+1.28*dash+.31*still+.22*swing,1.99,guard),.12,p)
 const q=Q(shoulder,lerp(-.1*sg*guard,.18*sg,p),sg*(.18+.112*dash+.06*guard)*(1-.63*p))
 g('shoulder').quaternion.copy(chest).invert().multiply(q)
 g('elbow').rotation.set(elbow,0,0)
 g('hand').rotation.set(-.12+.085*sg*sin(angle-.22)*active+.1*p,0,0)
 if(H){
 g('clavicle').rotation.set(0,sg*(.1*shoulder+.12*p),0)
 g('shoulder').quaternion.premultiply(g('clavicle').quaternion.clone().invert())
 g('toe').rotation.x=0
 if(r.hasRoll)distributeTwist(g)
 if(r.articulated)fingers(g,sg,min(1,.33+.24*(run+dash)+.429*guard+.794*p))
 }else g('pauldron').rotation.x=.51*(shoulder+lean)
 }
 root.updateMatrixWorld(true)
 return {phase:phase%1,steps,distance,support,reach,jet:0,u:0,stop:still,act:act.name,attack,guard}
}
