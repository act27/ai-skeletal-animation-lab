"""只在项目的 .local 目录渲染 3DPeople 评估图。"""
s.world=bpy.data.worlds.new('Motion study')
s.world.color=(.063,.084,.118)
s.render.engine='CYCLES'
s.cycles.samples=5;s.cycles.max_bounces=3;s.cycles.use_denoising=True
s.render.use_persistent_data=True
s.render.resolution_x=540;s.render.resolution_y=704;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB'
s.render.image_settings.compression=8;s.render.film_transparent=False
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
def make_object(name,data):
 o=bpy.data.objects.new(name,data);s.collection.objects.link(o);return o
cam=make_object('Local test camera',bpy.data.cameras.new('Local test camera'))
cam.data.lens=104;s.camera=cam
def look(ob,point):
 ob.rotation_euler=(Vector(point)-ob.location).to_track_quat('-Z','Y').to_euler()
lights=[]
for name,pos,energy,size,col in [
 ('Window',(-3.1,-3.65,4.76),481,3.43,(1,.85,.75)),
 ('Fill',(2.25,-2.56,2.6),226,2.4,(.71,.87,1)),
 ('Sky',(2.01,2.46,4.12),677,2.44,(.56,.79,1))]:
 d=bpy.data.lights.new(name,'AREA');d.energy=energy;d.color=col;d.shape='DISK';d.size=size
 lights.append((make_object(name,d),Vector(pos)))
bpy.ops.mesh.primitive_plane_add(size=250,location=(0,0,-.0003))
plane=bpy.context.object
mat=bpy.data.materials.new('Slate');mat.use_nodes=True
p=mat.node_tree.nodes.get('Principled BSDF')
p.inputs['Base Color'].default_value=(.132,.168,.224,1)
p.inputs['Roughness'].default_value=.93
p.inputs['Emission Color'].default_value=(.075,.108,.152,1)
p.inputs['Emission Strength'].default_value=.70
plane.data.materials.append(mat)
destination=home/args[1];destination.mkdir(parents=True,exist_ok=True)
def poseFrame(name,variant,j):
 clip=load(name)
 f,c=mapped(clip,j,variant)
 w=measure(f,c)
 return f,c,w
def camera_position(c,az,mode,side):
 center=Vector((c.x,c.y,.95))
 if mode=='fingers':
  snap=poseRead();base=rig.matrix_world@snap[side+'_Hand']
  center=base.lerp(rig.matrix_world@snap[side+'_Middle2'],.68)
  delta=Vector((sin(az)*1.33,-cos(az)*1.33,.16))
 elif mode=='medium':
  center.z=1.2;delta=Vector((sin(az)*3.84,-cos(az)*3.84,.10))
 else:delta=Vector((sin(az)*6.23,-cos(az)*6.23,.29))
 cam.location=center+delta;look(cam,center)
 for obj,p in lights:
  obj.location=p+Vector((c.x,c.y,0));look(obj,Vector((c.x,c.y,1.02)))
def render(name,variant,j,az,detail='body',side='L'):
 target=destination/(name+'-'+variant+'-%03d-%d-'%(j,az)+detail+side+'.png')
 if target.exists():return
 f,c,w=poseFrame(name,variant,j)
 camera_position(c,az*pi/180,detail,side)
 s.render.filepath=str(target)
 bpy.ops.render.render(write_still=True)
 target.with_suffix('.json').write_text(json.dumps(w))
 print('SAVED',target.name,flush=True)
if args[0]=='preview':
 shots=[
 ('f_walk_neutral','digits',12,36),('f_run_neutral','digits',8,44),('f_run_neutral','digits',8,96),
 ('f_walk_to_run','digits',42,-45),('f_run_stop','digits',23,70),
 ('accad-B03','axes',62,31),('accad-C03','axes',14,-78),('accad-C05','axes',98,42)]
 for shot in shots:
  name,variant,k,az=shot
  if variant=='digits' and 'carry' in args:variant='carry'
  if 'few' in args and name not in ['f_walk_neutral','f_run_neutral']:continue
  render(name,variant,k,az)
if args[0]=='hands':
 for name,j,e,az in [('f_walk_neutral',12,'L',74),('f_run_neutral',8,'L',82),('f_run_fast_01',5,'R',-68),('f_walk_to_run',42,'L',64),('f_run_stop',23,'R',-85)]:
  for ver in args[2:] or ['axes','digits']:render(name,ver,j,az,'fingers',e)
