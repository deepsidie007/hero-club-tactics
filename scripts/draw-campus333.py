"""Original 24-level facility sprites for the club campus, deterministic pixel art."""
from PIL import Image,ImageDraw
from pathlib import Path
import random
W,H=160,112
atlas=Image.new("RGB",(4*W,6*H))
palettes=[
 ("#7f9a9d","#375869","#b2ac86","#d2bc79"),
 ("#af8155","#684d37","#b1a18a","#cfaa68"),
 ("#a96c4b","#733e32","#8b8980","#f0b569"),
 ("#9b8cae","#584c79","#a2a7a9","#beb0e2"),
 ("#84a99a","#47756c","#c3c3a5","#e1efe0"),
 ("#cfb675","#8c693d","#c7ba99","#f7d889")]
for kind,(roof,shadow,wall,trim) in enumerate(palettes):
 for lv in range(1,5):
  rng=random.Random(kind*10+lv+333)
  im=Image.new("RGB",(W,H),"#3f5739");d=ImageDraw.Draw(im)
  def rect(x,y,w,h,c):d.rectangle((x,y,x+w-1,y+h-1),fill=c)
  def poly(p,c):d.polygon(p,fill=c)
  for j in range(330):
   x,y=rng.randrange(W),rng.randrange(H)
   rect(x,y,rng.choice([1,2,3]),1,rng.choice(["#4a6240","#516b45","#394f35","#63764a"]))
  # paved path and elevated foundation
  poly([(0,91),(45,77),(160,84),(160,104),(68,110),(0,103)],"#887a56")
  poly([(80,110),(100,88),(115,91),(104,111)],"#ae9d70")
  for x in range(4,160,11):rect(x,95+(x%8),6,1,"#6d674b")
  poly([(12,76),(38,60),(125,62),(149,80),(123,100),(37,95)],"#253b2d")
  poly([(12,72),(38,58),(125,60),(149,77),(123,95),(37,90)],"#aca184")
  poly([(12,72),(37,90),(123,95),(149,77),(149,82),(123,101),(37,96),(12,78)],"#6d6d58")
  # foliage, trees
  for x,y in [(10,58),(142,54),(19,27),(140,26)]:
   rect(x+5,y+9,3,12,"#574b34")
   poly([(x,y+12),(x+6,y-4),(x+13,y+12)],"#294b38")
   poly([(x+2,y+7),(x+6,y-4),(x+10,y+7)],"#688052")
  def building(x,y,w,h,style=0):
   # front, right side, roof with ridge
   rect(x,y,w,h,"#353c35");rect(x+2,y+2,w-3,h-3,wall)
   poly([(x+w,y),(x+w+13,y-8),(x+w+13,y+h-9),(x+w,y+h)],"#6b7164")
   for yy in range(y+5,y+h-5,7):
    for xx in range(x+4+(yy%5),x+w-4,13):rect(xx,yy,7,1,"#82877a")
   poly([(x-4,y),(x+w+4,y),(x+w+17,y-9),(x+w//2+7,y-25),(x+w//2,y-23)],"#25362f")
   poly([(x-3,y-2),(x+w+3,y-2),(x+w//2,y-23)],roof)
   poly([(x+w+3,y-2),(x+w+15,y-10),(x+w//2+7,y-25),(x+w//2,y-23)],shadow)
   for a in range(4,18,4):
    l=x+int((w/2)*a/23);r=x+w-int((w/2)*a/23)
    d.line((l,y-2-a,r,y-2-a),fill=shadow)
   d.line((x-4,y,x+w+3,y),fill=trim,width=2)
   for xx in [x+7,x+w-15]:
    if xx+7<x+w:
     rect(xx,y+8,8,11,"#354b49");rect(xx+1,y+9,6,2,trim);rect(xx+4,y+10,1,8,trim)
   cx=x+w//2;rect(cx-6,y+h-17,12,17,"#384139");rect(cx-4,y+h-14,8,14,"#785d42");rect(cx+2,y+h-6,2,2,trim)
  if kind==1:
   # training yard with sand enclosure, target/dummies and increasingly large pavilion.
   poly([(20,66),(42,53),(115,55),(141,72),(122,89),(40,85)],"#b79b64")
   for x in range(28,128,13):rect(x,75,1,9,"#d8c58d")
   building(47-lv*3,33-lv*2,34+lv*7,23+lv*2)
   for x,y in [(38,63),(106,66),(75,75)]:
    rect(x+5,y,2,13,"#5e4632");rect(x,y+2,12,7,"#92633b");rect(x+4,y+4,5,3,"#e5b87c")
   for x in (23,131):
    rect(x,61,2,20,"#624d37");rect(x-2,61,6,3,trim)
  else:
   if lv>=3:building(25,45,28,27)
   building(45-lv*3,47-lv*5,50+lv*7,33+lv*5)
   if lv>=2:building(112,56,20,22)
   if kind==2:
    rect(106,21,10,30,"#544c47");rect(104,19,14,4,"#b48665")
    for i in range(lv+1):rect(108+i*3,12-i*3,5,3,"#a9b0a5")
    rect(28,76,13,5,"#4f5551");rect(33,81,4,6,"#373e3a")
   if kind==3:
    building(72,33-lv*3,23,27+lv*3)
    rect(81,30-lv*3,5,8,trim)
   if kind==4:
    rect(71,45-lv*2,18,16,"#395c51");rect(78,47-lv*2,4,12,"#e4f2dd");rect(74,51-lv*2,12,4,"#e4f2dd")
   if kind==5:
    rect(74,42-lv*2,13,8,trim);rect(79,50-lv*2,3,7,trim);rect(74,57-lv*2,13,2,trim)
   if kind==0:
    rect(76,39-lv*3,9,11,trim);rect(79,42-lv*3,3,5,shadow)
  if lv>=2:
   for x in (21,136):
    rect(x,70,2,16,"#65543a");rect(x-2,67,6,6,trim)
  if lv>=4:
   for x in (33,122):
    rect(x,30,2,33,"#5f5037");poly([(x+2,30),(x+16,34),(x+2,40)],roof);rect(x+3,34,5,2,trim)
  atlas.paste(im,((lv-1)*W,kind*H))
dest=Path(__file__).resolve().parents[1]/"public/art/v333/facilities.png";dest.parent.mkdir(parents=True,exist_ok=True);atlas.save(dest,optimize=True)
