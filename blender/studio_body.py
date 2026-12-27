"""Blender Studio 官方人物的原生骨架实验，保留原文件、原始蒙皮和原始材质，不运行附带脚本。"""
import bpy,sys,math,json,os
from pathlib import Path
from mathutils import Vector,Matrix,Quaternion
from math import pi
D=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(D/'blender'))
kind=sys.argv[sys.argv.index('--')+1]
root=D/'.local/studio/source'
source={'Snow':'Snow/snow_v4.2.blend','Rain':'Rain v3.3/rain_v3.2.blend'}[kind]
bpy.ops.wm.open_mainfile(filepath=str(root/source),load_ui=False,use_scripts=False)
s=bpy.context.scene
rig=max([o for o in bpy.data.objects if o.type=='ARMATURE'],key=lambda o:len(o.data.bones))
for o in s.objects:
 if o.type in ['LIGHT','CAMERA']:o.hide_render=True
def add(name,ob,where,aim):
 obj=bpy.data.objects.new(name,ob);s.collection.objects.link(obj)
 obj.location=where;obj.rotation_euler=(Vector(aim)-obj.location).to_track_quat('-Z','Y').to_euler()
 return obj
def light(name,p,size,energy,col):
 d=bpy.data.lights.new(name,'AREA');d.energy=energy;d.shape='DISK';d.size=size;d.color=col
 add(name,d,p,(0,0,1.02))
s.world=bpy.data.worlds.new('Slate');s.world.color=(.195,.24,.307)
s.use_nodes=False
s.render.use_compositing=False;s.render.use_sequencer=False;s.render.use_border=False
s.render.engine='CYCLES';s.cycles.samples=5;s.cycles.use_denoising=True;s.cycles.max_bounces=3
s.render.use_simplify=True;s.render.simplify_subdivision_render=1
s.render.resolution_x=546;s.render.resolution_y=768;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.render.film_transparent=False
s.view_settings.view_transform='AgX';s.view_settings.exposure=0
s.camera=add('Body camera',bpy.data.cameras.new('Body camera'),(2.65,-6.1,1.5),(0,0,1.065))
s.camera.data.lens=96
light('Key',(-3,-4,4.6),3.5,550,(1,.83,.71));light('Rim',(2.6,2,4),2.7,781,(.59,.81,1))
light('Softbox',(2.1,-3,2.07),3.5,184,(.74,.85,.98))
bpy.ops.mesh.primitive_plane_add(size=300,location=(0,0,-.005))
mat=bpy.data.materials.new('Slate ground');mat.diffuse_color=(.08,.119,.161,1)
bpy.context.object.data.materials.append(mat)
if 'pose' in sys.argv:
 exec(compile((D/'blender/studio_pose.py').read_text(),'studio_pose.py','exec'),globals())
if 'sequence' not in sys.argv:
 suffix='动作' if 'pose' in sys.argv else '原生绑定'
 s.render.filepath=str(D/('实验/'+suffix+'-'+kind+'.png'))
 bpy.ops.render.render(write_still=True)
