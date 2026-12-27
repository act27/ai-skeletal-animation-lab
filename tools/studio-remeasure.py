from pathlib import Path
import json,numpy as np,sys
folder=Path('.local/studio/shots')/sys.argv[1]
out=[]
for src in sorted(folder.glob('*/*/probe.json')):
 d=json.loads(src.read_text());frames=list(d.values())
 y=np.array([f['lowest'] for f in frames])
 target=np.array([f['target'] for f in frames])
 error=np.abs(y-target)*1000
 hip=np.array([(r['points']['thigh_l'][2]+r['points']['thigh_r'][2])*.5 for r in frames])
 d2=np.roll(hip,-1)+np.roll(hip,1)-2*hip
 reach=[]
 for j in 'lr':
  for k,z in [('thigh_','calf_'),('calf_','foot_')]:
   lengths=[np.linalg.norm(np.subtract(f['points'][k+j],f['points'][z+j])) for f in frames]
   reach.append(np.ptp(lengths))
 print(src.parents[1].name,src.parent.name,'abs mm',np.round(np.percentile(error,[50,95,100]),3),'min',round(y.min()*1000,2),'d2',round(abs(d2).max()*900,2),'length',round(max(reach)*1000,4))
 out.append(dict(character=src.parents[1].name,action=src.parent.name,frames=len(frames),minimumMM=y.min()*1000,groundAbsMM=np.percentile(error,[50,95,100]).tolist(),hipRangeMM=np.ptp(hip)*1000,hipAccelerationMax=abs(d2).max()*900,changeOfLengthMM=max(reach)*1000))
Path('实验/Studio高度-'+sys.argv[1]+'.json').write_text(json.dumps(out,indent=2))
