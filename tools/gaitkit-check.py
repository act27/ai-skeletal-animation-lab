from pathlib import Path
import zipfile,hashlib,json,subprocess as sp
base=Path('.local/resources/gaitkit')
revision="cd3514a16078caa58dea3e33c0adc21ea4978230"
def fetch(url,name):sp.run(['curl','-q','--proto','=https','--proto-redir','=https','-fsSL','--connect-timeout','8','--max-time','160',url,'-o',str(base/name)],check=True)
base.mkdir(exist_ok=True,parents=True)
if not(base/'index.json').exists():fetch('https://api.github.com/repos/IDMDataHub/gaitkit/git/trees/'+revision+'?recursive=1','index.json')
if not(base/'code.zip').exists():fetch('https://codeload.github.com/IDMDataHub/gaitkit/zip/'+revision,'code.zip')
index=json.loads((base/'index.json').read_text());assert index['sha']==revision
tree={x['path']:x['sha'] for x in index['tree'] if x['type']=='blob'}
n=0
with zipfile.ZipFile(base/'code.zip')as z:
 for m in z.infolist():
  p=m.filename.split('/',1)[1]
  if m.is_dir() or not p or p not in tree:continue
  b=z.read(m);assert hashlib.sha1(f"blob {len(b)}\0".encode()+b).hexdigest()==tree[p],p
  if p.startswith('python/src/gaitkit/data/') and not any(k in p for k in ['README','LICENSE']):continue
  if p.startswith(('python/','src/','include/','lib/','csrc/','core/','native/')) or p in ['LICENSE','README.md','CMakeLists.txt']:
   dest=base/'source'/p
   assert dest.resolve().is_relative_to((base/'source').resolve())
   dest.parent.mkdir(parents=True,exist_ok=True)
   dest.write_bytes(b);n+=1
print(n,'files')
