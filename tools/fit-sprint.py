"""本地进行周期运动拟合。实测的是 Nova 骨长，论文给出群体的少量事件先验。
未使用论文个人数据。输入约定和跑步实测见 知识库/从高速摄影到人形冲刺.md。
"""
import numpy as np
from scipy.optimize import least_squares
from scipy.interpolate import CubicSpline
import argparse, json, pathlib, time
from math import pi
parser=argparse.ArgumentParser()
parser.add_argument("name")
parser.add_argument("--speed",type=float,default=10.1)
parser.add_argument("--steps",type=float,default=4.59)
parser.add_argument("--contact",type=float,default=.088)
parser.add_argument("--thigh",type=float,default=.46)
parser.add_argument("--shin",type=float,default=.424)
parser.add_argument("--rev",type=int,default=1)
args=parser.parse_args()
dest=pathlib.Path('拟合')/args.name
dest.mkdir(exist_ok=True)
period=2/args.steps
c=args.contact/period
n=120
p=np.unique(np.r_[np.arange(n)/n,c])
a,b=args.thigh,args.shin
v=args.speed
dist=v*period
rads=pi/180.
# Degree of flexion is 180 - the included angle. Ref. Mattes et al. Tables 3 and 5.
def cosmat(p,k,order=0,scale=1):
 w=np.arange(1,k+1)*scale*2*pi; angle=p[:,None]*w+order*(pi/2)
 m=np.column_stack([np.ones_like(p) if not order else np.zeros_like(p),np.cos(angle)*(w/period)**order,np.sin(angle)*(w/period)**order])
 return m
def raw(pairs):
 return np.array(pairs).T
def seed(points):
 x,y=raw(points)
 return CubicSpline(x,y,bc_type='periodic')(p)*rads
def col(m):return m[:,None]
def series(m,y):return np.linalg.lstsq(m,y,rcond=None)[0]
K=11 if args.rev>=3 else 9 if args.rev>=2 else 7
A=cosmat(p,K); H=cosmat(p,4,scale=2)
Avec=[cosmat(p,K,order=k) for k in (1,2,3)]
Hvec=[cosmat(p,4,order=k,scale=2) for k in (1,2,3)]
# Sagittal plane. Positive x is the direction of progression. Pitch is toe up.
ph=2*pi*p
yaw=-.155*np.cos(ph+.29)
hipX=-.097*np.sin(yaw)
hipY=.904-.026*np.cos(2*ph-2*pi*c)
kthigh=seed([(0,29),(.094,16),(c,-15),(.28,-21),(.385,4),(.519,39),(.67,67),(.748,69),(.86,52),(.954,35),(1,29)])
kknee=seed([(0,26),(.094,43),(c,27),(.27,49),(.41,106),(.554,137),(.712,103),(.833,60),(.94,24),(1,26)])
kfoot=seed([(0,-10),(.072,-4),(.149,-20),(c,-60),(.282,-82),(.52,-42),(.70,-16),(.793,-3),(.9,5),(.962,-1),(1,-10)])
def encode(h,t,k,f,front):
 return np.r_[series(H,h),series(A,t),series(A,k),series(A,f),front]
def unpack(x):
 return np.split(x[:-1],[H.shape[1],H.shape[1]+A.shape[1],H.shape[1]+2*A.shape[1]])
def fields(x):
 h,t,k,f=unpack(x)
 return H@h,A@t,A@k,A@f
def fk(x):
 h,t,k,f=fields(x)
 ax=hipX+a*np.sin(t)+b*np.sin(t-k)
 ay=h-a*np.cos(t)-b*np.cos(t-k)
 tx=ax+.058*np.sin(f)+.123*np.cos(f)
 ty=ay-.058*np.cos(f)+.123*np.sin(f)
 rear=ay-.096*np.cos(f)-.071*np.sin(f)
 # Above ground, allow the distal toe segment to follow the foot in late swing.
 toe=ty-.038+.075*np.minimum(0,np.sin(f)*(~stance))
 return ax,ay,tx,ty,rear,toe
def cutoff(x,lo,hi):
 return np.maximum(0,lo-x)+np.maximum(0,x-hi)
def at(phase):return np.argmin(abs(p-phase))
def sregion(t,a,b):
 q=np.clip((t-a)/(b-a),0,1)
 return q*q*(3-2*q)
