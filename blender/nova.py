"""Generate an original track athlete in Blender. No scene or add-ons are required."""
from pathlib import Path
from math import pi, sin, cos
import bpy, json
D=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=60
scene.unit_settings.system='METRIC'
palette={
 'carbon':('182134',.34,.25),'woven':('293955',.64,.06),'race':('fc532d',.33,.22),
 'shell':('e7eced',.29,.38),'mint':('53e6d4',.3,.15),'glass':('073244',.16,.8),
 'trim':('101624',.44,.45),'stripe':('fda641',.3,.2)}
mats={}
for key,(code,rough,metal) in palette.items():
 m=bpy.data.materials.new(key); m.use_nodes=True
 c=tuple((int(code[i:i+2],16)/255)**2.2 for i in [0,2,4])+(1,)
 sh=m.node_tree.nodes.get('Principled BSDF')
 m.diffuse_color=c;sh.inputs['Base Color'].default_value=c
 sh.inputs['Roughness'].default_value=rough;sh.inputs['Metallic'].default_value=metal
 mats[key]=m
arm=bpy.data.armatures.new('Nova • deformation')
rig=bpy.data.objects.new('Nova',arm)
scene.collection.objects.link(rig);bpy.context.view_layer.objects.active=rig
rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
def bone(n,p,a,b):
 x=arm.edit_bones.new(n);x.head=a;x.tail=b
 if p:x.parent=arm.edit_bones[p]
bone('root',None,(0,0,.98),(0,0,1.10))
bone('spine','root',(0,0,1.1),(0,0,1.48))
bone('neck','spine',(0,0,1.48),(0,.018,1.615))
bone('head','neck',(0,.018,1.615),(0,.018,1.83))
for side,x in [('L',-1),('R',1)]:
 def pair(n,p,a,b):
  bone(n+'.'+side,p if p in ['root','spine'] else p+'.'+side,(x*a[0],*a[1:]),(x*b[0],*b[1:]))
 pair('hip','root',(.097,0,.98),(.097,0,.52))
 pair('knee','hip',(.097,0,.52),(.097,0,.096))
 pair('ankle','knee',(.097,0,.096),(.097,.123,.038))
 pair('toe','ankle',(.097,.123,.038),(.097,.209,.038))
 pair('clavicle','spine',(.03,0,1.46),(.221,0,1.473))
 pair('shoulder','clavicle',(.221,0,1.473),(.221,0,1.167))
 pair('elbow','shoulder',(.221,0,1.167),(.221,0,.908))
 pair('hand','elbow',(.221,0,.908),(.221,.01,.814))
 for i in range(4):
  y=.046-.024*i
  pair('finger'+str(i),'hand',(.221,y,.841),(.218,y,.76+.013*abs(i-1)))
 pair('thumb','hand',(.221,.035,.874),(.195,.067,.824))
bpy.ops.object.mode_set(mode='OBJECT')
for b in arm.bones:b['joint']=b.name
arm.display_type='OCTAHEDRAL'
def blend(a,b,k):return {a:1-k,b:k}
def weight(w):return {w:1.} if isinstance(w,str) else w
def loft(name,rows,color,weights,N=32,sub=1,pattern=None):
 # rings from bottom to top. row = height, lateral radius, sagittal radius, x, y
 vs=[];fs=[];groups={};ids=[]
 for i,(z,rx,ry,x,y) in enumerate(rows):
  for n in range(N):
   t=2*pi*n/N
   for g,w in weight(weights(z) if callable(weights) else weights).items():
    if w>0:groups.setdefault(g,[]).append((len(vs),w))
   vs.append((x+rx*cos(t),y+ry*sin(t),z))
   if i:
    a=(i-1)*N+n;b=(i-1)*N+(n+1)%N
    fs.append((a,b,b+N,a+N));ids.append(pattern(i,n,t) if pattern else color)
 fs.extend([tuple(reversed(range(N))),tuple(range(len(vs)-N,len(vs)))])
 ids.extend([color,color])
 me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.update()
 o=bpy.data.objects.new(name,me);scene.collection.objects.link(o);o.parent=rig
 names=list(dict.fromkeys(ids))
 for m in names:me.materials.append(mats[m])
 for f,mat in zip(me.polygons,ids):f.material_index=names.index(mat);f.use_smooth=True
 for g,items in groups.items():
  v=o.vertex_groups.new(name=g)
  for j,w in items:v.add([j],w,'REPLACE')
 if sub:
  mod=o.modifiers.new('Silhouette','SUBSURF');mod.levels=sub;mod.render_levels=sub
 m=o.modifiers.new('Skin','ARMATURE');m.object=rig;m.use_deform_preserve_volume=False
 return o
