"""汇总本地手部测量，只保存统计量。缺失或重复帧不参与发布。"""
from pathlib import Path
import json

root = Path(__file__).resolve().parents[1]
base = root / '.local/studio/people'
def read(name):
    return json.loads((base / name).read_text(encoding='utf8'))

binding = read('test/bind-check.json')
inputs = read('motion-log.json')
measure = read('test/final-hands.json')
clips = {x['name']: x['frames'] for x in inputs}
assert len(inputs) == len(clips) == 6
assert len(binding['files']) == 22
variants = ['digits', 'flex45', 'flex50']
series = {(x['variant'], x['name']): x['rows'] for x in measure['tests']}
assert len(series) == len(measure['tests']) == len(variants) * len(clips)
for v in variants:
    for name, n in clips.items():
        assert [r['frame'] for r in series[v,name]] == list(range(n)), (v, name)

def stats(rows):
    pairs = [r['L']['pairs'] + r['R']['pairs'] for r in rows]
    hands = [r[h] for r in rows for h in ['L','R']]
    return dict(frames=len(rows), framesWithOverlap=sum(p > 0 for p in pairs),
                peakPairs=max(pairs), maxEdgeRatio=max(h['maximum'] for h in hands),
                peakOfPerHandEdgeP99=max(h['p99'] for h in hands))

result = dict(scope='单个人物，30 Hz。左右手各自检测，逐帧合计无公共顶点且绑定时未相交的三角形对。边长比以绑定姿势为基准。未测试手与外物、身体或另一只手之间的相交。',
              region={k:measure['regions'][k] for k in ('L','R')},
              poseChecks=sum(len(t['rows']) for t in binding['files']),
              nubs=len(binding['nubs']), weightedNubs=sum(n['weighted']>0 for n in binding['nubs'].values()),
              totals={v:stats([r for name in clips for r in series[v,name]]) for v in variants},
              perClip={x['name']:dict(maxFingerChangeDeg=max(x['relativeAngleDeg'].values()),
                  variants={v:stats(series[v,x['name']]) for v in variants}) for x in inputs})
dest = root / '实验/五指迁移-全段复核.json'
dest.write_text(json.dumps(result, ensure_ascii=False, indent=2)+'\n', encoding='utf8')
print(result['poseChecks'], result['weightedNubs'], result['totals'])
