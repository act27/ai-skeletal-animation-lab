"""在既有支撑时间内进行时空约束求解。Gleicher 1998、Kovar 等 2002 的设计思路，非原论文的完整实现。
在鞋底需要落地、关节不能伸长的条件下，尽可能保留原动作的膝屈曲及角速度、角加速度。
"""
import os,json,sys
from pathlib import Path
import numpy as np
from scipy import sparse as S
from scipy.sparse.linalg import spsolve
import osqp
root=Path('.local/studio')/os.environ.get('ACC_DIR','shoes')
def read(n):return json.loads((root/(n+'.json')).read_text())
def diff(n,hz):
 return (hz*S.diags([-1.,1.],[0,1],shape=(n-1,n)),(hz**2)*S.diags([1.,-2.,1.],[0,1,2],shape=(n-2,n)))
def unwrap(reference,C,hz):
 # 卷动鞋底的材质点补偿在支撑期间是硬约束。两段支撑之间延续端点位置、速度，并衰减到原动作。
 n=len(reference);D,DD=diff(n,hz);t=.046
 H=(S.eye(n)+(.58*t)**2*D.T@D+t**4*DD.T@DD).tocsc()
 result=reference.copy()
 for s in range(2):
  hit=C[:,s]
  if (~hit).sum()==0:continue
  for k in range(2):
   value=reference[:,s,k].copy()
   value[~hit]=spsolve(H[~hit][:,~hit],-H[~hit][:,hit]@value[hit])
   result[:,s,k]=value
 return result
def anchor(reference,C,base,lows,P,F,l,m,angle,hz,bound=.036):
 """同一支撑段只选一次水平锚点，避免把修正变成滑脚。运动学过伸的惩罚参考原屈曲，保留两侧步态差。"""
 from scipy.optimize import least_squares
 shifted=reference.copy()
 notes=[]
 for k in range(2):
  edge=np.diff(np.r_[False,C[:,k],False].astype(int))
  for a,b in zip(np.where(edge==1)[0],np.where(edge==-1)[0]):
   plane=(F[a:b,k]-P[a:b,k])[:,[0,2]]+reference[a:b,k]
   vertical=P[a:b,k,1]-F[a:b,k,1]+base[a:b]+lows[a:b,k]
   u=l[a:b,k];v=m[a:b,k];g=angle[a:b,k]
   target=np.sqrt(u*u+v*v+2*u*v*np.cos(g))
   def err(x):
    # 长度不足会先被迫下沉。其余时刻保持原膝角，锚点带先验。
    residual=np.sqrt(np.sum((plane+x)**2,axis=-1)+vertical**2)-target
    return np.r_[x/.027,residual/np.sqrt(b-a)/.018,np.maximum(0,residual-.006)/.005*np.sqrt(30/hz)]
   result=least_squares(err,np.zeros(2),ftol=1e-7,xtol=1e-7,max_nfev=24)
   delta=result.x*min(1,bound/max(1e-10,np.linalg.norm(result.x)))
   shifted[a:b,k]+=delta
   notes.append(dict(side=k,start=int(a),end=int(b),shift=delta.tolist()))
 return unwrap(shifted,C,hz),notes