def sphere(n,loc,r,c,w,steps=12):
 x,y,z=loc;a,b,h=r
 return loft(n,[(z+h*sin(t),a*cos(t),b*cos(t),x,y) for t in [(i/steps-.5)*pi*.98 for i in range(steps+1)]],c,w,24,0)
def interp(z,a,b):return max(0,min(1,(z-a)/(b-a)))
def body(z):return blend('root','spine',interp(z,.99,1.23))
loft('Race suit',[(z,a,b,0,y) for z,a,b,y in [
 (.875,.068,.055,0),(.911,.144,.102,-.019),(.968,.168,.13,-.019),(1.025,.16,.116,-.012),
 (1.085,.147,.099,-.009),(1.14,.137,.093,0),(1.20,.143,.10,.003),(1.26,.162,.112,.004),
 (1.32,.19,.121,.006),(1.37,.204,.132,.009),(1.407,.207,.135,.008),(1.452,.204,.117,.003),
 (1.49,.212,.085,0),(1.525,.128,.071,0),(1.55,.07,.059,0)]],'woven',body,48,2,
 lambda i,n,t:('carbon' if abs(cos(t))>.81 else 'woven') if i<8 else ('race' if i>=12 or abs(cos(t))<.62 else 'carbon'))
for z,a,b,c,h in [(1.056,.156,.115,'trim',.031),(1.071,.154,.112,'mint',.004),(1.517,.092,.089,'carbon',.064),(1.55,.087,.085,'mint',.009)]:
 loft('Binding',[(z+k*h,a,b,0,-.009 if z<1.2 else 0) for k in [-.49,-.44,.44,.49]],c,body)
loft('Neck',[(z,.065,.068,0,.007) for z in [1.49,1.57,1.65]],'carbon','neck')
loft('Aero cap',[(z,a,b,0,y) for z,a,b,y in [
 (1.568,.052,.052,.055),(1.584,.072,.086,.035),(1.62,.092,.109,.024),(1.66,.107,.126,.013),
 (1.69,.112,.138,.007),(1.735,.109,.137,.005),(1.782,.097,.122,.002),(1.817,.058,.074,.005),(1.829,.02,.033,.005)]],'shell','head',48,2,
 lambda i,n,t:'trim' if i<3 else 'race' if abs(cos(t))<.15 else 'shell')
loft('Visor',[(z,a,b,0,y) for z,a,b,y in [
 (1.624,.062,.081,.067),(1.645,.095,.097,.053),(1.672,.11,.108,.047),(1.715,.114,.109,.047),
 (1.737,.108,.106,.042),(1.743,.098,.101,.039)]],'glass','head',48,2,
 lambda i,n,t:'mint' if i==2 and sin(t)>.83 else 'glass')
