"""HM08 轮廓约束。眼睑边线按闭眼目标贴合，嘴唇按邻接归属分离。"""
def facekeys():
 from collections import deque
 from mathutils.kdtree import KDTree
 from math import exp
 aa=defaultdict(set)
 for face in form.g['body']:
  for a,b in zip(face,face[1:]+face[:1]):aa[a].add(b);aa[b].add(a)
 kd=KDTree(len(ix))
 for i in ix:kd.insert(form.p[i],int(i))
 kd.balance()
 def mirror(i):
  p=form.p[i]
  return kd.find((-p[0],p[1],p[2]))[1]
 def band(seeds,n=9):
  dist={i:0 for i in seeds}
  todo=deque(seeds)
  while todo:
   i=todo.popleft()
   if dist[i]>=n:continue
   for j in aa[i]:
    if j not in dist:
     dist[j]=1+dist[i];todo.append(j)
  return dist
 def each(L):return L+[mirror(i) for i in L]
 upper=band(each([66,63,102,60,57,54,1,0,6,9,12,15,18,21]))
 lower=band(each([69,72,53,5080,50,47,44,41,36,33,30,5078,27,24]))
 lipsU=band(each([474,473,472,471,470,5362,469,419,418,433,3732,520,521,522,514,515,5360,516,421,420,436,468,509]))
 lipsD=band(each([493,487,481,475,437,444,3707,432,431,523,517,518,519,446,445,3708,435,494,513]))
 # 先给上唇内缘和睫毛根部上色。与网格共用形变，避免额外漂浮的小条。
 C=head.data.color_attributes.get('Tones')
 innerRing={520,521,522,514,515,5360,516,421,420,436,3731,434,435,3708,445,446,519,518,517,523,7264,7265,7266,7206,7205,10376,7195,7194,10399,7196,7180,7181,7263,11962,7262,7261,7268,7267}
 pocket={537}
 for n in range(48):pocket=({j for i in pocket for j in aa[i]}|pocket)-innerRing
 assert len(pocket)<480
 for q,i in enumerate(ix):
  p=form.p[i]
  if i in pocket:
   C.data[q].color=(*rgb('321113'),1)
   # 凹入唇内侧的窄袋，给上下齿弓留余量。
   head.data.vertices[q].co.y-=.01*ease(.111,.145,p[1])
   continue
  if i in lipsU or i in lipsD:
   u=lipsU.get(i,20);b=lipsD.get(i,20)
   # 放松时双唇轻触，齿面不抢光。
   if min(u,b)<4 and abs(p[0])<.025:
    head.data.vertices[q].co.z+=.00134*(ease(-1,1,u-b)-.5)*ease(4,0,min(u,b))
  if i in upper and upper[i]<2 and upper[i]<lower.get(i,12):
   C.data[q].color=(*mix(C.data[q].color[:3],'2e191b',.87 if upper[i]==0 else .23),1)
  if i in lower and not lower[i]:C.data[q].color=(*mix(C.data[q].color[:3],'682a1f',.68),1)
  if min(lipsU.get(i,12),lipsD.get(i,12))<2 and abs(p[0])<.023 and abs(p[2]-1.501)<.0025:
   C.data[q].color=(*rgb('441d1a'),1)
 def delta(name,p,i):
  x,y,z=p
  s=abs(x);sign=1 if x>0 else -1
  def blob(a,b,r,t):return exp(-((s-a)/r)**2-((z-b)/t)**2)
  f=ease(.068,.127,y)
  u=upper.get(i,12);l=lower.get(i,12);d=min(u,l)
  dx=dy=dz=0
  bl,br,wr,jaw,crimp,smile={
   'Blink':(1,0,0,0,0,0),
   'EyesUp':(0,0,0,0,0,0),
   'EyesDown':(0,0,0,0,0,0),
   'Focus':(.21,1,0,0,.34,0),
   'Exert':(.10,.38,0,1,.05,.08),
   'Pain':(.914,.53,1,.72,.08,-.42),
   'Smile':(.15,-.33,0,.084,0,1)
  }[name]
  if d<10 and .009<s<.053 and y>.108 and 1.544<z<1.603:
   # 只移动外层眼睑，向同一条闭合线靠近。保留泪阜和外眦的形状。
   outer=ease(.109,.13,y)
   k=bl*ease(10,.4,d)*outer*ease(.0148,.021,s)*ease(.045,.039,s)
   arch=1.5707+(.0019 if s>.031 else .0004)*((s-.030)/.012)**2
   if d<3:target=arch+(.0005 if l<u else -.0005)
   else:target=arch+(.0013 if u<l else -.0015)*(d-2)
   dz+=(target-z)*k*1.07
   if name in ['EyesUp','EyesDown']:
    travel=.00135 if name=='EyesUp' else -.00227
    dz+=travel*(1 if u<l else .51)*ease(8,.6,d)*ease(.014,.023,s)*ease(.047,.038,s)*outer
   dy+=k*(.0024 if u<l else .0011)*ease(8,1,d)
  brow=blob(.018,1.588,.023,.011)*f
  dz-=br*.0047*brow
  dx-=sign*br*.0028*brow
  dy+=.0016*br*brow
  dz+=wr*.0031*blob(.011,1.589,.014,.012)*f
  if z<1.548:
   drop=ease(1.513,1.485,z)
   hinge=ease(.034,.145,y)
   a=lipsU.get(i,20);b=lipsD.get(i,20)
   if min(a,b)<=8 and y>.101 and s<.041:
    m=ease(9,1,min(a,b))*ease(.034,.015,s)
    drop=drop*(1-m)+m*ease(-1.5,1.5,a-b)
   pull=blob(.019,1.501,.012,.012)*f
   chin=jaw*hinge*drop
   dz-=chin*.0133;dy-=chin*.0035
   dz+=jaw*.0041*blob(.009,1.509,.018,.008)*f*(1-drop)
   dx+=sign*(.0012*jaw+.0042*smile-.0022*crimp)*pull
   dz+=(.0055*smile-.0017*crimp)*pull
   dz+=.0042*smile*blob(.035,1.538,.019,.023)*f
   dy+=.0019*smile*blob(.039,1.542,.016,.016)*f
   dy+=.0026*crimp*blob(.01,1.502,.022,.007)*f
   if name=='Exert' or name=='Pain':
    dz+=(.0038*jaw)*pull
    dz-=.0017*jaw*f*blob(.017,1.504,.007,.006)*(1-drop)
   if name=='Pain':
    dz+=(.0029 if x<0 else -.0012)*pull
  return Vector((dx,dy,dz))
 morphs=('Blink','Focus','Exert','Pain','Smile','EyesUp','EyesDown')
 base=head.shape_key_add(name='Basis')
 for name in morphs:
  key=head.shape_key_add(name=name,from_mix=False);key.value=0
  for q,i in enumerate(ix):key.data[q].co=base.data[q].co+delta(name,form.p[i],i)
 # 面部使用一次细分。显式烘焙变形后的细分网格，避免导出时丢失形态键。
 dep=bpy.context.evaluated_depsgraph_get()
 for mod in head.modifiers:
  if mod.type=='ARMATURE':mod.show_viewport=False
 def eval_coords():
  bpy.context.view_layer.update()
  me=head.evaluated_get(dep).data
  v=np.empty(3*len(me.vertices),dtype=np.float32)
  me.vertices.foreach_get('co',v);return v
 pos={}
 for name in morphs:
  key=head.data.shape_keys.key_blocks[name];key.value=1;pos[name]=eval_coords();key.value=0
 bpy.context.view_layer.update()
 data=bpy.data.meshes.new_from_object(head.evaluated_get(dep),preserve_all_data_layers=True,depsgraph=dep)
 for mod in list(head.modifiers):
  if mod.type=='SUBSURF':head.modifiers.remove(mod)
  else:mod.show_viewport=True
 old=head.data;head.data=data;bpy.data.meshes.remove(old)
 head.data.name='Expression'
 head.shape_key_add(name='Basis')
 for name,v in pos.items():
  key=head.shape_key_add(name=name,from_mix=False);key.value=0
  key.data.foreach_set('co',v);key.value=0
 # 眉毛同表皮的轮廓运动
 ob=brows_obj;base=ob.shape_key_add(name='Basis')
 for name in ('Focus','Exert','Pain','Smile'):
  key=ob.shape_key_add(name=name,from_mix=False);key.value=0
  for q,v in enumerate(base.data):
   x,y,z=v.co
   p=(x/1.069,(y-.033)/1.057+.0472,(z-1.665)/1.063+1.531)
   move=delta(name,p,-1)
   key.data[q].co=v.co+move+Vector((0,.0008*abs(move.z)/.004,0))
