"""陆澈的港口训练服。曲面参数用弧度、毫米；回传给 Blender 时是米。"""
from math import copysign
for config in [('signal','ed9529',.61),('sun','f7ac44',.53),('russet','ba4b1f',.67),('underside','722c21',.73),('tarp','234451',.60),('dart','315567',.72),('elastic','192f3a',.72),('moss','666e64',.76),('alum','a9b9bc',.38,.68),('web','29404a',.78),('rain','e9e2cb',.42),('edge','fce7a1',.51),('patch','e14c2e',.39)]:
 material(*config)
def power(x,f):return copysign(abs(x)**f,x)
def grid(name,point,key,color,us,vs,loop=False,sub=0,smoothNormals=True):
 verts=[];fs=[];mats=[];weights=[]
 n=len(us)
 for j,z in enumerate(vs):
  for i,t in enumerate(us):
   pos=np.array(point(t,z))*.001
   verts.append(pos)
   w=key(t,z)
   weights.append({w:1} if isinstance(w,str) else w)
   if j and (i or loop):
    a=(j-1)*n+(i-1)%n;b=(j-1)*n+i
    fs.append((a,a+n,b+n,b))
    u=(t+us[i-1])*.5 if i else t-(us[1]-t)/2
    v=(z+vs[j-1])*.5
    mats.append(color(u,v) if callable(color) else color)
 ob=part(name,verts,fs,mats,weights,sub)
 return ob
def circumference(n):return [-pi+i*2*pi/n for i in range(n)]
def profile(rows,z):
 a=np.array(rows,dtype=float)
 return np.array([np.interp(z,a[:,0],a[:,k]) for k in range(1,a.shape[1])])
def cylinder(name,rows,weight,mat,x=0,e=.91,n=32,sub=1):
 def point(t,z):
  rx,ry,dy=profile(rows,z)
  return [x+rx*power(sin(t),e),dy+ry*power(cos(t),e),z]
 return grid(name,point,weight,mat,circumference(n),[v[0] for v in rows],True,sub)
def panel(name,p,k,m,path,left,right,sub=0,N=5):
 # path 为纵向参数，左右边缘可倾斜，点应当落在同一曲面的外侧。
 def uv(a,z):
  l=left(z) if callable(left) else left;r=right(z) if callable(right) else right
  return l+(r-l)*a,z
 return grid(name,lambda a,z:p(*uv(a,z)),lambda a,z:k(*uv(a,z)),m,np.linspace(0,1,N),path,False,sub)
