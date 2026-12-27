"""仅在本地查看 3DPeople 非商用试用文件的场景层级，不保存、导出或接入游戏。"""
import bpy,json
from pathlib import Path
D=Path(__file__).resolve().parents[1]
base=D/'.local/resources/rigs/people/Vivian'
bpy.ops.wm.read_factory_settings(use_empty=True)
f=base/'30017_w_Vivian.fbx'
if hasattr(bpy.ops.wm,'fbx_import'):bpy.ops.wm.fbx_import(filepath=str(f))
else:bpy.ops.import_scene.fbx(filepath=str(f),use_anim=False)
arm=[a for a in bpy.context.scene.objects if a.type=='ARMATURE']
me=[a for a in bpy.context.scene.objects if a.type=='MESH']
record=dict(rigs=[dict(name=a.name,bones=len(a.data.bones),joints=[b.name for b in a.data.bones])for a in arm],
  meshes=[dict(name=a.name,vertices=len(a.data.vertices),polygons=len(a.data.polygons),weights=len(a.vertex_groups),dims=list(a.dimensions),materials=[m.name for m in a.data.materials if m])for a in me],
  images=[(a.name,list(a.size),a.packed_file is not None)for a in bpy.data.images],actions=[a.name for a in bpy.data.actions])
(base/'audit.json').write_text(json.dumps(record,indent=2))
print('MEASURED',len(arm),len(me),sum(len(a.data.vertices)for a in me),[len(a.data.bones)for a in arm],record['images'][:4])
rig=arm[0]
from mathutils import Vector, Matrix, Quaternion
pose={k.name:dict(head=list(rig.matrix_world@k.head),tail=list(rig.matrix_world@k.tail),parent=k.parent.name if k.parent else None)for k in rig.pose.bones}
(base/'rest.json').write_text(json.dumps(pose,indent=1))
print('ARM',rig.matrix_world)
print('MAT',[(node.type,node.name)for node in me[0].data.materials[0].node_tree.nodes][:13])
if (D/'blender/people-stage.py').exists():exec(compile((D/'blender/people-stage.py').read_text(),'people-stage.py','exec'),globals())
