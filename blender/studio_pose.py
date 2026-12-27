"""适配两套 Blender Studio 角色的原生 FK 控制器。使用官方文件副本，不写回资产。"""
from math import radians
B=rig.pose.bones
snow=kind=='Snow'
def upd():
 rig.update_tag()
 bpy.context.view_layer.update()
props=B['Properties' if snow else 'Properties_IKFK']
for key in ['ik_spine']+(['ik_'+j+'_'+k for j in ['left','right'] for k in ['upperarm','thigh']] if snow else ['ik_'+k+'_'+j for j in ['left','right'] for k in ['arm','leg']]):
 props[key]=0.
upd()
ctl=dict(pelvis='HIP-Spine' if snow else 'MSTR-Pelvis',spine_01='FK-Spine',spine_02='FK-RibCage',spine_03='FK-Chest',neck_01='FK-Neck',Head='FK-Head')
trunk='TORSO-Spine' if snow else 'MSTR-Pelvis'
for e in 'lr':
 for k,v in zip(['thigh','calf','foot','ball','clavicle','upperarm','lowerarm','hand'],
     (['FK-Thigh','FK-Knee','FK-W-Foot','FK-Toes','FK-Shoulder','FK-UpperArm','FK-Forearm','FK-Wrist'] if snow else ['FK-Thigh','FK-Shin','FK-Foot','FK-Toe','MSTR-Clavicle','FK-Upperarm','FK-Forearm','FK-Hand'])):
  ctl[k+'_'+e]=v+'.'+e.upper()
q0={k:B[v].matrix.to_quaternion().normalized() for k,v in ctl.items()}
dir0={k:(B[v].tail-B[v].head).normalized() for k,v in ctl.items()}
root0=B[trunk].head.copy()
qxyz=Quaternion((1,0,0),pi/2)
def point(f,k):
 x,y,z=f[k][:3];return Vector((x,-z,y))
def rot(f,k):
 x,y,z,w=f[k][3:]
 return qxyz@Quaternion((w,x,y,z)).normalized()@qxyz.inverted()
def aim(f,a,b):return (point(f,b)-point(f,a)).normalized()
def write(k,q):
 b=B[ctl[k]];m=(q@q0[k]).to_matrix().to_4x4();m.translation=b.head.copy();b.matrix=m
def displace(v):
 m=B[trunk].matrix.copy();m.translation=root0+v;B[trunk].matrix=m;upd()
def curl(amount):
 for j in 'LR':
  for digit in ['Index','Middle','Ring','Pinky']:
   for i in [1,2,3]:
    name=('FK-Finger_' if snow else 'FK-')+digit+str(i)+'.'+j
    if name not in B:continue
    b=B[name];q=b.bone.matrix_local.to_quaternion()
    b.rotation_mode='QUATERNION'
    b.rotation_quaternion=q.inverted()@Quaternion((0,1,0),radians(amount*[0,.84,1,.59][i]*(.85+.088*['Index','Middle','Ring','Pinky'].index(digit)))*(1 if j=='L' else -1))@q
  for i in [1,2,3]:
   name=('FK-Finger_' if snow else 'FK-')+'Thumb'+str(i)+'.'+j
   if name not in B:continue
   b=B[name];q=b.bone.matrix_local.to_quaternion()
   b.rotation_mode='QUATERNION'
   b.rotation_quaternion=q.inverted()@Quaternion((1,0,0),radians(amount*[0,.68,.46,.14][i]))@Quaternion((0,0,1),radians(amount*[0,.28,.24,.16][i])*(1 if j=='L' else -1))@q
 upd()
def place(data,idx):
 f=data['frames'][idx];ref=data['rest']
 def change(k):return rot(f,k)@rot(ref,k).inverted()
 def segment(k,end):
  return change(k)@dir0[k].rotation_difference(aim(ref,k,end))
 x,y,z=point(f,'pelvis')-point(ref,'pelvis')
 v=Vector((x*.87,0,z*.9))
 displace(v)
 write('pelvis',change('pelvis'));upd()
 for k in ['spine_01','spine_02','spine_03']:write(k,change(k));upd()
 write('neck_01',change('neck_01'))
 for e in ['_l','_r']:
  write('clavicle'+e,Quaternion((0,1,0),(.15 if snow else .10)*(1 if e=='_l' else -1))@Quaternion().slerp(change('clavicle'+e),.58))
  write('thigh'+e,segment('thigh'+e,'calf'+e))
 upd()
 write('Head',change('Head'))
 for e in ['_l','_r']:
  write('calf'+e,segment('calf'+e,'foot'+e))
  write('upperarm'+e,segment('upperarm'+e,'lowerarm'+e))
 upd()
 for e in ['_l','_r']:
  write('foot'+e,change('foot'+e)@Quaternion((0,0,1),.226*(1 if e=='_l' else -1)))
  write('lowerarm'+e,segment('lowerarm'+e,'hand'+e))
 upd()
 for e in ['_l','_r']:
  palm=change('hand'+e)@dir0['hand'+e].rotation_difference(aim(ref,'hand'+e,'middle_01'+e))
  forearm=segment('lowerarm'+e,'hand'+e)
  write('hand'+e,palm.slerp(forearm,.20 if '_run_' in data['name'] else .09))
  rotDiff=change('ball'+e)@change('foot'+e).inverted()
  angle=rotDiff.to_euler('XYZ').x
  toe=B[ctl['ball'+e]]
  q=toe.bone.matrix_local.to_quaternion()
  toe.rotation_mode='QUATERNION'
  toe.rotation_quaternion=q.inverted()@Quaternion((1,0,0),min(.17,max(-.92,angle)))@q
 upd()
 # 用原脚踝到鞋底与前掌距离估算承重面。先记录原始高度，后续再做脚掌锁定。
 heights=[]
 for e in ['_l','_r']:
  b=B[ctl['foot'+e]]
  delta=b.matrix.to_quaternion()@q0['foot'+e].inverted()
  heights.extend([(b.head+delta@Vector((0,u,w))).z for u,w in [(.043,-.079),(-.128,-.079),(-.183,-.063)]])
 return v,heights
def test_info():
 for k,n in ctl.items():
  if k.endswith('_r'):continue
  b=B[n];print('CTRL',k,n,[round(x,3) for x in b.head], [round(x,3) for x in b.tail],[(c.type,round(c.influence,1))for c in b.constraints])
 print('DEF',[(n.name,[round(x,3) for x in n.head]) for n in B if n.name.startswith(('DEF-','STR-')) and n.name.endswith('.L') and any(w in n.name.lower() for w in ['wrist','arm','hand','foot','knee','shin','thigh'])][:21])
def source_motion(name):return json.loads((D/'.local/studio'/(name+'.json')).read_text())
opts=sys.argv[sys.argv.index('pose')+1:]
if 'sequence' not in opts:
 name=opts[0] if opts else 'Run_jog_forwards'
 idx=int(opts[1]) if len(opts)>1 else 4
 curl(28 if name.startswith('Run') else 14)
 motion=source_motion(name)
 p,h=place(motion,idx)
 displace(p-Vector((0,0,min(h))))
 print('HEIGHT',h)
 test_info()
 s.camera.location=(4.65,-4.4,1.33);s.camera.rotation_euler=(Vector((0,-.08,.95))-s.camera.location).to_track_quat('-Z','Y').to_euler();s.camera.data.lens=104
else:
 exec(compile((D/'blender/studio_frames.py').read_text(),'studio_frames.py','exec'),globals())
