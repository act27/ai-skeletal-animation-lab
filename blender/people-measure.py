"""审查形变后的手部。只报告非邻接三角形的交叠计数，不把计数直接换算成穿透深度。"""
from mathutils.bvhtree import BVHTree
import re
body.data.calc_loop_triangles()
tri=np.array([tuple(t.vertices) for t in body.data.loop_triangles],dtype=np.int32)
edges=np.array([tuple(e.vertices)for e in body.data.edges],dtype=np.int32)
def maskOf(expr):
 names={g.index for g in body.vertex_groups if re.search(expr,g.name)}
 return np.array([sum(g.weight for g in v.groups if g.group in names)>.16 for v in body.data.vertices])
def distances(xyz,edges):
 return np.linalg.norm(xyz[edges[:,0]]-xyz[edges[:,1]],axis=1)
groupsByIdx={g.index:g.name for g in body.vertex_groups}
label=[re.sub('[0-9]+$','',groupsByIdx[max(v.groups,key=lambda z:z.weight).group]) if v.groups else 'unweighted' for v in body.data.vertices]
from collections import Counter
class Region:
 def __init__(self,pattern,check=True):
  mask=maskOf(pattern)
  ids=np.flatnonzero(mask);self.ids=ids
  assert len(ids)>25,pattern
  self.edges=edges[mask[edges].all(axis=1)]
  self.rest=distances(vBind,self.edges)
  keep=self.rest>.00015
  self.rest=self.rest[keep];self.edges=self.edges[keep]
  mapping=np.full(len(mask),-1,dtype=np.int32);mapping[ids]=np.arange(len(ids))
  self.tris=mapping[tri[mask[tri].all(axis=1)]].tolist()
  self.sets=[set(t) for t in self.tris];self.check=check
  self.label=[Counter(label[ids[k]]for k in t).most_common(1)[0][0]for t in self.tris]
  self.ignored=self.overlaps(vBind)
 def overlaps(self,cloud):
  if not self.check:return set()
  tree=BVHTree.FromPolygons(cloud[self.ids].tolist(),self.tris,all_triangles=True,epsilon=0)
  return {(a,b)for a,b in tree.overlap(tree)if a<b and self.sets[a].isdisjoint(self.sets[b])}
 def measure(self,cloud):
  hit=self.overlaps(cloud)-self.ignored
  length=distances(cloud,self.edges)/self.rest
  top=Counter('/'.join(sorted([self.label[a],self.label[b]]))for a,b in hit)
  return dict(pairs=len(hit),overlap=dict(top.most_common(5)),min=round(float(length.min()),4),p01=round(float(np.quantile(length,.01)),4),p99=round(float(np.quantile(length,.99)),4),maximum=round(float(length.max()),4))
regions={e:Region('^'+e+'_(Thumb|Index|Middle|Ring|Pinky|Hand)')for e in ['L','R']}
regions.update(wrists=Region(r'_[HF](and|orearm)',False),shoulder=Region(r'_(Clavicle|UpperArm)',False))
report={'regions':{k:dict(vertices=len(r.ids),triangles=len(r.tris),ignored=len(r.ignored))for k,r in regions.items()},'tests':[]}
print('REGIONS',report['regions'],flush=True)
samples=[('f_walk_neutral',12),('f_run_neutral',8),('f_run_fast_01',5),('f_walk_to_run',42),('f_run_stop',23),('f_run_start',16)]
variants=args[2:] or ['palm','digits','carry','ease90','ease80','ease70']
for name,j in samples:
 data=load(name)
 if args[0]=='mesh':ids=[j]
 else:ids=range(len(data['frames']))
 for variant in variants:
  rows=[]
  for i in ids:
   f,c=mapped(data,i,variant)
   xyz0=verts(body)
   item={kind:r.measure(xyz0) for kind,r in regions.items()}
   item['frame']=i;rows.append(item)
  pairs=[r['L']['pairs']+r['R']['pairs']for r in rows]
  print('MESHQA',name,variant,len(pairs),max(pairs),int(np.median(pairs)),round(max(max(r['L']['maximum'],r['R']['maximum'])for r in rows),2),flush=True)
  report['tests'].append(dict(name=name,variant=variant,rows=rows))
  (out/(args[1]+'.json')).write_text(json.dumps(report,indent=1))
