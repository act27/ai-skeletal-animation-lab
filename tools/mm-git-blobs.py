"""GitHub raw 取件超时时，按同一提交树的 blob 地址取源码；写入前校验。"""
import json, subprocess as sp,base64,hashlib,concurrent.futures
from pathlib import Path
p=Path('.local/resources/mm/57b7250e')
tree=json.loads((p/'tree.json').read_text())
assert tree['sha']=='57b7250e0d34a4e456a34d47e24c2f05fdcc711e'
def one(row):
 k=row['path']
 if '/' in k or not (k.endswith(('.cpp','.h','.md')) or k=='LICENSE') or (p/k).exists():return
 assert row['url'].startswith('https://api.github.com/repos/orangeduck/Motion-Matching/git/blobs/')and row['size']<1200000
 raw=sp.run(['curl','-q','--proto','=https','--proto-redir','=https','--http1.1','-fLsS','--retry','1','--connect-timeout','7','--max-time','24',row['url']],capture_output=True)
 if raw.returncode:
  print(k,raw.returncode,flush=True);return
 data=base64.b64decode(json.loads(raw.stdout)['content'])
 assert hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()==row['sha']
 (p/k).write_bytes(data)
 print(k,len(data),flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:list(ex.map(one,tree['tree']))
