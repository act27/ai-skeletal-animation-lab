"""只读取微软公开提交中的明确资源，下载后逐份核对 Git blob。"""
import hashlib, subprocess, sys, json, concurrent.futures, urllib.parse
from pathlib import Path
base=Path(".local/resources/rigs/rocket")
index=json.loads((base/"index.json").read_text())
rev="0943055db6ec570bcef9f2c8b41c9e5467c808f9"
assert rev==index["sha"]
filelist=[x for x in index['tree'] if x['type']=='blob']
def good(dest,x):
 return dest.is_file() and dest.stat().st_size==x["size"] and hashlib.sha1(("blob %s\0"%x["size"]).encode()+dest.read_bytes()).hexdigest()==x["sha"]
def fetch(x):
 path=x['path'];name=urllib.parse.quote(path);dest=base/path
 if good(dest,x):return True
 dest.parent.mkdir(parents=True, exist_ok=True)
 temp=dest.with_suffix(dest.suffix+'.part')
 urls=[f'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/{rev}/{name}',f'https://cdn.jsdelivr.net/gh/microsoft/Microsoft-Rocketbox@{rev}/{name}',f'https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/blobs/{x["sha"]}']
 for i,url in enumerate(urls*2):
  if temp.exists() and temp.stat().st_size>=x["size"]: temp.unlink()
  run=subprocess.run(["curl","-q","--proto","=https","--proto-redir","=https","--http1.1","-fsSL","--connect-timeout","7","--max-time","55","-H","Accept: application/vnd.github.raw+json","-C","-","-o",str(temp),url],capture_output=True)
  if good(temp,x):
   temp.replace(dest);print('ok',dest.name,flush=True);return True
  if run.returncode in [33,36]:temp.unlink(missing_ok=True)
 print("miss",dest.name,flush=True);return False
items=[]
wanted=sys.argv[1:]
for x in filelist:
 p=x["path"];n=p.split('/')[-1].split('.')[0]
 if p in ['LICENSE.md','README.md']: items.append(x)
 if 'motextr_xy/' in p and ('motions' in wanted and n[2:] in ('walk_neutral','walk_neutral_01','walk_start','walk_stop','run_neutral','run_neutral_01','run_start','run_stop','run_to_walk','walk_to_run','run_fast_01')):items.append(x)
 if p.startswith('Assets/Avatars/Adults/'):
  actor=p.split('/')[3]
  if 'previews'in wanted and p.endswith('/'+actor+'.png'):items.append(x)
  if actor in wanted and (p.endswith('/Export/'+actor+'.fbx') or p.lower().endswith('_color.tga') or ('material' in wanted and p.lower().endswith(('_normal.tga','_specular.tga')))):items.append(x)
print('tasks',len(items),flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
 result=list(pool.map(fetch,items))
 print(sum(result),'ok /',len(result))
