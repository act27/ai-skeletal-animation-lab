from PIL import Image,ImageDraw,ImageOps
from pathlib import Path
import math
r=Path('.local/resources/rigs/rocket')
l=sorted((r/'Assets/Avatars/Adults').glob('*/*.png'))
h=190;w=118;cols=10
canvas=Image.new('RGB',(cols*w,h*math.ceil(len(l)/cols)),(47,50,54));d=ImageDraw.Draw(canvas)
for j,f in enumerate(l):
 im=Image.open(f).convert('RGBA')
 im=ImageOps.contain(im,(w-4,h-20))
 x,y=(j%cols)*w,j//cols*h
 canvas.paste(im,(x+(w-im.width)//2,y),im);d.text((x+38,y+h-18),f.stem[0]+f.stem[-2:],fill='white')
canvas.save(r/'previews.jpg',quality=91)