def kit():
 # 上衣主体。下摆往后多留一点长度，背部在肩胛处放量。
 rows=[(1042,144,103,20),(1047,150,109,22),(1056,151,111,22),(1062,157,118,22),(1077,160,119,24),(1091,163,121,23),(1103,155,116,24),(1114,159,117,23),(1147,160,118,20),(1192,162,117,16),(1237,171,123,13),(1284,180,132,8),(1310,185,135,7),(1341,185,140,5),(1377,194,147,1),(1402,199,148,-2),(1425,204,144,-4),(1452,216,136,-8),(1472,226,125,-11),(1498,232,111,-12),(1515,228,95,-12),(1527,216,83,-13),(1540,179,78,-12),(1553,115,72,-10),(1556,84,69,-6),(1557,65,65,-5)]
 def jacket(t,z,offset=0):
  rx,ry,dy=profile(rows,z)
  bend=sin(3*t+.031*z)+.67*cos(5*t-.038*z)
  fold=3.55*bend*ease(1320,1088,z)+2.8*sin(45*t+.026*z)*ease(1200,1088,z)
  h=z+ease(1240,1048,z)*(11*cos(t)+5*sin(3*t)+3.5*sin(t+1.1))+.27*fold
  return [(rx+fold+offset)*power(sin(t),.872),dy+(ry+fold+offset)*power(cos(t),.878),h]
 def jw(t,z):
  side='.L' if sin(t)<0 else '.R'
  x=abs(jacket(t,z)[0])
  return tween(trunk(z*.001),{'clavicle'+side:1},.58*ease(100,225,x)*ease(1350,1500,z))
 def tint(t,z):
  a=abs(t)
  if z<1060:return 'underside'
  if z<1078:return 'russet'
  if .955<a<2.22 and z<1480:return 'tarp'
  if a>1.58 and z<1340:return 'saffron'
  return 'signal' if z<1450 else 'sun'
 levels=sorted(set([x[0] for x in rows]+list(range(1070,1520,20))))
 grid('Anorak | windproof',jacket,jw,tint,circumference(64),levels,True,1)
 J=lambda t,z:jacket(t,z,3.1)
 for side in [-1,1]:
  path=np.linspace(1132,1468,22)
  k=lambda z:.90-.12*ease(1132,1261,z)+.22*ease(1320,1468,z)
  panel('Anorak | piping',J,jw,'russet',path,lambda z:side*k(z),lambda z:side*(k(z)+.026),1,4)
  panel('Anorak | dart',J,jw,'rain',np.linspace(1320,1450,15),lambda z:side*(k(z)+.04),lambda z:side*(k(z)+.076),1,4)
  path=np.linspace(1105,1231,14)
  k=lambda z:.50+.34*(z-1105)/126
  panel('Anorak | zipper',J,jw,'seam',path,lambda z:side*k(z),lambda z:side*(k(z)+.057),1,4)
  panel('Anorak | edge',lambda t,z:jacket(t,z,4.2),jw,'russet',path,lambda z:side*(k(z)+.016),lambda z:side*(k(z)+.029),1,3)
  panel('Anorak | zip pull',lambda t,z:jacket(t,z,6.1),jw,'metal',np.linspace(1199,1225,6),lambda z:side*(k(z)+.003),lambda z:side*(k(z)+.055),1,5)
 # 护胸压胶和中缝
 panel('Tab | tape',J,jw,'underside',levels,-.052,.052,1)
 panel('Tab | nylon',lambda t,z:jacket(t,z,5.1),jw,'seam',levels,-.034,.034,1)
 panel('Tab | teeth',lambda t,z:jacket(t,z,5.55),jw,'metal',levels,-.008,.008,1,3)
 panel('Tab | slide',lambda t,z:jacket(t,z,7),jw,'trim',[1420,1422,1441,1446],-.045,.044,1)
 panel('Tab | toggle',lambda t,z:jacket(t,z,12),jw,'patch',[1379,1381,1417,1432,1434],-.02,.044,1)
 # 后背通风覆片，末端一道反光嵌线
 def flap(t,z):
  u=pi+t;h=z+(.5-cos(t*2)*.5)*33
  return jacket(u,h,4+5*ease(1410,1340,h))
 def flapw(t,z):return jw(pi+t,z+(.5-cos(t*2)*.5)*33)
 grid('Anorak | cape',flap,flapw,lambda t,z:'underside' if z<1334 else 'rain' if z<1341 else 'tarp' if z<1360 else 'sun',np.linspace(-1.18,1.18,42),[1329,1331,1335,1339,1343,1350,1360,1370,1390,1410,1440,1460,1480,1490,1500],False,1)
 def crest(t,z):
  a=pi+t
  return jacket(a,z,9)
 # 方位标。三道高低错位的斜切。
 for i in range(3):
  shift=-.23+.155*i
  def x(z):return shift+.112*(z-1395)/79
  panel('Badge | port',crest,lambda t,z:jw(pi+t,z),'tarp',np.linspace(1393+i*8,1456+i*8,12),x,lambda z:x(z)+.093)
  panel('Badge | chest',lambda t,z:jacket(t,z,4.8),jw,'tarp',np.linspace(1395+5*i,1420+5*i,6),lambda z:-.51+.063*i+.002*(z-1395),lambda z:-.47+.063*i+.002*(z-1395))
 # 软质立领和内层颈套。前方切口低于后颈，允许低头。
 def collar(t,z):
  r,dy=profile([(1470,98,0),(1504,109,-5),(1537,107,-7),(1556,100,-6),(1587,97,-5),(1602,98,-7),(1609,92,-6)],z)
  h=z-ease(1484,1609,z)*68*ease(1.4,0,abs(t))
  return [r*sin(t),dy+(r*.92)*cos(t),h]
 def cw(t,z):return tween({'spine':1},{'neck':1},.36*ease(1490,1600,z))
 c=grid('Collar | shell',collar,cw,lambda t,z:'tarp' if z<1585 else 'rain' if z<1591 else 'signal' if z<1604 else 'seam',circumference(50),[1470,1498,1512,1537,1559,1572,1584,1586,1588,1591,1594,1602,1605,1609],True,1)
 cylinder('Collar | inner',[(1481,71,72,0),(1513,83,73,0),(1558,78,73,1),(1589,70,66,0),(1592,68,62,0)],cw,'elastic',n=40)
