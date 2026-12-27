from PIL import Image, ImageDraw,ImageOps
from pathlib import Path
import sys
label=sys.argv[1]
base=Path('.local/studio/shots')/label
images=sorted(base.glob('*/*/*.png'))
w,h=206,270
width=int(sys.argv[2]) if len(sys.argv)>2 else 6
canvas=Image.new('RGB',(w*width,((len(images)+width-1)//width)*h),'#18242d');d=ImageDraw.Draw(canvas)
for i,path in enumerate(images):
 im=ImageOps.contain(Image.open(path),(w-1,h-1));x,y=(i%width)*w,i//width*h;canvas.paste(im,(x,y))
 d.text((x+5,y+5),path.parent.name.split('_')[1]+' '+path.stem.lstrip('0'),fill='white')
canvas.save(base/'sheet.jpg',quality=93)
