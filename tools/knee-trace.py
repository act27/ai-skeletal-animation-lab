from pathlib import Path
import numpy as np, json,sys
r=Path('.local/studio')/(sys.argv[1]if len(sys.argv)>1 else 'shoes')
for label,f,k in [('f-B03-B',207,'r'),('p-B3-A',117,'r'),('m-C05-A',56,'l')]:
 for tag in ['measure','planted-stats','full-stats']:
  p=r/(label+'-'+tag+'.json')
  if not p.is_file():continue
  rows=json.loads(p.read_text())['rows'];a,b,c=[np.array([t['joints'][q+'_'+k]for t in rows])for q in ['thigh','calf','foot']]
  u=b-a;v=c-b
  angle=np.degrees(np.arccos(((u*v).sum(axis=1))/(np.linalg.norm(u,axis=1)*np.linalg.norm(v,axis=1))))
  print(label,tag,angle[f-2:f+4].round(1).tolist())
