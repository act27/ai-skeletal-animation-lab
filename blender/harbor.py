"""离线构建「雾港」训练员。只引入 CC0 的网格数据和原项目自制的运动手套、鞋底。"""
from pathlib import Path
import sys, bpy, bmesh, json
D=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(D/'blender'))
from harbor_form import *
from math import exp
from trackshoe import make
tag=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '雾港一'
assert tag.isalnum()
runtime='game' in sys.argv or 'crowd' in sys.argv
crowd='crowd' in sys.argv
if runtime:tag+='远景' if crowd else '实机'
dest=D/'拟合/人物';dest.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.open_mainfile(filepath=str(D/'拟合/手部/指节二.blend'),load_ui=False,use_scripts=False)
bpy.context.preferences.filepaths.save_version=0
rig=bpy.data.objects['Nova'];arm=rig.data
rig.name='Harbor';arm.name='Harbor • 髋胸分离'
for o in list(bpy.data.objects):
 if o!=rig and not o.name.startswith(('Track shoe.','Instep.','Glove','Grip','Thumb')):bpy.data.objects.remove(o,do_unlink=True)
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True);bpy.context.view_layer.objects.active=rig
form=Form()
bpy.ops.object.mode_set(mode='EDIT')
arm.edit_bones['head'].head=(0,.033,1.665)
arm.edit_bones['neck'].head=(0,-.002,1.527)
arm.edit_bones['neck'].tail=arm.edit_bones['head'].head
for s in ['l','r']:
 eye=arm.edit_bones.new('eye.'+s.upper())
 ep=form.skull(form.j[s+'-eye'])
 eye.head=ep;eye.tail=ep+[0,.026,0]
 eye.parent=arm.edit_bones['head']
bpy.ops.object.mode_set(mode='OBJECT')
def rgb(code):
 if type(code)!=str:return tuple(code)
 return tuple((int(code[i:i+2],16)/255)**2.2 for i in [0,2,4])
def material(name,col,rough=.63,metal=.02):
 m=bpy.data.materials.get(name) or bpy.data.materials.new(name)
 m.use_nodes=True
 c=rgb(col)+(1,);m.diffuse_color=c
 n=m.node_tree.nodes.get('Principled BSDF')
 n.inputs['Base Color'].default_value=c;n.inputs['Roughness'].default_value=rough;n.inputs['Metallic'].default_value=metal
 return m
for config in [('carbon','1f2c36'),('woven','293942'),('trim','13222b'),('shell','dad6c4',.52,.14),('race','f79436'),('mint','85f0df'),('skin','c28562',.57,0),('complexion','ffffff',.59,0),('lips','994e43'),('salt','f1e7d7',.29,0),('pupil','070910',.2),('iris','523823',.32),('rim','2a1b18'),('hilite','fff7da',.18),('ink','1f1b1b'),('gold','f8ad41'),('saffron','ed8227'),('oil','273841'),('marine','3d5962'),('pocket','223039'),('seam','0e2027'),('metal','7c8384',.38,.6),('chalk','e9e2ca')]:
 material(*config)
def smooth(o):
 bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(o.data);bm.free();return o
def part(name,verts,faces,mat,groups,sub=0,cols=None):
 if type(groups)==str:groups=[{groups:1}]*len(verts)
 keys=list(dict.fromkeys(mat)) if isinstance(mat,list) else [mat]
 ob=make(rig,name,[tuple(v) for v in verts],faces,keys[0],groups,sub)
 if len(keys)>1:
  for k in keys[1:]:ob.data.materials.append(bpy.data.materials[k])
  ix={k:i for i,k in enumerate(keys)}
  for f,k in zip(ob.data.polygons,mat):f.material_index=ix[k]
 if cols:
  attr=ob.data.color_attributes.new(name='Tones',type='FLOAT_COLOR',domain='POINT')
  for i,col in enumerate(cols):attr.data[i].color=(*rgb(col),1)
 return ob
def fitpart(name,data,mat,sub=0,col=None):
 p,w,polys=data
 idx=dict.fromkeys(i for poly in polys for i in poly)
 idx={i:j for j,i in enumerate(idx)}
 faces=[[idx[i] for i in f] for f in polys]
 if callable(mat):mat=[mat(np.mean([p[i] for i in f],axis=0),f) for f in polys]
 ob=part(name,[p[i] for i in idx],faces,mat,[w[i] for i in idx],sub,[col(i,p[i]) for i in idx] if col else None)
 return ob,list(idx)