stance=p<=c+1.e-7
free=~stance
clear=np.interp(p,[0,c,c+.035,c+.13,c+.285,.656,.785,.88,.955,1],[0,0,.052,.22,.455,.34,.24,.156,.055,0])
# Toe joint origin, excluding toe curl, remains at the position of a flat toe print.
def residual(x):
 h,t,k,f=fields(x)
 ax,ay,tx,ty,rear,toe=fk(x)
 front=x[-1]
 Hc,Tc,Kc,Fc=unpack(x)
 tc=at(c);drive=at(.722); recovery=at(.524)
 rows=[(h-hipY)/.034,(t-kthigh)/.232,(k-kknee)/.283,(f-kfoot)/.341,
   (tx[stance]+p[stance]*dist-.123-front)/.0016,(ty[stance]-.038)/.0014,
   np.minimum(0,rear-.001)/.0011,
   np.maximum(0,f[stance]+.052)/.009,
   np.maximum(0,.04-k)/.04,cutoff(k,.205,2.54)/.052,cutoff(f,-1.63,.45)/.06,
   cutoff(f-(t-k),-.915,.96)/.11,
   np.maximum(0,clear[free]-np.minimum(ty[free]-.038,rear[free]))/.018,
   np.maximum(0,h-.992)/.01,
   np.array([(front-.256)/.025,(k[0]-24*rads)/.054,(k[tc]-25*rads)/.059,
    (max(k)-140*rads)/.058,(t[drive]-69*rads)/.041,(k[drive]-95*rads)/.065,(min(t)+19*rads)/.06,
    (max(k[stance])-34*rads)/.058,(min(k[p>.90])-26*rads)/.061])]
 # Numeric smoothness in SI units, not per sample.
 for i,(ma,mh) in enumerate(zip(Avec,Hvec)):
  hv=mh@Hc;tv=ma@Tc;kv=ma@Kc;fv=ma@Fc
  if i==0:
   rows+=[cutoff(tv,-13,15)/1.45,cutoff(kv,-23,25)/1.55,cutoff(fv,-32,27)/2,cutoff(hv,-1,1)/.21]
  if i==1:
   # Pelvis is a proxy, not the centre of mass. The flight is a weak gravity prior.
   rows+=[tv/228,kv/380,fv/460,hv/45,(hv[free&(p<.5)]+9.81)/15.]
  if i==2: rows+=[tv/16200,kv/28000,fv/30000,hv/3200]
 if args.rev>=3:
  # 一阶对照在腾空段也把髋高压成近直线。这里把载荷相位纳入，并分开约束离地与腾空。
  mid=at(c*.48)
  apex=at(.36)
  hx=.911-.0218*np.cos(2*ph-2*pi*(c-.012))
  rows.extend([(h-hx)/.008,
    (tx[stance]+p[stance]*dist-.123-front)/.00076,
    (ty[stance]-.038)/.00087,
    np.array([(h[apex]-h[mid]-.048)/.0038,(k[0]-25*rads)/.03,(k[tc]-25*rads)/.032,
      (max(k[stance])-34*rads)/.032,(front-.276)/.014,
      (ay[at(.317)]-.372)/.029,(ay[at(.5)]-.633)/.044])])
 if args.rev>=2:
  u=np.minimum(np.maximum(0,p-c),1-p)*period
  bridge=(u<.009)&free
  bx=tx+p*dist-.123-front-np.where(p>.5,dist,0)
  rows.extend([bx[bridge]/.0026, np.maximum(0,.013-(ty[free]-.038)-np.maximum(.0,.012-u[free])*.92)/.007])
 return np.concatenate(rows)
initial=encode(hipY,kthigh,kknee,kfoot,.26)
start=time.time()
sol=least_squares(residual,initial,x_scale='jac',max_nfev=120,ftol=1e-8)
x=sol.x
t=time.time()-start
h,th,k,f=fields(x); ax,ay,tx,ty,rear,toe=fk(x)
summary=dict(nfev=sol.nfev,cost=sol.cost,optimality=sol.optimality,status=sol.status,front=x[-1],duration=t,
 kneeContact=180-k[0]/rads,kneePush=180-k[at(c)]/rads,minKnee=180-max(k)/rads,minKneePhase=p[np.argmax(k)],
 thighLift=90-max(th)/rads,heelPhase=p[np.argmax(ay)],heel=max(ay),drop=min(h),rise=max(h),maxHorizontalCorrectionMm=1000*np.max(abs(tx[stance]+p[stance]*dist-.123-x[-1])),
 maxVerticalCorrectionMm=1000*np.max(abs(ty[stance]-.038)),minRear=min(rear))
print(json.dumps(summary,default=float,indent=2))
json.dump(dict(params=vars(args),summary=summary,phase=p.tolist(),h=h.tolist(),t=th.tolist(),k=k.tolist(),f=f.tolist(),ax=ax.tolist(),ay=ay.tolist(),tx=tx.tolist(),ty=ty.tolist(),rear=rear.tolist()),open(dest/'audit.json','w'),default=float,indent=1)
data=dict(params=vars(args),front=x[-1],coefficients=[c.tolist() for c in unpack(x)])
json.dump(data,open(dest/'curve.json','w'),indent=1)
