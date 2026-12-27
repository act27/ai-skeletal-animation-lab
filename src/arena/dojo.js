import * as T from 'three'
import {v,tau,PI,rng} from '../core/math.js'
import {atlas,mesh,printed,buildSet,glow,keyLight,environment,dust,radialMap} from '../core/scenery.js'
const {sin,cos}=Math
function markFloor(){
 return atlas(2048,2048,(g,w,h)=>{
 let random=rng(692)
 g.fillStyle='#3d4e58';g.fillRect(0,0,w,h)
 const pix=g.getImageData(0,0,w,h)
 for(let i=0;i<pix.data.length;i+=4){
 let v=(random()-.5)*13
 for(let c=0;c<3;c++)pix.data[i+c]+=v
 }
 g.putImageData(pix,0,0)
 g.translate(w/2,h/2)
 const circle=(r,col,size,start=0,end=tau)=>{g.beginPath();g.arc(0,0,r,start,end);g.strokeStyle=col;g.lineWidth=size;g.stroke()}
 const line=(x,y,a,b,size,col)=>{g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.lineWidth=size;g.strokeStyle=col;g.stroke()}
 for(let i=-6;i<=6;i++){
 let u=i*183
 line(-w,u,w,u,2.6,'#23343c');line(u,-w,u,w,2.6,'#23343c')
 line(-w,u+2,w,u+2,.8,'#829293');line(u+2,-w,u+2,w,.8,'#829293')
 for(let j=-6;j<=6;j++)for(let dx of [-6,6])for(let dy of [-6,6]){
 g.fillStyle='#243845';g.beginPath();g.arc(u+dx,183*j+dy,1.22,0,tau);g.fill()
 }
 }
 circle(843,'#25373c',166);circle(751,'#151f24',9);circle(738,'#a4b1ad',3);circle(742,'#13222a',1)
 circle(675,'#bac7b9',2.1);circle(503,'#829391',2.25)
 circle(238,'#73888d',1.8);circle(258,'#1a2d32',2.2)
 circle(150,'#b7c8c4',4.5);circle(138,'#9aafaa',1.2)
 for(let i=0;i<240;i++){
 g.save();g.rotate(i*tau/240)
 let n=i%5===0
 line(0,733,0,n?688:720,n?3:1.4,n?'#cbded4':'#829796')
 if(i%2===0)line(0,505,0,n?492:501,n?2.5:1,'#91a3a1')
 if(i%10===0)line(0,229,0,244,2,'#73878b')
 if(i%30===0){
 circle(765,'#ed8042',15,0,PI*.161)
 for(let j=0;j<7;j++)line(-j*10,761,-j*10-4,771,4,'#ef9954')
 circle(157,'#e89150',5,.043,.35)
 circle(259,'#c6cdc2',3,.35,.42)
 }
 if(i%60===0){
 line(0,174,0,219,2.6,'#90aaa9');line(0,306,0,446,2.6,'#8aa1a4')
 line(0,540,0,673,2,'#bccac2');line(-48,583,48,583,1.6,'#a6b5ae')
 for(let j=-1;j<=1;j+=2)line(0,161,j*9,176,2,'#b9c2b9')
 }
 g.restore()
 }
 g.font='bold 20px monospace';g.fillStyle='#afbab6';g.textAlign='center'
 for(let i=0;i<8;i++){g.save();g.rotate((i+.5)*PI/4);g.fillText('0'+(i+1),0,-639);g.restore()}
 g.save();g.rotate(PI*.5);g.transform(1,0,-.29,1,0,0)
 g.fillStyle='#819397'
 for(let i=-1;i<=1;i++)g.fillRect(i*23-7,-43,14,86)
 g.restore()
 g.globalAlpha=.18
 for(let n=0;n<850;n++){
 let x=(random()-.5)*w,y=(random()-.5)*w
 line(x,y,x+random()*46-18,y+random()*48-26,random()*1.55,'#acb8ba')
 }
 })
}
export function dojo(scene,renderer){
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08
 scene.background=new T.Color(0x233949);scene.fog=new T.FogExp2(0x293e4a,.055)
 environment(scene,renderer,.49)
 const direct=keyLight(scene,renderer,{pos:[4.6,8,3.8],color:0xffebd5,power:3.51,res:2048})
 const fill=new T.DirectionalLight(0x86dbff,2.45);fill.position.set(-3.1,3.2,-1.8);scene.add(fill)
 const rim=new T.DirectionalLight(0xffae76,1.31);rim.position.set(-1,1,4);scene.add(rim)
 const floor=mesh(scene,new T.PlaneGeometry(12.2,12.2),new T.MeshStandardMaterial({map:markFloor(),roughness:.57,metalness:.33}),[0,0,0],[-PI/2,0,0])
 floor.receiveShadow=true
 const brass=0xaf5c2e,graphite=0x1e2b36,slate=0x293c4a,steel=0x405460,dark=0x0e1923
 const gold=glow(0xff9947),ice=glow(0xc7faff),teal=glow(0x48e5cf)
 const {box,cyl,beam,finish}=buildSet(scene)
 const rect=(x,y,z,sx,sy,sz,m,r)=>box([x,y,z],[sx,sy,sz],m,r)
 rect(0,-.18,0,23,.33,23,graphite)
 for(let i=0;i<8;i++){
 const ang=i*PI/4,face=(x=0,y=0,z=8.3)=>[x*cos(ang)-z*sin(ang),y,-z*cos(ang)-x*sin(ang)]
 const slab=(x,y,z,w,h,d,mat)=>box(face(x,y,z),[w,h,d],mat,[0,ang,0])
 const bar=(x,y,xx,yy,z,d,mat)=>beam(face(x,y,z),face(xx,yy,z),d,d,mat)
 slab(0,3.4,8.45,7.04,7.6,.24,dark)
 slab(0,.41,7.75,6.67,.82,.72,slate)
 slab(0,.87,7.75,6.6,.08,.79,graphite)
 slab(0,.243,7.38,6.32,.038,.07,ice)
 slab(0,3.345,8.13,6.99,.36,.55,graphite)
 slab(0,3.18,7.79,6.8,.03,.04,ice)
 slab(0,5.9,7.58,6.48,.34,1.55,steel)
 for(let j=-3;j<=3;j++){
 const x=j*.927
 slab(x,.403,7.367,.019,.72,.021,dark)
 slab(x,4.51,8.28,.84,1.764,.085,steel)
 for(let l=0;l<5;l++)slab(x,3.74+l*.32,8.21,.79,.039,.065,dark)
 }
 for(const s of [-1,1]){
 slab(3.22*s,2.83,7.778,.245,6.23,.631,graphite)
 slab(3.216*s,1.94,7.434,.06,1.48,.03,brass)
 slab(3.216*s,2.354,7.41,.031,.56,.048,gold)
 bar(3.25*s,.84,2.17*s,3.31,7.598,.164,steel)
 bar(3.184*s,1.04,2.29*s,3.04,7.493,.035,dark)
 bar(3.274*s,3.43,1.49*s,5.79,7.641,.225,slate)
 }
 if(i%2===0){
 slab(0,2.018,8.171,4.811,2.228,.285,slate)
 slab(-.827,2.087,8.011,2.23,1.84,.051,graphite)
 for(let k=0;k<8;k++)slab(1.437,1.229+.175*k,8.017,1.223,.058,.058,dark)
 printed(scene,'0'+(1+i/2),face(-.767,2.057,7.977),[0,ang,0],1.862,1.673,{width:512,height:512,ink:'#c2d8d3',opacity:.75,weight:850})
 printed(scene,'N O V A',face(1.469,2.801,7.976),[0,ang,0],1.226,.249,{opacity:.83})
 slab(1.39,1.112,7.99,1.21,.071,.068,brass)
 }else{
 const glass=new T.MeshBasicMaterial({map:atlas(16,256,(g,w,h)=>{
 const gradient=g.createLinearGradient(0,0,0,h)
 gradient.addColorStop(0,'#98cfd9');gradient.addColorStop(.44,'#548595');gradient.addColorStop(1,'#1e313f')
 g.fillStyle=gradient;g.fillRect(0,0,w,h)
 }),fog:true})
 mesh(scene,new T.PlaneGeometry(6.56,2.16),glass,face(0,2.038,8.293),[0,ang,0])
 for(let k=-5;k<=5;k++)slab(k*.558,2.08,8,.086,2.156,.17,graphite)
 for(let k=0;k<6;k++)slab(0,1.104+k*.308,8.15,6.56,.036,.09,slate)
 }
 for(let k=-3;k<=3;k++)slab(k*.79,.593,6.631,.028,1.206,.028,graphite)
 for(let y of [.3,1.136])slab(0,y,6.634,5.29,.036,.04,steel)
 slab(0,1.179,6.624,5.29,.029,.065,graphite)
 slab(-2.42,1.184,6.606,.398,.04,.073,brass)
 slab(2.42,1.184,6.606,.398,.04,.073,brass)
 slab(0,.051,5.57,4.64,.1,.282,dark)
 for(let k=-3;k<=3;k++)slab(k*.642,.108,5.583,.54,.011,.061,k===0?teal:ice)
 }
 for(let i=0;i<36;i++){
 const a=tau*i/36
 cyl([5.273*cos(a),.016,5.273*sin(a)],.046,.028,graphite,undefined,8)
 }
 for(let i=0;i<4;i++){
 const a=PI/2*i
 const shape=new T.TorusGeometry(4.99,.017,6,64,PI*.456);mesh(scene,shape,ice,[0,.009,0],[-PI/2,0,a+.08])
 }
 rect(0,6.03,0,19,.24,19,graphite)
 for(let j=-4;j<=4;j++)rect(j*1.712,5.834,0,.18,.227,15,steel)
 for(let j of [-1,1])rect(j*2.54,5.701,0,.421,.07,11,ice)
 finish(false)
 const dustTick=dust(scene,{count:360,width:.013,opacity:.22})
 return t=>dustTick(t)
}
