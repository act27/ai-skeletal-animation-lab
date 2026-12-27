"""从开源事件检测得到支撑候选，按低速足底证据细化。平地版，按原采样率离线算约束。
参考文献与失败例见 知识库/真人动捕走跑.md。高度与平面方向分开消融。"""
import numpy as np,json,sys
from pathlib import Path
from scipy.ndimage import gaussian_filter1d,minimum_filter1d,median_filter,maximum_filter1d
from scipy.optimize import minimize
from scipy import sparse
from scipy.sparse.linalg import spsolve
from scipy.linalg import solveh_banded
from scipy.signal import find_peaks
import os
root=Path('.local/studio')/os.environ.get('ACC_DIR','accad')
events=json.loads(Path('实验/ACCAD-GaitKit事件.json').read_text())['recordings']
def group(active):
 edges=np.diff(np.r_[False,active,False].astype(int))
 return list(zip(np.where(edges==1)[0].tolist(),np.where(edges==-1)[0].tolist()))
def kinematic_contacts(label,points,hz):
 pts=points['frames'];n=len(pts)
 src=np.array([[[f[e+'_'+k]for k in ['heel','sole','foot_index']]for e in ['left','right']]for f in pts])
 speed=np.linalg.norm(np.gradient(src,axis=0)*hz,axis=3)
 hip=np.array([p['pelvis']for p in pts])
 travel=np.linalg.norm(np.gradient(gaussian_filter1d(hip[:,[0,2]],max(1,.10*hz),axis=0),axis=0)*hz,axis=1)
 seq=events[label]['events']['Zeni']
 if 'error' in seq or 'on' not in seq:
  print('Zeni 无可靠事件，保留几何证据',label,seq)
  seq={'on':[[],[]],'off':[[],[]]}
 picks=[];stance=np.zeros((n,2),bool)
 for foot in range(2):
  # 左右脚分开。Zeni 的踝相对骨盆极值只用作搜索窗口。边端截断和静止同时着地另行处理。
  potential=np.zeros(n,bool);lo=0
  tags=sorted([(x,True)for x in seq['on'][foot]]+[(x,False)for x in seq['off'][foot]])
  on=not tags or not tags[0][1]
  for i,step in tags+[(n,False)]:
   if on:potential[lo:i]=True
   on=step;lo=i
  pad=max(1,int(.033*hz))
  possible=maximum_filter1d(potential,2*pad+1)
  low=src[:,foot,:,1].min(axis=1)
  floor=minimum_filter1d(low,max(3,round(.4*hz)),mode='nearest')
  above=src[:,foot,:,1]-floor[:,None]
  # 上提脚跟与快速摆动的足尖不参与抓地。窗口随采样率和局部速度改变。
  relative=np.maximum(.19,.33*travel+.06)
  score=np.sqrt((speed[:,foot]/relative[:,None])**2+(np.maximum(above,0)/.046)**2)
  score=score.min(axis=1)
  seed=score<1.04
  static=travel<.48
  seeds=seed&(possible|static|(score<.50))
  # 静止段的地面倾斜允许近似不动的双脚同时支撑。
  seeds|=static&(speed[:,foot].max(axis=1)<.19)&(low-floor<.052)
  for a,b in group(~seeds):
   if a>0 and b<n and b-a<=max(1,int(hz*.042)) and np.max(score[a:b])<1.95:seeds[a:b]=True
  for a,b in group(seeds):
   if b-a>=max(2,int(hz*.061))or (a==0 or b==n)and score[a:b].min()<.51:
    stance[a:b,foot]=True
  picks.append(dict(on=seq['on'][foot],off=seq['off'][foot],score=np.round(score,3).tolist(),support=group(stance[:,foot])))
 # 排除被判成短暂腾空的慢走双支撑，取相邻支撑脚的较可靠者。不对跑步填空。
 for a,b in group(~stance.any(axis=1)):
  if travel[a:b].max()<1.95 and a>0 and b<n and b-a<.10*hz:
   for i in range(a,b):stance[i,int(np.argmin([p['score'][i]for p in picks]))]=True
 for j in range(2):picks[j]['support']=group(stance[:,j])
 return stance,picks,travel
def smooth_target(z,w,hz,tau=.115,bounds=None):
 """带速度和二阶差分惩罚的加权平滑。激活集只处理根高度的单侧可达约束。"""
 n=len(z);d=sparse.diags([-1.,1.],[0,1],shape=(n-1,n));dd=sparse.diags([1.,-2.,1.],[0,1,2],shape=(n-2,n))
 strength=hz*tau
 A=(sparse.diags(w+.00001)+(.48*strength)**2*(d.T@d)+strength**4*(dd.T@dd)).tocsc()
 b=w*z
 answer=spsolve(A,b)
 if bounds is None:return answer
 # 主动集解凸二次问题。末端和长静止段不首尾相接。
 active=np.zeros(n,dtype=bool)
 for step in range(40):
  residual=answer-bounds;grad=A@answer-b
  hit=((~active)&(residual>1e-8));release=active&(grad>1e-8)
  if not hit.any()and not release.any():break
  active=(active|hit)&~release
  answer[active]=bounds[active]
  idx=~active
  answer[idx]=spsolve(A[idx][:,idx],b[idx]-A[idx][:,active]@bounds[active])
 return np.minimum(answer,bounds)
