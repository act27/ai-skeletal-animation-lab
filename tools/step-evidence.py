"""对照 D. Holden, Motion-Matching/resources/generate_database.py 的趾速与中值滤波设置。
只测速度阈值和时间窗，不假设任何一个判定代表测力台真值。"""
from pathlib import Path
import numpy as np,json,sys
from scipy.ndimage import median_filter
import os
root=Path('.local/studio')/os.environ.get('ACC_DIR','accad')
def spans(mask):
 edges=np.diff(np.r_[False,mask,False].astype(int))
 return list(zip(np.where(edges==1)[0].tolist(),np.where(edges==-1)[0].tolist()))
def signals(payload):
 rows=payload['rows'];hz=payload['hz']
 xyz=np.array([[[q for q in contact[1:]] for contact in row['source']] for row in rows])
 speed=np.linalg.norm(np.gradient(xyz,axis=0)*hz,axis=3)
 return xyz,speed
def baseline(d):
 xyz,speed=signals(d);hz=d['hz']
 # Holden 的 LeftToe 在此骨架可对应前掌关节或它的终点，两种候选均记录。
 observations={}
 for method,mt,width,threshold in [('toe-native',1,6,.15),('tip-native',2,6,.15),('toe-time',1,round(.10*hz),.15),('either-fast',-1,round(.075*hz),.32)]:
  val=np.min(speed[:,:,1:],axis=2)if mt<0 else speed[:,:,mt]
  contact=median_filter(val<threshold,size=(width,1),mode='nearest')
  observations[method]=dict(intervals=[spans(contact[:,i])for i in [0,1]],frames=contact.sum(axis=0).tolist(),air=float((~contact.any(axis=1)).mean()),speed=threshold,filterFrames=width)
 return observations
if __name__=='__main__':
 study={}
 for f in sorted(root.glob('*-measure.json')):
  label=f.name.split('-measure')[0]
  d=json.loads(f.read_text());xyz,speeds=signals(d)
  r=baseline(d);study[label]=r
  print(label,d['hz'],'|',*[f"{len(a['intervals'][0])+len(a['intervals'][1])}/{round(a['air']*100)}" for a in r.values()], '|', np.round(np.percentile(speeds[:,:,1],[5,10,20,30]),2))
 Path('实验/ACCAD-脚锁阈值对照.json').write_text(json.dumps(dict(source='https://github.com/orangeduck/Motion-Matching/blob/main/resources/generate_database.py',observations=study),indent=2))
