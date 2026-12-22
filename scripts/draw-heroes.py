"""Reproducible original 48px pixel sprites for the Hero Club Tactics roster."""
from PIL import Image, ImageDraw
from pathlib import Path

OUT=Path(__file__).resolve().parents[1]/"public/art/heroes"
OUT.mkdir(parents=True, exist_ok=True)
INK="#12182a"; SHADOW="#202337"; SKIN="#ebad79"; LIGHT="#ffddb0"; GOLD="#f9cc64"
palettes=[
 ("iron","#223d66","#436d9b","#a9d1ee","#dfb55b"),
 ("bone","#34274e","#684f88","#c3a1e1","#f0e3c4"),
 ("wind","#193d38","#487c50","#9dce72","#d4c787"),
 ("star","#30265d","#6550bd","#bca5ff","#ffce63"),
 ("fang","#4a3b37","#846b4d","#d4bc90","#ffe59d"),
 ("rage","#591f29","#a34243","#f07059","#fbc56e"),
 ("leaf","#294638","#557f47","#b2d77b","#f4b5ac"),
 ("tide","#15536b","#279b9e","#87ddd8","#f4e7b8")
]

def draw_hero(i, name, dark, mid, hi, trim):
    im=Image.new("RGBA",(48,48))
    d=ImageDraw.Draw(im)
    def rect(x,y,w,h,c): d.rectangle((x,y,x+w-1,y+h-1),fill=c)
    def poly(p,c): d.polygon(p,fill=c)
    def line(p,c,w=1):d.line(p,fill=c,width=w)
    def outlined(p,c): poly(p,INK); d.line(p+[p[0]],fill=INK,width=2); poly(p,c); d.line(p+[p[0]],fill=INK,width=1)
    # Cape, boots, torso and arms, all at integer pixel positions.
    outlined([(16,19),(31,19),(35,38),(30,40),(25,36),(21,40),(13,38)],dark)
    outlined([(18,31),(24,31),(24,41),(16,41),(15,38),(18,36)],SHADOW)
    outlined([(25,31),(31,31),(32,38),(35,39),(35,42),(25,42)],SHADOW)
    rect(17,39,6,2,mid);rect(26,39,6,2,mid)
    outlined([(18,20),(29,20),(32,23),(30,33),(17,33),(15,24)],mid)
    poly([(18,22),(23,23),(23,30),(17,29)],hi); poly([(25,21),(31,23),(30,30),(25,30)],dark)
    rect(18,31,12,3,INK);rect(22,31,4,2,trim)
    outlined([(15,22),(19,23),(19,28),(15,31),(12,29),(12,25)],dark)
    outlined([(30,22),(34,23),(36,29),(33,32),(29,28)],dark)
    rect(13,27,4,3,SKIN);rect(31,27,4,3,SKIN)
    # Hair/face.
    outlined([(16,8),(20,5),(28,5),(33,10),(33,17),(30,21),(18,21),(15,17)],dark)
    rect(18,10,12,8,SKIN); rect(19,10,9,5,LIGHT)
    rect(18,15,3,1,"#ce805e");rect(28,15,2,1,"#ce805e")
    rect(20,13,2,2,INK);rect(27,13,2,2,INK);rect(20,13,1,1,"#fff4d2");rect(27,13,1,1,"#fff4d2")
    rect(22,18,5,2,SKIN);rect(23,17,3,1,"#aa5e57")
    # Dedicated headgear, emblem, weapon.
    if i==0:
        outlined([(14,10),(15,5),(20,2),(24,1),(29,3),(34,6),(35,10),(35,13),(31,17),(17,17),(13,13)],mid)
        poly([(16,8),(20,4),(25,3),(25,7),(17,10)],hi)
        rect(23,3,3,7,trim);rect(16,11,17,4,INK);rect(18,12,5,1,"#b8f5f7");rect(26,12,5,1,"#b8f5f7");rect(21,15,6,4,hi)
        outlined([(6,20),(13,17),(20,20),(20,31),(13,36),(6,31)],mid)
        poly([(8,22),(13,19),(18,22),(18,30),(13,33),(8,30)],hi)
        rect(11,21,4,10,dark);rect(9,24,8,3,trim)
        line([(34,33),(41,10)],INK,5);line([(34,32),(40,11)],hi,3);line([(37,22),(43,23)],trim,2)
    elif i==1:
        outlined([(13,12),(18,5),(23,2),(28,4),(34,10),(35,18),(31,21),(15,21)],dark)
        poly([(15,11),(20,6),(23,4),(22,9),(16,15)],hi)
        rect(18,10,12,8,"#e7dec7");rect(19,12,4,3,INK);rect(26,12,3,3,INK);rect(23,15,2,2,INK)
        for x in [21,24,27]:rect(x,18,1,2,dark)
        line([(36,40),(36,6)],INK,4);line([(36,39),(36,7)],trim,2)
        outlined([(32,3),(40,3),(43,7),(41,13),(32,13),(29,7)],hi);rect(33,5,7,5,"#fbf7d5");rect(33,8,2,2,dark);rect(38,8,2,2,dark)
        rect(19,22,10,2,trim);rect(24,25,2,3,hi)
    elif i==2:
        outlined([(13,11),(16,5),(25,3),(32,7),(34,13),(30,10),(19,10),(15,16)],mid)
        poly([(16,9),(23,5),(30,8),(25,9)],hi);rect(19,9,12,2,trim)
        poly([(12,7),(8,2),(9,9),(14,12)],trim);rect(14,20,6,3,hi)
        # Recurve bow and arrow.
        line([(35,11),(41,15),(44,22),(42,30),(35,36)],INK,4);line([(35,11),(41,15),(44,22),(42,30),(35,36)],trim,2)
        line([(35,11),(35,36)],"#f5edc8");line([(32,23),(45,21)],INK,3);line([(32,23),(44,21)],hi);poly([(45,18),(48,21),(45,24)],"#d7e6d8")
        line([(15,22),(29,31)],trim,2)
    elif i==3:
        outlined([(13,12),(14,7),(21,7),(23,1),(28,6),(33,7),(35,13),(30,13),(18,13)],mid)
        poly([(16,11),(21,8),(24,4),(26,8),(31,11)],hi)
        rect(23,8,3,3,trim);rect(20,21,8,2,trim);rect(25,26,4,4,hi)
        line([(36,40),(38,13)],INK,4);line([(36,39),(38,15)],trim,2)
        outlined([(38,2),(44,6),(45,11),(40,16),(34,14),(31,8)],dark)
        poly([(38,4),(43,7),(42,11),(39,14),(35,11),(34,7)],hi);rect(36,7,3,3,"#fff5c9");rect(40,9,2,2,trim)
        rect(11,17,2,2,trim)
    elif i==4:
        outlined([(14,11),(8,5),(12,3),(18,7),(22,5),(28,5),(34,7),(39,3),(41,6),(35,13),(31,17),(16,17)],mid)
        poly([(10,5),(15,8),(16,11),(13,10)],hi);poly([(39,5),(35,8),(34,11),(38,9)],hi)
        rect(18,10,13,5,dark);rect(20,11,3,2,trim);rect(27,11,3,2,trim)
        for x,y in [(16,23),(28,22),(17,28),(29,28)]:rect(x,y,3,3,hi)
        # Mining gauntlets.
        for x in [5,34]:
            outlined([(x,24),(x+8,24),(x+10,29),(x+7,34),(x+1,34),(x-1,29)],mid)
            rect(x+1,25,7,3,hi)
            for y in [26,29,32]:line([(x+8,y),(x+12,y-2)],INK,3);line([(x+8,y),(x+12,y-2)],trim,1)
    elif i==5:
        outlined([(13,12),(15,5),(20,7),(24,1),(27,7),(34,5),(35,12),(31,11),(18,11)],mid)
        poly([(17,9),(23,4),(24,8),(30,7),(33,10)],hi)
        rect(19,12,11,1,mid);rect(19,18,11,3,dark);rect(21,19,7,1,trim)
        poly([(17,21),(24,27),(29,21),(29,25),(24,30),(18,25)],dark);rect(24,29,2,2,trim)
        line([(34,41),(38,11)],INK,4);line([(34,40),(38,12)],trim,2)
        outlined([(34,6),(41,4),(46,9),(45,17),(39,20),(34,15),(37,12)],hi)
        poly([(41,6),(44,10),(43,15),(40,17),(38,14),(40,11)],"#f6ae85")
    elif i==6:
        outlined([(14,14),(14,6),(19,5),(21,2),(25,6),(29,3),(34,7),(35,15),(31,19),(30,11),(18,10),(17,20),(13,18)],mid)
        for x,y in [(12,7),(17,4),(23,2),(29,4),(33,8)]:rect(x,y,4,3,hi);rect(x+1,y+1,1,1,trim)
        rect(18,9,13,2,trim);rect(18,23,12,2,hi);rect(21,26,4,5,trim)
        line([(36,39),(38,9)],INK,4);line([(36,38),(38,10)],hi,2)
        outlined([(38,4),(33,9),(36,15),(39,18),(42,12),(44,6)],mid)
        rect(38,6,3,7,hi);rect(35,10,3,3,trim);rect(40,10,3,3,trim)
        line([(13,24),(7,20),(5,16)],hi,2);rect(6,17,3,2,trim)
    else:
        outlined([(13,13),(14,7),(20,5),(22,2),(27,2),(30,6),(34,7),(35,13),(31,20),(30,11),(18,11),(17,20),(13,17)],mid)
        poly([(15,10),(20,7),(24,3),(29,7),(34,10),(29,10),(24,8),(20,11)],hi)
        rect(23,5,3,3,trim)
        line([(35,41),(38,10)],INK,4);line([(35,40),(38,11)],trim,2)
        line([(33,3),(33,12),(38,15),(43,12),(43,3)],INK,3);line([(33,3),(33,12),(38,15),(43,12),(43,3)],hi,2)
        line([(38,1),(38,16)],hi,2);rect(37,6,3,3,"#e8fff7")
        rect(19,22,10,2,hi);rect(23,25,3,4,trim)
    im.save(OUT/f"{name}.png")

