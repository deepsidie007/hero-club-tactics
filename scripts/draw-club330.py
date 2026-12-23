"""Original pixel lobby illustration, club crests and equipment icons."""
from PIL import Image,ImageDraw
from pathlib import Path
import random
root=Path(__file__).resolve().parents[1]/"public/art/v330";root.mkdir(exist_ok=True,parents=True)
rng=random.Random(330);W,H=400,180
im=Image.new("RGBA",(W,H),"#242e2b");d=ImageDraw.Draw(im)
# stone chamber, floor perspective and layered walls
d.rectangle((0,0,399,115),fill="#303c36")
for y in range(0,116,13):
 for x in range(-20 if y//13%2 else 0,400,37):
  c=rng.choice(["#37413a","#3d4740","#414a41","#384238"])
  d.rectangle((x+1,y+1,x+35,y+11),fill=c);d.line((x+1,y+1,x+35,y+1),fill="#4b564a")
d.polygon([(0,106),(399,106),(399,179),(0,179)],fill="#584d38")
for y in [109,119,132,148,169]:
 d.line((0,y,399,y),fill="#393b31",width=2)
 for x in range(0,400,44):d.line((x+(y%9),y,x+(y%9)-7,y+12),fill="#464334")
for x in [22,115,285,378]:
 d.rectangle((x-8,9,x+8,114),fill="#26332c")
 d.rectangle((x-5,12,x+4,109),fill="#68705b");d.line((x-4,13,x-4,105),fill="#a19c70",width=2)
 d.rectangle((x-11,5,x+11,15),fill="#41483a");d.rectangle((x-11,103,x+11,115),fill="#464a3b")
 d.line((x-10,104,x+10,104),fill="#b3aa7a")
# arched rear window with distant mountains
d.polygon([(151,108),(151,43),(161,28),(177,15),(223,15),(239,28),(249,43),(249,108)],fill="#1b2525")
d.polygon([(158,102),(158,46),(168,32),(180,23),(220,23),(232,32),(242,46),(242,102)],fill="#526e67")
d.rectangle((159,67,241,102),fill="#66826d")
d.polygon([(159,87),(178,58),(190,76),(208,47),(241,83),(241,102),(159,102)],fill="#344c42")
d.polygon([(173,80),(178,58),(184,69),(181,70),(178,67)],fill="#b0b09a")
d.polygon([(199,64),(208,47),(218,63),(210,61),(208,56),(205,63)],fill="#b9bba2")
d.rectangle((197,24,202,103),fill="#343e37");d.rectangle((156,60,243,64),fill="#343e37")
d.rectangle((147,104,253,110),fill="#777c62")
# heraldic banners.
for x,cloth,trim in [(68,"#324f68","#78aeb8"),(332,"#6f3f43","#c18b7a")]:
 d.rectangle((x-21,20,x+21,23),fill="#bfa474");d.polygon([(x-17,25),(x+17,25),(x+17,90),(x,101),(x-17,90)],fill="#242a29")
 d.polygon([(x-15,25),(x+15,25),(x+15,88),(x,97),(x-15,88)],fill=cloth)
 d.line((x-13,25,x-13,87,x,94,x+13,87,x+13,25),fill=trim,width=2)
 d.polygon([(x,38),(x+9,48),(x,68),(x-9,48)],fill="#e9ce88");d.line((x,43,x,61),fill=cloth,width=2)
# braziers / torches
for x in [125,275]:
 d.rectangle((x-2,67,x+2,94),fill="#514936");d.polygon([(x-8,66),(x+8,66),(x+5,75),(x-5,75)],fill="#292f29")
 d.polygon([(x-6,65),(x-8,57),(x-3,60),(x,44),(x+4,55),(x+7,51),(x+7,64)],fill="#c77b3f")
 d.polygon([(x-3,64),(x-3,56),(x,51),(x+4,63)],fill="#fae1a0")
# central guild table with map and scattered coins
d.ellipse((133,137,268,173),fill="#343b30");d.polygon([(143,128),(255,128),(268,145),(132,145)],fill="#ae8b56");d.rectangle((132,145,268,151),fill="#634a32")
for x in [144,252]:d.rectangle((x-3,149,x+3,167),fill="#71543a")
d.polygon([(167,131),(228,131),(236,142),(160,142)],fill="#d5c18b");d.line((181,134,190,138,204,134,221,138),fill="#6c9276",width=2)
for x,y in [(153,136),(243,137),(246,135)]:d.rectangle((x,y,x+3,y+2),fill="#e6c574")
# source character images are user-provided sprites, exact portrait cells.
for key,x,y in [("iron",28,116),("wind",89,121),("star",269,115),("rage",325,123)]:
 hero=Image.open(root.parent/"v327"/"heroes"/(key+".png")).convert("RGBA")
 d.ellipse((x+6,y+31,x+34,y+38),fill="#303a30");im.alpha_composite(hero,(x,y))
im.convert("RGB").save(root/"club-hall.png",optimize=True)
# crest and equipment icons, transparent PNGs on 32x32 grid
for side,c,light in [("a","#365b75","#8ecad9"),("b","#814f4a","#e9a48e"),("neutral","#637451","#c6d294")]:
 i=Image.new("RGBA",(48,48));a=ImageDraw.Draw(i)
 a.polygon([(24,1),(43,9),(43,29),(24,46),(5,29),(5,9)],fill="#242b28")
 a.polygon([(24,4),(40,11),(40,28),(24,42),(8,28),(8,11)],fill="#d4b16b")
 a.polygon([(24,7),(37,12),(37,27),(24,39),(11,27),(11,12)],fill=c)
 a.polygon([(24,12),(33,20),(24,33),(15,20)],fill=light);a.line((24,14,24,29),fill="#fff0bf",width=2)
 i.save(root/("crest-"+side+".png"),optimize=True)
for kind in ["weapon","helmet","armor","boots","ring","charm","trophy","coin","book","market","flag","forge"]:
 i=Image.new("RGBA",(32,32));a=ImageDraw.Draw(i);ink="#212a29";metal="#cfceb0";dark="#79817c";gold="#d6b371";hi="#fff0c2"
 if kind=="weapon":
  a.polygon([(4,24),(8,28),(13,23),(16,27),(19,24),(15,20),(29,5),(29,2),(24,2),(9,17),(5,14),(2,17),(7,22)],fill=ink);a.polygon([(12,19),(26,4),(27,4),(27,7),(15,22)],fill=metal);a.line((15,18,26,5),fill=hi);a.line((6,16,16,26),fill=gold,width=3);a.line((5,25,10,20),fill="#99704a",width=3)
 elif kind=="helmet":
  a.polygon([(4,13),(8,5),(16,2),(24,5),(28,13),(28,26),(19,28),(16,23),(13,28),(4,26)],fill=ink);a.polygon([(6,13),(10,7),(16,4),(23,7),(26,14),(26,24),(20,25),(16,20),(12,25),(6,24)],fill=dark);a.rectangle((7,13,25,18),fill=ink);a.line((10,8,15,5,21,7),fill=metal,width=2);a.line((16,6,16,13),fill=gold,width=2)
 elif kind=="armor":
  a.polygon([(5,4),(11,2),(16,6),(21,2),(27,4),(30,13),(24,16),(23,29),(9,29),(8,16),(2,13)],fill=ink);a.polygon([(7,6),(11,5),(16,9),(21,5),(25,6),(27,12),(22,14),(21,27),(11,27),(10,14),(5,12)],fill=dark);a.line((8,7,16,12,24,7),fill=metal,width=2);a.rectangle((12,18,20,21),fill=gold);a.rectangle((15,13,17,19),fill=metal)
 elif kind=="boots":
  for x,y in [(4,2),(16,5)]:
   a.polygon([(x,y),(x+10,y),(x+10,y+15),(x+15,y+18),(x+15,y+23),(x-1,y+23),(x-2,y+16)],fill=ink);a.rectangle((x+1,y+2,x+8,y+15),fill="#a07a50");a.rectangle((x+1,y+14,x+12,y+20),fill=dark);a.line((x+2,y+4,x+7,y+4),fill=gold,width=2)
 elif kind in ("ring","charm"):
  a.ellipse((5,10,26,29),fill=ink);a.ellipse((7,12,24,27),fill=gold);a.ellipse((11,16,20,24),fill=(0,0,0,0));a.polygon([(16,2),(24,9),(16,17),(8,9)],fill=ink);a.polygon([(16,4),(22,9),(16,14),(10,9)],fill="#85c6bb" if kind=="ring" else "#d5a6d9");a.line((16,4,11,9,16,9),fill=hi,width=2)
 elif kind=="trophy":
  a.polygon([(5,3),(27,3),(25,15),(20,20),(18,20),(18,26),(24,26),(24,30),(8,30),(8,26),(14,26),(14,20),(12,20),(7,15)],fill=ink);a.polygon([(7,5),(25,5),(23,14),(18,18),(17,27),(23,27),(23,28),(9,28),(9,27),(15,27),(14,18),(9,14)],fill=gold);a.line((9,6,11,13,15,16),fill=hi,width=2);a.line((5,7,2,7,2,15,8,17),fill=gold,width=2);a.line((27,7,30,7,30,15,24,17),fill=gold,width=2)
 elif kind=="coin":
  a.ellipse((2,2,29,29),fill=ink);a.ellipse((4,4,27,27),fill="#947043");a.ellipse((6,5,25,24),fill=gold);a.polygon([(16,8),(21,14),(16,21),(11,14)],fill=hi)
 elif kind=="book":
  a.rectangle((2,5,29,28),fill=ink);a.polygon([(4,7),(14,5),(16,8),(18,5),(27,7),(27,24),(18,22),(16,25),(14,22),(4,24)],fill="#c8b78a");a.line((16,8,16,24),fill="#76684c",width=2);a.line((6,10,13,9,13,18,6,20),fill="#8c956e",width=2);a.line((19,10,25,11,25,13,19,12),fill="#82775b")
 elif kind=="market":
  a.polygon([(3,6),(27,6),(30,12),(28,16),(28,27),(4,27),(4,16),(1,12)],fill=ink);a.rectangle((6,14,25,25),fill="#9a7951");a.rectangle((4,8,27,13),fill="#9c5f4d");a.rectangle((9,8,13,13),fill=hi);a.rectangle((19,8,23,13),fill=hi);a.rectangle((12,18,20,25),fill=dark)
 elif kind=="flag":
  a.rectangle((6,2,9,30),fill=metal);a.polygon([(10,4),(29,4),(25,11),(29,18),(10,18)],fill=ink);a.polygon([(10,6),(26,6),(22,11),(26,16),(10,16)],fill="#9db56f");a.rectangle((16,8,18,14),fill=gold)
 elif kind=="forge":
  a.polygon([(2,10),(30,10),(24,16),(22,19),(23,26),(27,28),(27,30),(5,30),(5,28),(9,26),(10,19),(7,16)],fill=ink);a.polygon([(4,12),(27,12),(22,17),(20,19),(21,27),(25,28),(7,28),(11,26),(12,19),(9,16)],fill=dark);a.line((5,12,27,12),fill=metal,width=2);a.rectangle((13,2,25,6),fill=gold);a.line((15,6,9,10),fill="#a57c4e",width=3)
 i.save(root/(kind+".png"),optimize=True)
