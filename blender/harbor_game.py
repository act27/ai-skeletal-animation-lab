"""打包运行时网格。手脚按左右分组，保留独立调试和连续接触测量。"""
def online():
 def key(o):
  n=o.name
  if o.data.shape_keys:return None
  for s in 'LR':
   if n.startswith(('Track shoe.'+s,'Instep.'+s)):return 'Track_shoe'+s
   if n.startswith(tuple(q+s for q in ['Glove','Grip0','Grip1','Grip2','Grip3','Thumb'])):return 'Glove'+s
  if n.startswith('Eye.'):return 'Gaze'
  if n.startswith('Teeth'):return 'Ivory'
  if n.startswith('Hair'):return 'Hair'
  if n.startswith(('Sleeve','Forearm','Arm ','Clock')):return 'Sleeve'
  if n.startswith(('Joggers','Harbor |','Pocket','Belt','Utility')):return 'Kinetic'
  return 'Coat'
 allGroups=defaultdict(list)
 for o in list(bpy.data.objects):
  if o.type!='MESH':continue
  k=key(o)
  if k is None:continue
  assert o.matrix_world.is_identity,o.name
  for mod in o.modifiers:
   if mod.type=='ARMATURE':mod.show_viewport=False
   if mod.type=='SUBSURF' and (crowd or (k in ('Kinetic','Coat','Sleeve') and not o.name.startswith(('Harbor |','Anorak | windproof','Sleeve | shell')))):
    mod.levels=0;mod.render_levels=0
  allGroups[k].append(o)
 dep=bpy.context.evaluated_depsgraph_get();bpy.context.view_layer.update()
 for k,items in allGroups.items():
  vs=[];fs=[];colors=[];w=[]
  for o in items:
   mesh=o.evaluated_get(dep).data;start=len(vs)
   cs=mesh.color_attributes.get('Tones')
   table={g.index:g.name for g in o.vertex_groups}
   mats=[tuple(m.diffuse_color) for m in mesh.materials]
   for v in mesh.vertices:
    vs.append(tuple(v.co))
    W=remap({table[g.group]:g.weight for g in v.groups if g.weight>1e-7})
    assert W,(k,o.name,v.index)
    w.append(W)
   for face in mesh.polygons:
    fs.append([start+i for i in face.vertices])
    if cs:
     for i in face.vertices:colors.append(tuple(cs.data[i].color))
    else:colors.extend([mats[face.material_index]]*len(face.vertices))
  matte='Training_'+k
  material(matte,'ffffff',{'Gaze':.29,'Hair':.69,'Kinetic':.72,'Coat':.57}.get(k,.47),0 if k=='Hair' or k=='Gaze' else .04)
  pack=part('Merged'+k,vs,fs,matte,w)
  ca=pack.data.color_attributes.new(name='Tones',type='FLOAT_COLOR',domain='CORNER')
  data=np.asarray(colors,dtype=np.float32).flatten()
  ca.data.foreach_set('color',data)
  for o in items:bpy.data.objects.remove(o,do_unlink=True)
  pack.name=k;pack.data.name=k
 for o in bpy.data.objects:
  if o.type=='MESH' and o.data.shape_keys:
   assert all(b.value==0 for b in list(o.data.shape_keys.key_blocks)[1:]),(o.name,[(b.name,b.value) for b in o.data.shape_keys.key_blocks])
online()
def breathe():
 ob=bpy.data.objects['Coat']
 base=ob.shape_key_add(name='Basis')
 air=ob.shape_key_add(name='Inhale',from_mix=False);air.value=0
 for i,v in enumerate(base.data):
  x,y,z=v.co
  h=ease(1.05,1.31,z)*ease(1.579,1.41,z)*ease(.227,.155,abs(x))
  rib=ease(1.05,1.29,z)*ease(1.59,1.344,z)*ease(.206,.155,abs(x))
  air.data[i].co=v.co+Vector((x*.016*rib,(.0058 if y>0 else .0024)*h*max(-1,min(1,y/.064)),.0042*rib))
breathe()
