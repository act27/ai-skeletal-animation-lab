import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {makeLibrary} from './core/take-library.js'
import {newRoom,measureTake} from './core/motion-room.js'
const el=id=>document.getElementById(id)
const args=new URLSearchParams(location.search),capture=args.has('capture')
const cameraModes={oblique:['前侧',-1.03],side:['侧面',-Math.PI/2],front:['正面',0],rear:['背面',Math.PI],follow:['跟背',Math.PI],path:['全程',-1.15]}
const room=newRoom(el('view')),base='assets/motion/'
let chosen=null,lib=null,take=null,route=null,serial=0,t=0,playing=!capture,didLoop=true,showPath=true,bones=false,category='全部',previous=0,active=0
let camera='oblique',yaw=0,vertical=0,zoom=1,drag=null
const colors=['#76e4c5','#f1b476']
const press=(node,yes)=>node.setAttribute('aria-pressed',String(!!yes))
function controls(id,items,action,value){
 const node=el(id);node.replaceChildren()
 for(const [k,title]of items){
  const b=document.createElement('button');b.textContent=title;b.dataset.key=k
  press(b,k===value);b.onclick=()=>action(k)
  node.append(b)
 }
}
function selectGroup(id,value){for(const b of el(id).children)press(b,b.dataset.key===value)}
function togglePlay(v){
 playing=!!v
 if(playing&&take&&t>=take.seconds)t=0
 el('play').textContent=playing?'Ⅱ':'▶'
 el('play').title=playing?'暂停（空格）':'播放（空格）'
}
function animate(stamp){
 const dt=Math.min(.15,(stamp-previous)/1000)
 previous=stamp
 if(playing&&take&&!active){
  t+=dt*Number(el('rate').value)
  if(t>=take.seconds){
   if(didLoop)t=t%take.seconds
   else{t=take.seconds;togglePlay(false)}
  }
  draw()
 }
 requestAnimationFrame(animate)
}
function changeView(k){
 camera=k;yaw=0;vertical=0;zoom=1;selectGroup('views',k);draw()
}
function draw(){
 if(!take||!lib||active)return
 const time=Math.min(take.seconds,Math.max(0,t));t=time
 const state=lib.seek(take.label,time),now=route.pose(time),overview=camera==='path'
 const options={zoom,pitch:(overview?.65:.074)+vertical,dist:overview?Math.max(6,2.9*(route.extent+1.25)/Math.min(room.camera.aspect,1.42)+1.1):5.22,height:overview?.58:(room.camera.aspect<1.1?.875:.91)}
 room.show(showPath,bones)
 const theta=cameraModes[camera][1]+yaw+(camera==='follow'?now.yaw:0)
 room.draw(overview?route.mid:now.pos,theta,state,options)
 const frame=Math.round(t*take.hz)
 el('slider').value=frame
 el('time').textContent=t.toFixed(2)+' / '+take.seconds.toFixed(2)+' s'
 el('counter').textContent='第 '+(frame+1)+' / '+take.n+' 帧　·　'+take.hz+' Hz'
 el('speed').textContent=now.speed.toFixed(2)+' 米/秒'
 el('status').textContent=['腾空','左支撑','右支撑','双支撑'][state]
 el('status').style.color=state===2?colors[1]:state===1?colors[0]:'#ffffff'
 return {state,label:take.label,frame,seconds:time,speed:now.speed}
}
function seek(frame){
 if(!take)return
 togglePlay(false);t=Math.max(0,Math.min(take.n-1,frame))/take.hz
 return draw()
}
function paintContacts(){
 if(!take)return
 const canvas=el('contacts'),ctx=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio,2)
 canvas.width=w*ratio;canvas.height=h*ratio;ctx.scale(ratio,ratio)
 const x=i=>Math.min(1,i/(take.n-1))*(w-3)+1.5
 for(let k=0;k<2;k++){
  const y=h*(.29+k*.42),d=h*.235
  ctx.fillStyle='#31404d';ctx.fillRect(0,y-d/2,w,d)
  ctx.fillStyle=colors[k]
  take.events.forEach(([frame,mask],i)=>{
   if(!(mask&(1<<k)))return
   const end=take.events[i+1]?.[0]??take.n-1
   ctx.fillRect(x(frame),y-d/2,Math.max(1,x(end)-x(frame)),d)
  })
 }
 for(let q=0;q<=take.seconds;q+=.25){
  let major=Number.isInteger(q),u=x(q*take.hz)
  ctx.fillStyle=major?'#b5c4d1':'#546775';ctx.fillRect(u,0,1,major?6:3);ctx.fillRect(u,h-(major?6:3),1,major?6:3)
 }
}
function groupOf(take){
 if(/转|掉头/.test(take.name)&&!/走转跑|跑转走/.test(take.name))return '转向'
 if(/侧步|蹲|倒|向后/.test(take.name))return '其他'
 if(/起|停|站立|开始/.test(take.name))return '起停'
 return '走跑'
}
const rank=['m-C05-A','m-C04-A','m-B3-A','p-B3-A','p-C3-A','m-C03-A','m-B1-A','m-B2-A','m-C01-A','m-C02-A','m-B9-A','m-C11-A','m-C17-A','m-C24-A','m-B24-A','m-C27-A']
const priority=m=>rank.includes(m.label)?rank.indexOf(m.label):100
function list(){
 const q=el('filter').value.toLowerCase().trim()
 const clips=chosen.clips.filter(a=>(category==='全部'||groupOf(a)===category)&&[a.label,a.name,a.source,a.actor].some(v=>v.toLowerCase().includes(q)))
 clips.sort((x,y)=>priority(x)-priority(y)||x.label.localeCompare(y.label,'en',{numeric:true}))
 const node=el('list');node.replaceChildren()
 el('count').textContent=clips.length+' / '+chosen.clips.length+' 段'
 for(const c of clips){
  const b=document.createElement('button')
  b.dataset.key=c.label;b.title=c.source
  const code=document.createElement('span'),name=document.createElement('strong'),time=document.createElement('span')
  code.textContent=c.label.split('-')[1]
  name.textContent=c.name+(c.actor==='Male2'&&c.label==='p-B3-C'?' Ⅱ':'')
  time.textContent=c.seconds.toFixed(2)+' s'
  b.append(code,name,time);b.onclick=()=>choose(c.label)
  press(b,c.label===take?.label)
  node.append(b)
 }
 if(!clips.length){const p=document.createElement('p');p.textContent='没有匹配的动作。试试“转”或“停”。';node.append(p)}
}
function choose(label,start=0){
 if(active||!lib)return
 take=lib.clips.get(label)?.meta||chosen.clips[0];t=start
 room.world.position.setScalar(0);room.world.updateMatrixWorld(true)
 route=measureTake(lib,take.label)
 room.setPath(route.track)
 el('slider').max=take.n-1
 el('take').textContent=chosen.title+'　/　'+take.actor+'　·　'+take.label.split('-')[1]
 el('title').textContent=take.name
 selectGroup('list',take.label)
 paintContacts();draw()
 const locationNow=new URL(location.href)
 locationNow.searchParams.set('take',take.label);history.replaceState(null,'',locationNow)
 if(!capture)togglePlay(true)
 return take
}
async function actor(id,label){
 const version=++serial;active=version
 const entry=catalog.actors.find(o=>o.id===id)
 el('loading').hidden=false;el('loading').textContent='正在读取本地角色…'
 selectGroup('actors',id)
 try{
  const g=await new GLTFLoader().loadAsync(base+entry.file)
  const library=makeLibrary(g,entry)
  if(serial!==version){library.dispose();return}
  const old=lib;lib=library;chosen=entry;room.bind(lib);old?.dispose()
  el('asset').href=base+entry.file;el('asset').download=entry.file
  el('credit').href=entry.credit.model.url
  category='全部';el('filter').value='';selectGroup('groups',category);active=0
  list();choose(label||({A:'m-C05-A',B:'f-B03-B',C:'p-C1-C'})[id])
  el('list').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
  el('loading').hidden=true
 }catch(e){
  if(serial===version){active=0;el('loading').textContent='载入失败，请检查 '+entry.file+' 是否完整'}
  throw e
 }
}
const catalog=await fetch(base+'catalog.json').then(r=>r.json())
controls('actors',catalog.actors.map(c=>[c.id,c.title]),id=>actor(id),'A')
controls('views',Object.entries(cameraModes).map(([k,v])=>[k,v[0]]),changeView,camera)
controls('groups',['全部','走跑','起停','转向','其他'].map(k=>[k,k]),k=>{category=k;selectGroup('groups',k);list()},category)
el('filter').oninput=()=>list()
el('play').onclick=()=>{togglePlay(!playing);draw()}
el('previous').onclick=()=>take&&seek(Math.round(t*take.hz)-1)
el('next').onclick=()=>take&&seek(Math.round(t*take.hz)+1)
el('slider').oninput=e=>seek(+e.target.value)
el('loop').onclick=()=>{didLoop=!didLoop;press(el('loop'),didLoop)}
el('track').onclick=()=>{showPath=!showPath;press(el('track'),showPath);draw()}
el('skel').onclick=()=>{bones=!bones;press(el('skel'),bones);draw()}
el('reset').onclick=()=>changeView('oblique')
window.addEventListener('keydown',e=>{
 if((['INPUT','SELECT'].includes(e.target.tagName)&&e.target.id!=='slider')||e.ctrlKey||e.metaKey||e.altKey||!take)return
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)el('play').click()}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();seek(Math.round(t*take.hz)+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?10:1))}
})
const canvas=el('view')
canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,yaw,vertical};canvas.setPointerCapture(e.pointerId)}
canvas.onpointermove=e=>{if(!drag)return;yaw=drag.yaw-(e.clientX-drag.x)*.009;vertical=Math.max(-.15,Math.min(.81,drag.vertical+(e.clientY-drag.y)*.006));draw()}
canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=()=>drag=null
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.min(2.7,Math.max(.41,zoom*Math.exp(e.deltaY*.0012)));draw()},{passive:false})
new ResizeObserver(()=>{room.resize();paintContacts();draw()}).observe(el('stage'))
const requested=args.get('take'),initial=catalog.actors.find(c=>c.clips.some(q=>q.label===requested))||catalog.actors[0]
await actor(initial.id,requested)
togglePlay(!capture)
window.motion={draw,seek,view:changeView,choose,actor,play:togglePlay,clips:()=>chosen.clips,get ready(){return !active}}
requestAnimationFrame(animate)
