"""只下载 MakeHuman 社区公开的指定核心数据，核对该提交的文件清单。"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import hashlib, subprocess, json, sys
D=Path(__file__).resolve().parents[1]/".local/resources/mpfb"
D.mkdir(parents=True, exist_ok=True)
repo='makehumancommunity/mpfb2'
rev="30c159e4632ce72a6c0c6ec9650987cf432608cc"
base="src/mpfb/data/"
macro="targets/macrodetails/"
files=["LICENSE.md","LICENSE.ASSETS.md"]+[base+name for name in (
 "3dobjs/base.obj","mesh_metadata/hm08_config.json","rigs/standard/rig.game_engine.json","rigs/standard/weights.game_engine.json"
)]+[base+macro+n+".target.gz" for n in (
 "asian-male-young","african-male-young","caucasian-male-young","universal-male-young-averagemuscle-averageweight",
 "universal-male-young-maxmuscle-averageweight","proportions/male-young-maxmuscle-averageweight-idealproportions",
 "proportions/male-young-averagemuscle-averageweight-idealproportions"
)]
def get(url):
 return subprocess.check_output(["curl","-q","--http1.1","--proto","=https","-H","Accept: application/vnd.github.raw+json",
   "-fsSL","--proto-redir","=https","--connect-timeout","6","--max-time","50",url])
def sha(b):
 return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\x00'+b).hexdigest()
def fetch(k):
 out=D/k.removeprefix(base);out.parent.mkdir(parents=True,exist_ok=True)
 expected=index[k]['sha']
 if out.exists() and sha(out.read_bytes())==expected:return True
 for u in (f'https://raw.githubusercontent.com/{repo}/{rev}/{k}',f'https://api.github.com/repos/{repo}/git/blobs/{expected}',f'https://cdn.jsdelivr.net/gh/{repo}@{rev}/{k}'):
  try:
   b=get(u)
   if sha(b)!=expected:continue
   out.write_bytes(b);print(k,len(b),flush=True);return True
  except subprocess.CalledProcessError:pass
 print('需重试',k,flush=True)
 return False
if __name__=='__main__':
 tree=D/'tree.json'
 if not tree.exists():tree.write_bytes(get(f'https://api.github.com/repos/{repo}/git/trees/{rev}?recursive=1'))
 obj=json.loads(tree.read_text())
 if obj['sha']!=rev or obj['truncated']:raise ValueError('提交与清单不一致')
 index={x['path']:x for x in obj['tree']}
 with ThreadPoolExecutor(max_workers=5) as pool:
  result=list(pool.map(fetch,files))
 print(sum(result),'/',len(result))
 sys.exit(int(not all(result)))
