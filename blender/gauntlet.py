"""运动手套。复用鞋底三版的身体，建立掌、拇指对掌和可独立控制的三个指节。"""
import bpy,bmesh,sys,json
from pathlib import Path
from math import pi,sin,cos
D=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(D/'blender'))
from trackshoe import make
cfg=json.loads((D/'src/data/grasp.json').read_text())
dest=D/'拟合/手部';dest.mkdir(exist_ok=True,parents=True)
tag=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '指节一'
assert tag.isalnum()
bpy.ops.wm.open_mainfile(filepath=str(D/'拟合/鞋底/分掌三.blend'),load_ui=False,use_scripts=False)
bpy.context.preferences.filepaths.save_version=0
rig=bpy.data.objects['Nova'];arm=rig.data
for o in list(bpy.data.objects):
 if o.name.startswith(('Glove','Grip','Thumb')):bpy.data.objects.remove(o,do_unlink=True)
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True);bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='EDIT')
digit=cfg['digits']+[[6,21,27,28,24,19,12.7]]
def xyz(u,v,w):
 return ((.221-u*.001)*sg,w*.001,.908-v*.001)
def digit_names(i):
 f='finger'+str(i) if i<4 else 'thumb'
 return [f+'.'+side,f+'_mid.'+side,f+'_end.'+side]
for side,sg in [('L',-1),('R',1)]:
 for i,k in enumerate(['rollA','rollB','rollC','carpal']):
  b=arm.edit_bones.new(k+'.'+side)
  v=[-173,-96,-32,0][i]
  b.head=xyz(0,v,0);b.tail=xyz(0,v+24,0);b.parent=arm.edit_bones['elbow.'+side]
 for i,(x,y,z,a,b,c,t) in enumerate(digit):
  parent=arm.edit_bones['hand.'+side]
  for k,L in zip(digit_names(i),[a,b,c]):
   bone=arm.edit_bones.get(k) or arm.edit_bones.new(k)
   bone.head=xyz(x,y,z);bone.tail=xyz(x,y+L,z)
   bone.parent=parent;bone.use_connect=False;bone.roll=0
   parent=bone;y+=L
bpy.ops.object.mode_set(mode='OBJECT')
for b in arm.bones:b['joint']=b.name
def ring(name,rows,mat,weights,N=16,flat=.87,sub=0):
 vs=[];faces=[];groups=[]
 def shape(x):return (abs(x)**flat)*(1 if x>0 else -1)
 for j,(u,v,w,r,h) in enumerate(rows):
  for i in range(N):
   a=2*pi*i/N;t=u+r*shape(cos(a))
   vs.append(xyz(t,v,w+h*shape(sin(a))))
   groups.append(weights(v,t) if callable(weights) else {weights:1})
   if j:
    x=(j-1)*N+i;y=(j-1)*N+(i+1)%N
    faces.append((x,y,y+N,x+N))
 faces.extend([tuple(reversed(range(N))),tuple(range(len(vs)-N,len(vs)))])
 o=make(rig,name,vs,faces,mat,groups,sub)
 bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);bm.to_mesh(o.data);bm.free()
 return o
def trans(z,a,b):
 t=max(0,min(1,(z-a)/(b-a)));return t*t*(3-2*t)
