"""从拟合后的头部表面采样发际和眉线，沿梳理方向造发束。单位为米。"""
from mathutils.bvhtree import BVHTree
import random
rnd=random.Random(918)
material('roots','211c1d',.88);material('hair','211b1d',.68);material('wave','2b2221',.67);material('cocoa','382926',.66);material('fade','ffffff',.92);material('brow','331f1a',.75)
bpy.context.view_layer.update()
tree=BVHTree.FromObject(head,bpy.context.evaluated_depsgraph_get())
def browdepth(x,z):
 a=tree.ray_cast((x,.3,z),(0,-1,0),.5)[0]
 if a is None:raise ValueError('眉部离开面部')
 return float(a.y)
center=np.array([0,.031,1.729])
def ray(d):
 d=norm(np.asarray(d))
 hit=tree.ray_cast(center,d,.20)[0]
 if hit is None:raise ValueError(('头皮缺口',d))
 return np.array(hit)
def scalp(a,h):
 direction=lambda b:np.array([sin(a)*sin(b),cos(a)*sin(b),cos(b)])
 s=abs(a)
 z=np.interp(s,[0,.22,.41,.59,.68,.78,.96,1.08,1.15,1.20,1.25,1.33,1.53,1.79,1.97,2.16,2.24,2.58,pi],[1.776,1.779,1.775,1.767,1.756,1.75,1.745,1.728,1.704,1.701,1.707,1.722,1.732,1.726,1.699,1.677,1.656,1.652,1.644])
 z+=.0014*cos(a*14.2)+.0011*sin(a*41.7)+.0014*sin(a*75)
 l=0;r=2.79
 for _ in range(13):
  m=(l+r)/2
  if ray(direction(m))[2]>z:l=m
  else:r=m
 return direction(h*(l+r)/2)
def hairgrow(d):
 x,y,z=d
 return .0021+.0011*max(0,y)+.013*ease(.03,.83,z)+.008*ease(.32,.81,z)*ease(-.65,.75,x)
def patch(d,height=0):
 d=norm(d)
 v=ray(d)
 if abs(v[0])>.077 and v[2]<1.739 and abs(v[1]-.022)<.04:
  v[0]=np.sign(v[0])*.076
  v[2]=max(1.736,v[2])
 return v+d*(hairgrow(d)+height)
def crown():
 vs=[];fs=[];cs=[];n=86 if runtime else 148;k=14 if runtime else 20
 for j in range(k+1):
  for i in range(n):
   a=2*pi*i/n-pi
   frac=min(j,k-1)/(k-1)
   d=scalp(a,.001+frac*.999)
   v=patch(d,-.007 if j==k else 0)
   vs.append(v)
   fade=ease(.73,.99,frac)*ease(.88,1.37,abs(a))*.5
   c=mix('201b1c','322729',rnd.random())
   cs.append(mix(c,'9d6956',fade))
   if j:
    u=(j-1)*n+i;b=(j-1)*n+(i+1)%n
    fs.append((u,u+n,b+n,b))
 fs.append(tuple(reversed(range(n))))
 return part('Hair | scalp',vs,fs,'fade','head',cols=cs)
crown()
class Fibers:
 def __init__(self,name):
  self.name=name;self.v=[];self.f=[];self.m=[]
 def strand(self,pts,widths,heights,mat,basis=None,n=6):
  st=len(self.v)
  for j,p in enumerate(pts):
   p=np.array(p);travel=norm(np.array(pts[min(len(pts)-1,j+1)])-pts[max(0,j-1)])
   up=norm(p-center) if basis is None else basis
   axis=norm(np.cross(travel,up));normal=norm(np.cross(axis,travel))
   for i in range(n):
    a=2*pi*i/n
    self.v.append(p+axis*cos(a)*widths[j]+normal*sin(a)*heights[j])
    if j:
     v=st+(j-1)*n+i;u=st+(j-1)*n+(i+1)%n
     self.f.append((v,u,u+n,v+n));self.m.append(mat)
  self.f.append(tuple(range(st+n-1,st-1,-1)));self.m.append(mat)
  self.f.append(tuple(range(len(self.v)-n,len(self.v))));self.m.append(mat)
 def finish(self):
  return smooth(part(self.name,self.v,self.f,self.m,'head'))