kit()
def sleeves_kit(side):
 s=-1 if side=='L' else 1
 side='.'+side
 # 手臂外套比内衬宽，袖口接近肘上方。围绕肩关节形成衣袖窿。
 rows=[(1207,56,59,0,0),(1214,58,62,0,2),(1226,61,63,1,5),(1231,63,65,1,7),(1238,66,72,1,6),(1245,70,78,1,4),(1251,74,79,1,1),(1261,71,75,0,0),(1272,67,73,1,0),(1284,70,76,3,0),(1304,69,77,3,-2),(1340,72,81,2,-5),(1381,71,83,0,-7),(1414,75,91,-1,-5),(1448,78,98,-1,-4),(1469,80,99,-2,-6),(1488,81,95,-3,-7),(1514,75,84,-7,-10),(1535,68,66,-12,-11),(1552,54,45,-17,-13),(1560,38,27,-22,-15),(1565,12,6,-24,-15),(1566,.5,.5,-25,-15)]
 def pos(t,z,off=0):
  a,b,dx,dy=profile(rows,z)
  outward=sin(t)*s
  fold=(2*sin(t*4+z*.064)+3.6*cos(t*2-z*.054))*ease(1411,1246,z)
  dr=off+fold*ease(1200,1245,z)
  ez=ease(1450,1558,z)
  return [s*(221+dx)+(a+dr)*(1-.107*ez)*sin(t),dy+(b+dr)*(1-.054*ez)*cos(t),z-10*ez+ease(1450,1220,z)*(6*sin(t+2.6)-8*outward+5*cos(t*3))]
 def w(t,z):return {'shoulder'+side:1}
 def sw(t,z):
  a=abs(t)
  if z<1229:return 'elastic' if z<1221 else 'rain'
  if z<1242:return 'tarp'
  if z<1285:return 'saffron'
  if z<1311:return 'saffron' if side=='.L' else 'signal'
  if z<1410:return 'signal'
  return 'sun' if z>1477 else 'signal'
 g=grid('Sleeve | shell'+side,pos,w,sw,circumference(36),sorted(set([p[0] for p in rows]+[1221,1229,1242,1285,1311,1477])),True,1)
 def edge(t,z):return pos(t,z,3)
 if s<0:
  panel('Arm mark',edge,w,'tarp',np.linspace(1335,1429,12),s*1.15,s*1.98,1,10)
  panel('Arm mark | reef',lambda t,z:pos(t,z,4.5),w,'rain',np.linspace(1348,1354,4),s*1.18,s*1.91,1,8)
  for n in range(2):
   panel('Arm mark | links',lambda t,z:pos(t,z,5),w,'sun',np.linspace(1373,1411,6),lambda z:s*(1.29+.19*n+.0021*(z-1373)),lambda z:s*(1.40+.19*n+.0021*(z-1373)))
 # 袖肘处的收口。护腕和手套共用分段扭转。
 def cw(t,z):return sleeves(side,z*.001)
 def sleeve(t,z):
  a=abs(t)
  return 'elastic' if z>1124 else 'web' if a>1.84 else 'carbon'
 cylinder('Forearm | knit'+side,[(934,34,35,0),(946,37,38,0),(991,40,40,-1),(1028,44,45,2),(1070,50,51,4),(1113,54,57,8),(1132,52,56,7),(1145,50,55,5),(1151,48,54,4),(1162,47,52,4),(1176,47,52,5),(1186,48,54,5),(1210,54,56,0),(1224,56,58,0)],cw,sleeve,221*s,n=30)
 cylinder('Forearm | cuff'+side,[(937,35,34,0),(941,38,38,0),(943,39,39,0),(955,40,40,0),(957,40,40,0),(960,38,38,0),(968,39,39,0),(977,40,40,0),(980,41,42,0),(983,39,39,0)],cw,lambda t,z:'signal' if z>970 else 'elastic' if z>956 else 'web',221*s,n=28)
 if s>0:
  cylinder('Forearm | strap',[(1010,40,42,0),(1013,45,47,0),(1019,46,47,0),(1044,49,50,1),(1050,49,50,1),(1053,46,46,1)],cw,lambda t,z:'alum' if z>1046 else 'trim',221*s,n=28)
  def watch(t,z):
   w=3*sin(pi*(z-1009)/48)
   return [273+w-3*t*t+(.12*(z-1035)),21*t+1,z]
  grid('Clock',watch,cw,lambda t,z:'mint' if abs(t)<.6 and 1023<z<1030 else 'seam' if abs(t)<.82 and 1014<z<1051 else 'metal',[-1,-.9,-.8,-.61,.61,.8,.9,1],[1009,1011,1015,1022,1024,1029,1031,1049,1052,1054,1056],False,1)