def ball(name,loc,r,m,key='head',n=24,k=16):
 vs=[];fs=[]
 for j in range(k+1):
  a=-pi/2+pi*(j+.002)/(k+.004)
  for i in range(n):
   b=2*pi*i/n
   vs.append([loc[0]+r[0]*cos(a)*sin(b),loc[1]+r[1]*cos(a)*cos(b),loc[2]+r[2]*sin(a)])
   if j:
    u=(j-1)*n+i;v=(j-1)*n+(i+1)%n;fs.append((u,u+n,v+n,v))
 return part(name,vs,fs,m,key)
def mix(a,b,t):return tuple(x+(y-x)*sat(t) for x,y in zip(rgb(a),rgb(b)))
def tone(i,v):
 x,y,z=form.p[i];x=abs(x)
 c='c4835f'
 def patch(a,b,r,s):return exp(-((x-a)/r)**2-((z-b)/s)**2)
 c=mix(c,'a35448',.5*patch(.038,1.548,.024,.018)+.28*patch(0,1.53,.015,.008))
 c=mix(c,'5f3024',.62*patch(.031,1.574,.025,.012))
 c=mix(c,'441f1d',.80*patch(.032,1.577,.014,.0023)*ease(.121,.137,y))
 c=mix(c,'46201a',.53*patch(.007,1.527,.007,.0037))
 c=mix(c,'794332',.49*patch(.049,1.50,.018,.034))
 c=mix(c,'ce9268',.41*patch(.031,1.591,.025,.008))
 c=mix(c,'efad7c',.33*patch(.046,1.551,.016,.015))
 c=mix(c,'995d4d',.55*patch(.068,1.54,.016,.045))
 bristle=min(1,ease(1.521,1.48,z)*ease(.054,.098,y)+.82*ease(1.54,1.494,z)*ease(.024,.048,x)+.62*patch(.01,1.514,.021,.007))
 c=mix(c,'46332b',.53*bristle*ease(1.43,1.462,z))
 c=mix(c,'8c4032',ease(.025,.016,x)*ease(.016,.004,abs(z-1.502))*ease(.133,.149,y))
 c=mix(c,'442125',ease(1.495,1.50,z)*ease(1.505,1.501,z)*ease(.025,.016,x)*ease(.154,.146,y))
 c=mix(c,'562722',ease(.026,.017,x)*ease(.155,.144,y)*patch(.002,1.501,.032,.0045))
 c=mix(c,'692d25',ease(.143,.127,y)*patch(.008,1.527,.008,.003))
 c=mix(c,'995f49',.6*ease(1.502,1.444,z))
 return c
def unit(c,f):
 x,y,z=c
 if z<.24:return 'trim'
 if z<.98:return 'oil'
 return 'carbon' if z>1.175 and abs(x)>.19 else 'woven'
body,l=fitpart('Harbor | joggers',form.shell(),unit,1)
head,ix=fitpart('Expression',form.face(),'complexion',0 if runtime else 1,tone)
for s in ['l','r']:
 c=form.skull(form.j[s+'-eye'])
 ball('Eye.'+s,c,(.01515,.01545,.01455),'salt','eye.'+s.upper())
 for v,key,rx,ry in [(0,'rim',.0067,.0016),(.0004,'iris',.0058,.0017),(.00084,'pupil',.003,.00162)]:ball('Eye.'+s+key,c+[.0003 if s=='l' else -.0003,.0145+v,-.00068],(rx,ry,rx),key,'eye.'+s.upper(),n=24,k=10)
 ball('Eye.'+s+'dot',c+[-.0019,.01732,.00106],(.00107,.00048,.00107),'hilite','eye.'+s.upper(),n=12,k=7)
for file in ['harbor_hair','harbor_kit','harbor_face']:
 if (D/('blender/'+file+'.py')).is_file():
  exec(compile((D/('blender/'+file+'.py')).read_text(),file,'exec'),globals())
rig['sleeveProxy']=[0.,-.061,.006,.103]
rig['production']='雾港 · 陆澈 / 运动训练员'
rig['source']='MakeHuman Community HM08 CC0, MPFB2 30c159e. Outfit, grooming, rig modifications and accessories by the lab.'
for b in arm.bones:b['joint']=b.name
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);bpy.context.view_layer.objects.active=rig
if runtime:
 exec(compile((D/'blender/harbor_game.py').read_text(),'harbor_game.py','exec'),globals())
else:bpy.ops.wm.save_as_mainfile(filepath=str(dest/(tag+'.blend')),compress=True)
bpy.ops.export_scene.gltf(filepath=str(dest/(tag+'.glb')),export_format='GLB',export_animations=False,export_apply=True,export_extras=True,export_yup=True,export_vertex_color='ACTIVE')