def bez(a,b,c,d,t):
 return a*(1-t)**3+b*3*t*(1-t)**2+c*3*t*t*(1-t)+d*t**3
def crest():
 strands=Fibers('Hair | comb')
 # 梳理轨迹按头面表层方向投射，端点埋进相邻束。侧发顺着太阳穴向后。
 for line,count in enumerate([16,12,12] if runtime else [35,27,24]):
  for i in range(count):
   u=i/(count-1);a=(u-.5)*1.83+rnd.uniform(-.025,.025)
   p=1-abs(a)
   d=scalp(a,1-line*.20+rnd.uniform(-.018,.012))
   length=rnd.uniform(.77,1.17)
   bulge=rnd.uniform(.007,.016)*(1-line*.12)*(.36+.8*p)
   drift=rnd.uniform(.28,.47)*(1.35-.87*max(0,a))
   one=d+np.array([drift,.21,.63+p*.46])*length
   two=np.array([d[0]*1.11+drift*.72,-.33-line*.17,1.25-line*.28])
   end=np.array([d[0]*1.02+drift*.55,-.92-line*.17,.37+(.88-length)-.18*line])
   pts=[];r1=[];r2=[];wid=rnd.uniform(.0045,.008)
   for j in range(14):
    t=j/13
    normal=norm(bez(d,one,two,end,t))
    puff=bulge*(sin(t*pi)**.85)-.003*(1-ease(0,.3,t))-.004*ease(.56,.96,t)
    pts.append(patch(normal,puff))
    r1.append(wid*(.025+.975*sin(.09+t*3.05)**.77));r2.append(wid*(.023+.65*sin(.04+t*3.1)))
   strands.strand(pts,r1,r2,rnd.choices(['hair','wave','cocoa'],[6,6,1])[0],n=6)
   if not runtime and line==0 and i%3!=1:
    pts=[x+norm(x-center)*r*.94 for x,r in zip(pts,r2)]
    strands.strand(pts,[min(.0009,w*.18) for w in r1],[min(.0005,w*.24) for w in r2],rnd.choice(['wave','roots','cocoa']),n=4)
 for s in [-1,1]:
  for line in range(2):
   for i in range(0,56,3 if runtime else 1):
    a=s*(.76+.92*line+rnd.uniform(-.08,.23));h=rnd.uniform(.27,.82) if line else .17+i*.01326
    ds=scalp(a,h);de=scalp(s*min(3.10,abs(a)+rnd.uniform(.87,1.46)),min(.878,max(.19,h+.014+rnd.uniform(-.057,.063))))
    pts=[];r1=[];r2=[]
    width=rnd.uniform(.002,.0041)
    for j in range(9):
     t=j/8;m=ds*(1-t)+de*t
     m[0]+=s*.14*sin(pi*t)
     m[2]+=.10*sin(pi*t)
     if abs(m[0])>.4 and abs(m[1])<.48:
      m[2]=max(m[2],.129*abs(m[0]))
     pts.append(patch(m,-.002+.0027*sin(pi*t)))
     r1.append(width*(sin(.1+t*3.04)+.01));r2.append(.00155*(sin(.09+t*3.05)+.01))
    strands.strand(pts,r1,r2,rnd.choice(['roots','hair','wave']),n=5)
 return strands.finish()
crest()
def brows():
 f=Fibers('Brow')
 for s in [-1,1]:
  for j in range(6 if runtime else 12):
   m=rnd.uniform(-.0027,.0027);A=rnd.uniform(.009,.014);B=rnd.uniform(.051,.057)
   pts=[];width=[];depth=[]
   for i in range(13):
    t=i/12
    x=s*(A+(B-A)*t)
    z=1.722+.0078*sin(t*1.86)+m*(1-.55*t)-.0051*ease(.57,1,t)+.0006*sin(t*8+j*.5)
    if j==0:z-=.00029
    y=browdepth(x,z)+(.00036 if j else .00014)
    pts.append(np.array([x,y,z]))
    width.append((.00096 if j else .0036)*(.04+.96*ease(-.18,.13,t)*ease(1,.42,t)))
    depth.append((.00051 if j else .0012)*(1-.62*t))
   f.strand(pts,width,depth,'ink' if j%4 else 'brow',np.array([0,1,0]),n=5)
 return f.finish()
brows_obj=brows()
