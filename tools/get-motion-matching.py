"""只取 Motion Matching 参考程序的源码、说明和许可，排除打包库、权重和预生成运动样本。"""
from pathlib import Path
import json,subprocess as sp,hashlib,concurrent.futures,sys
repo='orangeduck/Motion-Matching'
sha='57b7250e0d34a4e456a34d47e24c2f05fdcc711e'
base=Path('.local/resources/mm')/sha[:8];base.mkdir(parents=True,exist_ok=True)
def fetch(url,file):
 tmp=file.with_suffix(file.suffix+'.pending')
 sp.run(['curl','-q','--proto','=https','--proto-redir','=https','-fLsS','--retry','3','--connect-timeout','10','--max-time','80','--max-filesize','2000000',url,'-o',str(tmp)],check=True)
 tmp.replace(file)
index=base/'tree.json'
if not index.exists():fetch(f'https://api.github.com/repos/{repo}/git/trees/{sha}?recursive=1',index)
tree=json.loads(index.read_text())
assert tree['sha']==sha and not tree['truncated']
wanted=[i for i in tree['tree'] if i['type']=='blob' and '/' not in i['path'] and (i['path'].endswith(('.h','.cpp','.md')) or i['path'].lower().startswith('license'))]
print('sources',*[i['path'] for i in wanted],flush=True)
def get(row):
 name=row['path'];dest=base/name
 assert dest.resolve().parent==base.resolve() and row['size']<1200000
 if not dest.is_file():fetch(f'https://raw.githubusercontent.com/{repo}/{sha}/{name}',dest)
 data=dest.read_bytes();assert len(data)==row['size']
 assert hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()==row['sha']
 return {'file':name,'sha256':hashlib.sha256(data).hexdigest()}
with concurrent.futures.ThreadPoolExecutor(max_workers=4)as pool:res=list(pool.map(get,wanted))
manifest={'repo':repo,'commit':sha,'scope':'Code only. No animation or model data.','files':res}
(base/'checked.json').write_text(json.dumps(manifest,indent=2))
print(len(res),'verified')
