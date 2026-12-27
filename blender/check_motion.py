"""在空白 Blender 进程导入打包角色，检查原生动作轨、世界坐标及蒙皮。"""
from pathlib import Path
import bpy,sys,json,math,os
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
src=root/'assets/motion'
catalog=json.loads((src/'catalog.json').read_text())
def armature(filepath):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 sc=bpy.context.scene;sc.render.fps=60;sc.render.fps_base=1
 options={}
 if os.getenv('MODE'):options['bone_heuristic']=os.getenv('MODE')
 if os.getenv('PROBE'):print('ARGS',[(k.identifier,k.default if hasattr(k,'default') else None)for k in bpy.ops.import_scene.gltf.get_rna_type().properties if k.identifier.startswith(('bone','import','guess','merge'))])
 bpy.ops.import_scene.gltf(filepath=str(filepath),**options)
 rigs=[a for a in sc.objects if a.type=='ARMATURE']
 meshes=[a for a in sc.objects if a.type=='MESH' and any(q.type=='ARMATURE' for q in a.modifiers)]
 print('IMPORT',[(o.name,o.type) for o in sc.objects][:30])
 assert len(rigs)==len(meshes)==1
 a,m=rigs[0],meshes[0]
 print('BIND',a.name,len(a.pose.bones),m.name,len(m.data.vertices),len(m.data.polygons),a.animation_data.action,len(a.animation_data.nla_tracks))
 print('TRACK',[(n.name,n.mute,len(n.strips)) for n in list(a.animation_data.nla_tracks)[:5]])
 print('FRAMES',[(n.name,n.frame_range[:],len(n.slots))for n in list(bpy.data.actions)[:3]])
 return sc,a,m
def verify(sc,a,m,item,examples):
 poses={};issues=[]
 # glTF 导入器有时会附加自定义骨骼显示球，按绑定关系挑真正受控的网格。
 def convert(x):return Vector((x[0],-x[2],x[1]))
 for take in item['clips']:
  label=take['label'];act=bpy.data.actions.get(label)
  assert act and len(act.slots)==1,label
  state=a.animation_data
  if os.getenv('RESET_POSE'):
   state.action=None
   for b in a.pose.bones:b.matrix_basis=__import__('mathutils').Matrix.Identity(4)
  else:
   origin=bpy.data.actions['run']
   state.action=origin;state.action_slot=origin.slots[0];sc.frame_set(3)
  state.action=act;state.action_slot=act.slots[0]
  assert abs(act.frame_range[1]-take['seconds']*sc.render.fps)<.0001
  errors=[]
  for ref in examples[label]:
   t=ref['time']*sc.render.fps
   sc.frame_set(math.floor(t),subframe=t-math.floor(t))
   deps=bpy.context.evaluated_depsgraph_get()
   rig=a.evaluated_get(deps);body=m.evaluated_get(deps)
   err={k:(rig.matrix_world@rig.pose.bones[k].head-convert(p)).length for k,p in ref['bones'].items()}
   ve={k:(body.matrix_world@body.data.vertices[int(k)].co-convert(p)).length for k,p in ref['verts'].items()}
   if os.getenv('QUICK') and not errors:
    print('ERR',label,[(k,round(v*1000,3)) for k,v in err.items() if v>.00001],[(b.name,tuple(round(q,3)for q in b.location))for b in a.pose.bones if b.location.length>.00001][:12])
   errors.append(dict(time=ref['time'],jointMM=max(err.values())*1000,joint=max(err,key=err.get),skinMM=max(ve.values())*1000,vertex=max(ve,key=ve.get)))
  poses[label]=dict(samples=len(errors),worstJoint=max(errors,key=lambda q:q['jointMM']),worstVertex=max(errors,key=lambda q:q['skinMM']))
  if os.getenv('QUICK') and len(poses)>=2:break
 summary=dict(id=item['id'],actions=len(poses),samples=sum(p['samples'] for p in poses.values()),peakJointMM=max(p['worstJoint']['jointMM'] for p in poses.values()),peakSkinMM=max(p['worstVertex']['skinMM'] for p in poses.values()))
 print('CHECKED',summary,flush=True)
 return dict(summary=summary,items=poses)
if __name__=='__main__':
 checked=[];examples=json.loads((root/'.local/studio/check-motion.json').read_text())
 for item in catalog['actors']:
  sc,a,m=armature(src/item['file'])
  if os.getenv('PROBE'):
   print('RIGREST',a.matrix_world,list(a.pose.bones['Hips'].head),list(m.dimensions));break

  checked.append(verify(sc,a,m,item,examples))
  if os.getenv('QUICK'):break
 if checked:
  dest=root/('.local/check-motion-probe.json' if os.getenv('QUICK') else '实验/GLB逐动作回读-Blender.json')
  dest.write_text(json.dumps(dict(version=bpy.app.version_string,actors=checked),indent=2))
  assert all(q['summary']['peakJointMM']<.3 and q['summary']['peakSkinMM']<.4 for q in checked), '偏差需要检查'
