"""Blender 角色原生控制器试镜，按真实帧率组接本机生成的序列帧，不补间。"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import sys,subprocess as sp, json,functools,math
import imageio_ffmpeg
folder=Path('.local/studio/shots')/sys.argv[1]
target=Path('实验')/sys.argv[2]
angles=[int(x)for x in (sys.argv[3] if len(sys.argv)>3 else '43,88').split(',')]
takes=[('m_walk_neutral','自然走',32,3),('m_run_neutral','常速跑',23,4),('m_run_fast_01','快跑',18,5)]
W,H=1344,1008
def font(px,weight=0):return ImageFont.truetype('/System/Library/Fonts/Hiragino Sans GB.ttc',px,index=weight)
def title(d,p,t,px,color='#eff3f8',weight=0,a='lm'):d.text(p,t,fill=color,font=font(px,weight),anchor=a)
def line(scene,caption,angle,j):
 d=ImageDraw.Draw(scene)
 title(d,(24,39),'基础动作      /      原生控制器',22,'#8ee9c8',1)
 title(d,(W//2,39),caption+'     ·     '+('前侧' if angle<65 else '侧面'),30,'#edf1f6',1,'mm')
 title(d,(W-24,39),f'原速     30 帧 / 秒        0{j+1}  /  0{len(takes)*len(angles)}',21,'#bfd1d8',0,'rm')
 title(d,(27,965),'Snow     4.2',24,'#eef4fa',1)
 title(d,(W-27,965),'Rain     3.2',24,'#eef4fa',1,'rm')
 title(d,(W//2,966),'Blender Studio    /    CC BY 4.0      ·      动作迁移自 Microsoft Rocketbox',18,'#b5c7d0',0,'mm')
lists=[(*t,angle)for angle in angles for t in takes]
out=[]
for clip,label,n,loops,deg in lists:
 for who in ('Rain','Snow'):
  for i in range(n):
   f=folder/who/(clip+'-'+str(deg))/('%04d.png'%i)
   assert f.is_file(),f
   assert f.with_suffix('.json').is_file()
frames=sum(t[2]*t[3] for t in lists)
proc=sp.Popen([imageio_ffmpeg.get_ffmpeg_exe(),'-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-framerate','30','-i','pipe:0','-an','-c:v','libx264','-threads','6','-preset','fast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart','-f','mp4',str(target)+'.part'],stdin=sp.PIPE)
count=0
sheet=Image.new('RGB',(W,math.ceil(len(lists)/2)*H//2),'#101923')
for j,(clip,label,n,loops,deg) in enumerate(lists):
 out.append(dict(label=label,clip=clip,degree=deg,start=count/30,frames=n,loops=loops))
 background=Image.new('RGB',(W,H),'#101923')
 line(background,label,deg,j)
 stored=[]
 for i in range(n):
  img=background.copy()
  for x,who in enumerate(['Snow','Rain']):
   with Image.open(folder/who/(clip+'-'+str(deg))/('%04d.png'%i)) as im:
    img.paste(im,(14+x*662,77))
  if i in [n//4]:sheet.paste(img.resize((W//2,H//2),Image.Resampling.LANCZOS),(j%2*(W//2),j//2*(H//2)))
  stored.append(img.tobytes())
 for k in range(loops):
  for raw in stored:
   count+=1
   w=round(W*count/frames);row=bytes.fromhex('8ee9c8')*w+bytes.fromhex('101923')*(W-w)
   proc.stdin.write(raw[:-W*12]+row*4)
proc.stdin.close()
assert proc.wait()==0
Path(str(target)+'.part').replace(target.with_suffix('.mp4'))
sheet.save(target.with_suffix('.jpg'),quality=95)
target.with_suffix('.json').write_text(json.dumps(dict(shots=out,fps=30,frames=count,seconds=count/30,authors=['Snow / Blender Studio https://studio.blender.org/characters/snow/v4/','Rain / Blender Studio https://studio.blender.org/characters/rain/v3/','CC BY 4.0 https://creativecommons.org/licenses/by/4.0/','Microsoft Rocketbox https://github.com/microsoft/Microsoft-Rocketbox'],changes='保留原始角色和控制器，迁移动作并解算足部、手指、发束和围巾，重新布光、渲染、组接。'),ensure_ascii=False,indent=2))
print(count,count/30)