def fit(label,tag):
 r=read(label+'-measure');plan=read(label+'-schedule')
 hz=r['hz'];rows=r['rows'];n=len(rows);D,DD=diff(n,hz)
 C=np.array(plan['contacts']);base=np.array(plan['base'])
 xz=unwrap(np.array(plan['planted']['ankle'])[:,:,[0,2]],C,hz)
 lows=np.array([[s['low']for s in row['soles']]for row in rows])
 get=lambda key: np.array([[row['joints'][key+'_'+e]for e in 'lr'] for row in rows])
 P,K,F=get('thigh'),get('calf'),get('foot')
 l=np.linalg.norm(P-K,axis=2);m=np.linalg.norm(K-F,axis=2)
 calc=lambda r2:np.arccos(np.clip((r2-l*l-m*m)/(2*l*m),-1.,1.))
 angle=calc(((P-F)**2).sum(axis=2))
 changes=[]
 if tag=='anchored':xz,changes=anchor(xz,C,base,lows,P,F,l,m,angle,hz)
 axes=np.sum(((F-P)[:,:,[0,2]]+xz)**2,axis=2);sep=(P-F)[:,:,1]
 # 约束髋高上界，避免解到完全伸直的奇异点。活动度较大的帧保留一定余量。
 guard=np.clip(angle*.62,np.deg2rad(3),np.deg2rad(24))
 clearance=np.sqrt(np.maximum(.00001,l*l+m*m+2*l*m*np.cos(guard)-axes))-sep
 # x=[全局骨盆高度修正、左踝高度修正、右踝高度修正]，单位米。
 eye=S.eye(3*n,format='csc')
 H,E0,E1=eye[:n],eye[n:2*n],eye[2*n:]
 Sides=[E0,E1];legs=[H-E0,H-E1]
 constraint=S.vstack([E0,E1,*legs],format='csc')
 lower=np.r_[(-lows.T).reshape(-1),np.full(2*n,-np.inf)]
 upper=np.r_[(np.where(C,-lows,np.inf).T).reshape(-1),clearance.T.reshape(-1)]
 X=np.r_[base,base,base];prevError=None
 for it in range(6 if tag=='full' else 14):
  M=[];b=[]
  def objective(A,y,scale):
   M.append(A/scale);b.append(np.broadcast_to(y,(A.shape[0],))/scale)
  objective(H,base,.015)
  objective(D@H,0,.23);objective(DD@H,0,3.0)
  ds=np.column_stack([g@X for g in legs])
  current=calc(axes+(sep+ds)**2)
  jac=-(sep+ds)/(l*m*np.maximum(.10,np.sin(current)))
  # 一阶近似只用于目标函数。接触和可达条件在每个子问题中精确满足。
  for k,(E,G)in enumerate(zip(Sides,legs)):
   objective(G,0,.022);objective(D@G,0,.44);objective(DD@G,0,15)
   J=S.diags(np.clip(jac[:,k],-45,45))@G
   y=angle[:,k]-current[:,k]+J@X
   objective(J,y,.12)
   objective(D@J,D@y,1.5)
   objective(DD@J,DD@y,27.)
  A=S.vstack(M,format='csc');b=np.concatenate(b)
  # 缩放整个目标而不改变解，减少 30/120 Hz 两种采样率带来的病态影响。
  scale=1e-4
  opt=osqp.OSQP()
  opt.setup(P=S.triu(A.T@A,format='csc')*scale,q=-(A.T@b)*scale,A=constraint,l=lower,u=upper,polishing=True,eps_abs=2e-7,eps_rel=5e-7,verbose=False,max_iter=10000)
  opt.warm_start(x=X)
  solution=opt.solve(raise_error=False)
  if solution.info.status_val not in (1,2):raise RuntimeError((label,solution.info.status))
  new=solution.x
  residual=np.max(abs(new-X))
  X=new if it==0 else .65*new+.35*X
  if residual<.000005:break
 shift=X[:n];ankles=np.stack([xz[:,:,0],np.column_stack((X[n:2*n],X[2*n:])),xz[:,:,1]],axis=2)
 plan[tag]=dict(pelvis=shift.tolist(),ankle=ankles.tolist(),iterations=it+1,linearizationStep=residual)
 if changes:plan[tag]['anchors']=changes
 (root/(label+'-schedule.json')).write_text(json.dumps(plan))
 print(label,tag,it+1,'delta',round(residual*1000,4),'root max correction vs base mm',round(max(abs(shift-base))*1000,3),'contacts residual µm',round(abs((ankles[:,:,1]+lows)[C]).max()*1e6,4))
if __name__=='__main__':
 for label in (sys.argv[1:]or sorted(f.name[:-14]for f in root.glob('*-schedule.json'))):fit(label,os.environ.get('PLANT_PASS','full'))
