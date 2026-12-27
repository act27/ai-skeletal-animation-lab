import {newRoom} from './core/motion-room.js'
import {loadLive,instantiate,liveProfiles} from './core/live-motion.js'
import {sessionFor} from './core/live-session.js'
import {presets} from './core/intents.js'
import {commands} from './core/motion-motor.js'

const $=id=>document.getElementById(id)
const keys={w:'walk',r:'run',s:'stop',c:'crouch',a:'left',d:'right',q:'sideL',e:'sideR',x:'back',v:'around'}
const views={oblique:['斜前',-1.02],side:['侧面',-Math.PI/2],back:['背面',Math.PI],fixed:['定向',-1.18]}
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const clock=f=>(f/60).toFixed(2)
const toggle=(e,v)=>e.setAttribute('aria-pressed',String(!!v))
const btn=(el,name,label,fn)=>{
 const b=document.createElement('button')
 b.type='button';b.textContent=label;b.dataset.key=name;b.onclick=fn;el.append(b);return b
}
function drawMap(row,track){
 const g=$('map').getContext('2d')
 const scale=264/Math.max(4,...track.flatMap(p=>[Math.abs(p.x-row.pos.x)*2,Math.abs(p.z-row.pos.z)*2]))
 g.clearRect(0,0,330,330)
 g.save();g.translate(165,165)
 g.beginPath()
 for(let k=-3;k<=3;k++){
  g.moveTo(-164,k*55);g.lineTo(164,k*55)
  g.moveTo(k*55,-164);g.lineTo(k*55,164)
 }
 g.strokeStyle='#97c1c933';g.lineWidth=2;g.stroke()
 g.beginPath()
 for(const p of track)g.lineTo((row.pos.x-p.x)*scale,(row.pos.z-p.z)*scale)
 g.lineTo(0,0);g.strokeStyle='#81f0cf';g.lineJoin='round';g.lineWidth=6;g.stroke()
 g.rotate(-row.heading);g.fillStyle='#fff';g.beginPath();g.moveTo(0,-22);g.lineTo(14,16);g.lineTo(0,11);g.lineTo(-14,16);g.closePath();g.fill()
 g.restore()
}
function lanes(session,motor){
 const canvas=$('contacts'),g=canvas.getContext('2d')
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(canvas.width!==w*2||canvas.height!==h*2){canvas.width=w*2;canvas.height=h*2}
 g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,w,h);g.font='12px system-ui'
 const end=session.manual?Math.max(session.history.length-1,1):session.total
 const scale=(w-3)/end
 $('slider').max=end;$('slider').value=session.frame
 function line(items,y,isCut){
  g.fillStyle='#25303a';g.fillRect(1,y,w-2,h*.43)
  items.forEach((e,i)=>{
   const left=1.5+e.frame*scale,right=1.5+(items[i+1]?.frame??(isCut?motor.clock:end))*scale
   const active=e.frame<session.frame&&((items[i+1]?.frame??end)>=session.frame)
   const size=Math.max(1,right-left-1.5)
   g.fillStyle=active?isCut?'#efb578':'#78dfc0':e.frame<session.frame?isCut?'#5e4839':'#2c504b':'#30414e'
   g.fillRect(left,y,size,h*.43)
   const text=isCut&&e.bridge?e.bridge:commands[e.cmd],tw=g.measureText(text).width
   if(size>tw+5){
    g.fillStyle=active?'#142622':'#d5e2e7'
    g.fillText(text,left+.5*(size-tw),y+h*.215+4)
   }
  })
 }
 line(session.schedule,2,false)
 line(motor.moves,h*.5+2,true)
}
function error(message=''){
 $('error').hidden=!message;$('hint').hidden=!!message;$('error').textContent=message
}
async function init(){
 const source=await loadLive(),{db,lib}=source
 let profile='07',motor=instantiate(source.bank,source.info,liveProfiles[profile]),session=sessionFor({...source,motor,profile})
 const canvas=$('view'),room=newRoom(canvas)
 room.bind(lib)
 let paused=true,accum=0,last=performance.now(),zoom=1,pitch=.07,angle=0,view='oblique',bones=false,path=true,drag,dirty=true,revision=0
 let preset=0,origin='剧本'
 const capture=new URLSearchParams(location.search).has('capture')
 function pause(next){
  paused=next;accum=0;last=performance.now()
  $('play').textContent=paused?'▶':'Ⅱ'
  $('play').title=paused?'播放（空格）':'暂停（空格）'
 }
 function report(){
  const r=session.row
  return {profile,frame:r.frame,manual:session.manual,total:session.total,done:session.done,playing:!paused,cmd:r.incoming,index:r.index,pose:Array.from(r.pose),world:room.world.position.toArray(),pending:r.pending,heading:r.heading,contact:r.contact,move:r.move}
 }
 function draw(){
  const r=session.row,range=db.at(r.index),meta=lib.clips.get(range.label).meta
  const f=r.frame
  const trail=[]
  for(let i=Math.max(0,f-720);i<=f;i+=4)trail.push(session.history[i].smooth)
  if(path&&(dirty||f%4<=1))room.setPath(trail)
  if(path)drawMap(r,trail)
  $('map').hidden=!path
  room.show(path,bones)
  const yaw=(view==='fixed'?0:r.yaw)+angle+views[view][1]
  room.draw(r.smooth,yaw,r.ground,{zoom,pitch,dist:5.59,rolling:true,restore:true})
  dirty=false
  $('take').textContent=(session.manual?'手动接管':origin)+(session.done?' · 已结束':paused?' · 暂停':' · 运行中')
  $('title').textContent=(r.pending===null&&r.move?.bridge?r.move.bridge+' → ':'')+commands[r.incoming]+(r.pending!==null?' · 待切入':'')
  $('clip').textContent=range.label.split('-')[1]+'　'+meta.name
  $('time').textContent=clock(f)+(session.manual?' 秒':' / '+clock(session.total)+' 秒')
  $('counter').textContent='第 '+f+' 帧　·　源片 '+clock(r.index-range.start)+' 秒'
  $('speed').textContent=r.speed.toFixed(2)+' m/s'
  $('status').textContent=(r.contact!==r.ground?'过渡 · ':'')+['离地','左脚支撑','右脚支撑','双脚支撑'][r.ground]
  const m=r.move
  let message='初始站姿　·　支撑由动作估计'
  if(m)message=m.automatic?'自动续接　'+m.from.split('-')[1]+' → '+m.into.split('-')[1]+'　'+clock(m.frame)+' 秒':commands[m.cmd]+'　输入 '+clock(m.request)+' 秒　切入 '+clock(m.frame)+' 秒　等待 '+m.wait+' 帧'
  if(m?.bridge)message=commands[m.cmd]+'　输入 '+clock(m.request)+' 秒　'+m.bridge+'开始 '+clock(m.frame)+' 秒'
  if(m?.completion)message=m.completion+'后接'+commands[m.cmd]+'　输入 '+clock(m.request)+' 秒　接入 '+clock(m.frame)+' 秒'
  if(r.pending!==null)message=commands[r.incoming]+'　等待落脚　预计还有 '+(r.pending+1-f)+' 帧'
  $('detail').textContent=message
  for(const el of $('keys').children)toggle(el,el.dataset.key===r.incoming)
  for(const el of $('views').children)toggle(el,el.dataset.key===view&&angle===0)
  lanes(session,motor)
  return report()
 }
 function seek(f,stop=true){
  if(stop)pause(true)
  session.seek(f);dirty=true
  if(session.done)pause(true)
  return draw()
 }
 function execute(text,play=false){
  session.run(text);revision++;dirty=true;origin='剧本'
  $('words').value=text
  const entry=presets.findIndex(([label,code])=>code===text)
  $('presets').value=entry<0?'':String(entry)
  if(entry>=0)preset=entry
  pause(!play);error();return draw()
 }
 function interrupt(cmd,play=true){
  session.interrupt(cmd);revision++;dirty=true;pause(!play);error();return draw()
 }
 function selectProfile(next,trace=null){
  if(!Object.hasOwn(liveProfiles,next))throw Error('未知版本')
  const swap=instantiate(source.bank,source.info,liveProfiles[next])
  const active=sessionFor({...source,motor:swap,profile:next})
  const previous=session.row
  try{
   if(trace)active.restore(trace)
   else{
    active.setPlan({total:session.total,events:session.schedule},session.manual)
    active.seek(session.history.length-1);active.seek(session.frame)
   }
  }catch(e){source.bank.apply(previous.pose);throw e}
  profile=next;motor=swap;session=active;$('profile').value=next
  revision++;dirty=true;pause(true);error()
 }
 function restore(data,play=false){
  selectProfile(data?.controller??'06',data)
  origin='记录回放';pause(!play);return draw()
 }
 function togglePlay(){
  if(session.done)seek(0)
  pause(!paused);draw()
 }
 function choose(n,play=true){
  preset=n;$('presets').value=String(n);$('words').value=presets[n][1]
  return execute($('words').value,play)
 }
 function setView(which){
  view=which;angle=0;pitch=.07;zoom=1;draw()
 }
 for(const [i,item] of presets.entries())$('presets').add(new Option(item[0],String(i)))
 const custom=new Option('自定义编排','');custom.disabled=true;$('presets').add(custom)
 for(const [k,c] of Object.entries(keys)){
  const b=btn($('keys'),c,commands[c],()=>interrupt(c)),t=document.createElement('kbd')
  t.textContent=k.toUpperCase();b.append(t);b.setAttribute('aria-keyshortcuts',k.toUpperCase())
 }
 for(const [v,[name]] of Object.entries(views))btn($('views'),v,name,()=>setView(v))
 $('presets').onchange=()=>choose(Number($('presets').value),!capture)
 $('words').oninput=()=>{$('presets').value=$('words').value===presets[preset][1]?String(preset):'';error()}
 $('run').onclick=()=>{try{execute($('words').value,true)}catch(e){error(e.message)}}
 $('read').onclick=()=>$('file').click()
 $('file').onchange=async()=>{
  const file=$('file').files[0];$('file').value=''
  if(!file)return
  try{
   if(file.size>24*1024*1024)throw Error('记录文件过大')
   restore(JSON.parse(await file.text()),true)
  }catch(e){error('无法读取，请选择本台保存的 JSON 动作记录。')}
 }
 $('save').onclick=()=>{
  const data=session.save(),link=document.createElement('a')
  link.download='连续动作-'+data.total+'帧.json'
  link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500)
 }
 $('slider').oninput=e=>seek(+e.target.value)
 $('play').onclick=togglePlay
 $('previous').onclick=()=>seek(session.frame-1)
 $('next').onclick=()=>seek(session.frame+1)
 $('start').onclick=()=>seek(0)
 $('profile').onchange=()=>{selectProfile($('profile').value);$('profile').blur();draw()}
 $('rate').onchange=()=>{accum=0;last=performance.now()}
 $('skel').onclick=()=>{toggle($('skel'),bones=!bones);draw()}
 $('track').onclick=()=>{toggle($('track'),path=!path);dirty=true;draw()}
 $('reset').onclick=()=>setView('oblique')
 window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing||e.target.matches('textarea,select,input:not([type=range])'))return
  const k=e.key.toLowerCase()
  if(Object.hasOwn(keys,k)){e.preventDefault();if(!e.repeat)interrupt(keys[k])}
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)togglePlay()}
  if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();seek(session.frame+(e.code==='ArrowRight'?1:-1))}
 })
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.pointerId,e.clientX,e.clientY,angle,pitch]}
 canvas.onpointermove=e=>{
  if(!drag||e.pointerId!==drag[0])return
  angle=drag[3]-(e.clientX-drag[1])*.009;pitch=clamp(drag[4]+(e.clientY-drag[2])*.006,-.1,1.43)
  draw()
 }
 canvas.onlostpointercapture=()=>{drag=null}
 canvas.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(.0011*e.deltaY),.45,3.4);draw()}
 choose(0,!capture)
 new ResizeObserver(()=>{room.resize();draw()}).observe(canvas)
 document.addEventListener('visibilitychange',()=>{last=performance.now();accum=0})
 const loop=now=>{
  if(!paused&&!document.hidden){
   accum+=clamp(now-last,0,180)*.060*Number($('rate').value)
   const steps=Math.floor(accum)
   if(steps){
    accum-=steps;session.seek(session.frame+steps)
    if(session.done)pause(true)
    draw()
   }
  }
  last=now;requestAnimationFrame(loop)
 }
 $('loading').hidden=true
 window.live={draw,choose,seek,execute,interrupt,restore,trace:()=>session.save(),report,view:setView,pause,version:()=>revision}
 requestAnimationFrame(loop)
}
init().catch(e=>{$('loading').textContent='载入失败。'+e.message;console.error(e)})
