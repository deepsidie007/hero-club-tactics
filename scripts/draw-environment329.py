"""Original deterministic pixel-art environment sheets; no imported imagery.
64px tile sources, four palettes, six variants, plus ten 64px object cells.
"""
from PIL import Image,ImageDraw
from pathlib import Path
import random
ROOT=Path(__file__).resolve().parents[1]/"public/art/v329"
ROOT.mkdir(parents=True,exist_ok=True)
S=64
THEMES={
 "river":("#81965b","#6f834e","#9baa6a","#627f50","#223e36","#3e6144","#587b47","#8da05b","#356784","#3f8092","#75b3b7","#b2b29a","#757d70","#4d5754"),
 "ruins":("#93936e","#7f805d","#a5a581","#79856a","#324037","#4c5845","#677659","#99a578","#3e6473","#507d88","#83afb2","#bfbba8","#8e9185","#5a615b"),
 "grove":("#70885a","#5e754b","#889d66","#52754e","#1f3b32","#325b43","#4b744b","#7ba16b","#285c70","#397686","#6ca6aa","#a7ad92","#707c69","#46564d"),
 "frontier":("#9c9c65","#878a55","#b0ae77","#748152","#344136","#526446","#6d814b","#a4ab69","#3e7182","#568797","#83b6b6","#c8b89c","#988b74","#615f53")
}
def rgb(c):return tuple(int(c[i:i+2],16) for i in (1,3,5))
def mix(a,b,t):
 return '#'+''.join(f'{round(x+(y-x)*t):02x}' for x,y in zip(rgb(a),rgb(b)))
def cluster(d,x,y,c,rng):
 d.rectangle((x,y,x+rng.randint(2,6),y+1),fill=c)
 if rng.random()<.7:d.rectangle((x+1,y-1,x+2,y+2),fill=c)
