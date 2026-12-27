"""直接运行 GaitKit 1.5.1 的多种开放检测器。只研究动画支撑时机，不作临床评估。"""
from pathlib import Path
from types import SimpleNamespace
import numpy as np, json,sys
import gaitkit
from gaitkit.detectors.zeni_detector import ZeniDetector
from gaitkit.detectors.ghoussayni_detector import GhoussayniDetector
from gaitkit.detectors.oconnor_detector import OConnorDetector
from gaitkit.detectors.hreljac_detector import HreljacDetector
from gaitkit.detectors.mickelborough_detector import MickelboroughDetector
from gaitkit.detectors.axis_utils import detect_axes
import os
root=Path('.local/studio')/os.environ.get('ACC_DIR','accad')
algs=[ZeniDetector,OConnorDetector,HreljacDetector,GhoussayniDetector,MickelboroughDetector]
def detect(d):
 hz=d['hz'];frames=[SimpleNamespace(landmark_positions=f,frame_index=i,timestamp=i/hz)for i,f in enumerate(d['frames'])]
 rec={'hz':hz,'axes':list(map(int,detect_axes(frames))),'events':{}}
 for cls in algs:
  key=cls.__name__.split('Detector')[0]
  try:
   hs,to,cycles=cls(fps=hz).detect(frames)
   res={}
   for name,events in [('on',hs),('off',to)]:
    res[name]=[[int(e.frame_index)for e in events if e.side==side]for side in ['left','right']]
   rec['events'][key]=res
  except Exception as err:
   rec['events'][key]={'error':repr(err)}
 return rec
if __name__=='__main__':
 study={}
 for path in sorted(root.glob('*-points.json')):
  label=path.name.split('-points')[0];r=detect(json.loads(path.read_text()));study[label]=r
  print(label,r['axes'],*[k[:3]+':'+str(sum(map(len,t['on'])))if 'on' in t else str(t)[:70]for k,t in r['events'].items()])
  if label in ['m-B3-A','m-C03-A','m-C05-A']:
   for k,t in r['events'].items():
    if 'on'in t:print(k,t['on'][0],t['off'][0])
 out=Path('实验/ACCAD-GaitKit事件.json')
 records=json.loads(out.read_text()) if out.is_file() else dict(version=gaitkit.__version__,source="https://github.com/IDMDataHub/gaitkit/tree/cd3514a16078caa58dea3e33c0adc21ea4978230",recordings={})
 if records['version']!=gaitkit.__version__:raise ValueError("检测器版本变化，另存档后再比较")
 records['recordings'].update(study)
 out.write_text(json.dumps(records,indent=2))
