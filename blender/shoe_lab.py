"""保留 Nova 原始 .blend，生成可单独检查的鞋底对照。"""
from pathlib import Path
import bpy, sys, os
from math import sin,cos,pi,copysign
from mathutils import Vector
D=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(D/'blender'))
out=D/'拟合'/'鞋底'
out.mkdir(exist_ok=True)
tag=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '分掌'
assert tag.isalnum()
bpy.ops.wm.open_mainfile(filepath=str(D/'blender'/'Nova.blend'),load_ui=False,use_scripts=False)
bpy.context.preferences.filepaths.save_version=0
arm=bpy.data.objects['Nova']
if tag in ('窄区','硬区','前移','后移','平滑'):
 for o in bpy.data.objects:
  if not o.name.startswith('Track shoe'):continue
  side=o.name.split('.')[1]
  # 调整细分之后的权重，避免变更宽度混入低模沿边的自动插值。
  bpy.context.view_layer.objects.active=o
  for mod in list(o.modifiers):
   if mod.type=='SUBSURF':bpy.ops.object.modifier_apply(modifier=mod.name)
  # 应用细分修改器后重新获取顶点组指针，写回并核对每一项。
  g=o.vertex_groups['toe.'+side];b=o.vertex_groups['ankle.'+side]
  for v in o.data.vertices:
   middle={'前移':.133,'后移':.108}.get(tag,.123)
   width={'窄区':.026,'硬区':.00001,'平滑':.070}.get(tag,.056)
   k=max(0,min(1,.5+(v.co.y-middle)/width))
   if tag=='平滑':k=k*k*(3-2*k)
   g.add([v.index],k,'REPLACE');b.add([v.index],1-k,'REPLACE')
   assert abs(g.weight(v.index)-k)<1e-5 and abs(b.weight(v.index)-(1-k))<1e-5, (o.name,v.index,k,g.weight(v.index))
  o.data.update()
else:
 from trackshoe import build
 for o in list(bpy.data.objects):
  if o.name.startswith(('Track shoe','Instep')):bpy.data.objects.remove(o,do_unlink=True)
 build(arm,tag)
bpy.ops.object.select_all(action='DESELECT')
arm.select_set(True)
bpy.context.view_layer.objects.active=arm
bpy.ops.wm.save_as_mainfile(filepath=str(out/(tag+'.blend')),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/(tag+'.glb')),export_format='GLB',export_animations=False,export_apply=True,export_extras=True,export_yup=True)
