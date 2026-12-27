"""原装 FK 控制器上解两段 IK，保持原始弯曲平面和足踝世界转角，完全不改骨长。"""
from math import sqrt
def reach_leg(e,dz):
 keys=['thigh_'+e,'calf_'+e,'foot_'+e]
 bones=[B[ctl[k]] for k in keys]
 a,h,b=[o.head.copy() for o in bones]
 q0s=[o.matrix.to_quaternion() for o in bones]
 l,m=(h-a).length,(b-h).length
 v=b+Vector((0,0,dz))-a
 L=min(l+m-.000012,max(abs(l-m)+.0001,v.length))
 d=v.normalized()
 normal=(h-a).cross(b-h)
 if normal.length<.00005:
  pole=Vector((0,-1,0));pole-=d*pole.dot(d);pole.normalize()
 else:pole=d.cross(normal).normalized()
 if pole.dot(h-a)<0:pole=-pole
 along=(L*L+l*l-m*m)/(2*L)
 bend=a+along*d+pole*sqrt(max(0,l*l-along*along))
 return [(h-a).rotation_difference(bend-a)@q0s[0],(b-h).rotation_difference(a+d*L-bend)@q0s[1],q0s[2]]
def solve_legs(amounts):
 q=[reach_leg(e,z) for e,z in zip('lr',amounts)]
 for j,k in enumerate(['thigh_','calf_','foot_']):
  for i,e in enumerate('lr'):
   key=k+e
   write(key,q[i][j]@q0[key].inverted())
  upd()
