"""只读 MPFB 的 CC0 数据。保留原始 OBJ 顶点编号，数值单位换算到米。"""
from pathlib import Path
import gzip, json
from collections import defaultdict
import numpy as np
D=Path(__file__).resolve().parents[1]
M=D/'.local/resources/mpfb'
def anatomy(muscle=.78,proportion=.38,mix=(.64,.16,.20)):
    vertices=[];groups=defaultdict(list);coords=[];uv=defaultdict(list)
    for l in (M/'3dobjs/base.obj').read_text().splitlines():
        if l.startswith('v '):vertices.append(list(map(float,l.split()[1:4])))
        if l.startswith('vt '):coords.append(list(map(float,l.split()[1:3])))
        if l.startswith('g '):g=l.split()[1]
        if l.startswith('f '):
            groups[g].append([int(x.split('/')[0])-1 for x in l.split()[1:]])
            uv[g].append([int(x.split('/')[1])-1 for x in l.split()[1:]])
    p=np.array(vertices)
    def target(name,w):
        with gzip.open(M/('targets/macrodetails/'+name+'.target.gz'),'rt') as f:
            for l in f:
                if not l.strip() or l[0]=='#':continue
                i,x,y,z=l.split();p[int(i)]+=np.array([float(x),float(y),float(z)])*w
    if abs(sum(mix)-1)>.00001:raise ValueError('形状权重和非 1')
    for cat,w in zip(('asian','african','caucasian'),mix):
        if w:target(cat+'-male-young',w)
    for n,w in [('max',muscle),('average',1-muscle)]:
        suffix='male-young-'+n+'muscle-averageweight'
        target('universal-'+suffix,w)
        target('proportions/'+suffix+'-idealproportions',w*proportion)
    # OBJ +Z 为前，Nova 的 Blender 本地 +Y 为前，左手在 -X。
    p=p[:,[0,2,1]]*[-.1,.1,.1]
    group_ids={g:np.unique(np.array(f).ravel()) for g,f in groups.items()}
    joints={g[6:]:p[ids].mean(axis=0) for g,ids in group_ids.items() if g.startswith('joint-')}
    p-=joints['ground']
    for k in list(joints):joints[k]=joints[k]-joints['ground'] if k!='ground' else joints[k]
    joints['ground']=np.zeros(3)
    return p,joints,groups,group_ids,coords,uv
if __name__=='__main__':
    m=(.64,.16,.20) if (M/'targets/macrodetails/african-male-young.target.gz').exists() else (.8,0,.2)
    p,joints,g,ids,*_=anatomy(mix=m)
    for k in ('body','helper-tights','helper-hair','helper-l-eye'):
        pts=p[ids[k]]
        print(k,len(pts),len(g[k]),pts.min(axis=0).round(4),pts.max(axis=0).round(4))
    for k in ('head','head-2','mouth','jaw','l-eye','neck','l-shoulder','l-elbow','l-hand','spine-1','spine-4','pelvis','l-upper-leg','l-knee','l-ankle'):
        print(k,joints[k].round(4))
