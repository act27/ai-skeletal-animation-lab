"""沿足长布环，分离前掌、后跟及弯折区的运动鞋。长度单位为米。"""
import bpy
from mathutils import Vector
from math import pi,cos,sin,copysign
def curve(a,b,y):return max(0,min(1,(y-a)/(b-a)))
def make(arm,name,vs,faces,mat,groups,sub=0):
 me=bpy.data.meshes.new(name);me.from_pydata(vs,[],faces);me.update()
 o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);o.parent=arm
 me.materials.append(bpy.data.materials[mat])
 for f in me.polygons:f.use_smooth=True
 vg={}
 for i,weights in enumerate(groups):
  for b,w in weights.items():
   if w<.000001:continue
   if b not in vg:vg[b]=o.vertex_groups.new(name=b)
   vg[b].add([i],w,'REPLACE')
 if sub:
  m=o.modifiers.new('Form','SUBSURF');m.levels=m.render_levels=sub
 m=o.modifiers.new('Skin','ARMATURE');m.object=arm
 return o
def build(arm,tag='分掌'):
 tred=tag in ('分掌三','潮汐')
 rev=tag in ('潮汐','分掌二','分掌三')
 for side,sg in [('L',-1),('R',1)]:
  ankle='ankle.'+side;toe='toe.'+side;mid=.097*sg
  def weights(y,style):
   if style=='base':return {ankle:1}
   if style=='tip':return {toe:1}
   lo,hi={'ball':(.072,.168),'web':(.06,.169),'edge':(.075,.154)}[style]
   k=curve(lo,hi,y)
   return {ankle:1-k,toe:k}
  def ring(label,rows,color,style='base',ex=.62,n=16,sub=1):
   vs=[];fs=[];wg=[]
   def powr(x):return copysign(abs(x)**ex,x)
   for i,(y,x,r,low,high) in enumerate(rows):
    if tred and label in ('Heel rubber','Fore plate'):
     low+=.0035
    for k in range(n):
     a=2*pi*k/n;z=(low+high)/2+(high-low)*powr(sin(a))/2
     vx=mid+sg*x+r*powr(cos(a))
     vs.append((vx,y,z));wg.append(weights(y,style))
     if i:
      j=(i-1)*n+k;b=(i-1)*n+(k+1)%n
      fs.append((j,j+n,b+n,b))
   fs.extend([tuple(range(n)),tuple(reversed(range(len(vs)-n,len(vs))))])
   return make(arm,'Track shoe.'+side+' '+label,vs,fs,color,wg,sub)
  def cord(label,points,color,r=.0024,style='base',n=8):
   pts=[Vector((mid+sg*x,y,z)) for x,y,z in points]
   vs=[];wg=[];fs=[]
   guide=Vector((0,0,1))
   for i,p in enumerate(pts):
    ray=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
    if abs(ray.dot(guide))>.96:guide=Vector((0,1,0))
    ux=ray.cross(guide).normalized();uy=ray.cross(ux)
    for k in range(n):
     a=2*pi*k/n
     vs.append(tuple(p+r*(ux*cos(a)+uy*sin(a))));wg.append(weights(p.y,style))
     if i:
      j=(i-1)*n+k;b=(i-1)*n+(k+1)%n
      fs.append((j,b,b+n,j+n))
   fs.extend([tuple(reversed(range(n))),tuple(range(len(vs)-n,len(vs)))])
   return make(arm,'Instep.'+side+' '+label,vs,fs,color,wg)
  # 独立橡胶触地岛。靠近跖趾关节处留足折弯间隙，混合权重位于离地的泡棉层。
  ring('Heel rubber',[(-.077,0,.026,.007,.013),(-.073,0,.041,.0006,.015),(-.059,0,.047,-.00005,.015),(-.035,0,.049,-.00005,.016),(-.014,0,.047,-.00005,.017),(.002,0,.046,.001,.014),(.019,.002,.043,.007,.013)],'trim',ex=.36)
  ring('Heel cradle',[(-.079,0,.019,.012,.035),(-.076,0,.038,.007,.044),(-.054,0,.052,.007,.046),(-.01,0,.051,.008,.04),(.036,.004,.048,.013,.039),(.05,.004,.043,.018,.032)],'shell',ex=.42)
  ring('Foam',[(.028,.002,.041,.014,.038),(.046,.005,.047,.012,.04),(.073,.006,.05,.011,.041),(.091,.005,.054,.013,.04),(.116,0,.057,.019,.036),(.127,-.001,.057,.019,.038),(.143,-.002,.056,.014,.039),(.168,-.004,.053,.009,.038),(.19,-.009,.043,.014,.04),(.205,-.013,.029,.023,.042),(.211,-.015,.011,.028,.04)],'shell','ball',.43)
  ring('Fore plate',[(.125,0,.048,.014,.02),(.132,-.001,.054,.006,.022),(.142,-.002,.055,-.00007,.022),(.157,-.003,.055,-.00007,.021),(.174,-.006,.05,-.00007,.023),(.186,-.007,.046,.0003,.023),(.197,-.01,.037,.005,.026),(.209,-.016,.025,.019,.031),(.212,-.016,.013,.028,.036)],'race','tip',.32)
  ring('Spring',[(.042,.003,.043,.01,.021),(.062,.003,.05,.003,.022),(.076,.003,.051,.0028 if rev else .0002,.022),(.087,.003,.051,.0025 if rev else .0003,.023),(.1,.003,.051,.006,.024),(.104,.002,.046,.012,.027)],'trim',ex=.43)
  ring('Knit',[
  (-.072,0,.018,.035,.102),(-.068,0,.035,.024,.12),(-.051,0,.045,.021,.126),(-.025,0,.046,.021,.134),(.003,0,.047,.02,.131),
   (.028,.003,.045,.019,.124),(.046,.005,.044,.02,.115),(.066,.005,.047,.019,.103),(.085,.004,.05,.022,.092),
   (.104,.002,.053,.024,.079),(.121,0,.054,.029,.069),(.139,-.001,.054,.023,.068),(.163,-.004,.051,.021,.067),
   (.185,-.009,.042,.027,.061),(.199,-.012,.033,.031,.057),(.208,-.014,.014,.036,.047)],'woven','web',.81,20)
  ring('Guard',[(.167,-.005,.051,.021,.052),(.177,-.007,.05,.018,.061),(.189,-.009,.044,.021,.062),(.204,-.014,.03,.029,.057),(.211,-.015,.011,.034,.046)],'carbon','tip',.67)
  ring('Counter',[(-.077,.001,.026,.037,.082),(-.071,0,.041,.032,.1),(-.057,0,.047,.029,.095),(-.029,.001,.049,.029,.064),(-.008,.001,.047,.032,.045)],'race','base',.6)
  ring('Tongue',[(.009,0,.023,.101,.145),(.017,.001,.03,.098,.143),(.045,.004,.032,.079,.121),(.067,.003,.035,.07,.105),(.101,0,.033,.062,.084),(.112,0,.026,.061,.075)],'trim','web',.62)
  for sign in [-1,1]:
   cord('Rail',[(sign*.046,-.047,.053),(sign*.048,-.019,.047),(sign*.046,.012,.055),(sign*.044,.036,.067),(sign*.039,.067,.078),(sign*.029,.091,.082)],'mint' if sign==1 else 'race',.0031,'web')
   cord('Seam',[(sign*.04,-.05,.076),(sign*.048,-.028,.065),(sign*.046,.007,.073),(sign*.036,.045,.092)],'shell',.00145)
  for i in range(5):
   y=.025+i*.0148 if rev else .034+i*.0146;z=.135-.531*(y-.025)
   for u in (-1,1):
    if tred:
     cord('Lace',[(-u*.029,y-.004,.747*z),(-u*.021,y,.909*z),(0,y+.005,z-.0006+u*.00145),(u*.021,y+.011,.885*z),(u*.029,y+.015,.747*z)],'shell',.002,'web',7)
    elif rev:cord('Lace',[(-u*.032,y-.004,.78*z),(-u*.021,y,.927*z),(0,y+.005,z-.0006+u*.00145),(u*.021,y+.011,.9*z),(u*.032,y+.015,.78*z)],'shell',.002,'web',7)
    else:cord('Lace',[(-u*.035,y-.004,.86*z),(-u*.022,y,.979*z),(0,y+.005,z+.0009*u),(u*.022,y+.011,.947*z),(u*.035,y+.015,.83*z)],'shell',.002,'web',6)
  cord('Pull tab',[(0,-.062,.092),(0,-.079,.128),(0,-.072,.139),(0,-.054,.118)],'mint',.0044)
  if rev:
   # 低浮雕的弧形纹路跟随各自刚性底片。中心留空，不向地面增加虚假触点。
   for i in range(4):
    y=.142+.012*i
    w=.044 if i<3 else .039
    if tred:
     w=.047 if i<3 else .037
     y=.143+.0123*i
     ring('Sipe'+str(i),[(y+t,-.005,w*m,z,.011) for t,m,z in [(-.0055,.88,.003),(-.004,.97,.0002),(-.002,1,0),(.002,1,0),(.004,.97,.0002),(.0055,.88,.002)]],'trim','tip',.26,12)
    else:cord('Groove',[(-w,y,.00165),(-.026,y-.003,.001),(-.008,y+.0015,.00095),(.011,y-.001,.001),(.035,y+.002,.00155)],'trim',.00092,'tip',6)
   for i in range(4):
    y=-.056+.012*i
    if tred:
     ring('Grip'+str(i),[(y+t,0,.039*m,z,.012) for t,m,z in [(-.005,.92,.003),(-.003,1,0),(.003,1,0),(.005,.92,.002)]],'carbon','base',.28,12)
    else:cord('Grip',[(-.036,y,.0021),(-.009,y+.004,.0012),(.009,y+.003,.00105),(.04,y-.002,.0018)],'carbon',.0010,'base',6)
   if tred:
    ring('Tag',[(.012,.001,.016,.122,.14),(.019,.002,.018,.13,.146),(.029,.003,.018,.115,.132)],'mint','base',.46,10)
   ring('Label',[(.027,.002,.015,.119,.136),(.032,.002,.018,.125,.138),(.046,.002,.017,.108,.123)],'race','base',.48,10)
   # 前鞋舌和鞋面重叠。鞋眼条直接跨过鞋带端部，跑动时仍有落点。
   for sign in [-1,1]:
    rows=[(.014,.03*sign,.008,.09,.118),(.029,.033*sign,.01,.087,.116),(.056,.034*sign,.011,.077,.097),(.084,.037*sign,.011,.059,.084),(.098,.034*sign,.007,.059,.078)]
    ring('Eyestay',rows,'carbon','web',.55,10)
    for k in range(5):
     y=.024+k*.0148;z=.113-.512*(y-.025)
     cord('Eyelet',[(sign*.036,y-.001,z-.007),(sign*.034,y,z),(sign*.03,y+.002,z+.0007)],'race',.0028,'web',6)