for side,sg in [('L',-1),('R',1)]:
 hand='hand.'+side;elbow='elbow.'+side
 def sleeve(v,u):
  k=trans(v,-30,-3)
  return {hand:k,elbow:1-k}
 name='Glove'+side
 ring(name+'_Seal',[(0,v,0,r,w) for v,r,w in [(-35,29,31),(-32,38,39),(-22,38,39),(-12,36,36),(-4,32,33),(2,26,31),(7,24,30)]],'trim',sleeve,24,.96,1)
 ring(name+'_Reflector',[(0,v,0,r,r+1) for v,r in [(-27,38),(-26,38.6),(-23,38.6),(-22,38)]],'mint',sleeve,24,.96)
 ring(name+'_Palm',[(-2,v,w,a,b) for v,w,a,b in [
 (-7,0,23,29),(1,1,28,32),(9,1,25,32),(22,3,22,36),(36,4,22,40),(52,3,21,41.5),
 (65,1,20,42.2),(77,1,18,42),(84,3,15,38),(90,8,11,28),(94,12,5,21)
 ]],'trim',hand,28,.81,1)
 ring(name+'_Back',[(u,v,w,a,b) for v,u,w,a,b in [(8,-24,2,3,19),(16,-25,2,5,26),(35,-23,4,6,30),(57,-21,4,6,34),(68,-20,2,4,33),(73,-18,1,2,29)]],'woven',hand,20,.64,1)
 for n in range(3):
  w=10-8*n
  ring(name+'_Tack',[(u,v,w+shift,r,h) for v,u,r,h,shift in [(21,-29,1,1,0),(25,-29.5,1.2,2.2,0),(35,-29,1.4,2.6,5),(54,-27,1.3,2.2,8),(58,-25,1,1,8)]],['race','race','shell'][n],hand,8,.88)
 for i,(x,y,z,a,b,c,r) in enumerate(digit):
  A,B,C=digit_names(i)
  label=('Grip'+str(i) if i<4 else 'Thumb')+side
  def weight(v,u):
   # Extra loops around both hinges keep the outside of the bent glove round.
   s=v-y
   for d,src,dst,span in [(0,hand,A,.68*r),(a,A,B,.61*r),(a+b,B,C,.56*r)]:
    if s<=d+span:
     k=trans(s,d-span,d+span)
     return {src:1-k,dst:k}
   return {C:1}
  half=r*.953
  if i==4:half=12.3
  rows=[(-8,.85),(-5,.99),(0,1.06),(5,1.02),(a*.44,1.),(a-6,.90),(a-3,.918),(a,.95),(a+3,.947),(a+6,.93),(a+b*.58,.92),(a+b-4,.87),(a+b,.895),(a+b+4,.86),(a+b+c*.49,.86),(a+b+c-6,.79),(a+b+c-3,.65),(a+b+c-1,.42),(a+b+c,.15)]
  ring(label+'_Flex',[(x,y+d,z,r*k,half*k) for d,k in rows],'carbon',weight,16,.917)
  ring(label+'_Pad',[(x-r*f,y+d,z,R*r,W*half) for d,f,R,W in [(3,.82,.18,.48),(6,.92,.27,.78),(a*.56,.95,.28,.74),(a-6,.9,.23,.63),(a-4,.83,.15,.49)]],'woven',A,12,.77,1)
  if i!=4:
   ring(label+'_Guard',[(x-r*f,y+d,z,R*r,W*half) for d,f,R,W in [(-14,1.4,.36,.72),(-10,1.5,.68,.84),(-4,1.5,.68,.91),(1,1.21,.47,.91),(4,.92,.22,.62)]],'race' if i in (0,1) else 'woven',hand,12,.75,1)
   ring(label+'_Tip',[(x-r*f,y+a+b+d,z,R*r,W*half) for d,f,R,W in [(3,.77,.16,.5),(6,.82,.18,.67),(c-7,.8,.17,.63),(c-4,.69,.11,.42)]],'trim',C,10,.78)
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True);bpy.context.view_layer.objects.active=rig
for side in ['L','R']:
 order=[('elbow',-247),('rollA',-170),('rollB',-97),('rollC',-31),('carpal',-5),('hand',12)]
 for o in list(bpy.data.objects):
  if not (o.name.startswith('Sleeve.'+side) or o.name.startswith('Glove'+side+'_Seal') or o.name.startswith('Glove'+side+'_Reflector')):continue
  g={k:o.vertex_groups.get(k+'.'+side) or o.vertex_groups.new(name=k+'.'+side) for k,t in order}
  for ve in o.data.vertices:
   x=1000*(.908-ve.co.z)
   if x<order[0][1] or x>order[-1][1]:continue
   for (k,t),(n,f) in zip(order,order[1:]):
    if t<=x<=f:
     for idx in [item.group for item in ve.groups]:o.vertex_groups[idx].remove([ve.index])
     w=(x-t)/(f-t)
     g[k].add([ve.index],1-w,'REPLACE')
     g[n].add([ve.index],w,'REPLACE')
     break
  o.data.update()
assert len(arm.bones)==58,len(arm.bones)
bpy.ops.wm.save_as_mainfile(filepath=str(dest/(tag+'.blend')),compress=True)
bpy.ops.export_scene.gltf(filepath=str(dest/(tag+'.glb')),export_format='GLB',export_animations=False,export_apply=True,export_extras=True,export_yup=True)