facekeys()

def dentition():
 material('enamel','b5a390',.44,0)
 for row in [0,1]:
  vs=[];fs=[]
  for sign in [-1,1]:
   for tooth in range(4):
    widths=[.0085,.0073,.0066,.0063] if row==0 else [.006,.0065,.0065,.0065]
    cw=widths[tooth]
    cx=(sum(widths[:tooth])+cw*.5)
    step=.0003 if tooth==1 else -.00014
    cz=(1.506+step if row==0 else 1.494)-.0017
    start=len(vs);n=12
    for j,(dz,scale) in enumerate([(-.0048,.73),(-.0044,.96),(-.0029,1),(.0027,1),(.0047,.87),(.0052,.7)]):
     for i in range(n):
      a=2*pi*i/n
      x=cx+cw*.5*scale*np.sign(sin(a))*abs(sin(a))**.58
      y=.146-.0027*row-18.5*x*x+.0016*scale*np.sign(cos(a))*abs(cos(a))**.63
      vs.append(form.skull([sign*x,y,cz+dz]))
      if j:
       a=start+(j-1)*n+i;b=start+(j-1)*n+(i+1)%n
       fs.append((a,b,b+n,a+n))
    fs.append(tuple(range(start+n-1,start-1,-1)))
    fs.append(tuple(range(len(vs)-n,len(vs))))
  ob=smooth(part('Teeth'+str(row),vs,fs,'enamel','head'))
  if row==1:
   b=ob.shape_key_add(name='Basis')
   for key,factor in [('Exert',1),('Pain',.72),('Smile',.084)]:
    k=ob.shape_key_add(name=key,from_mix=False);k.value=0
    for i,v in enumerate(b.data):k.data[i].co=v.co+Vector((0,-.0035*factor,-.0133*factor))
dentition()
