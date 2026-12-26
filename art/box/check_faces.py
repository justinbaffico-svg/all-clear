"""Test final cubemap sizes, projected window edges, opaque panel coverage and transfer budget."""
from pathlib import Path
from PIL import Image
import numpy as np
root=Path(__file__).resolve().parent
out=root.parent.parent/'assets/box'
def edges(row):
 return np.flatnonzero(np.diff((row>=128).astype(int)))+1
xs=np.array([-1.35,-.685,-.635,.635,.685,1.35])
ys=np.array([2.2,1.25])
X=np.round(1024+xs*640).astype(int);Y=np.round(1024+(1.55-ys)*640).astype(int)
print('Expected X',X,'Y',Y)
for mood in ('lamp','moon','dawn'):
 for side in (('front','back','down') if mood=='dawn' else ('front','back','left','right','up','down')):
  f=out/(side+'_'+mood+'.webp')
  a=np.asarray(Image.open(f).convert('RGBA'))[:,:,3]
  size=2048 if side in ('front','back') else 1024
  assert a.shape==(size,size)
  print(f.name,f.stat().st_size,'bytes',a.shape)
  if side=='front':
   x=edges(a[840]);y=edges(a[:,1024])
   print(' measured X',x,'Y',y)
   assert np.max(np.abs(x-X))<=3 and np.max(np.abs(y-Y))<=3
   assert a[615:1070,633:1412].max()==0
   assert ((a>0)&(a<255)).sum()>1000
   a=a.copy()
   for i in range(3):a[Y[0]-4:Y[1]+4,X[i*2]-4:X[i*2+1]+4]=255
   assert a.min()==255, (f.name,np.sum(a<255))
  else:assert a.min()==255,(f.name,np.sum(a<255))
print('props.glb',(out/'props.glb').stat().st_size,'bytes')
total=sum(f.stat().st_size for f in out.iterdir() if f.is_file())
print('total',total,'bytes')
assert total<5000000 and (root/'Harrow Moss.blend').stat().st_size<60000000
print('PASS')
# Compare all 12 touching edges in linear pixel order. Reversal depends on screen orientation.
for state in ('lamp','moon'):
 sides={}
 for side in ('left','front','right','back','up','down'):
  im=np.asarray(Image.open(out/(side+'_'+state+'.webp')).convert('RGB').resize((1024,1024)),dtype=float)
  sides[side]=dict(top=im[0],bottom=im[-1],left=im[:,0],right=im[:,-1])
 diffs=[]
 def compare(a,ea,b,eb,rev=False):
  u=sides[a][ea];v=sides[b][eb]
  diffs.append(float(np.abs(u-(v[::-1] if rev else v)).mean()))
 ring=['front','right','back','left']
 for i,side in enumerate(ring):
  compare(side,'right',ring[(i+1)%4],'left')
  compare(side,'top','up',['bottom','right','top','left'][i],i in (1,2))
  compare(side,'bottom','down',['top','right','bottom','left'][i],i in (2,3))
 print(state,'mean absolute sRGB differences at seams (0-255)',[round(n,2) for n in diffs])
 assert max(diffs)<12
print('Seam orientation PASS')
