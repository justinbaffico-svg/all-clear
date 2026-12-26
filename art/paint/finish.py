from PIL import Image,ImageChops
from pathlib import Path
out=Path('../../assets/paint')
for n,s in [('title',(1600,2000)),('title-wide',(2000,1125)),('dawn',(2400,860)),('hand',(512,512))]:
 a=Image.open(n+'.png')
 if n=='dawn':a=a.crop((-1,0,2093,724));a.paste(a.crop((1,0,2,724)),(0,0))
 if n=='hand':
  mask=ImageChops.multiply(a.convert('L'),a.getchannel('A'))
  a=Image.new('RGBA',a.size,'white');a.putalpha(mask)
 a.resize(s,1).save(out/(n+'.webp'),quality=93,lossless=n=='hand')
b=Image.new('RGB',(1160,750),'#44616a')
for y,row in enumerate([['night','title'],['dawn','title-wide'],['walk1','walk2','stand','raise','near','relief','hand']]):
 x=0
 for n in row:
  f=out/(n+'.webp');a=Image.open(f);print(n,a.size,a.mode,f.stat().st_size)
  if n=='relief':a.save('review.png')
  a.thumbnail((700,250 if y<2 else 210));b.paste(a,(x,y*250),a if a.mode=='RGBA' else None);x+=a.width+4
b.save('phone.png')
print(sum(f.stat().st_size for f in out.glob('*')))
