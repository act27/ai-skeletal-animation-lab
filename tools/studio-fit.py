"""仅对位移预计算。给定目标鞋底地面高度，在满足骨长的前提下优化骨盆高度，再把残余交给两段 IK。"""
from pathlib import Path
import numpy as np, json, sys
from scipy.optimize import minimize
root=Path('.local/studio')
src=root/'shots'/sys.argv[1]
for path in sorted(src.glob('*/*/probe.json')):
 char=path.parents[1].name;clip=path.parent.name.split('-')[0];uid=f'{char}-{clip}'
 data=list(json.loads(path.read_text()).values())
 soles=np.array(json.loads((root/(clip+'-sole.json')).read_text())['soles'])[:-1,:,0]
 n=len(data);P=np.eye(n)
 D=np.roll(P,-1,0)-P;D2=D@D;D3=D@D2
 vz=np.array([o['offset'] for o in data])[:,None]
 def pos(k):
  xyz=np.array([o['points'][k] for o in data]); xyz[:,2]-=vz.ravel();return xyz
 raw=np.array([o['both'] for o in data])
 dist=np.maximum(0,soles-(.011 if 'walk' in clip else .009))*(.95 if char=='Snow' else .97)
 # 承重脚与刚离地的脚交给 IK。已抬起的脚保留原膝弯和甩动幅度。
 h=np.minimum(raw,dist)
 u=np.clip((h-.025)/.10,0,1)
 weight=1-u*u*(3-2*u)
 need=dist-raw
 hip=(pos('thigh_l')[:,2]+pos('thigh_r')[:,2])*.5
 near=np.min(need+(1-weight)*1,axis=1)
 ref=hip+np.sum(need*weight,axis=1)/np.maximum(1e-6,weight.sum(axis=1))
 default=(weight.sum(axis=1)<.17)
 ref[default]=hip[default]+np.median(near[~default])
 lim=hip+.12
 for j,end in enumerate(['l','r']):
  a,k,t=[pos(q+'_'+end) for q in ['thigh','calf','foot']]
  lengths=np.linalg.norm(k-a,axis=1)+np.linalg.norm(t-k,axis=1)
  vertical=np.sqrt(np.maximum(0,(lengths-.0009)**2-np.sum((t[:,:2]-a[:,:2])**2,axis=1)))
  spare=vertical-(a[:,2]-t[:,2])
  lim=np.minimum(lim,hip+need[:,j]+np.maximum(spare,0)/np.maximum(weight[:,j],.0001))
 # 周期边界加入速度、加速度、三阶差分惩罚。避免把尖峰隐藏在重播接缝。
 f=n/30
 a2=2.5*f**4;a3=4.3*f**6
 def objective(x):
  fit=np.sum((x-ref)**2)+a2*np.sum((D2@x)**2)+a3*np.sum((D3@x)**2)
  grad=2*(x-ref)+2*a2*D2.T@(D2@x)+2*a3*D3.T@(D3@x)
  return fit,grad
 solution=minimize(objective,np.minimum(ref,lim),jac=True,method='L-BFGS-B',bounds=[(None,l)for l in lim],options={'ftol':1e-14,'gtol':1e-9})
 assert solution.success
 dz=solution.x-hip
 correction=(need-dz[:,None])*weight
 y=raw+dz[:,None]+correction
 result=dict(name=uid,source=str(path),dz=dz.tolist(),correction=correction.tolist(),desired=y.tolist(),weight=weight.tolist())
 (root/(uid+'-ik.json')).write_text(json.dumps(result))
 print(uid,'ankle mm',np.round(np.percentile(abs(correction)*1000,[50,90,100]),1),'pelvis d2 %.1f -> %.1f'%(abs(D2@(hip+vz[:,0])).max()*900,abs(D2@solution.x).max()*900),'hip range mm',round(np.ptp(solution.x)*1000))
