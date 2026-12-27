from pathlib import Path
import bpy,sys,json
from mathutils import Vector
D=Path(__file__).resolve().parents[1]
kind=sys.argv[sys.argv.index('--')+1]
src={'Rain':'Rain v3.3/rain_v3.2.blend','Snow':'Snow/snow_v4.2.blend','Godot':'../../resources/rigs/gd-player.blend'}[kind]
bpy.ops.wm.open_mainfile(filepath=str(D/'.local/studio/source'/src),load_ui=False,use_scripts=False)
s=bpy.context.scene
arm=max([o for o in bpy.data.objects if o.type=='ARMATURE'],key=lambda o:len(o.data.bones))
print('CHECK',kind,arm.name,len(arm.data.bones),arm.location[:],arm.scale[:],s.frame_current,s.frame_start,s.frame_end)
print('ACTIONS',[(a.name,len(a.layers),list(a.frame_range)) for a in bpy.data.actions if 'pose' not in a.name.lower() and a.frame_range[1]-a.frame_range[0]>3][:20])
print('CLOTHES',[(o.name,list(map(lambda x:round(x,2),o.dimensions)),o.hide_render) for o in s.objects if o.type=='MESH' and not o.hide_render][:22])
bones={}
for b in arm.pose.bones:
 if any(k in b.name.lower() for k in ['.r','_r_','_r.']) or b.name.startswith(('DEF-','MCH-','ORG-')):continue
 bones[b.name]=dict(head=list(b.head),tail=list(b.tail),p=b.parent.name if b.parent else None,props={str(k):str(b[k])[:96] for k in b.keys()},constraints=[x.type for x in b.constraints])
(D/'.local/studio'/(kind+'-pose.json')).write_text(json.dumps(bones,indent=1))
print('DEFORM',len(arm.pose.bones),len(bones),[o.name for o in s.objects if o.type=='ARMATURE'])
