"""3DPEOPLE 试用角色，只在隔离缓存中做绑定评估。由 people-eval.py 导入，不写回人物文件。"""
from math import pi,sin,cos,degrees,sqrt,atan2,radians
from mathutils import Matrix,Quaternion,Vector
import sys,json,time
from pathlib import Path
import numpy as np
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
if not args:args=['audit']
home=D/'.local/studio/people'
home.mkdir(exist_ok=True,parents=True)
s=bpy.context.scene
def update():bpy.context.view_layer.update()
def xyz(p):return [round(x,6)for x in p]
def vec(f,name):return Vector(f[name][:3])
def quat(f,name):
 a=f[name]
 return Quaternion((a[6],a[3],a[4],a[5])).normalized()
def axis(f,a,b):return (vec(f,b)-vec(f,a)).normalized()
def mid(f):return (vec(f,'thigh_l')+vec(f,'thigh_r'))*.5
def frame(x,y):
 x=x.normalized()
 z=x.cross(y).normalized()
 if z.length<.999:raise ValueError('姿态轴退化')
 y=z.cross(x).normalized()
 return Matrix((x,y,z)).transposed().to_quaternion()
def poseRead():
 return {n:b.matrix.translation.copy()for n,b in rig.pose.bones.items()}
def verts(obj):
 ev=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
 mesh=ev.to_mesh()
 try:
  p=np.empty(len(mesh.vertices)*3,dtype=np.float32)
  mesh.vertices.foreach_get('co',p)
  q=np.array(ev.matrix_world,dtype=np.float64)
  return p.reshape((-1,3))@q[:3,:3].T+q[:3,3]
 finally:ev.to_mesh_clear()
body=max(me,key=lambda x:len(x.data.vertices))
oldHead=poseRead()
firstBasis={b.name:b.matrix_basis.copy()for b in rig.pose.bones}
firstComponents={o.name:verts(o).mean(0).tolist() for o in me if o!=body}
# 两种导入器都把牙列放在颈部附近。本项目只验证闭口身体动作，独立牙列在评估副本中不参与渲染。
if 'unfixed' not in args:
 for item in me:
  if item.name=='Teeth':item.hide_render=True
initial=verts(body)
armQ=rig.matrix_world.to_quaternion()
rest={b.name:b.matrix_local.copy()for b in rig.data.bones}
q0={k:r.to_quaternion().normalized()for k,r in rest.items()}
parents={b.name:(b.parent.name if b.parent else None) for b in rig.data.bones}
# 原始动作的第 1 帧含辅助骨动画。先解除动作并按数据骨绑定构造，不把显示的 T 姿误当成绑定矩阵。
for obj in [rig,*me]:obj.animation_data_clear()
for pb in rig.pose.bones:
 pb.matrix_basis=Matrix.Identity(4);pb.rotation_mode='QUATERNION'
update()
p0=verts(body)
shift=-p0[:,2].min()
rig.pose.bones['Pelvis'].location=q0['Pelvis'].inverted()@(armQ.inverted()@Vector((0,0,shift)))*100
update()
vBind=verts(body)
anchor=poseRead()
used={}
for obj in me:
 groups={g.index:g.name for g in obj.vertex_groups}
 for v in obj.data.vertices:
  for g in v.groups:
   if g.weight>.00001:
    name=groups[g.group]
    used[name]=used.get(name,0)+1
nub={k:{'weighted':used.get(k,0),'firstFrameM':round(.01*(oldHead[k]-oldHead[parents[k]]).length,5),'bindM':round(.01*(v-anchor[parents[k]]).length,5)} for k,v in anchor.items() if 'Nub' in k}
print('AUX',[(k,d) for k,d in nub.items() if k in ['L_IndexNub','L_ThumbNub','L_Toe0Nub']])
print('HEIGHT',shift,vBind[:,2].min(),vBind[:,2].max())
# 先按绑定姿态分脚和手，避免交叉步时顶点归错边。
xcenter=(rig.matrix_world@anchor['Pelvis']).x
feet=[]
for sign in [1,-1]:feet.append(np.flatnonzero(((vBind[:,0]-xcenter)*sign>0)&(vBind[:,2]<.18)))
assert min(map(len,feet))>20
links={'pelvis':'Pelvis','spine_01':'Spine','spine_02':'Spine1','spine_03':'Spine2','neck_01':'Neck','Head':'Head'}
tips={}
fingers=['thumb','index','middle','ring','pinky']
for e in 'lr':
 pre=e.upper()+'_'
 for a,b in {'clavicle':'Clavicle','upperarm':'UpperArm','lowerarm':'Forearm','hand':'Hand','thigh':'Thigh','calf':'Calf','foot':'Foot','ball':'Toe0'}.items():links[a+'_'+e]=pre+b
 for a,b in [('thigh','calf'),('calf','foot'),('upperarm','lowerarm'),('lowerarm','hand')]:
  tips[a+'_'+e]=b+'_'+e
 for n in fingers:
  for i in range(4):links[n+str(i+1)+'_'+e]=pre+n.title()+(['1','2','3','Nub'][i])