def fade(n,a,b,hz):
 t=np.arange(n)
 # Kovar 等人的约束混合思想，在未着地的邻帧中衰减修正。
 d=np.maximum(0,np.maximum(a-t,t-b+1))
 u=np.clip(1-d/max(1,hz*.115),0,1)
 return u*u*(3-2*u)
def horizontal(markers,contacts,hz):
 n=len(markers);diff=np.zeros((n,2,2));weights=np.zeros((n,2))
 for k in [0,1]:
  for a,b in group(contacts[:,k]):
   m=markers[a:b,k]
   # 脚跟接力到前掌和趾尖，跟踪同一个材料点。旋转滚动时不把每帧最低点当成同一点。
   y=m[:,:,1];w=np.exp(-(y-y.min(axis=1,keepdims=True))/.007)
   w=np.sqrt(w[1:]*w[:-1]);w=w/np.maximum(1e-9,w.sum(axis=1,keepdims=True))
   compensator=-(np.diff(m[:,:,[0,2]],axis=0)*w[:,:,None]).sum(axis=1)
   delta=np.vstack((np.zeros(2),np.cumsum(compensator,axis=0)));delta-=delta.mean(axis=0)
   dd=fade(n,a,b,hz)
   diff[:,k]+=delta[np.clip(np.arange(n)-a,0,b-a-1)]*dd[:,None]
   weights[:,k]+=dd
 return diff/np.maximum(1,weights[:,:,None])
def solve(label):
 info=json.loads((root/(label+'-measure.json')).read_text())
 hz=info['hz'];rows=info['rows'];n=len(rows)
 keep=root/(label+'-keep.json')
 if keep.exists():
  contact=np.array(json.loads(keep.read_text())['contacts'],dtype=bool)
  assert contact.shape==(n,2)
  picks=[dict(support=group(contact[:,i])) for i in range(2)]
 else:
  pts=json.loads((root/(label+'-points.json')).read_text())
  contact,picks,travel=kinematic_contacts(label,pts,hz)
 low=np.array([[f['low']for f in r['soles']] for r in rows])
 hip=np.array([r['hip']for r in rows]);markers=np.array([[f['markers']for f in r['soles']]for r in rows])
 get=lambda k:np.array([[r['joints'][k+'_'+s]for s in 'lr']for r in rows])
 A,K,E=get('thigh'),get('calf'),get('foot')
 lengths=np.linalg.norm(K-A,axis=2)+np.linalg.norm(E-K,axis=2)
 count=contact.sum(axis=1)
 preferred=-(low*contact).sum(axis=1)/np.maximum(1,count)
 # 不在支撑时不要求贴地。只拟合由支撑脚观测的基准面。
 base=smooth_target(preferred,count,hz,.105)
 ground=np.maximum(low+base[:,None],0)
 for k in range(2):
  for a,b in group(contact[:,k]):
   gap=ground[:,k]
   # 贴地前后保留被抬起的足部轨迹，不把角色的腾空交给根节点抹平。
   f=fade(n,a,b,hz)
   edge=np.clip(np.arange(n),a,b-1)
   gap[:]=np.maximum(0,gap-gap[edge]*f)
   gap[a:b]=0.
 dy=ground-low
 planar=horizontal(markers,contact,hz)
 def optimize(planar):
  xz=(E-A)[:,:,[0,2]]+planar
  maxdy=np.sqrt(np.maximum(0,(lengths-.001)**2-(xz*xz).sum(axis=2)))
  upper=(dy+maxdy-(A-E)[:,:,1]).min(axis=1)
  # 不强迫非支撑腿伸直。只在可达域边缘动根，下一轮核查屈膝速度。
  gain=np.ones(n)
  pelvis=smooth_target(base,gain,hz,.054,upper)
  return {'pelvis':pelvis.tolist(),'ankle':np.stack([planar[:,:,0],dy,planar[:,:,1]],axis=2).tolist()}
 zero=np.zeros_like(planar)
 result=dict(name=label,hz=hz,contacts=contact.tolist(),windows=picks,base=base.tolist(),targets=ground.tolist(),level=optimize(zero),planted=optimize(planar))
 (root/(label+'-schedule.json')).write_text(json.dumps(result))
 print(label,f"support={sum(len(p['support'])for p in picks)} air={np.mean(count==0)*100:.1f}%",'xz mm',np.round(np.percentile(np.linalg.norm(planar,axis=2)*1000,[90,100]),1),'root mm',int(np.ptp(result['planted']['pelvis'])*1000),picks[0]['support'][:4])
if __name__=='__main__':
 for label in (sys.argv[1:] or sorted(p.name.removesuffix('-measure.json') for p in root.glob('*-measure.json'))):solve(label)
