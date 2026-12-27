import {cast} from './core/cast.js'
import {controlsFor,replayOf,disengage} from './core/replay.js'
import * as T from 'three'
import {v,clamp,lerp,rotate,angleDelta,damp,PI,env} from './core/math.js'
import {el,viewport,wireOverlay,fixedLoop,capture} from './core/viewport.js'
import {tint} from './core/body.js'
import {contactShade} from './core/scenery.js'
import {dojo} from './arena/dojo.js'
import {Arena,DT} from './arena/sim.js'
import {controls,moves,routines} from './arena/moves.js'
import {effects} from './arena/effects.js'
const view=viewport(),{scene,camera,renderer}=view
const background=dojo(scene,renderer)
const rigs=await Promise.all([cast(),cast(1)])
el('nameplate').textContent=rigs[0].title+'　/　01'
tint(rigs[1],{carbon:0x17232a,woven:0x344850,race:0x298b95,shell:0xa7cbc6,glass:0x132535,mint:0x9bfaea,trim:0x202d32})
const shades=[],overlays=[]
for(let [i,r] of rigs.entries()){
 scene.add(r.actor)
 shades.push(contactShade(scene,r))
 overlays.push(wireOverlay(scene,r,i?0x61f5de:0xffcb72))
}
const sim=new Arena(rigs),[player,target]=sim.fighters,fx=effects(scene,sim)
let debug=false,visuals=true,yaw=0,center=v(0,.845,0),dist=4.72,serial=0,toast='',until=0,loop,bot=false,recording=null,replayEnd=0
const buttons=controlsFor(send)
const label=id=>moves[id]?.title||({light:'连拳'})[id]||id
function say(msg,duration=1.42){toast=msg;until=sim.elapsed+duration}
function start(config={}){
 sim.reset({mode:el('opponent').value,...config})
 center.set(0,.845,0);dist=4.72;yaw=0;serial=0;fx.reset()
 bot=!!(config.schedule||config.routine)
 replayEnd=config.schedule?(config.schedule.at(-1)?.tick||0)*DT+1.83:config.routine?5.44:0
 recording=config.schedule?structuredClone(config):null
 buttons.clear();loop?.seekAhead(0)
 loop?.pause(false);say(config.routine?'演练　'+config.routine:config.schedule?'重放已记录的输入':'自由练习')
 for(let b of document.querySelectorAll('[data-id]'))b.classList.remove('pressed')
}
function step(){
 sim.step();fx.track()
 if(sim.elapsed>=replayEnd&&bot){bot=false;say('演练结束　可以自由接招')}
 yaw+=clamp(angleDelta(yaw,player.yaw),-.031,.031)
 const mid=player.pos.clone().lerp(target.pos,.48)
 mid.y=.845+Math.max(player.lastD.air*.39,0)
 center.lerp(mid,1-Math.exp(-10*DT))
 dist=damp(dist,Math.max(4.59,3.08+player.pos.distanceTo(target.pos)*1.32),8,DT)
 for(let i=serial;i<sim.events.length;i++){
 const e=sim.events[i]
 if(e.event==='命中')say((e.who?'受到攻击　':'')+label(e.id)+'　'+e.damage,.48)
 else if(e.event==='撤销'&&!e.who)say(label(e.id)+' 已取消',.414)
 else if(['格挡','挥空','过期'].includes(e.event))say(label(e.id)+' · '+e.event,.518)
 }
 serial=sim.events.length
}
function draw(){
 const mode=el('camera').value,t=sim.time
 const shake=fx.draw(visuals),at=center.clone()
 const rot=({环绕:1.032,侧面:PI/2,斜前:2.14,跟拍:.348,俯视:1.174})[mode]+(mode==='侧面'?0:yaw)
 const tilt=mode==='俯视'?1.03:mode==='侧面'?.065:mode==='跟拍'?.294:.178
 const impact=shake*(mode==='环绕'||mode==='跟拍')
 at.x+=impact*.026*Math.sin(138*sim.elapsed);at.y+=impact*.019*Math.cos(103*sim.elapsed)
 const d=dist+(mode==='跟拍'?.638:mode==='俯视'?1.08:0)
 // Keep inputs and feet out of the footer in wide view.
 view.frame(at,rot,tilt,d-.12*impact,35)
 for(let s of shades)s()
 for(let o of overlays)o(debug)
 background(t)
 view.render()
 const a=player.action,m=moves[a?.id],age=a?t-a.at:0
 const title=a?m.title:player.walk>.25?'移步':'架势'
 const phase=!m?'可出招':age<m.commit?'准备 · 可闪避':age<m.hit?'发力':m.damage&&age<m.hit+m.active?'接触窗':age<m.exit?'缓冲下招':'可衔接'
 el('cue').textContent=title+(bot?'　/　演练':'')
 el('phase').textContent=sim.freeze?'命中停顿':phase+(player.wait?'　待接 '+label(player.wait.id):'')
 el('count').textContent=sim.combo
 el('history').textContent=sim.events.filter(e=>e.event==='起手'&&!e.who&&e.id!=='recoil').slice(-4).map(e=>label(e.id)).join(' → ')
 el('score').textContent='伤害 '+target.damage+(sim.config.mode==='对练'?'　承受 '+player.damage:'')
 el('record').textContent='最高连击 '+sim.best
 el('toast').textContent=sim.elapsed<until?toast:''
 el('time').textContent=sim.elapsed.toFixed(2)+' s'
 el('debug').hidden=!debug
 if(debug)el('debug').textContent=[
 '模拟 120 Hz　画面 '+(loop?.fps||0).toFixed(0)+' fps',
 '间距 '+player.pos.distanceTo(target.pos).toFixed(2)+' m　帧 '+sim.tick,
 '动作 '+age.toFixed(3)+' s　'+(m?'生效 '+m.hit.toFixed(3):''),
 '左右脚目标误差 '+player.pose.legs.map(l=>(l.miss*100).toFixed(1)).join(' · ')+' cm',
 '左右手目标误差 '+player.pose.arms.map(l=>(l.miss*100).toFixed(1)).join(' · ')+' cm',
 ...sim.events.slice(-5).map(e=>e.tick+' '+(e.who?'靶':'我')+' '+e.event+' '+label(e.id))
 ].join('\n')
 for(let b of document.querySelectorAll('[data-id]'))b.classList.toggle('pressed',!!a&&(b.dataset.id===a.id||b.dataset.id==='light'&&m.kind==='light'))
}
function send(id,dir){
 if(bot||recording){disengage(sim);sim.head=0;loop.seekAhead(0);recording=null;if(bot)say('已接管',.835);bot=false}
 if(loop.paused)loop.pause(false)
 sim.input(id,dir??(sim.keys.has('A')?-1:1))
}
function replay(){
 if(!sim.inputs.length&&!recording){say('先试一套动作');return}
 const clip=recording??replayOf(sim)
 const first=clip.schedule[0]?.tick||0
 start(clip)
 if(!capture)loop.seekAhead(first-26)
}
el('demo').onclick=()=>start({routine:el('routine').value})
el('opponent').onchange=()=>start()
el('reset').onclick=()=>{view.reset();start()}
el('replay').onclick=replay
el('guide').onclick=()=>{debug=!debug;el('guide').classList.toggle('pressed',debug)}
el('effects').onclick=()=>{visuals=!visuals;el('effects').textContent=visuals?'特效开':'特效关'}
for(let b of document.querySelectorAll('[data-id]'))b.addEventListener('click',()=>send(b.dataset.id))
addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input'))return
 if(e.target.matches('select')&&e.code==='Space')return
 if(controls[e.code]||/^Key[WASD]$/.test(e.code))e.preventDefault()
 if(e.repeat)return
 if(controls[e.code])send(controls[e.code])
 if(/^Key[WASD]$/.test(e.code))buttons.press(e.code,e.code.at(-1))
 if(e.code==='KeyR')replay()
 if(e.code==='KeyX')el('reset').click()
 if(/^Digit[123]$/.test(e.code)){el('routine').selectedIndex=+e.code.at(-1)-1;el('demo').click()}
})
addEventListener('keyup',e=>buttons.release(e.code))
start(capture?{}:{routine:'三段压制'})
loop=fixedLoop({step,draw},DT)
draw()
window.arena={sim,view,step,draw,start,send,loop,seek(n,config={}){start(config);for(let i=0;i<n;i++)step();draw()},setEffects(v){visuals=v},setDebug(v){debug=v}}
el('loading').hidden=true