inv={b:k for k,b in links.items()}
bind={k:list(.01*anchor[b]) for k,b in links.items()}
leg=lambda f:sum((vec(f,a+'_l')-vec(f,b+'_l')).length for a,b in [('thigh','calf'),('calf','foot')])
heel0=(rig.matrix_world@anchor['L_Foot']).z
def palm(f,e):
 return frame(axis(f,'hand_'+e,'middle1_'+e),axis(f,'pinky1_'+e,'index1_'+e))
def fore(f,e):
 return frame(axis(f,'lowerarm_'+e,'hand_'+e),axis(f,'pinky1_'+e,'index1_'+e))
def load(name):return json.loads((home/(name+'.json')).read_text())
def mapped(clip,idx,variant='digits'):
 f=clip['frames'][idx];a=clip['rest']
 has='middle1_l' in f
 ratio=leg(bind)/leg(a)
 target=mid(f)-mid(clip['frames'][0])
 height=heel0+(mid(f).y-vec(a,'foot_l').y)*ratio
 goal=Vector((ratio*target.x,-ratio*target.z,height))
 DQ={}
 for k,b in links.items():
  if k not in f or k not in a:continue
  ref=k
  if k=='spine_01':ref='pelvis'
  base=quat(f,ref)@quat(a,ref).inverted()
  align=Quaternion()
  if variant!='raw':
   if k in tips:align=axis(bind,k,tips[k]).rotation_difference(axis(a,k,tips[k]))
   if k.startswith('hand_'):
    e=k[-1]
    align=axis(bind,'lowerarm_'+e,k).rotation_difference(axis(a,'lowerarm_'+e,k))
   if k.startswith(('foot_','ball_')):
    e=k[-1]
    dirs=[]
    for q in (bind,a):
     d=axis(q,'foot_'+e,'ball_'+e);d.y=0;dirs.append(d.normalized())
    align=dirs[0].rotation_difference(dirs[1])
  DQ[b]=base@align
 for e in 'lr':
  pre=e.upper()+'_'
  for finger in fingers:
   for j in [1,2,3,4]:DQ.pop(links[finger+str(j)+'_'+e],None)
  if not has or variant in ['raw','axes']:continue
  h=palm(f,e)@palm(bind,e).inverted()
  DQ[pre+'Hand']=h
  if variant in ('digits','palm','carry','soft') or variant.startswith(('ease','hinge','relax','flex')):
   DQ[pre+'Forearm']=fore(f,e)@fore(bind,e).inverted()
  for finger in fingers:
   previous=0
   oldRaw=0
   k0=finger+'1_'+e
   p0=vec(bind,k0)
   sign=1 if e=='l' else -1
   targetPalm=palm(bind,e)
   originalPalm=palm(f,e)
   dstIn=targetPalm@Vector((0,0,sign))
   srcIn=originalPalm@Vector((0,0,sign))
   dstForward=targetPalm@Vector((1,0,0))
   srcForward=originalPalm@Vector((1,0,0))
   dstSide=targetPalm@Vector((0,1,0))
   # 同一根手指保持目标掌骨间距，屈伸量取自源片。弯曲面按目标手的指根位置分开。
   spread=(p0-vec(bind,'middle1_'+e)).dot(dstSide)
   forward=(dstForward+dstSide*spread*1.48).normalized()
   for j in [1,2,3]:
    k=finger+str(j)+'_'+e
    name=links[k]
    if variant=='palm':continue
    end=finger+str(j+1)+'_'+e
    orient=DQ[parents[name]] if variant in ['carry','soft'] or variant.startswith(('ease','hinge','relax','flex')) else h
    before=orient@axis(bind,k,end);after=axis(f,k,end)
    if variant.startswith(('hinge','flex')) and finger!='thumb':
     gain=int(variant[5:] if variant.startswith('hinge') else variant[4:])/100
     raw=atan2(after.dot(srcIn),after.dot(srcForward))
     while raw-oldRaw < -pi:raw+=2*pi
     while raw-oldRaw > pi:raw-=2*pi
     delta=max(radians(-4),min(radians([78,93,68][j-1]),raw-oldRaw))
     oldRaw=raw
     angle=previous+delta*gain
     previous=angle
     if variant.startswith('flex'):
      # 从参考动作提取三个相对屈曲量，在目标掌骨的展开方向上逐节施加。
      hinge=(h@forward).cross(srcIn).normalized()
      DQ[name]=Quaternion(hinge,gain*delta)@orient
      continue
     after=h@(forward*cos(angle)+dstIn*sin(angle))
    DQ[name]=before.rotation_difference(after)@orient
 # 由骨骼真实父子关系计算局部旋转。目标大腿的父骨是 Spine，锁骨的父骨是 Neck。
 globalQ={}
 for b in rig.pose.bones:
  k=b.name;p=parents[k]
  source=globalQ[p]@q0[p].inverted()@q0[k] if p else q0[k]
  if 'unfixed' not in args and k.startswith(('Bn_','Be_','PtCns_')):
   b.matrix_basis=firstBasis[k]
   globalQ[k]=source@firstBasis[k].to_quaternion()
   continue
  actual=DQ[k]@q0[k] if k in DQ else source
  if variant.startswith('hinge') and '_Thumb' in k:actual=source.slerp(actual,.62)
  if variant.startswith('flex') and k in DQ and '_Thumb' in k:
   motion=q0[k].inverted()@DQ[p].inverted()@DQ[k]@q0[k]
   actual=source@Quaternion().slerp(motion.normalized(),.32)
  if variant.startswith('relax') and k in DQ and any('_'+n.title() in k for n in fingers):
   # 缩放相对父指节的局部屈曲，不因上游关节已经减幅而在下游补回全部误差。
   amplitude=int(variant[5:])/100
   motion=q0[k].inverted()@DQ[p].inverted()@DQ[k]@q0[k]
   actual=source@Quaternion().slerp(motion.normalized(),amplitude)
  if variant.startswith('ease') and any('_'+n.title() in k for n in fingers):
   amount=int(variant[4:])/100
   actual=source.slerp(actual,amount)
  b.rotation_quaternion=(source.inverted()@actual).normalized()
  globalQ[k]=actual
 root=rig.pose.bones['Pelvis']
 local=rig.matrix_world.inverted()@goal
 shift=.5*(anchor['L_Thigh']+anchor['R_Thigh'])-anchor['Pelvis']
 root.location=q0['Pelvis'].inverted()@(local-rest['Pelvis'].translation-DQ['Spine']@shift)
 update()
 return f,goal