def tree(d,x,y,sz,p,rng):
 _,_,_,_,ink,shade,mid,hi,*_=p
 s=sz
 d.ellipse((x-s//2-3,y-4,x+s//2+6,y+5),fill=mix(ink,shade,.28))
 d.rectangle((x-2,y-s//3,x+2,y),fill="#584c39");d.line((x-1,y-s//3,x-1,y-1),fill="#aa8a55",width=1)
 # layered angular pine canopy, dark silhouette, asymmetrical highlights
 for off,w in [(0,s//2),(s//4,s//2-3),(s//2,s//2-6)]:
  yy=y-4-off; top=yy-s//2
  d.polygon([(x-w,yy),(x-w+4,yy-4),(x-3,top+4),(x,top),(x+4,top+5),(x+w,yy-2),(x+w-4,yy+2),(x-w+3,yy+2)],fill=ink)
  d.polygon([(x-w+3,yy-1),(x-3,top+6),(x,top+2),(x+w-3,yy-2),(x+w-7,yy),(x-2,yy-2)],fill=mid)
  d.polygon([(x-w+3,yy-1),(x,top+2),(x-1,yy-4),(x-5,yy-1)],fill=hi)
  d.line((x+2,top+6,x+w-4,yy-2),fill=shade,width=2)
 for _ in range(4):
  xx=x+rng.randint(-s//3,s//3); yy=y-rng.randint(8,s)
  if rng.random()<.5:d.point((xx,yy),fill=hi)
def rock(d,x,y,w,h,p):
 light,mid,dark=p[11:14]; ink=mix(dark,"#25332f",.35)
 pts=[(x-w//2-4,y-1),(x-w//2+1,y-h//3),(x-5,y-h+4),(x+2,y-h),(x+w//3,y-h//2),(x+w//2+3,y-2),(x+w//2,y+3),(x-w//2,y+4)]
 d.polygon(pts,fill=ink);d.polygon([(x-w//2,y),(x-w//2+4,y-h//3),(x-4,y-h+6),(x+2,y-h+2),(x+1,y-h//3),(x+4,y+1)],fill=light)
 d.polygon([(x+2,y-h+2),(x+w//3,y-h//2),(x+w//2,y-1),(x+w//2-2,y+1),(x+4,y+1),(x+1,y-h//3)],fill=mid)
 d.polygon([(x-4,y-h+6),(x+2,y-h+2),(x+4,y-h+8),(x-1,y-h+10)],fill=mix(light,"#eee3cb",.55))
 d.line((x-4,y-h//2,x-8,y-h//4,x-2,y-2),fill=mid,width=2)
 d.line((x+6,y-h//3,x+11,y-h//5,x+9,y),fill=dark,width=2)
def tile(kind,v,p):
 rng=random.Random(32913+v*379+kind*109); base,lo,hi,grass,ink,shade,mid,leaf,wdeep,water,wlight,stone,sm,sd=p
 ground=grass if kind==1 else mix(base,grass,.45) if kind==2 else mix(base,lo,.33) if kind==3 else base
 im=Image.new("RGB",(S,S),ground);d=ImageDraw.Draw(im)
 if kind in (4,5):
  d.rectangle((0,0,63,63),fill=water)
  for _ in range(26):
   x,y=rng.randrange(64),rng.randrange(64);n=rng.randint(3,15)
   d.line((x,y,x+n,y),fill=rng.choice([wdeep,mix(water,wdeep,.5),mix(water,wlight,.34)]),width=rng.choice([1,1,2]))
  for _ in range(12):
   x,y=rng.randrange(64),rng.randrange(64);d.line((x,y,x+rng.randint(2,6),y),fill=wlight)
  if kind==5:
   d.rectangle((0,21,63,47),fill="#3c463b")
   for x in range(0,64,7):
    d.rectangle((x,18,x+5,43),fill=rng.choice(["#ad8859","#bb9666","#a68051"]))
    d.line((x,18,x+5,18),fill="#e2c597");d.line((x+1,24,x+1,37),fill="#8a6947")
    d.point((x+3,23),fill="#594a37");d.point((x+3,39),fill="#594a37")
   for y in (17,43):
    d.rectangle((0,y,63,y+3),fill="#524733");d.line((0,y,63,y),fill="#d2af78")
   for x in range(5,64,18):
    for y in (14,43):
     d.rectangle((x,y,x+4,y+7),fill="#694e36");d.rectangle((x,y,x+3,y+1),fill="#d6b17b")
  return im
 # soft clustered ground shading, no large high-contrast random noise
 for _ in range(22):
  x,y=rng.randrange(64),rng.randrange(64);w,h=rng.randint(5,17),rng.randint(3,11)
  d.rectangle((x,y,x+w,y+h),fill=mix(ground,rng.choice([lo,hi,mid]),.28))
 for _ in range(105):
  x,y=rng.randrange(64),rng.randrange(64);cluster(d,x,y,mix(ground,rng.choice([lo,hi,shade]),.6),rng)
 if kind in (0,1,2):
  for _ in range(10 if kind!=1 else 26):
   x,y=rng.randrange(4,61),rng.randrange(6,61);h=rng.randint(3,7 if kind==1 else 4)
   d.line((x-2,y,x-3,y-h+1),fill=lo);d.line((x,y,x,y-h),fill=hi);d.line((x+1,y,x+4,y-h+2),fill=mid);d.line((x-3,y+1,x+4,y+1),fill=mix(ground,shade,.35))
   if kind==0 and rng.random()<.22:d.point((x,y-h),fill="#ddc892")
 if kind==2:
  for x,y,z in sorted([(13+rng.randint(-2,2),29,25),(39,25,27),(51,45,25),(26,54,31)],key=lambda e:e[1]):tree(d,x,y,z,p,rng)
 if kind==3:
  for x,y,w,h in sorted([(17,38,25,31),(44,29,27,28),(38,53,31,32)],key=lambda e:e[1]):
   rock(d,x+rng.randint(-2,2),y,w,h,p)
  for x,y in [(8,49),(54,38),(21,55)]:d.rectangle((x,y,x+4,y+2),fill=sd);d.line((x,y,x+3,y),fill=sm)
 return im
for theme,p in THEMES.items():
 sheet=Image.new("RGB",(S*6,S*6))
 for row in range(6):
  for col in range(6):sheet.paste(tile(row,col,p),(col*S,row*S))
 sheet.save(ROOT/(theme+".png"),optimize=True)
# Original object sprites: wall, rubble, portal, trap, spring, brush, altar marker, damaged wall, critical wall, central altar.
def obj(i):
 im=Image.new("RGBA",(64,64));d=ImageDraw.Draw(im);ink="#313a37";stone="#a7a68d";lit="#d2cdb0";dark="#666e65";gold="#d6b56c";glow="#85d9c9"
 if i in (0,7,8):
  d.ellipse((6,41,59,57),fill="#303b35");d.polygon([(9,15),(49,15),(56,21),(56,49),(49,54),(9,54)],fill=ink)
  d.rectangle((10,16,47,49),fill=dark);d.polygon([(48,16),(54,22),(54,48),(48,50)],fill="#52605b")
  for y in range(18,49,8):
   for x in range(10-(y//8%2)*6,48,12):
    a,b=max(x,11),min(x+10,47)
    if b<a:continue
    d.rectangle((a,y,b,y+5),fill=stone);d.line((a,y,b,y),fill=lit)
  for x in (9,24,39):
   d.rectangle((x,10,x+10,20),fill=ink);d.rectangle((x+1,11,x+9,18),fill=stone);d.line((x+2,11,x+8,11),fill=lit)
  if i>0:
   d.line((19,12,18,23,25,27,21,36,28,49),fill=ink,width=3)
   d.line((40,25,34,34,41,44,36,49),fill="#454d49",width=2)
   if i==8:
    d.polygon([(28,10),(39,10),(37,23),(32,26),(28,18)],fill=(0,0,0,0));d.line((28,11,28,18,32,26,37,23),fill=dark,width=2)
    d.polygon([(7,50),(16,43),(23,50),(18,56),(8,56)],fill=dark)
 elif i==1:
  for x,y,w,h in [(14,37,16,14),(32,31,18,17),(47,43,15,12),(22,50,12,8)]:
   d.polygon([(x-w//2,y),(x-3,y-h),(x+5,y-h+3),(x+w//2,y),(x,y+5)],fill=ink)
   d.polygon([(x-w//2+2,y),(x-3,y-h+2),(x+4,y-h+5),(x,y+2)],fill=stone)
 elif i==2:
  d.ellipse((8,39,56,59),fill=ink);d.ellipse((13,42,51,55),fill="#52766d");d.ellipse((19,44,45,53),fill=glow)
  d.polygon([(12,45),(12,22),(18,11),(25,7),(39,7),(46,11),(52,22),(52,45),(43,45),(43,24),(38,16),(26,16),(21,24),(21,45)],fill=ink)
  d.line((16,43,16,24,22,14,28,11,37,11,43,15,48,24,48,43),fill=stone,width=5)
  d.line((20,42,20,24,26,16,38,16,44,24,44,42),fill=glow,width=3);d.rectangle((30,5,34,11),fill=gold)
 elif i==3:
  d.ellipse((7,35,57,56),fill=ink);d.polygon([(9,34),(20,23),(44,23),(55,34),(49,50),(15,50)],fill="#776348")
  for x,y in [(20,38),(32,34),(44,38),(27,47),(39,46)]:
   d.polygon([(x-4,y+4),(x,y-12),(x+5,y+4)],fill=dark);d.polygon([(x-3,y+3),(x,y-10),(x+1,y+3)],fill=lit)
  for x in (13,50):d.rectangle((x-2,31,x+2,44),fill=gold)
 elif i==4:
  d.ellipse((6,35,58,57),fill=ink);d.ellipse((9,29,55,51),fill=dark);d.ellipse((11,28,53,46),fill=lit);d.ellipse((15,31,49,43),fill="#3d8d8a")
  d.rectangle((29,13,35,33),fill=stone);d.rectangle((25,11,39,16),fill=lit)
  d.line((28,17,21,25,21,34),fill=glow,width=2);d.line((36,17,43,25,43,34),fill=glow,width=2)
  d.line((19,37,26,37,30,39,39,39,45,36),fill="#b5f2d8",width=2)
 elif i==5:
  for x,y in [(16,47),(30,40),(45,48)]:
   d.line((x-5,y,x-8,y-12,x,y-4,x+2,y-17,x+5,y-5,x+10,y-12),fill="#557b45",width=3)
 elif i in (6,9):
  d.polygon([(32,10),(53,22),(53,43),(32,55),(11,43),(11,22)],fill=ink)
  d.polygon([(32,14),(49,24),(49,40),(32,50),(15,40),(15,24)],fill=stone)
  d.polygon([(32,18),(45,26),(45,38),(32,46),(19,38),(19,26)],fill="#807455")
  d.line((32,18,45,26,45,38,32,46,19,38,19,26,32,18),fill=gold,width=2)
  if i==9:
   d.polygon([(32,5),(43,21),(38,36),(32,42),(26,36),(21,21)],fill="#7d6038")
   d.polygon([(32,7),(40,21),(32,35),(24,21)],fill="#f3d78e");d.polygon([(32,7),(32,35),(24,21)],fill="#fff1ba")
   d.line((32,42,32,48),fill=gold,width=3)
  else:
   d.polygon([(32,22),(35,29),(42,32),(35,35),(32,42),(29,35),(22,32),(29,29)],fill="#e9d092")
 return im
sheet=Image.new("RGBA",(64*10,64))
for i in range(10):sheet.alpha_composite(obj(i),(i*64,0))
sheet.save(ROOT/"objects.png",optimize=True)
