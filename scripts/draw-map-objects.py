from PIL import Image,ImageDraw
from pathlib import Path
dest=Path(__file__).resolve().parents[1]/"public/art/objects"
dest.mkdir(parents=True,exist_ok=True)
def canvas():
 i=Image.new('RGBA',(48,48));return i,ImageDraw.Draw(i)
def save(i,n):i.save(dest/(n+'.png'))
i,d=canvas();d.ellipse((4,32,43,43),fill='#172326')
for y in range(9,35,8):
 for x in range(5-(y//8%2)*4,43,11):
  a=max(5,x);b=min(42,x+10)
  d.rectangle((a,y,b,y+7),fill='#343d47');d.rectangle((a+1,y+1,b-1,y+5),fill='#8d9690');d.line((a+1,y+1,b-1,y+1),fill='#c7c0a5')
for x in (5,18,32):d.rectangle((x,4,x+10,11),fill='#606d70',outline='#283942');d.line((x+1,5,x+9,5),fill='#c9c4ac')
save(i,'wall')
i,d=canvas();d.ellipse((8,30,40,40),fill='#29322d')
for x,y in [(9,27),(22,30),(31,24),(16,34),(35,34)]:d.rectangle((x,y,x+8,y+6),fill='#707b77',outline='#3a4647');d.line((x+1,y+1,x+6,y+1),fill='#acb1a0')
save(i,'rubble')
i,d=canvas();d.ellipse((4,30,43,44),fill='#142a34')
d.ellipse((5,23,42,42),fill='#3c4d58',outline='#86cdc4',width=2)
d.ellipse((10,26,37,39),fill='#166d7b',outline='#b8fff0',width=2)
d.arc((10,2,37,38),180,360,fill='#364351',width=8);d.arc((12,4,35,35),180,360,fill='#69e9dc',width=3)
d.line((14,20,14,32),fill='#69e9dc',width=3);d.line((33,20,33,32),fill='#69e9dc',width=3)
for x,y in ((21,11),(28,18),(19,24),(26,29)):d.rectangle((x,y,x+2,y+2),fill='#e6ffec')
save(i,'portal')
i,d=canvas();d.polygon([(5,25),(24,15),(43,25),(24,39)],fill='#5f3c32',outline='#2c272a')
for y,off in [(20,0),(26,4),(32,0)]:
 for x in (13+off,23+off,33+off):
  d.polygon([(x-3,y+4),(x,y-7),(x+3,y+4)],fill='#d6c2a6',outline='#4c3732')
d.line((8,35,24,42,40,35),fill='#b96a4a',width=2);save(i,'trap')
i,d=canvas();d.ellipse((3,24,44,43),fill='#394e52',outline='#28343b',width=2);d.ellipse((8,25,39,39),fill='#2aaba3',outline='#a3f6db',width=2)
d.rectangle((20,9,27,29),fill='#8a9b88',outline='#344f4d');d.rectangle((15,10,32,14),fill='#bad3bf',outline='#425957')
d.line((22,14,16,24,14,30),fill='#b6f9d9',width=2);d.line((25,14,32,24,34,30),fill='#a5f9db',width=2)
d.rectangle((22,3,25,9),fill='#d2ffd4');d.rectangle((19,5,28,7),fill='#d2ffd4');save(i,'spring')
i,d=canvas()
for x,y in [(7,28),(17,18),(28,29),(35,17),(15,37),(33,37),(24,11)]:
 d.polygon([(x-7,y+5),(x-6,y-5),(x-2,y),(x,y-14),(x+2,y),(x+7,y-6),(x+6,y+5)],fill='#315b39',outline='#1d412e');d.line((x,y-10,x,y+3),fill='#92b75b',width=2)
save(i,'grass')
