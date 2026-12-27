"""按同一批源支撑段，同时看真实鞋底高度、材料点滑程、膝角和速度。平滑处理前后不得更换支撑窗口。"""
from pathlib import Path
import numpy as np,json,sys
import os
root=Path('.local/studio')/os.environ.get('ACC_DIR','accad')
def read(path):return json.loads((root/(path+'.json')).read_text())
def stats(v):
 v=np.array(v);return np.round(np.percentile(v,[0,50,95,100]),4).tolist() if len(v)>0 else []
def angular(P,Q,R):
 a=Q-P;b=R-Q
 return np.rad2deg(np.arccos(np.clip(np.sum(a*b,axis=-1)/(np.linalg.norm(a,axis=-1)*np.linalg.norm(b,axis=-1)),-1,1)))
def evaluate(label,method):
 data=read(label+'-'+('measure'if method=='raw' else method+'-stats'))
 clip=read(label+'-'+method);schedule=read(label+'-schedule')
 rows=data['rows'];hz=data['hz'];n=len(rows)
 floor=clip['ground'];step=np.array(schedule['contacts'],dtype=bool)
 low=np.array([[s['low']for s in r['soles']]for r in rows])-floor
 ref=np.array([[s['markers']for s in r['soles']]for r in rows])
 # 分区同材质点跟踪。在每两个相邻帧之间只比较同一顶点区，取两帧合计高度最低的一个区，不对拟合权重求和。
 h=ref[:,:,:,1]
 idx=np.argmin(h[:-1]+h[1:],axis=2)
 xz=np.diff(ref[:,:,:,[0,2]],axis=0)
 vv=xz[np.arange(n-1)[:,None],np.arange(2)[None,:],idx]
 dist=np.linalg.norm(vv,axis=2)
 support=step[:-1]&step[1:]
 paths=[];peaks=[]
 for foot,side in enumerate(schedule['windows']):
  for a,b in side['support']:
   if b<=a+1:continue
   paths.append(dist[a:b-1,foot].sum()*1000);peaks.append(dist[a:b-1,foot].max()*1000)
 pos=lambda k:np.array([[r['joints'][k+'_'+s]for s in 'lr'] for r in rows])
 A,K,F=pos('thigh'),pos('calf'),pos('foot')
 flex=angular(A,K,F)
 legs=[np.linalg.norm(A-K,axis=2),np.linalg.norm(K-F,axis=2)]
 hips=np.array([r['hip']for r in rows])
 elbow=angular(*map(pos,['upperarm','lowerarm','hand']))
 tilt=np.diff(flex,axis=0)*hz
 rapid=np.diff(tilt,axis=0)*hz
 worst=np.unravel_index(np.abs(rapid).argmax(),rapid.shape)
 air=~step.any(axis=1)
 return dict(n=n,hz=hz,groundMM=stats(low[step]*1000),verticalAbsMM=stats(np.abs(low[step])*1000),globalMinMM=round(low.min()*1000,4),flightFraction=round(float(air.mean()),5),airHeightMM=stats(low.min(axis=1)[air]*1000),planarSpeedCMs=stats(dist[support]*100*hz),pathMM=stats(paths),maxStepMM=stats(peaks),kneeDeg=stats(flex),elbowDeg=stats(elbow),kneeSpeed=stats(np.abs(tilt).flatten()),kneePeakAngleStep=round(abs(tilt).max()/hz,4),kneeAcceleration=stats(np.abs(rapid).flatten()),maxAccelFrame=[int(worst[0]+1),'LR'[worst[1]]],hipAcceleration=stats(abs(np.diff(hips[:,1],n=2))*hz**2),lengthDriftMM=round(max(np.ptp(a,axis=0).max()for a in legs)*1e3,6))
if __name__=='__main__':
 tag=sys.argv[1]if len(sys.argv)>1 else '一'
 records={}
 for p in sorted(root.glob('*-schedule.json')):
  label=p.name.split('-schedule')[0]
  if not (root/(label+'-planted-stats.json')).exists():continue
  records[label]={m:evaluate(label,m) for m in ['raw','level','planted','full','fixed'] if m=='raw' or (root/(label+'-'+m+'-stats.json')).exists()}
  data=records[label];base=data['raw'];f=list(data.values())[-1]
  values=lambda k,i:'→'.join('%.1f'%data[m][k][i]for m in data)
  print(label,'H',values('verticalAbsMM',2),'slide',values('pathMM',1),'knee',values('kneeSpeed',3),'accel',values('kneeAcceleration',3),'Apeak',f['maxAccelFrame'])
 Path('实验/ACCAD-材料点对照'+tag+'.json').write_text(json.dumps({'percentiles':[0,50,95,100],'unit':'see field names, degrees/s, degrees/s², m/s²','items':records},ensure_ascii=False,indent=2))
