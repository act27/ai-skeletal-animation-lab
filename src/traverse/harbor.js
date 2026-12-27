import {coast} from './coast.js'
import * as T from 'three'
import {v,PI,tau,clamp,lerp,rotation,up,rng,ease} from '../core/math.js'
import {mesh,atlas,buildSet,glow,printed,keyLight,environment} from '../core/scenery.js'
import {sleeve,tailStart,tailCount,thickness} from './rope.js'
import {station,pt} from './course.js'
const {sin,cos,abs,max,min}=Math
function skySea(scene){
 scene.background=new T.Color(0xbddcdd);scene.fog=new T.FogExp2(0xc1dcdf,.0206)
 const sky=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{sun:{value:v(-.54,.41,-.83).normalize()}},vertexShader:`
 varying vec3 dir;
 void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`
 varying vec3 dir;
 uniform vec3 sun;
 void main(){
 vec3 ray=normalize(dir);
 float h=smoothstep(-.08,.73,ray.y);
 vec3 color=mix(vec3(.77,.9,.946),vec3(.048,.292,.557),pow(h,.62));
 float d=max(dot(ray,sun),0.);
 color+=vec3(1.,.72,.35)*(.26*pow(d,7.)+.46*pow(d,139.)+1.6*pow(d,1570.));
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`})
 const dome=mesh(scene,new T.SphereGeometry(128,40,24),sky,[0,0,-14])
 dome.renderOrder=-2
 const water=new T.ShaderMaterial({uniforms:{clock:{value:0}},vertexShader:`
 varying vec3 spot;
 uniform float clock;
 void main(){vec3 p=position; p.z+=.082*sin(p.x*.806+clock*1.86)+.046*sin(p.y*1.91+clock*1.42+p.x*.31);
 vec4 v=modelMatrix*vec4(p,1.);spot=v.xyz;
 gl_Position=projectionMatrix*viewMatrix*v;}
 `,fragmentShader:`
 varying vec3 spot;uniform float clock;
 float hash(vec2 n){return fract(sin(dot(n,vec2(127.1,313.7)))*43758.5453123);}
 float noise(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 void main(){
 vec2 p=spot.xz;
 vec3 V=normalize(cameraPosition-spot);
 float a=noise(p*.62+vec2(.21*clock,0.));
 float b=noise(p*vec2(2.,.53)-.28*clock+vec2(1.,-1.)*a*1.55);
 float c=noise(p*vec2(5.1,1.13)+vec2(clock*.37,a+b));
 float deep=clamp(.43+.5*a-.28*b+.2*c,0.,1.);
 vec3 col=mix(vec3(.032,.396,.38),vec3(.018,.147,.247),deep);
 col+=vec3(.04,.10,.103)*smoothstep(.35,.85,b);
 float gloss=pow(max(.0,1.-V.y),2.);
 col+=vec3(.42,.66,.69)*gloss*(.58+.42*b);
 col+=vec3(.68,.8,.72)*smoothstep(.67,.96,c*.83+.29*b)*.9;
 col+=vec3(1.,.85,.62)*pow(max(V.x*.56+V.z*.83,.0),15.)*smoothstep(.32,.96,.83*b+.29*c);
 float d=distance(cameraPosition,spot);
 col=mix(col,vec3(.64,.803,.832),1.-exp(-.00042*d*d));
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`})
 const sea=mesh(scene,new T.PlaneGeometry(180,180,172,140),water,[0,-4.07,-15],[-PI/2,0,0])
 return t=>water.uniforms.clock.value=t
}
const solid=(color,roughness=.78,metalness=.09)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide})
export function harbor(scene,renderer){
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.065
 const update=skySea(scene)
 scene.add(new T.HemisphereLight(0xe0f6ff,0xffdbb0,1.203))
 const key=keyLight(scene,renderer,{pos:[5,8.4,-6],power:3.21,area:7.1,color:0xffe6bc,res:2048})
 const fill=new T.DirectionalLight(0x95d7ff,1.46);fill.position.set(-3,2,3);scene.add(fill)
 environment(scene,renderer,.42)
 const rand=rng(213)
 const env=new T.Group();scene.add(env)
 const set=buildSet(env)
 coast(env)
 for(let i=0;i<46;i++){
 let a=i*tau/46,d=57+rand()*15
 set.cyl([cos(a)*d,0,sin(a)*d-12],9+rand()*16,17+rand()*29,0x637983,[.11,rand(),.133],6,.95)
 }
 const white=solid(0xe6e6d7),scarlet=solid(0xc65430)
 function tower(x,y,z){
 set.cyl([x,y+3.62,z],1.32,7.22,white,null,20,.872)
 set.cyl([x,y+4.71,z],1.094,1.472,scarlet,null,20,1.009)
 set.cyl([x,y+7.132,z],1.47,.281,0x36454b)
 set.cyl([x,y+7.842,z],.745,1.29,glow(0xffc578,1.7))
 set.cyl([x,y+8.731,z],1.07,.798,scarlet,null,16,.101)
 for(let i=0;i<10;i++)set.cyl([x+.786*cos(i*tau/10),y+7.84,z+.786*sin(i*tau/10)],.043,1.55,0x304856)
 }
 tower(-22,3.91,-15)
 // A few thin banks of cloud, farther away than the sea cliffs.
 const cloud=solid(0xf1eade,1,0)
 for(let i=0;i<46;i++){
 let a=rand()*tau
 const g=new T.IcosahedronGeometry(1,1);g.deleteAttribute('normal');g.computeVertexNormals()
 g.scale(4+rand()*6,.35+rand()*.8,3.7+rand()*6)
 set.add(g,cloud,[cos(a)*35,9+rand()*7,-13+sin(a)*35])
 }
 set.finish()
 let active=null
 return {setCourse(c){
 if(active){scene.remove(active.group);active.dispose()}
 active=routeGeometry(scene,c)
 },draw(sim){
 const s=sim.s
 key.position.set(sim.x+5,sim.position.y+8.4,-s-6)
 key.target.position.set(sim.x,sim.position.y,-s)
 update(sim.time);active.draw(sim)
 }}
}
function concrete(length,width,style,rand){
 return atlas(768,1536,(g,w,h)=>{
 g.fillStyle=style?'#889497':'#a6aba4';g.fillRect(0,0,w,h)
 for(let n=0;n<36000;n++){
 const k=rand()>.5?'255,252,232':'16,30,31'
 g.fillStyle='rgba('+k+','+(rand()*.103)+')'
 g.fillRect(rand()*w,rand()*h,rand()*3+1,1+rand()*4)
 }
 let cells=Math.max(1,Math.round(length/1.4))
 for(let i=0;i<=cells;i++){
 let y=h*i/cells
 g.fillStyle='#36444692';g.fillRect(0,y-1,w,2)
 g.fillStyle='#edf0d056';g.fillRect(0,y+1,w,1.5)
 for(let j of [18,191,219,367,403,569,599,751]){
 g.fillStyle='#3a494c91';g.beginPath();g.arc(j,y+11,2.4,0,tau);g.fill()
 }
 }
 for(let i=1;i<4;i++){g.fillStyle='#3749519b';g.fillRect(w*i/4,0,1.6,h)}
 for(let x of [34,728]){g.fillStyle='#e0cf94';g.fillRect(x,0,6,h)}
 g.strokeStyle='#ede6cd89';g.lineWidth=3;g.setLineDash([33,30]);g.beginPath();g.moveTo(w/2,0);g.lineTo(w/2,h);g.stroke()
 for(let i=1;i<cells;i+=2){
 g.fillStyle='#dfe9db88';g.beginPath()
 const y=h*i/cells
 for(let [x,z] of [[-27,19],[0,0],[27,19],[27,31],[0,12],[-27,31]])g.lineTo(w/2+x,y+z)
 g.fill()
 }
 })
}
function routeGeometry(scene,c){
 const group=new T.Group();scene.add(group)
 const rand=rng(817),set=buildSet(group),{box,cyl,beam}=set
 const blue=solid(0x285360),sky=solid(0x88adad),dark=solid(0x263d46),iron=solid(0x566763),orange=solid(0xe87623),yellow=solid(0xf5c44c),ivory=solid(0xe5dfca),black=solid(0x182a35),concreteWall=solid(0x838d8d),amber=glow(0xffca59,1.15)
 const at=(x,y,s)=>[x,y,-s]
 for(let [i,g] of c.geometry.entries()){
 const {a,b,half,h}=g,w=2*half,l=b-a,m=(a+b)/2
 if(g.id==='hurdle'){
 box(at(0,h*.5,m),[w,h-.04,l-.02],blue)
 box(at(0,h-.053,m),[w+.014,.103,l],orange)
 box(at(0,h-.004,m),[w+.012,.008,l*.53],yellow)
 for(let side of [-1,1]){
 for(let x=-3;x<=3;x++)box(at(x*.39,h*.471,m+side*.482*l),[.043,h*.806,.027],sky)
 box(at(side*half,h/2,m),[.068,h,l+.029],dark)
 box(at(side*half,h*.78,m),[.076,.094,l+.036],yellow)
 }
 printed(group,'01',at(half+.036,h*.378,m),[0,PI/2,0],l*.86,.145)
 continue
 }
 const top=solid(0xffffff);top.map=concrete(l,w,i===2,rand)
 let surface=mesh(group,new T.PlaneGeometry(w,l),top,at(0,h,m),[-PI/2,0,0]);surface.receiveShadow=true
 box(at(0,h-.18,m),[w,.35,l],concreteWall)
 box(at(0,h-.419,m),[w-.091,.167,l],dark)
 box(at(0,h-.59,m),[w-.227,.197,l-.114],blue)
 if(g.id!=='approach'){
 box(at(0,(h-4.45)/2,m),[w-.31,h+4.38,l-.05],blue)
 box(at(0,h-.933,a+.042),[w,.81,.098],blue)
 box(at(0,h-.12,a+.05),[w,.24,.113],iron)
 box(at(0,h-.046,a+.04),[w,.092,.102],orange)
 for(let j=-6;j<=6;j++){
 box(at(j*.41,h-.209,a+.014),[.019,.161,.034],sky)
 box(at(j*.41,h-1.584,a+.038),[.035,2.015,.087],iron)
 }
 for(let height of [.344,.868,1.265,1.947,2.736]){
 box(at(0,h-height,a+.009),[w,.075,.023],dark)
 box(at(0,h-height+.033,a+.008),[w-.091,.014,.027],sky)
 }
 for(let side of [-1,1])for(let y=0;y<7;y++)
 box(at(side*(half-.438),h-.374-y*.27,a-.01),[.187,.083,.027],yellow,[0,0,.67])
 }
 for(let [end,ss] of [[a,1],[b,-1]]){
 box(at(0,h+.002,end+ss*.101),[w-.038,.006,.196],yellow)
 for(let n=-10;n<=10;n++)box(at(n*.264,h+.006,end+ss*.098),[.124,.003,.213],black,[0,.405,0])
 }
 for(let side of [-1,1]){
 const x=side*(half-.12)
 let z=a+.317
 for(let s=z;s<b;s+=1.62){
 box(at(x,h-2.39,s),[.236,3.78,.233],iron)
 box(at(x,h-.231,s),[.241,.39,.314],blue)
 box(at(x+.106*side,h-.214,s),[.071,.053,.18],amber)
 beam(at(x,h-1.4,s),at(side*(half*.61),h-.316,s),.204,.117,dark)
 if(side<0){
 cyl(at(x,h+.504,s),.03,1.068,dark)
 box(at(x,h+.018,s),[.141,.036,.143],iron)
 cyl(at(x,h+.774,s),.034,.243,orange)
 }
 }
 if(side<0)for(let y of [1.021,.61,.31])beam(at(x,h+y,a+.275),at(x,h+y,b-.15),y>.99?.032:.013,0,y>.99?ivory:iron,true)
 else{
 box(at(x,h+.025,m),[.077,.051,l],dark)
 for(let s=a+.51;s<b-.32;s+=1.22)box(at(x,h+.061,s),[.061,.019,.425],yellow)
 }
 }
 const label=i===0?'01':i===2?'02':'03'
 printed(group,label,at(half+.013,h-.227,a+.714),[0,PI/2,0],.63,.315,{weight:700})
 printed(group,i===0?'RUN':i===2?'GRIP':'LAND',at(-1.734,h+.01,a+.969),[-PI/2,0,0],1.297,.327,{opacity:.68})
 if(i===3){
 box(at(0,h+.003,c.exit),[w-.183,.009,.119],ivory)
 for(let side of [-1,1]){
 let px=side*2.41
 if(side>0){
 cyl(at(px,h+.237,c.exit),.119,.474,dark)
 cyl(at(px,h+.421,c.exit),.127,.121,orange)
 cyl(at(px,h+.493,c.exit),.096,.036,amber)
 continue
 }
 cyl(at(px,h+1.63,c.exit),.051,3.26,dark)
 box(at(px,h+2.42,c.exit),[.112,1.017,.143],orange)
 box(at(px,h+3.21,c.exit),[.169,.128,.166],amber)
 }
 }
 }
 // A cantilever anchored beyond the landing point leaves the rope silhouetted
 // against the sea, including when the camera looks at it exactly side-on.
 const A=c.anchor,s=c.hookS,post=c.far+2.26,xb=-3.106
 const bottom=-5.87,top=A.y+.93
 box(at(xb,(top+bottom)/2,post),[.496,top-bottom,.49],blue)
 for(let h of [c.landing+.46,c.landing+.74,A.y-2.3,A.y-2,A.y-.29,A.y+.72]){
 box(at(xb,h,post),[.548,.128,.542],h>0?orange:sky)
 }
 for(let x of [xb-.216,xb+.216])for(let d of [-.21,.21])box(at(x,(top+bottom)/2,post+d),[.092,top-bottom,.092],iron)
 for(let end of [-1,1]){
 beam(at(xb,c.landing-2.64,post),at(-2.6,c.landing-.88,post+1.33*end),.147,.19,blue)
 box(at(-2.74,c.landing-.88,post+1.33*end),[.41,.286,.43],iron)
 const x=xb+end*.172
 for(let h of [.183,.641])beam(at(x,A.y+h,post+.14),at(x,A.y+h,s-.123),.094,.083,orange)
 for(let j=0;j<10;j++){
 const z=j=>lerp(s,post,j/10)
 beam(at(x,A.y+(j%2?.19:.635),z(j)),at(x,A.y+(j%2?.635:.19),z(j+1)),.055,.05,yellow)
 }
 beam(at(x,A.y-1.85,post-.11),at(x,A.y+.224,s+1.53),.115,.131,dark)
 }
 box(at(xb,A.y+.392,s),[.52,.55,.45],iron)
 cyl(at(xb,top+.111,post),.084,.222,amber)
 for(let n=0;n<2;n++){
 let z=s+(n?1:-1)*.143
 for(let y of [.183,.641])beam(at(-3.39,A.y+y,z),at(2.457,A.y+y,z),.079,.068,orange)
 for(let j=0;j<12;j++)beam(at(-3.39+j*.487,A.y+(j%2?.182:.641),z),at(-3.39+(j+1)*.487,A.y+(j%2?.641:.182),z),.045,.038,yellow)
 }
 beam(at(xb,A.y+.219,s+2.03),at(-.926,A.y+.214,s),.129,.131,blue)
 cylinderPulley()
 function cylinderPulley(){
 box(at(A.x,A.y+.279,s),[.433,.405,.58],black)
 cyl(at(A.x,A.y+.152,s),.182,.393,yellow,[0,0,PI/2])
 cyl(at(A.x,A.y+.152,s),.08,.427,blue,[0,0,PI/2])
 }
 for(let i=0;i<115;i++){
 let s=-4+rand()*37,x=-6-rand()*9
 const h=rand()*1.7
 cyl(at(x,-4.45,s),.55+rand(),h*1.4,rand()<.5?iron:blue,[rand(),rand(),rand()],6,.48)
 }
 set.finish(true)
 const rig=new T.Group();group.add(rig);rig.position.copy(A)
 const ropeLen=c.rope+tailStart
 const braid=solid(0xd49638)
 braid.map=atlas(64,512,(g,w,h)=>{
 g.fillStyle='#fff6e2';g.fillRect(0,0,w,h)
 g.lineWidth=3
 for(let i=-4;i<37;i++){
 g.strokeStyle=i%2?'#a97945':'#d6b588'
 g.beginPath();g.moveTo(0,i*16);g.lineTo(w,i*16+64);g.stroke()
 }
 });braid.map.wrapT=T.RepeatWrapping;braid.map.repeat.y=3
 const rope=mesh(rig,new T.CylinderGeometry(thickness,thickness,12,16).scale(1,ropeLen/12,1),braid,[0,-ropeLen/2,0]);rope.castShadow=true
 for(let [u,r,h,code] of sleeve){
 mesh(rig,new T.CylinderGeometry(r,r,h,16),{dark,orange,ivory}[code],[0,-c.rope-u,0])
 }
 const cord=solid(0xf1ad51)
 const tips=Array.from({length:tailCount},(_,i)=>{
 const isEnd=i===tailCount-1,rad=isEnd?.028:i===tailCount-2?.025:thickness
 const segment=mesh(group,new T.CylinderGeometry(rad,rad,1,14),isEnd?orange:i===tailCount-2?dark:cord)
 segment.castShadow=true
 return segment
 })
 const vec=v()
 return {group,draw(sim){
 rig.rotation.set(sim.theta,0,sim.yawRope,'XYZ')
 for(let i=0;i<tips.length;i++){
 const a=sim.tail.points[i],b=sim.tail.points[i+1],seg=tips[i]
 seg.position.lerpVectors(a,b,.5)
 vec.subVectors(a,b)
 seg.scale.y=vec.length()+.004
 seg.quaternion.setFromUnitVectors(up,vec.normalize())
 }
 },dispose(){
  const used=new Set()
 group.traverse(o=>{if(!o.isMesh)return;o.geometry.dispose();if(used.has(o.material))return;used.add(o.material);o.material.map?.dispose();o.material.dispose()})
 }}
}
