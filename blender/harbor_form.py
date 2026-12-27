"""雾港 / 陆澈，使用 CC0 成人人体的头颈、肩到髋、四肢体量，拟合到实验控制器。"""
from mpfb_data import *
from math import sin,cos,pi,atan2,sqrt
from mathutils import Vector
def sat(x):return min(1.,max(0.,x))
def ease(a,b,x):
 t=sat((x-a)/(b-a));return t*t*(3-2*t)
def norm(a):return a/max(1e-9,np.linalg.norm(a))
def remap(d):
 d={k:v for k,v in d.items() if v>1e-5}
 d=dict(sorted(d.items(),key=lambda q:q[1],reverse=True)[:4])
 return {k:v/sum(d.values()) for k,v in d.items()}
def tween(a,b,t):
 return remap({k:(1-t)*a.get(k,0)+t*b.get(k,0) for k in a.keys()|b.keys()})
def sleeves(s,z):
 table=[(.896,'hand'),(.913,'carpal'),(.939,'rollC'),(1.005,'rollB'),(1.078,'rollA'),(1.137,'elbow'),(1.198,'shoulder')]
 for (a,k),(b,j) in zip(table,table[1:]):
  if z<=b:return remap({k+s:1-sat((z-a)/(b-a)),j+s:sat((z-a)/(b-a))})
 return {'shoulder'+s:1}
def trunk(z):return tween({'root':1},{'spine':1},ease(.98,1.22,z))
def decorate(source):
 # 只影响头脸体量。以记号点为原点的局部雕形，避免向其他角色复制顶点位移。
 x,y,z=source
 s=abs(x)
 f=ease(.080,.132,y)
 jaw=ease(1.552,1.489,z)*ease(1.430,1.473,z)
 cheek=ease(1.504,1.546,z)*ease(1.568,1.545,z)
 brow=ease(1.574,1.588,z)*ease(1.606,1.588,z)
 chin=ease(1.493,1.468,z)*ease(1.418,1.461,z)
 lip=ease(1.486,1.499,z)*ease(1.519,1.503,z)*ease(.037,.019,s)*f
 return (x*(1+.123*jaw+.047*cheek+.078*lip),y+.005*f*jaw+.004*chin*f+.004*brow*f-.003*lip,z-.006*jaw*f+.0019*lip*ease(.003,.024,s))
