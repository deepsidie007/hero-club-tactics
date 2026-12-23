"""Original integer-pixel artwork for HCT V3.0.25. No imported art."""
from PIL import Image, ImageDraw
from pathlib import Path
import random, math
root=Path(__file__).resolve().parents[1]/"public/art/v325"
(root/"heroes").mkdir(parents=True,exist_ok=True)
(root/"atlas").mkdir(exist_ok=True)
INK="#29252c"; DARK="#44383c"; SKIN="#e1a678"; FACE="#f4cc91"
# name, silhouette, clothing shade/middle/highlight, emblem, hair
ROSTER=[
("iron","knight","#455065","#77879a","#b6c7c7","#f4c56a","#5b4541"),
("bone","skull","#443854","#725879","#ac9bb9","#e8d9af","#ded8b9"),
("wind","archer","#3e5b43","#6d8a4d","#b1c67a","#ebc47c","#a96339"),
("star","mage","#4d466f","#7868a3","#b5a5dc","#f5cb77","#d9c5ad"),
("fang","miner","#5e4a3c","#927657","#cbb991","#f4cf71","#794b35"),
("rage","axe","#713e40","#b95e4c","#eb8e61","#f1c577","#a74633"),
("leaf","druid","#3c6655","#6ba277","#b6cb82","#f3b2a1","#6a412f"),
("tide","trident","#36566c","#4c93a1","#a0d8cd","#e5d4a3","#b7ddd6"),
("wolf","wolf","#66635f","#a3a298","#dcd6ba","#9ce6c3","#e2dfc6"),
("mirror","mirror","#45576d","#7b9eab","#d5e5dc","#d4bde4","#b8d8db"),
("night","dagger","#3e3c50","#625671","#a79ab5","#90d5bd","#3b323d"),
("flame","fire","#773e3a","#c06a46","#f5ac63","#ffe0a0","#a94138"),
("mechanic","gun","#5d5442","#98835a","#d7c595","#7ec7b6","#8c6245"),
]
S=40; FRAMES=15
def sprite(entry,direction,frame):
 name,role,shade,mid,hi,gold,hair=entry
 # directions: S,SW,W,NW,N,NE,E,SE (screen coordinates)
 side= -1 if direction in (1,2,3) else 1 if direction in (5,6,7) else 0
 back=direction in (3,4,5); profile=direction in (2,6)
 move=frame in (2,3,4,5); strike=frame in (6,7,8); cast=frame in (9,10); hurt=frame==11
 phase=[0,-1,0,1][frame-2] if move else 0
 bob=-1 if frame==1 or frame in (3,5,10) else 0
 lean=(side or 1)*(2 if strike and frame==7 else -1 if hurt else 0)
 im=Image.new("RGBA",(S,S));d=ImageDraw.Draw(im)
 def r(x,y,w,h,c):d.rectangle((x,y,x+w-1,y+h-1),fill=c)
 def p(pts,c):d.polygon(pts,fill=c)
 def box(x,y,w,h,c):
  r(x,y,w,h,INK);r(x+1,y+1,w-2,h-2,c)
 def l(pts,c,w=1):d.line(pts,fill=c,width=w)
 if role=="wolf":
  x=lean; y=bob
  p([(5+x,24+y),(10+x,18+y),(23+x,18+y),(27+x,12+y),(30+x,8+y),(34+x,13+y),(36+x,18+y),(35+x,23+y),(28+x,26+y),(25+x,33),(21+x,33),(21+x,27),(14+x,27),(12+x,34),(8+x,34),(8+x,28)],INK)
  p([(7+x,24+y),(12+x,20+y),(23+x,20+y),(28+x,15+y),(30+x,11+y),(32+x,15+y),(34+x,18+y),(33+x,22+y),(27+x,24+y),(24+x,26+y),(11+x,26+y)],mid)
  l([(12+x,20+y),(25+x,20+y),(29+x,17+y)],hi,2)
  for q in (13,17,21):l([(q+x,22+y),(q-1+x,26+y)],shade,2)
  box(10+x,26+y,4,7+phase,hi);box(23+x,26+y,4,7-phase,hi)
  r(31+x,17+y,2,2,gold);l([(7+x,24+y),(4+x,19+y),(2+x,19+y)],hi,2)
  if direction in (1,2,3):im=im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
  if direction in (0,4): # front/back-facing low skeletal quadruped
   im=Image.new("RGBA",(S,S));d=ImageDraw.Draw(im)
   d.ellipse((10,16+y,30,31+y),fill=INK);d.ellipse((12,17+y,28,28+y),fill=mid)
   for lx in (12,24):d.rectangle((lx,26,lx+4,32+phase*(1 if lx==12 else -1)),fill=INK);d.rectangle((lx+1,27,lx+3,30),fill=hi)
   hy=12+y if not back else 9+y
   d.polygon([(12,hy+7),(12,hy-2),(17,hy+1),(23,hy+1),(28,hy-2),(28,hy+7),(25,hy+14),(15,hy+14)],fill=INK)
   d.polygon([(14,hy+5),(14,hy+1),(18,hy+4),(22,hy+4),(26,hy+1),(26,hy+7),(24,hy+11),(16,hy+11)],fill=hi)
   if not back:
    d.rectangle((16,hy+6,18,hy+7),fill=gold);d.rectangle((22,hy+6,24,hy+7),fill=gold);d.rectangle((19,hy+10,21,hy+11),fill=INK)
   else:d.line((20,hy+5,20,hy+11),fill=shade,width=2)
  return im
 x=20+lean; y=9+bob; headx=x+side*(2 if profile else 1)
 broad=role in ("knight","mirror","miner","axe")
 # cloak silhouette
 if role in ("mage","skull","druid","trident","fire","night"):
  p([(x-5,y+11),(x+5,y+11),(x+9,y+25),(x+5,y+28),(x-7,y+27),(x-9,y+24)],INK)
  p([(x-4,y+13),(x+4,y+13),(x+7,y+25),(x+4,y+26),(x-6,y+25)],shade)
  l([(x-6,y+25),(x-4,y+17)],mid,2)
 # walk legs separate, shift only planted feet
 for i,dx in enumerate((-5,1)):
  step=phase if i==0 else -phase
  box(x+dx+(step if profile else 0),y+21,5,7+step,DARK)
  r(x+dx+(step if profile else 0)+1,y+26+step,3,1,mid)
 # torso and belt
 w=14 if broad else 11
 box(x-w//2,y+12,w,12,mid)
 r(x-w//2+1,y+13,3,7,hi);r(x+w//2-4,y+17,3,6,shade)
 r(x-w//2+1,y+21,w-2,2,shade);r(x-1,y+21,3,2,gold)
 # shoulders and gloves
 hand=x+(10 if side>=0 else -10); other=x-(9 if side>=0 else -9)
 for arm in (-1,1):
  ax=x+arm*(w//2+1)-2; ay=y+14+(1 if arm*phase>0 else 0)
  box(ax,ay,5,8,shade);r(ax+1,ay+1,3,3,hi);r(ax+1,ay+5,3,2,SKIN)
 # head silhouette, distinctive hats, visors and hair
 box(headx-6,y-2,13,13,hair)
 if not back:
  r(headx-5,y+3,11,7,SKIN);r(headx-4,y+3,8,3,FACE)
  if profile:r(headx+side*3,y+6,2,2,INK)
  else:r(headx-3,y+6,2,2,INK);r(headx+2,y+6,2,2,INK)
  r(headx-1,y+9,3,1,"#a76552")
 else:
  r(headx-4,y+2,8,6,hair);r(headx-4,y+2,3,3,hi)
 if role in ("knight","mirror","miner"):
  p([(headx-7,y+3),(headx-7,y-1),(headx-4,y-5),(headx+4,y-5),(headx+7,y-1),(headx+7,y+4),(headx+4,y+6),(headx-5,y+6)],INK)
  p([(headx-6,y+2),(headx-6,y-1),(headx-3,y-4),(headx+3,y-4),(headx+6,y-1),(headx+6,y+3)],mid)
  r(headx-4,y-2,4,2,hi);r(headx-1,y-4,2,4,gold)
  if not back:r(headx-5,y+3,11,3,INK);r(headx-4,y+4,8,1,hi)
  if role=="miner":r(headx-3,y-3,6,4,gold)
 elif role=="skull":
  p([(headx-8,y+9),(headx-8,y),(headx-4,y-5),(headx+4,y-5),(headx+7,y),(headx+7,y+10)],shade)
  if not back:
   box(headx-5,y+1,11,10,"#ebe0c0");r(headx-3,y+4,3,2,INK);r(headx+1,y+4,3,2,INK);r(headx-1,y+7,2,2,INK)
 elif role in ("mage","fire"):
  p([(headx-9,y+2),(headx-4,y-1),(headx-2,y-7),(headx+2,y-5),(headx+6,y),(headx+9,y+2),(headx+7,y+4),(headx-8,y+4)],INK)
  p([(headx-7,y+2),(headx-3,y),(headx-1,y-5),(headx+2,y-4),(headx+5,y+1),(headx+7,y+2)],mid)
  r(headx-2,y,6,2,gold)
 elif role=="archer":
  p([(headx-7,y+3),(headx-6,y-3),(headx+3,y-4),(headx+8,y),(headx+6,y+3)],shade);r(headx-5,y-2,7,2,hi);l([(headx-5,y-1),(headx-9,y-6)],gold,2)
 elif role=="druid":
  for j in range(-5,6,4):p([(headx+j-2,y),(headx+j,y-4),(headx+j+3,y-1),(headx+j+1,y+2)],hi)
  r(headx-1,y-2,2,2,gold)
 elif role=="trident":p([(headx-7,y+1),(headx-5,y-4),(headx-2,y-1),(headx+1,y-5),(headx+6,y-1),(headx+7,y+2)],hi)
 elif role=="axe":p([(headx-7,y+2),(headx-6,y-5),(headx-2,y-2),(headx+1,y-6),(headx+5,y-3),(headx+7,y+2)],hair)
 elif role=="dagger":r(headx-6,y+2,13,3,shade);r(headx-5,y+7,11,4,shade)
 elif role=="gun":r(headx-6,y-1,13,4,shade);r(headx-4,y+1,4,3,hi);r(headx+1,y+1,4,3,gold)
 # weapon, deliberately different silhouettes. direction chooses hand.
 sign=side or 1
 hx=x+sign*(10+(3 if strike and frame==7 else 0)); hy=y+19-(3 if cast else 0)
 def weapon_line(a,b,c,w=2):l([a,b],INK,w+2);l([a,b],c,w)
 if role in ("knight","mirror"):
  if role=="mirror":
   p([(other,y+11),(other+5,y+17),(other,y+27),(other-5,y+17)],INK);p([(other,y+13),(other+4,y+18),(other,y+25),(other-4,y+18)],hi);l([(other,y+14),(other,y+24)],gold,1)
  else:box(other-3,y+13,7,12,hi);r(other-2,y+15,5,7,mid);r(other,y+17,2,4,gold)
  weapon_line((hx,hy),(hx+sign*3,hy-11),hi);l([(hx-2,hy-4),(hx+2,hy-4)],gold,2)
 elif role in ("skull","mage","druid","fire","trident"):
  weapon_line((hx,hy+9),(hx,hy-10),gold)
  if role=="trident":
   l([(hx-4,hy-11),(hx-4,hy-6),(hx+4,hy-6),(hx+4,hy-11)],hi,2);l([(hx,hy-14),(hx,hy-6)],hi,2)
  else:
   p([(hx,hy-15),(hx+4,hy-11),(hx,hy-7),(hx-4,hy-11)],INK);p([(hx,hy-14),(hx+3,hy-11),(hx,hy-8),(hx-3,hy-11)],hi);r(hx-1,hy-12,2,2,gold)
 elif role=="archer":
  l([(hx-2*sign,hy-10),(hx+3*sign,hy-6),(hx+4*sign,hy),(hx+2*sign,hy+5),(hx-2*sign,hy+8)],INK,3)
  l([(hx-2*sign,hy-10),(hx+3*sign,hy-6),(hx+4*sign,hy),(hx+2*sign,hy+5),(hx-2*sign,hy+8)],gold,1);l([(hx-2*sign,hy-10),(hx-2*sign,hy+8)],hi)
 elif role=="axe":
  weapon_line((hx,hy+10),(hx+sign*2,hy-8),gold);p([(hx-3,hy-12),(hx+3,hy-14),(hx+6,hy-10),(hx+5,hy-5),(hx,hy-6)],INK);p([(hx-2,hy-11),(hx+3,hy-13),(hx+5,hy-10),(hx+4,hy-7),(hx,hy-7)],hi)
 elif role=="miner":
  box(hx-3,hy-3,7,7,hi);r(hx-2,hy-2,4,3,gold);box(other-3,hy-3,7,7,mid)
 elif role=="dagger":
  weapon_line((hx,hy),(hx+sign*4,hy-6),hi);weapon_line((other,hy),(other-sign*3,hy+5),hi)
 elif role=="gun":
  box(hx-4,hy-4,9,6,shade);r(hx-3,hy-3,7,2,hi);r(hx+sign*4,hy-2,2,2,gold)
 return im
for entry in ROSTER:
 sheet=Image.new("RGBA",(S*FRAMES,S*8))
 for direction in range(8):
  for frame in range(FRAMES):
   if frame>=12:
    original=sprite(entry,direction,11)
    tile=Image.new("RGBA",(S,S)); turned=original.rotate(30+(frame-12)*30,resample=Image.Resampling.NEAREST,expand=False)
    tile.alpha_composite(turned,(0,3+(frame-12)*2))
    if frame==14:tile.putalpha(tile.getchannel("A").point(lambda a:a//2))
   else:tile=sprite(entry,direction,frame)
   sheet.alpha_composite(tile,(S*frame,S*direction))
 sheet.save(root/"atlas"/(entry[0]+".png"),optimize=True)
 sprite(entry,0,0).save(root/"heroes"/(entry[0]+".png"),optimize=True)
# Terrain: 32px source texture, 3 deterministic variants for six terrain types.
T=32; terrains=["plains","grass","forest","mountain","water","bridge"]
terrain=Image.new("RGBA",(T*3,T*len(terrains)))
def ground(kind,v):
 rng=random.Random(926+v*19+terrains.index(kind)*173)
 base={"plains":"#809452","grass":"#6b874b","forest":"#526f42","mountain":"#8c8d72","water":"#3f7892","bridge":"#3f7892"}[kind]
 i=Image.new("RGBA",(T,T),base);d=ImageDraw.Draw(i)
 if kind in ("water","bridge"):
  for _ in range(17):
   x,y=rng.randrange(29),rng.randrange(32);d.line((x,y,x+rng.randint(2,6),y),fill=rng.choice(["#649cb0","#558da4","#376783","#88bbc0"]),width=1)
  if kind=="bridge":
   d.rectangle((0,10,31,22),fill="#684b38")
   for x in range(0,32,4):d.rectangle((x,11,x+2,21),fill="#bd9462");d.line((x,11,x+2,11),fill="#ead0a0")
   d.line((0,9,31,9),fill="#d3b37d",width=2);d.line((0,23,31,23),fill="#d3b37d",width=2)
 elif kind=="mountain":
  for x,y in [(3,18),(14,11),(23,22)]:
   d.polygon([(x-8,y+10),(x,y-9),(x+9,y+10)],fill="#595d59");d.polygon([(x-6,y+8),(x,y-7),(x+2,y+8)],fill="#c0bba0");d.polygon([(x,y-7),(x+7,y+8),(x+2,y+8)],fill="#777b70");d.polygon([(x-2,y-3),(x,y-7),(x+3,y-2),(x,y-1)],fill="#ded7b7")
 else:
  for _ in range(38):
   x,y=rng.randrange(32),rng.randrange(32);d.rectangle((x,y,x+rng.choice([0,1,2]),y+rng.choice([0,1])),fill=rng.choice(["#91a45d","#71854a","#9bac64"] if kind=="plains" else ["#81974d","#425b39","#78934c"]))
  if kind=="grass":
   for x,y in [(6,11),(20,8),(13,23),(27,25)]:
    d.line((x-3,y+3,x-2,y-2,x,y+1,x+1,y-5,x+2,y+2,x+5,y-1),fill="#acb964",width=1);d.line((x-3,y+4,x+4,y+4),fill="#4b613b",width=2)
  if kind=="forest":
   for x,y in [(9,9),(23,15),(11,24)]:
    d.rectangle((x-1,y+2,x+1,y+8),fill="#604b37")
    d.polygon([(x,y-8),(x-5,y-3),(x-3,y-3),(x-7,y+3),(x+7,y+3),(x+3,y-3),(x+5,y-3)],fill="#354e39")
    d.polygon([(x,y-7),(x-4,y-2),(x-2,y-2),(x-5,y+2),(x,y+1)],fill="#8da05b")
 return i
for y,k in enumerate(terrains):
 for x in range(3):terrain.alpha_composite(ground(k,x),(x*T,y*T))
terrain.save(root/"terrain.png",optimize=True)
# 7 original icon tiles, 32px each: wall, rubble, portal, trap, spring, grass, altar.
objects=Image.new("RGBA",(32*7,32))
for idx in range(7):
 i=Image.new("RGBA",(32,32));d=ImageDraw.Draw(i)
 if idx==0:
  d.rectangle((4,8,27,27),fill="#3b4240")
  for y in range(9,27,6):
   for x in range(5-(y//6%2)*4,27,8):
    a=max(x,5);b=min(x+6,26);d.rectangle((a,y,b,y+4),fill="#9d9f89");d.line((a,y,b,y),fill="#d3c8a6")
  for x in (4,13,22):d.rectangle((x,5,x+5,10),fill="#a9ac96",outline=INK)
 elif idx==1:
  for x,y in [(5,20),(13,17),(20,23),(11,26)]:d.polygon([(x,y),(x+4,y-4),(x+8,y+1),(x+5,y+5)],fill="#929581",outline="#4d5347")
 elif idx==2:
  d.ellipse((3,18,28,28),fill="#34484c",outline=INK);d.ellipse((7,20,24,26),fill="#91e0c0");d.arc((6,3,25,26),180,360,fill="#4c5550",width=6);d.arc((8,5,23,25),180,360,fill="#8ad8ba",width=2);d.rectangle((8,13,10,22),fill="#a7efcb");d.rectangle((21,13,23,22),fill="#a7efcb")
 elif idx==3:
  d.polygon([(3,21),(16,13),(28,21),(16,28)],fill="#765b46",outline="#493d37")
  for x,y in [(10,20),(16,18),(21,22),(15,25)]:d.polygon([(x-2,y+3),(x,y-6),(x+2,y+3)],fill="#dec9a1",outline="#654f43")
 elif idx==4:
  d.ellipse((3,19,28,29),fill="#6a786c",outline=INK);d.ellipse((6,20,25,26),fill="#53a9a1",outline="#b6d5be");d.rectangle((14,6,18,21),fill="#9db59d",outline="#556f64");d.rectangle((10,9,22,12),fill="#d8d9b5");d.line((14,12,9,22),fill="#d2f3d2",width=2);d.line((18,12,23,22),fill="#d2f3d2",width=2)
 elif idx==5:
  for x,y in [(9,20),(16,13),(22,21)]:d.polygon([(x-5,y+5),(x-3,y-4),(x-1,y),(x,y-8),(x+1,y),(x+4,y-4),(x+5,y+5)],fill="#6c944c",outline="#3f653c")
 else:
  d.polygon([(2,20),(16,11),(29,20),(16,30)],fill="#8f7950",outline="#665539");d.polygon([(6,19),(16,13),(25,19),(16,26)],fill="#d6b873");d.polygon([(16,5),(21,15),(16,20),(11,15)],fill="#ffe4a1",outline="#8e7143");d.line((16,7,16,17),fill="#fff7cc",width=2)
 objects.alpha_composite(i,(idx*32,0))
objects.save(root/"objects.png",optimize=True)
