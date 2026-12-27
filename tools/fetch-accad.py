"""OSU / ACCAD Open Motion Project, CC BY 3.0. 只下载官方释出的动作文件。"""
from pathlib import Path
import urllib.parse, subprocess as sp, re, zipfile, hashlib,json,concurrent.futures,sys
root=Path('.local/resources/accad');root.mkdir(exist_ok=True,parents=True)
page='https://accad.osu.edu/research/motion-lab/mocap-system-and-data'
def fetch(url,target):
 for _ in range(6):
  r=sp.run(['curl','-q','--proto','=https','--proto-redir','=https','--http1.1','-fsSL','--connect-timeout','10','--max-time','180','-C','-',url,'-o',str(target)],capture_output=True)
  if r.returncode==0:return True
  if r.returncode in [33,36]:target.unlink(missing_ok=True)
 print('download failed',target.name,r.returncode,flush=True)
 return False
if not (root/'index.html').exists():assert fetch(page,root/'index.html')
hrefs=re.findall(r'href="([^"]+)"',(root/'index.html').read_text())
def get(filename):
 url=urllib.parse.urljoin(page,next(h for h in hrefs if h.endswith('/'+filename)))
 assert url.startswith('https://accad.osu.edu/sites/')
 f=root/filename
 if not zipfile.is_zipfile(f) if f.exists() else True:
  if not fetch(url,f):return
 if not zipfile.is_zipfile(f):print(filename,'not a zip',flush=True);return
 with zipfile.ZipFile(f) as z:
  assert z.testzip()==None
  members=[]
  for a in z.infolist():
   if not a.filename.lower().endswith('.bvh') or '__MACOSX/' in a.filename or Path(a.filename).name.startswith('.'):continue
   cleaned=Path(a.filename.replace('\\','/')).name
   dest=root/f.stem/cleaned;dest.parent.mkdir(exist_ok=True,parents=True)
   raw=z.read(a)
   if b'HIERARCHY' not in raw[:32] or b'MOTION' not in raw:continue
   assert not dest.exists() or dest.read_bytes()==raw
   dest.write_bytes(raw);members.append(cleaned)
  sha=hashlib.sha256(f.read_bytes()).hexdigest()
  r=dict(author='ACCAD / The Ohio State University',project='Open Motion Project',license='CC BY 3.0',url=url,page=page,sha256=sha,bytes=f.stat().st_size,files=members)
  (root/(f.stem+'.json')).write_text(json.dumps(r,indent=2))
  print(filename,len(members),r['bytes'],flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=3)as t:
 list(t.map(get,sys.argv[1:] or ['Male1_bvh.zip','Female1_bvh.zip','Male2_bvh.zip','sprint_BVH.ZIP','quickwalk_BVH.ZIP','handspring_BVH.ZIP']))