def measure(f,goal):
 pose=poseRead()
 model={k:list(.01*pose[b])for k,b in links.items()}
 vertsNow=verts(body)
 ankle=[float(vertsNow[g,2].min())for g in feet]
 angle={k:round(degrees(axis(model,k,e).angle(axis(f,k,e))),3)for k,e in tips.items()}
 lengths={k:round(abs((vec(model,k)-vec(model,v)).length-(vec(bind,k)-vec(bind,v)).length)*1000,4)for k,v in tips.items()}
 finger={}
 wrist={}
 for e in 'lr':
  wrist[e]=round(degrees(axis(model,'lowerarm_'+e,'hand_'+e).angle(axis(model,'hand_'+e,'middle1_'+e))),3)
  for n in fingers:
   for j in [1,2,3]:
    a=n+str(j)+'_'+e;b=n+str(j+1)+'_'+e
    if b in f:finger[a]=round(degrees(axis(model,a,b).angle(axis(f,a,b))),3)
 midNow=rig.matrix_world@(.5*(pose['L_Thigh']+pose['R_Thigh']))
 return dict(sole=ankle,axis=angle,length=lengths,finger=finger,wrist=wrist,hipErrorMM=(midNow-goal).length*1000)
out=home/'test';out.mkdir(exist_ok=True)
def audit():
 records=[]
 for name in ['f_walk_neutral','f_run_neutral','f_walk_to_run','f_run_stop','accad-B03','accad-C03','accad-C05']:
  clip=load(name)
  for variant in (['raw','axes','palm','digits'] if not name.startswith('accad') else ['raw','axes']):
   rows=[]
   for i in range(len(clip['frames'])):
    f,p=mapped(clip,i,variant);rows.append(measure(f,p))
   vals=lambda k:[v for r in rows for v in r[k].values()]
   print('BINDCHECK',name,variant,len(rows),round(max(vals('axis')),3),round(max(vals('length')),4),round(max(vals('finger')or[0]),3),round(max(vals('wrist')),2),round(max(q['hipErrorMM']for q in rows),3),round(1000*min(min(q['sole'])for q in rows),2),flush=True)
   records.append(dict(name=name,variant=variant,rows=rows))
 (out/'bind-check.json').write_text(json.dumps(dict(nubs=nub,used=used,files=records)))
if args[0]=='audit':audit()
if args[0]=='components':
 f,c=mapped(load('f_run_neutral'),8,'carry')
 corrected={o.name:verts(o).mean(0).tolist()for o in me if o!=body}
 (out/'components.json').write_text(json.dumps(dict(nub=nub,first=firstComponents,corrected=corrected,hidden=[o.name for o in me if o.hide_render]),indent=1))
if args[0] in ['preview','film','hands']:
 exec(compile((D/'blender/people-render.py').read_text(),'people-render.py','exec'),globals())

if args[0] in ['mesh','mesh-seq']:
 exec(compile((D/'blender/people-measure.py').read_text(),'people-measure.py','exec'),globals())
