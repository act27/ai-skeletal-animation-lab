import {cast} from './core/cast.js'
import {controlsFor,replayOf,disengage} from './core/replay.js'
import * as T from 'three'
import {v,PI,lerp,ease,clamp,damp} from './core/math.js'
import {viewport,el,fixedLoop,wireOverlay,capture} from './core/viewport.js'
import {contactShade} from './core/scenery.js'
import {harbor} from './traverse/harbor.js'
import {Traverse,DT,labels} from './traverse/sim.js'
import {station,pt} from './traverse/course.js'
const view=viewport(),{scene,renderer}=view
const harborView=harbor(scene,renderer),r=await cast();scene.add(r.actor)
const sim=new Traverse(r)
const shade=contactShade(scene,r,p=>sim.c.floor(p)),skeleton=wireOverlay(scene,r,0x78ffee)
const pins=Array.from({length:4},()=>{
 const m=new T.Mesh(new T.SphereGeometry(.027,14,8),new T.MeshBasicMaterial({color:0x92ffd9,depthTest:false,depthWrite:false,transparent:true,toneMapped:false}))
 m.renderOrder=88;scene.add(m);return m
})
let debug=false,assist=true,layout='',look=v(),cameraS=0,vel=0,range=0,serial=0,until=0,toast='',loop,replaying=false,record=null,lastPos
const buttons=controlsFor(send)
const text=(id,s)=>el(id).textContent=s
const plan={return:'落回出发台',land:'可直接落地',rescue:'可抓对岸',fall:'够不到对岸'}
function message(s,sec=1.04){toast=s;until=sim.time+sec}
function start(config={}){
 sim.reset({lane:el('lane').value,from:el('from').value,reachAssist:assist,...config})
 const c=sim.c
 const key=JSON.stringify(c.geometry)+c.rope+c.hook
 if(key!==layout){layout=key;harborView.setCourse(c)}
 look.copy(sim.position);lastPos=look.clone();range=5.32;cameraS=sim.s;vel=0;serial=0
 replaying=!!config.schedule
 record=replaying?structuredClone(config):null
 buttons.clear();syncAssist()
 loop?.pause(false);message(replaying?'输入重放':sim.auto?'全程演练　按键可接管':'按住 W 或前进，靠近目标按空格',1.28)
 el('marks').replaceChildren(...[[c.lip,'矮墙'],[c.ledge,'高台'],[c.brink,'起跳'],[c.hookS,'抓绳'],[c.far,'落地']].map(([s,l])=>{
 let span=document.createElement('span'),em=document.createElement('em')
 span.style.left=100*s/c.exit+'%';em.textContent=l;span.append(em);return span
 }))
}
function step(){
 const old=sim.position.clone();sim.step()
 vel=damp(vel,(old.z-sim.position.z)/DT,8,DT)
 let rope=['leap','swing','free','rescue'].includes(sim.id)
 let at=sim.position.clone()
 at.y=Math.max(-1.25,at.y+.046+(rope?.128:0))
 at.z-=clamp(vel*.172,-.216,.695)
 look.x=damp(look.x,at.x,9,DT)
 look.y=damp(look.y,at.y,rope?14:9.3,DT)
 look.z=damp(look.z,at.z,11,DT)
 range=damp(range,rope?6.25:sim.id==='climb'||sim.id==='hang'||sim.id==='reach'?4.87:5.48,6,DT)
 for(let i=serial;i<sim.events.length;i++){
 const e=sim.events[i]
 if(e.type==='接管')message('已接管',.623)
 if(e.type==='接绳'&&e.label==='错过')message('错过握点',1.261)
 if(e.type==='松手')message(plan[e.label],.806)
 if(e.label==='finish')message('抵达信标　'+sim.time.toFixed(2)+' s',6)
 if(e.label==='fail')message('落空　按 R 回到检查点',60)
 }
 serial=sim.events.length
 if(replaying&&sim.next>=sim.schedule.length)replaying=false
 if(sim.assist!==assist)syncAssist()
}
function aim(){
 const c=sim.c,t=sim.time,mode=el('camera').value,focus=look.clone()
 let dir=({追随:1.037,背后:.188,侧面:PI/2,斜前:2.138,全景:1.247})[mode]
 let pitch=({追随:.143,背后:.256,侧面:.054,斜前:.113,全景:.398})[mode],d=range
 if(mode==='侧面')d=5.281
 if(mode==='斜前'){
 // Arc to the exposed side while the wall would hide the performer.
 const side=edge=>ease(-look.z,edge-4.51,edge-1.46)*(1-ease(-look.z,edge+.29,edge+2.48))
 const lift=Math.max(side(c.ledge),side(c.far))
 dir-=.963*lift
 pitch+=.072*lift
 }
 if(mode==='全景'){d=13.75;focus.y+=.413;focus.z-=1.285}
 if(mode==='背后'){d=4.85;focus.x-=.163}
 if(mode==='追随'){
 const swing=ease(sim.s,c.brink-.91,c.hookS+1.13)
 dir+=.476*swing+.069*Math.sin(.86*t)
 pitch+=.048*Math.sin(.95*t)
 }
 view.frame(focus,dir,pitch,d,37)
 harborView.draw(sim)
}
function draw(){
 const c=sim.c,t=sim.time
 aim();shade();skeleton(debug)
 for(let i=0;i<pins.length;i++){
 const p=pins[i],h=sim.contacts[i];p.visible=!!h&&debug
 if(p.visible){p.position.copy(h.p);p.material.color.set(h.actual.distanceTo(h.p)>.011?0xff4432:0x72ffee)}
 }
 view.render()
 const a=sim.state,id=sim.id,mark=sim.focus
 text('mode',r.title+'　/　'+c.name+'　/　'+(replaying?'重放':sim.auto?'演练':'操控'))
 text('cue',sim.name);text('distance',Math.max(0,sim.s).toFixed(1))
 text('time',t.toFixed(2)+' s')
 text('counter',sim.id==='swing'?'摆角 '+(sim.theta*180/PI).toFixed(1)+'°':'速度 '+Math.abs(vel).toFixed(1)+' m/s')
 text('status',sim.contacts.filter(h=>h.type!=='地面').map(h=>(h.i?'右':'左')+({绳索:'手握绳',墙顶:'手撑墙',墙面:'脚蹬墙'})[h.type]).join(' · '))
 let note='按住 W 前进',action='交互',target=''
 if(id==='run'){
 if(mark){
 note=mark.valid?(mark.type==='vault'?'靠近后撑越':mark.type==='climb'?'靠近后抓沿':'跃向绳索'):mark.type==='rope'?(c.hook<sim.x?'向左对齐绳索':'向右对齐绳索'):mark.type==='vault'?'靠内撑越，向外绕行':'前方不可翻越'
 target=mark.label+'　'+mark.distance.toFixed(2)+' m'
 action=mark.type==='rope'?'起跳':mark.type==='climb'?'抓沿':'撑越'
 }else{note=sim.level===c.landing?'冲向终点':'前方畅通';action='预备'}
 if(sim.pending>=t&&mark?.valid)note=a.gather?'调整起跳步':'已准备交互'
 if(a.plan){
 note='等绳回摆  '+(Math.max(0,a.plan.at-sim.tick)/120).toFixed(1)+' s'
 action='瞄准';target='按 S 可撤回'
 }
 }else if(id==='hang'){note='W 或空格攀上　S 松开';action='攀上'}
 else if(id==='leap'){note=a.grip?'已瞄准握点':'按 E 抓绳';action='抓绳'}
 else if(id==='swing'){
 note=plan[sim.preview?.type]||'握紧绳索'
 target='W / S 发力　空格松手';action='松手'
 }else if(id==='fail'){note='回到检查点重试';action='重试'}
 else if(id==='finish'){note=(sim.time-sim.age).toFixed(2)+' 秒完成';action='再来'}
 else if(id==='free'){note=plan[a.forecast.type];action='落地'}
 else note=({rescue:'抓边补救',landing:'屈膝缓冲',drop:'卸力',reach:'双手抓沿',climb:'抬膝越过边缘',vault:a.mark?.x<-.631?'右手支撑':'左手支撑'})[id]||''
 text('phase',note);text('verb',action);text('target',target)
 text('toast',t<until?toast:'')
 text('hint',id==='swing'?'摆向对岸时松手　W 或 S 可加力':'WASD 接管　拖动环视　滚轮缩放')
 el('progress').style.width=clamp(sim.s/c.exit)*100+'%'
 el('debug').hidden=!debug
 if(debug)text('debug',[
 '模拟 120 Hz　画面 '+(loop?.fps||0).toFixed(0)+' fps',
 '第 '+sim.tick+' 帧　动作 '+sim.age.toFixed(3)+' s',
 '踝误差 '+sim.pose.legs.map(l=>(l.miss*100).toFixed(2)).join(' / ')+' cm',
 '手误差 '+sim.pose.arms.map(l=>(l.miss*100).toFixed(2)).join(' / ')+' cm',
 '当前抓点 '+sim.contacts.filter(p=>p.type!=='地面').map(p=>p.type).join(' / '),
 '路线 高台 '+c.high+' m　缺口 '+c.gap+' m',
 ...sim.events.slice(-4).map(e=>e.tick+' '+e.type+' '+(labels[e.label]||plan[e.label]||e.label))
 ].join('\n'))
 for(let b of document.querySelectorAll('[data-hold]'))b.classList.toggle('pressed',sim.keys.has(b.dataset.hold))
}
function syncAssist(){
 assist=sim.assist;el('assist').textContent=assist?'自动抓绳':'手动抓绳'
}
function send(id,take=true){
 if(record){disengage(sim);sim.next=0;replaying=false;record=null}
 if(loop.paused)loop.pause(false)
 if(id==='act'&&sim.id==='fail'){retry();return}
 if(id==='act'&&sim.id==='finish'){start({auto:false});return}
 sim.input(id,take)
}
function retry(){start({from:sim.checkpoint,auto:false})}
function replay(){
 start(record??replayOf(sim))
}
el('demo').onclick=()=>start()
el('reset').onclick=()=>{view.reset();start({auto:false})}
el('retry').onclick=retry;el('replay').onclick=replay
el('lane').onchange=()=>start();el('from').onchange=()=>start({auto:false})
el('assist').onclick=()=>{send(assist?'assistOff':'assistOn',false);syncAssist()}
el('guide').onclick=()=>{debug=!debug;el('guide').classList.toggle('pressed',debug)}
el('act').onclick=()=>send('act');el('grip').onclick=()=>send('grip')
for(let b of document.querySelectorAll('[data-hold]')){
 const k=b.dataset.hold
 b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);buttons.press(e.pointerId,k)})
 b.addEventListener('lostpointercapture',e=>{if(sim.keys.has(k))send('-'+k)})
}
const map={KeyW:'W',KeyS:'S',KeyA:'A',KeyD:'D',ArrowUp:'W',ArrowDown:'S',ArrowLeft:'A',ArrowRight:'D'}
addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input'))return
 if(e.target.matches('select')&&(e.code==='Space'||e.code.startsWith('Arrow')))return
 if(e.code==='Space'||map[e.code])e.preventDefault()
 if(e.repeat)return
 if(map[e.code])buttons.press(e.code,map[e.code])
 if(e.code==='Space')send('act')
 if(e.code==='KeyE')send('grip')
 if(e.code==='KeyR')retry()
 if(e.code==='KeyX')el('reset').click()
 if(e.code==='KeyF')el('demo').click()
})
addEventListener('keyup',e=>buttons.release(e.code))
start()
loop=fixedLoop({step,draw},DT)
draw();el('loading').hidden=true
window.traverse={sim,view,step,draw,aim,start,send,loop,seek(n,config={}){start(config);for(let i=0;i<n;i++)step();draw()},setDebug(v){debug=v}}