for k in ['L','R']:sleeves_kit(k)
# 有外套覆盖的隐藏内衬不应在肩峰构成第二道轮廓。
for v in body.data.vertices:
 x,y,z=v.co
 m=ease(1.20,1.30,z)*ease(1.606,1.49,z)
 if m:
  v.co.y*=1-.25*m
  v.co.x*=1-.092*m*ease(.195,.081,abs(x))
def lower_kit():
 # 长裤和连体内衬共用腰围，运动时衣袋和织带跟随同一条形变曲面。
 for v in body.data.vertices:
  x,y,z=v.co
  if z>.989 or z<.115 or (abs(x)>.187 and z>.885):continue
  s=1 if x>0 else -1
  amp=ease(.505,.65,z)*ease(1.00,.911,z)
  fold=sin(z*71+s*x*11+y*14)*.003+cos(z*148+s*x*19)*.002
  cen=np.array([.097*s,.022])
  d=np.array([x,y])-cen
  move=norm(d)*amp*(.010+fold)
  v.co.x+=move[0]*ease(.019,.092,abs(x));v.co.y+=move[1]
  if z<.59:
   v.co.x+=-.002*s
   v.co.y*=.94
 # 腰封和侧面扣件，不跨髋铰链
 def waist(t,z):return trunk(z/1000)
 rows=[(987,160,122,19),(992,164,124,20),(1004,166,124,21),(1012,165,126,22),(1034,163,128,22),(1042,161,130,20),(1054,151,118,19)]
 cylinder('Utility | belt',rows,waist,lambda t,z:'carbon' if z<1004 or z>1034 else 'web',e=.85,n=50)
 def strap(t,z,d=0):return [(169+d)*power(sin(t),.85),23+(132+d)*power(cos(t),.85),z]
 for k in [-2.6,-2.21,-.955,-.36,.36,.955,2.21,2.60]:
  panel('Belt | strap',strap,waist,'elastic',np.linspace(992,1049,7),k-.059,k+.059,1)
 for a,b,m,d in [(-.158,.158,'metal',0),(-.126,.126,'trim',2.2),(-.05,.05,'signal',4)]:
  panel('Belt | buckle',lambda t,z:strap(t,z,d),waist,m,[997+d,1000+d,1037-d,1040-d],a,b,1)
 for s,side in [(-1,'.L'),(1,'.R')]:
  def w(t,z):
   lean=.053*ease(739,637,z)
   return tween({'hip'+side:1},{'knee'+side:1},lean)
  rows=[(593,69,100,11),(600,74,103,13),(608,78,105,13),(614,79,107,14),(629,79,108,14),(640,80,108,18),(661,86,113,24),(701,87,122,30),(732,91,124,32),(788,94,125,30),(824,92,125,31),(850,87,120,32),(886,84,110,29),(923,76,104,21)]
  def thigh(t,z,ofs=0):
   rx,ry,dy=profile(rows,z)
   y=cos(t);x=sin(t)
   xx=power(x,.87)
   inside=ease(.1,-.95,s*x)
   fold=1.2*cos(4*t+z*.038)+1.4*sin(t*2.0-z*.043)+1.4*sin(t*3.0+z*.074)
   q=fold*ease(915,840,z)
   rx,ry=rx*.993,ry*.995
   return [s*(97-6*inside)+(rx+ofs+q)*xx,dy+(ry+ofs+q)*power(y,.84),z+ease(809,623,z)*(6*sin(t*2)-7*y-3*x*s)]
  # 口袋和外缝
  def fabric(t,z):
   if z<610:return 'elastic'
   if z<615:return 'tarp'
   if z<631:return 'web'
   return 'oil'
  grid('Joggers | hem'+side,thigh,w,fabric,circumference(42),[593,600,609,612,614,620,628,641,654,673,689,700,711,726,748,761,790,812,830,847,869,886,895,914,923],True,1)
  def sidewall(u,z,ofs):
   return thigh(u*s,z,ofs+8*(1-abs(1.48-u)))
  def pocket(t,z,d=0):
   a=1.56+t*.55
   return sidewall(a,z+14*t,9+d)
  def bag(t,z):
   if z>805:return 'tarp'
   return 'web' if abs(t)<.9 else 'elastic'
  grid('Pocket | pouch'+side,pocket,w,bag,[-1,-.96,-.85,-.21,.21,.84,.96,1],[677,681,690,722,753,775,799,805,811,840,842],False,1)
  grid('Pocket | lid'+side,lambda t,z:pocket(t,z,5+3*ease(836,791,z)),w,lambda t,z:'web' if z>797 else 'trim',[-1.05,-1,-.91,-.31,.31,.94,1,1.05],[789,791,797,811,826,837,841,843],False,1)
  # 口袋反光条
  for y1,y2,m in [(712,799,'elastic'),(738,747,'metal'),(713,722,'saffron')]:
   grid('Pocket | loop'+side,lambda t,z:pocket(t,z,10 if m=='elastic' else 12),w,m,[-.62,-.57,-.37,-.34],np.linspace(y1,y2,5),False,1)
  def kw(t,z):return tween({'knee'+side:1},{'hip'+side:1},ease(419,625,z))
  def pw(t,z):return {'knee'+side:1}
  # 膝部的加厚织片和内裤腿采用同一张网格，不单挂凸出的硬片。
  if s<0:
   start=len(body.data.materials)
   for k in ['elastic','web','carbon','dart']:body.data.materials.append(bpy.data.materials[k])
   for poly in body.data.polygons:
    x,y,z=poly.center
    if .415<z<.608:
     poly.material_index=start+(1 if z>.575 or z<.444 else 2 if y>-.014 else 0)
    elif .226<z<.419 and abs(x)>.14:
     poly.material_index=start+3
  cylinder('Joggers | cuff'+side,[(131,43,53,-9),(134,49,57,-11),(154,49,63,-10),(165,49,62,-10),(179,50,64,-11),(188,52,64,-12),(191,51,62,-12),(198,47,59,-11)],pw,lambda t,z:'saffron' if z<155 else 'web' if z>180 else 'elastic',x=97*s,n=24)
lower_kit()
