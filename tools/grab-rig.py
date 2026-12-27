"""下载作者页面明示的公开 CC0 绑定版 GLB，校验容器、骨骼、动画轨与来源。"""
from pathlib import Path
import subprocess as sub, json, re, struct,hashlib,sys,concurrent.futures
root=Path('.local/resources/rigs/grab')
root.mkdir(parents=True,exist_ok=True)
def get(url,dest):
 if dest.exists():return
 tmp=Path(str(dest)+'.part')
 for i in range(4):
  cb=sub.run(['curl','-q','--proto','=https','--proto-redir','=https','-fsSL','--connect-timeout','8','--max-time','80','--retry','1','-C','-',url,'-o',str(tmp)],capture_output=True)
  if cb.returncode==0:
   tmp.replace(dest);return
  if cb.returncode in [33,36]:tmp.unlink(missing_ok=True)
 raise RuntimeError((url,cb.returncode,cb.stderr.decode()[:130]))
def download(name):
 assert re.fullmatch('[a-z0-9-]+',name)
 page='https://grab3d.com/models/characters/'+name+'/'
 file=root/(name+'.html')
 get(page,file);s=file.read_text()
 assert 'CC0' in s,name
 links=re.findall('href="(\/dl\/[a-z0-9-]+-rigged/[a-z0-9-]+-rigged.glb)"',s)
 if not links:print(name,'no rigged link');return
 url='https://grab3d.com'+links[0]
 p=root/(name+'-rigged.glb')
 get(url,p)
 b=p.read_bytes();magic,version,size,n,chunk=struct.unpack_from('<4s4I',b)
 if magic!=b'glTF' or size!=len(b):
  p.rename(p.with_suffix('.partial'));raise ValueError('bad GLB: '+str((name,magic,size,len(b))))
 a=json.loads(b[20:20+n]);r=dict(page=page,url=url,sha256=hashlib.sha256(b).hexdigest(),size=size,generator=a['asset'].get('generator'),joints=[len(s['joints']) for s in a.get('skins',[])],triangles=sum(a['accessors'][prim['indices']]['count']//3 for m in a['meshes'] for prim in m['primitives']),textures=len(a.get('images',[])),animations=[(x.get('name'),len(x['channels'])) for x in a.get('animations',[])],extensions=a.get("extensionsRequired",[]))
 (root/(name+'.json')).write_text(json.dumps(r,indent=2))
 print(name,r,flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool: list(pool.map(download,sys.argv[1:]))