for i,p in enumerate(palettes):draw_hero(i,*p)
# New original variants with role-specific silhouettes and equipment.
draw_hero(2,"flame","#652c24","#b64a24","#ff9750","#ffe088")
draw_hero(0,"stone","#43474c","#737c80","#c0c3b5","#c9a16e")
draw_hero(3,"frost","#253f65","#4d80ab","#b5e9ff","#e6fcff")
draw_hero(6,"dawn","#7d5430","#bd9144","#f9df9a","#fff8d2")
im=Image.new("RGBA",(48,48));d=ImageDraw.Draw(im)
d.polygon([(4,27),(8,21),(15,21),(19,17),(28,19),(33,19),(36,13),(40,9),(45,11),(43,20),(47,23),(44,28),(38,28),(34,33),(34,39),(29,39),(29,32),(18,34),(16,40),(11,40),(11,33),(6,31)],fill="#12182a")
d.polygon([(8,26),(17,22),(25,21),(33,22),(37,15),(41,12),(42,19),(45,23),(43,26),(36,26),(32,31),(32,37),(30,37),(30,30),(18,31),(14,38),(12,38),(13,30),(8,28)],fill="#b8b8ae")
d.line([(10,25),(20,23),(29,24),(36,22)],fill="#f4e8c7",width=3)
for x in [17,21,25,29]:d.line([(x,25),(x-1,29)],fill="#303847",width=2)
d.rectangle((40,19,42,21),fill="#75ffdf");d.line([(7,26),(3,17),(7,17),(11,23)],fill="#d8d6bb",width=2)
im.save(OUT/"wolf.png")

# Candidate batch original pixel silhouettes
draw_hero(0,"mirror","#29486c","#789db5","#d7f4ff","#d4c2f7")
draw_hero(5,"night","#2b2341","#634680","#b394df","#81dbd1")
draw_hero(3,"flame","#662d24","#b64a24","#ff9750","#ffe088")
draw_hero(2,"mechanic","#473d32","#997340","#e4b96f","#8bd1c2")
