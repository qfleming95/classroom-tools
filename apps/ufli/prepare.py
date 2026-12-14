from PIL import Image
import numpy as np,os,json
from pathlib import Path
root=Path(__file__).resolve().parent/'local'
dest=root/'recognition'
dest.mkdir(exist_ok=True)
for i in range(1,277):
 a=np.asarray(Image.open(root/f'scans/{i}.jpg'))
 left=35 if i%2 else 85
 for j in range(3):
  x=left+j*790 if j<2 else left
  y=216 if j<2 else 90
  w=790 if j<2 else 1580
  b=a[y:2099 if j<2 else 216,x:x+w]
  r,g,bl=b.astype('int16').transpose(2,0,1)
  colored=((bl-r>26)|(r-bl>55)).mean(1)>.32
  ink=np.where(colored[:,None],np.maximum(0,(g-175)*4),np.maximum(0,(196-g)*2))
  if j==2:ink=np.where(r-bl<48,np.maximum(0,(g-175)*4),0)
  ink[:,:14]=0;ink[:,-14:]=0
  ink=np.clip(ink,0,255).astype('uint8')
  if j<2:
   # remove vertical table rules
   ink[:,(ink>128).mean(0)>.74]=0
  active=np.flatnonzero((ink>120).sum(1)> (5 if j<2 else 18))
  groups=np.split(active,np.flatnonzero(np.diff(active)>4)+1)
  rows=[];chunks=[]
  top=0
  for group in groups:
   if len(group)<7:continue
   lo=max(0,group[0]-2);hi=min(len(ink),group[-1]+3)
   chunk=ink[lo:hi].copy()
   if j<2 and hi-lo<55:chunk[:,(chunk>135).mean(0)>.95]=0 if colored[lo:hi].mean()>.5 else chunk[:,(chunk>135).mean(0)>.95]
   if (chunk>128).sum()<65:continue
   rows.append(list(map(int,[top+10,top+10+hi-lo,x,y+lo,y+hi,colored[lo:hi].mean()>.5])))
   chunks.append(np.pad(chunk,((10,10),(0,0))))
   top+=hi-lo+20
  name=dest/f'{i}-{j}'
  name.with_suffix('.json').write_text(json.dumps(rows))
  if chunks:Image.fromarray(255-np.vstack(chunks)).save(name.with_suffix('.png'),compress_level=1)

