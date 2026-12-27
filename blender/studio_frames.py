"""在原绑定上逐帧取样，烘焙渲染前使用真实网格校正总高度。"""
if 'inspect' in opts:
 for o in s.objects:
  if o.type=='MESH' and any(w in o.name.lower() for w in ['shoe','boot','feet','foot','sock','sole','lace']) and not o.name.startswith('WGT-'):
   print('MESH',o.name,len(o.data.vertices),o.hide_render,o.hide_viewport,o.visible_get(),[round(x,3) for x in o.dimensions],[(m.type,m.show_viewport,m.show_render) for m in o.modifiers][:5])
 print('RIG',rig.matrix_world)
 for n in ['FK-Toes.L','FK-Toe.L','Toes.L','DEF-Foot.L','FK-W-Foot.L']:
  b=B.get(n)
  if b:
   for c in b.constraints:print('CONS',n,c.type,c.influence,getattr(c,'subtarget',''),[(x.subtarget,x.weight)for x in getattr(c,'targets',[])])
 for b in B:
  for k in b.keys():
   if any(x in k.lower() for x in ['toe','foot']) and not any(x in k for x in ['_R','right']):print('PROP',b.name,k,str(b[k])[:45])
import numpy as np
exec(compile((D/'blender/studio_ik.py').read_text(),'studio_ik.py','exec'),globals())
from math import cos,sin
def secondary(t,speed):
 if snow:return
 w=4*pi*t
 for i,v in enumerate([0,-.22,-1.05+.42*speed,-.23,.12]):
  if i==0:continue
  b=B['FK-Hair_Ponytail'+str(i)]
  q=b.bone.matrix_local.to_quaternion()
  sag=v+(.035+.083*speed)*sin(w-.78*i)
  swing=cos(w*.5-i*.32)*(.045+.05*speed)
  b.rotation_mode='QUATERNION'
  b.rotation_quaternion=q.inverted()@Quaternion((0,0,1),swing)@Quaternion((1,0,0),sag)@q
 for i in [1,2,3]:
  b=B['FK-Scarf'+str(i)];q=b.bone.matrix_local.to_quaternion()
  b.rotation_mode='QUATERNION';b.rotation_quaternion=q.inverted()@Quaternion((1,0,0),(-.03-.05*speed)*(.5+.5*sin(w-i*.47)))@q
sole_mask=None
def bottom(split=False):
 global sole_mask
 deps=bpy.context.evaluated_depsgraph_get()
 machine=[]
 for name in (['GEO-snow-shoes_base','GEO-snow-shoes_bottom'] if snow else ['GEO-rain-shoes']):
  ob=s.objects[name].evaluated_get(deps)
  xyz=np.empty(len(ob.data.vertices)*3,dtype=np.float32)
  ob.data.vertices.foreach_get('co',xyz)
  m=np.array(ob.matrix_world)
  world=xyz.reshape(-1,3)@m[:3,:3].T+m[:3,3]
  machine.append(world)
 cloud=np.vstack(machine)
 if split:
  # 站姿取顶点归属，整段保持索引。两脚交错时按最近脚踝分配会把后脚尖误认成前脚跟。
  if sole_mask is None:sole_mask=(cloud[:,0]>0)
  near=sole_mask
  assert len(near)==len(cloud)
  return [float(cloud[mask,2].min()) for mask in [near,~near]]
 return float(cloud[:,2].min()),cloud[cloud[:,2].argmin()].tolist()
def angle_view(deg):
 angle=radians(deg)
 s.camera.location=(6.45*sin(angle),-6.45*cos(angle),1.08)
 s.camera.rotation_euler=(Vector((0,-.066,.944))-s.camera.location).to_track_quat('-Z','Y').to_euler()
 s.camera.data.lens=104 if abs(deg)<67 else 100
def set_stage():
 global s
 s.world.color=(.114,.16,.219)
 mat.use_nodes=True
 bs=mat.node_tree.nodes.get("Principled BSDF")
 bs.inputs['Base Color'].default_value=(.115,.145,.18,1);bs.inputs['Roughness'].default_value=.89
 bs.inputs['Emission Color'].default_value=(.055,.073,.10,1)
 bs.inputs['Emission Strength'].default_value=.82
 s.world.color=(.045,.060,.082)
 s.view_settings.look='AgX - Medium High Contrast'
 s.cycles.samples=4;s.cycles.max_bounces=3
 s.render.use_persistent_data=True
 s.render.resolution_percentage=100
 s.render.resolution_x=654;s.render.resolution_y=854
 s.render.image_settings.color_mode='RGB'
 s.render.image_settings.compression=10
def shoot(name,deg,indices,folder,probe):
 root=folder/(name+'-'+str(deg));root.mkdir(parents=True,exist_ok=True)
 angle_view(deg)
 data=source_motion(name);count=len(data['frames'])-1
 sols=source_motion(name+'-sole')['soles']
 speed=(0 if 'walk' in name else 1 if 'fast'in name else .68)
 curl(16+speed*45)
 if not indices:indices=range(count)
 report={}
 for idx in indices:
  path=root/('%04d.png'%idx)
  if not probe and path.exists() and path.with_suffix('.json').exists():continue
  secondary(idx/count,speed)
  p,h=place(data,idx)
  y,xyz=bottom()
  both=bottom(True)
  if 'diagnose' in opts:
   src=data['frames'][idx]
   for k in ['l','r']:
    f='foot_'+k;t='ball_'+k
    print('AIM',idx,k,'active',*[round(v,3) for v in aim(src,f,t)],'target lift',round(1000*min(h)))
    for n in ['FK-W-Foot','FK-Foot','Foot','Toes','FK-Toes','FK-Toe','DEF-Foot','DEF-Toes']:
     x=B.get(n+'.'+k.upper())
     if x:print('B',n,*[round(v,3) for v in x.head],*[round(v,3) for v in x.tail],[round(v,3) for v in x.matrix.to_quaternion().to_euler('XYZ')])

  # 源角色的双鞋都离地时才有腾空。图中仅鞋底高于地面 10mm 以上进入腾空区间。
  air=max(0,min(pair[0] for pair in sols[idx])-.010)*(.95 if snow else .975)
  dz=air-y
  if 'fit' in opts:
   schedule=source_motion(kind+'-'+name+'-ik')
   dz=schedule['dz'][idx]
   solve_legs(schedule['correction'][idx])
   air=min(schedule['desired'][idx])
  displace(p+Vector((0,0,dz)))
  actual,low=bottom()
  points={k:[round(x,6) for x in B[n].head] for k,n in ctl.items()}
  r=dict(asset=kind,clip=name,angle=deg,frame=idx,raw=y,both=both,placed=bottom(True),lowest=actual,target=air,offset=dz,xyz=low,points=points)
  report[idx]=r
  path.with_suffix('.json').write_text(json.dumps(r))
  print('EVAL',name,idx,*[round(1000*x,2) for x in [y,dz,actual,air]],flush=True)
  if not probe:
   s.render.filepath=str(path)
   bpy.ops.render.render(write_still=True)
 if probe:(root/'probe.json').write_text(json.dumps(report))
if 'inspect' not in opts:
 set_stage()
 bottom(True)
 # sequence 输出名 观察角度 走跑片段 [采样帧，逗号分隔] [probe]
 tag=opts[1];folder=D/'.local/studio/shots'/tag/kind
 for deg in map(int,opts[2].split(',')):
  for name in opts[3].split(','):
   ids=[int(k) for k in opts[4].split(',')] if len(opts)>4 and opts[4] not in ('probe','all') else []
   shoot(name,deg,ids,folder,'probe' in opts)
