"""Ian Mason 100STYLE 官方作者页列出的公开 BVH。只向作者列出的公开下载地址发送无凭据 GET。"""
import sys,html,json,re,subprocess,concurrent.futures as ft,hashlib
from pathlib import Path
D=Path(__file__).resolve().parents[1]/'.local/resources/100style';D.mkdir(exist_ok=True,parents=True)
page='https://www.ianxmason.com/100style/'
def get(url):
 return subprocess.check_output(['curl','-q','--proto','=https','--proto-redir','=https','--http1.1','-fsSL','--connect-timeout','7','--max-time','52',url],stderr=subprocess.DEVNULL)
if not (D/'index.html').exists():(D/'index.html').write_bytes(get(page))
catalog={name:url for url,name in re.findall(r'href="(https://drive.google.com/uc\?id=[\w-]+&export=download)">([^<]*?\.bvh)',html.unescape((D/'index.html').read_text()))}
def download(name):
 if name not in catalog:raise KeyError(name)
 out=D/name;url=catalog[name]
 if out.is_file() and out.read_bytes().startswith(b'HIERARCHY'):return
 for raw in [url,'https://drive.usercontent.google.com/download?'+url.split('?')[1],url]:
  try:
   b=get(raw)
   if b.lstrip().startswith(b'HIERARCHY') and b'MOTION' in b:
    out.write_bytes(b.lstrip());print(name,len(b),flush=True);return
   print(name,'内容未通过 BVH 识别',len(b),flush=True)
  except subprocess.CalledProcessError:continue
 print('下载未完成',name,flush=True)
if __name__=='__main__':
 names=[s+'.bvh' for s in (sys.argv[1:] or ['Neutral_FW','Neutral_FR','Neutral_TR1','Neutral_SW','Neutral_BW','Neutral_ID'])]
 with ft.ThreadPoolExecutor(max_workers=4) as t:list(t.map(download,names))
 meta={p.name:{'url':catalog[p.name],'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size} for p in D.glob('*.bvh') if p.name in catalog}
 (D/'来自作者.json').write_text(json.dumps(dict(author='Ian Mason',source=page,license='CC BY 4.0',files=meta),indent=2))
 print('本地合计',len(meta),'份')