class Form:
 def __init__(self):
  self.p,self.j,self.g,self.ids,self.tc,self.uv=anatomy()
  self.w=[{} for _ in self.p]
  for bone,L in json.loads((M/'rigs/standard/weights.game_engine.json').read_text())['weights'].items():
   for i,v in L:self.w[i][bone]=v
  self.total=[]
  self.transforms={}
  self.ranges={}
  for side,sign in [('l',-1),('r',1)]:
   j=lambda k:self.j[side+'-'+k]
   for source,a,b,new,z0,z1,tx,radial in [
       ('upperarm','shoulder','elbow','shoulder',1.473,1.167,.221,1.015),
       ('lowerarm','elbow','hand','elbow',1.167,.908,.221,1.045),
       ('thigh','upper-leg','knee','hip',.98,.52,.097,1.10),
       ('calf','knee','ankle','knee',.52,.096,.097,1.095)]:
    A,B=j(a),j(b)
    t=norm(B-A);u=norm(np.cross(t,[0,1,0]))
    if source=='lowerarm':
     # 以肘部面朝的方位运输尺侧方向，避免前后扭成螺旋。
     up=norm(j('elbow')-j('shoulder'))
     u=norm(np.cross(up,[0,1,0]))
     u=np.array(Vector(up).rotation_difference(Vector(t))@Vector(u))
    v=norm(np.cross(u,t))
    matrix=np.array([u*radial,v*radial,t*((z1-z0)/np.linalg.norm(B-A))])
    offset=np.array([sign*tx,0,z0])-matrix@A
    self.transforms[source+'_'+side]=(new+'.'+side.upper(),matrix,offset)
    self.ranges[source+'_'+side]=(A,B)
 def skull(self,source):
  x,y,z=decorate(source)
  return np.array([x*1.069,(y-.0472)*1.057+.033,(z-1.531)*1.063+1.665])
 def torso(self,source):
  x,y,z=source
  a=ease(.95,1.345,z)
  base=np.array([x*(.995+.123*a),(y+.008-.021*a)*1.077,(z-.893)*1.115+.98])
  return base+(self.skull(source)-base)*ease(1.34,1.481,z)
 def fit(self,i):
  src=self.p[i];parts=self.w[i]
  vs=np.zeros(3);w=defaultdict(float);ts=sum(parts.values())
  for k,b in parts.items():
   val=b/ts
   if k in self.transforms:
    n,m,t=self.transforms[k];dest=m@src+t
    vs+=val*dest;w[n]+=val
   else:
    dest=self.torso(src)
    if k.startswith(('hand_','index_','middle_','ring_','pinky_','thumb_','ball_','foot_')):
     key=('calf' if k.startswith(('ball_','foot_')) else 'lowerarm')+k[-2:]
     n,m,t=self.transforms[key];dest=m@src+t
    elif k in ['pelvis','Root','spine_01','spine_02','spine_03']:
     n='spine'
     factor=ease(.98,1.22,dest[2])
     w['root']+=val*(1-factor)
     w['spine']+=val*factor
     vs+=val*dest;continue
    elif k.startswith('clavicle_'):n='clavicle.'+k[-1].upper()
    elif k=='neck_01':n='neck'
    elif k=='head':n='head'
    else:raise ValueError(k)
    vs+=val*dest;w[n]+=val
  for s in ['.L','.R']:
   if w['elbow'+s]+w['shoulder'+s]>.93 and vs[2]<1.205:
    return vs,sleeves(s,vs[2])
  return vs,remap(w)
 def shell(self):
  # 连续四边形内层，腕关节和鞋舌以下是独立部件。保留内层跨越高抬臂时腋下的连续性。
  keep=set();p={};weights={}
  for i in self.ids['helper-tights']:
   v,w=self.fit(i)
   x,y,z=v
   forearm=sum(a for k,a in self.w[i].items() if k.startswith(('lowerarm','hand')))
   if z<.089 or (forearm>.46 and z<.917):continue
   if 1.013<z<1.506 and abs(x)<.185 and not any(k.startswith(('shoulder','elbow','roll')) for k in w):
    v[:2]*=(1-.096*ease(1.48,1.311,z)*ease(1.02,1.085,z))
   if forearm>.46 and z<1.12:
    s=np.sign(x)
    v[0]=s*.221+(x-s*.221)*.93
    v[1]=y*.92
   if z<.84:
    r=.002+.008*ease(.842,.63,z)
    r+=(.002*sin(83*z+atan2(y,x)*2)+.005)*ease(.45,.56,z)*ease(.66,.56,z)
    d=v[:2]-[.097*np.sign(x),0]
    v[:2]+=norm(d)*r*ease(.022,.087,abs(x))
   keep.add(i);p[i]=v;weights[i]=w
  return p,weights,[f for f in self.g['helper-tights'] if set(f)<=keep]
 def face(self):
  keep=set();p={};weights={}
  for i in self.ids['body']:
   v=self.p[i]
   if v[2]<1.35 or abs(v[0])>.12:continue
   x,y,z=self.torso(v)
   if abs(x)>.079 and z<1.56:continue
   fit=ease(1.57,1.51,z)
   x*=1-.27*fit;y*=1-.33*fit
   k=ease(1.538,1.637,z+max(y,0)*.49)
   g=ease(1.485,1.55,z)
   weights[i]=remap({'spine':1-g,'neck':g*(1-k),'head':g*k})
   p[i]=np.array((x,y,z));keep.add(i)
  return p,weights,[f for f in self.g['body'] if set(f)<=keep]