for side,x in [('L',-1),('R',1)]:
 suf='.'+side
 hip,knee,ankle,toe,upper,lower,hand=[n+suf for n in ['hip','knee','ankle','toe','shoulder','elbow','hand']]
 def legs(z):
  if z>.88:return blend(hip,'root',interp(z,.88,1.06))
  if z<.19:return blend(ankle,knee,interp(z,.054,.165))
  return blend(knee,hip,interp(z,.465,.59))
 loft('Kinetic tights'+suf,[(z,a,b,x*cx,y) for z,a,b,cx,y in [
 (.072,.034,.04,.097,0),(.11,.035,.037,.097,0),(.16,.034,.039,.097,-.002),(.215,.039,.047,.097,-.009),
 (.29,.058,.071,.099,-.014),(.357,.066,.077,.101,-.018),(.409,.064,.068,.1,-.012),
 (.465,.048,.053,.098,-.003),(.493,.051,.057,.097,.004),(.52,.055,.063,.097,.009),
 (.544,.057,.065,.097,.009),(.583,.064,.074,.097,.008),(.64,.077,.096,.098,.01),
 (.739,.089,.112,.1,.008),(.83,.092,.118,.102,0),(.91,.089,.122,.096,-.011),
 (.96,.086,.114,.09,-.018),(1,.062,.086,.09,-.012),(1.025,.045,.048,.086,-.012)]],
 'carbon',legs,32,2,lambda i,n,t:'mint' if i==3 else 'shell' if 4<=i<=6 and sin(t)>.25 else 'race' if (11<i<16 and cos(t)*x>.78) else 'woven' if 7<=i<=10 or i>=15 else 'carbon')
 for z,c,a,b,h in [(.059,'trim',.061,.14,.065),(.023,'shell',.064,.146,.038),(.007,'race',.063,.142,.014)]:
  o=loft('Track shoe'+suf,[(z+h*f,a*k,b*k,.097*x,.065) for f,k in [(-.5,.88),(-.44,1),(.25,1),(.5,.92)]],c,ankle)
  g=o.vertex_groups.new(name=toe)
  for v in o.data.vertices:
   k=interp(v.co.y,.085,.156);g.add([v.index],k,'REPLACE');o.vertex_groups[ankle].add([v.index],1-k,'REPLACE')
 sphere('Instep'+suf,(.097*x,.019,.095),(.054,.084,.054),'carbon',ankle)
 def arms(z):
  if z>1.43:return blend(upper,'clavicle'+suf,interp(z,1.44,1.56)*.63)
  if z<1:return blend(hand,lower,interp(z,.888,.939))
  return blend(lower,upper,interp(z,1.123,1.215))
 loft('Sleeve'+suf,[(z,a,b,.221*x,y) for z,a,b,y in [
 (.882,.032,.033,0),(.924,.031,.035,0),(.938,.034,.039,0),(.952,.035,.04,0),
 (1.011,.042,.047,0),(1.073,.053,.06,.003),(1.12,.049,.055,0),(1.148,.042,.042,0),
 (1.168,.043,.046,-.005),(1.19,.044,.049,0),(1.225,.049,.057,.003),(1.289,.058,.07,.005),
 (1.341,.056,.066,0),(1.39,.067,.072,0),(1.445,.079,.083,0),(1.487,.073,.077,0),
 (1.522,.049,.057,0),(1.538,.016,.02,0)]],'carbon',arms,32,2,lambda i,n,t:
 'mint' if i==3 else 'shell' if 3<i<7 or (i>13 and x*cos(t)>.25) else 'race' if i>=13 else 'carbon')
 sphere('Glove'+suf,(.221*x,.009,.862),(.034,.054,.066),'trim',hand)
 for i in range(4):
  sphere('Grip'+str(i)+suf,(.217*x,.046-.024*i,.809+.006*abs(i-1)),(.017,.013,.039-.004*abs(i-1)),'carbon','finger'+str(i)+suf)
 sphere('Thumb'+suf,(.201*x,.054,.85),(.02,.022,.036),'race','thumb'+suf)
 for xx,r,c in [(.108,.044,'trim'),(.116,.033,'race'),(.122,.016,'mint')]:
  sphere('Comms'+suf,(xx*x,.008,1.682),(.012,r,r),c,'head')
# Flat start grid for later export checks
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True);bpy.context.view_layer.objects.active=rig
bpy.ops.wm.save_as_mainfile(filepath=str(D/'blender/Nova.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(D/'assets/Nova.glb'),export_format='GLB',export_animations=False,export_apply=True,export_extras=True,export_yup=True)
