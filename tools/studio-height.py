from pathlib import Path
import json,numpy as np, sys
root=Path('.local/studio/shots')/sys.argv[1]
for src in sorted(root.glob('*/*/probe.json')):
 d=json.loads(src.read_text());frames=list(d.values());dy=np.array([r['offset'] for r in frames])
 hip=np.array([r['points']['thigh_l']for r in frames])+np.array([r['points']['thigh_r']for r in frames]);y=hip[:,2]*.5;target=np.array([r['target'] for r in frames])
 print(src.parents[1].name,src.parent.name,'offset',round(np.ptp(dy)*1000,1),'mm, hip',round(np.ptp(y)*1000,2), 'mm, d2',round(np.max(np.abs(np.roll(y,-1)+np.roll(y,1)-2*y))*900,1),'m/s2, past max air mm', round(np.max(target)*1000,1))
 if 'walk' in src.parent.name:print(' '.join(str(round(t*1000)) for t in y))
