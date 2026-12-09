from helpers import *
SH='/home/user/build/show/'
W,H=1080,1350
def crop(name,y0,y1):
    im=Image.open(SH+name+'.png').convert('RGBA'); return im.crop((0,int(y0*2),780,int(y1*2)))
def phone_img(im,w):
    tmp='/tmp/_ph.png'; im.save(tmp); return phone(tmp,w)
def floatcard(im,w,angle=-2.5,radius=40):
    h=int(im.height*w/im.width); im=im.resize((w,h),Image.LANCZOS)
    m=Image.new('L',(w,h),0); ImageDraw.Draw(m).rounded_rectangle((0,0,w-1,h-1),radius=radius,fill=255)
    c=Image.new('RGBA',(w+24,h+24),(0,0,0,0)); ImageDraw.Draw(c).rounded_rectangle((0,0,w+23,h+23),radius=radius+12,fill=WHITE); c.paste(im,(12,12),m)
    sh=Image.new('RGBA',(c.width+140,c.height+140),(0,0,0,0)); ImageDraw.Draw(sh).rounded_rectangle((70,95,70+c.width,95+c.height),radius=radius,fill=(11,29,48,120))
    sh=sh.filter(ImageFilter.GaussianBlur(30)); sh.alpha_composite(c,(70,70)); return sh.rotate(angle,expand=True,resample=Image.BICUBIC)
def wrap(d,s,font,maxw):
    out=[];line=''
    for w in s.split():
        t=(line+' '+w).strip()
        if d.textlength(t,font=font)<=maxw: line=t
        else: out.append(line); line=w
    out.append(line); return out
def head(img,n,kicker,l1,l2,sub,dark=True,accent=LIME,subcol=None,top=80,kcol=None,kink=None):
    d=ImageDraw.Draw(img); ink=WHITE if dark else NAVY
    kf=f(DISP,36); kw=d.textlength(kicker,font=kf)+48
    d.rounded_rectangle((70,top,70+kw,top+58),radius=29,fill=kcol or accent); text(d,(70+kw/2,top+30),kicker,kf,kink or (LIMEINK if (kcol or accent)==LIME else WHITE),'mm')
    text(d,(W-70,top+30),f'{n}/8',f(DISP,40),ink,'rm')
    text(d,(66,top+90),l1,f(DISP,128),ink); text(d,(66,top+210),l2,f(DISP,128),accent)
    y=top+360
    for line in wrap(d,sub,f(B6,38),W-140): text(d,(70,y),line,f(B6,38),subcol or ((201,216,232) if dark else (56,72,90))); y+=50
    return y
def footer(img,dark=True):
    d=ImageDraw.Draw(img)
def save(img,n): img.convert('RGB').save(SH+f'out/{n}.jpg',quality=92)

# 1 Cover
img=Image.new('RGBA',(W,H),NAVY+(255,))
img.alpha_composite(cover(Image.open(IMG+'team.jpg').convert('RGBA'),W,900,.46,.85),(0,0))
img.alpha_composite(grad(W,H,[(0,(11,29,48,60)),(.3,(11,29,48,0)),(.58,(11,29,48,120)),(.72,(11,29,48,255)),(1,(11,29,48,255))]))
d=ImageDraw.Draw(img)
d.rounded_rectangle((70,80,420,140),radius=30,fill=LIME); text(d,(245,111),'KREISLIGA A NAHE',f(DISP,40),LIMEINK,'mm'); text(d,(W-70,110),'1/8',f(DISP,40),WHITE,'rm')
text(d,(62,780),'UNSERE LIGA.',f(DISP,150),WHITE,shadow=(5,7,(0,0,0,130)))
text(d,(62,935),'DEIN TIPP.',f(DISP,150),LIME,shadow=(5,7,(0,0,0,130)))
text(d,(68,1110),'Das Tippspiel für Sotzweiler-Bergweiler.',f(B8,40),WHITE)
text(d,(68,1160),'7 Gründe, warum du dabei sein musst.',f(B6,38),(201,216,232))
band(img,1268,78,'WISCHEN  >>>   WISCHEN  >>>',fill=LIME,ink=LIMEINK,angle=-2)
save(img,'01-titel')

# 2 Tippen
img=Image.new('RGBA',(W,H)); img.alpha_composite(grad(W,H,[(0,(21,87,192,255)),(1,(24,178,204,255))]))
y=head(img,2,'TIPPEN','TIPPEN IN','3 SEKUNDEN','Schnelltipp antippen, fertig. Countdown bis Tippschluss, alles speichert automatisch.')
d=ImageDraw.Draw(img); x=70
for lab,pt,col,ink in [('EXAKT',4,LIME,LIMEINK),('DIFFERENZ',3,(211,241,246),(10,95,110)),('TENDENZ',2,WHITE,NAVY)]:
    fn=f(DISP,40); tw=d.textlength(f'{lab}  {pt}',font=fn)+50
    d.rounded_rectangle((x,y+10,x+tw,y+72),radius=31,fill=col); text(d,(x+25,y+42),f'{lab}  {pt}',fn,ink,'lm'); x+=tw+16
p=phone_img(crop('tippen',0,900),500); img.alpha_composite(p,(W//2-p.width//2,y+70))
save(img,'02-tippen')

# 3 Formcheck & Sprüche
img=Image.new('RGBA',(W,H),NAVY+(255,))
img.alpha_composite(cover(Image.open(IMG+'smoke.jpg').convert('RGBA'),W,H,.5,.5).point(lambda v:v) ,(0,0))
img.alpha_composite(Image.new('RGBA',(W,H),(11,29,48,205)))
y=head(img,3,'FORMCHECK','FORMCHECK','& SPRÜCHE','Letzte 5 Spiele, Tabellenplatz, direktes Duell. Und zu jedem Tipp ein Spruch, der sitzt.')
c=floatcard(crop('tippen',712,1188),860,angle=-2)
img.alpha_composite(c,(W//2-c.width//2,y-20))
save(img,'03-formcheck')

# 4 Rangliste
img=Image.new('RGBA',(W,H)); img.alpha_composite(grad(W,H,[(0,(123,77,255,255)),(1,(66,32,170,255))]))
y=head(img,4,'RANGLISTE','WER WIRD','TIPP-KÖNIG?','Live-Rangliste mit Podest, Auf- und Absteigern. Jeder Punkt zählt, jede Woche.')
p=phone_img(crop('rang',0,900),500); img.alpha_composite(p,(W//2-p.width//2,y-10))
save(img,'04-rangliste')

# 5 Profil
img=Image.new('RGBA',(W,H),BG+(255,))
img.alpha_composite(cover(Image.open(IMG+'turf.jpg').convert('RGBA'),W,700,.5,.4),(0,0))
img.alpha_composite(grad(W,700,[(0,(11,29,48,200)),(.7,(11,29,48,170)),(1,(238,243,248,255))]),(0,0))
y=head(img,5,'PROFIL','DEIN','SPIELERPROFIL','Trefferquote, Tippverlauf, Lieblingstipps und dein ganz eigener Tipp-Typ.',subcol=WHITE)
p=phone_img(crop('profil',0,900),500); img.alpha_composite(p,(W//2-p.width//2,y-10))
save(img,'05-profil')

# 6 Bericht
img=Image.new('RGBA',(W,H),NAVY+(255,))
img.alpha_composite(cover(Image.open(IMG+'redsmoke.jpg').convert('RGBA'),W,H,.6,.4),(0,0))
img.alpha_composite(Image.new('RGBA',(W,H),(11,29,48,170)))
y=head(img,6,'BERICHT','SPIELTAGS-','BERICHT','Tippkönig des Spieltags, die größte Überraschung und wer am weitesten daneben lag. Stoff für die Kabine.',kcol=(229,56,59))
p=phone_img(crop('bericht',0,900),500); img.alpha_composite(p,(W//2-p.width//2,y-10))
save(img,'06-bericht')

# 7 Sammelkarten
img=Image.new('RGBA',(W,H),LIME+(255,))
y=head(img,7,'SAMMELKARTEN','SAMMEL-','KARTEN','12 Karten im Panini-Stil, die deine Tipps verraten: Fanboy, Feind, Hellseher, Tippkönig und mehr.',dark=False,accent=PU,kcol=NAVY,kink=LIME)
c=floatcard(crop('profil',2075,2600),900,angle=2.5)
img.alpha_composite(c,(W//2-c.width//2,y-10))
save(img,'07-sammelkarten')

# 8 Erinnerungen + CTA
img=Image.new('RGBA',(W,H),NAVY+(255,))
img.alpha_composite(cover(Image.open(IMG+'team.jpg').convert('RGBA'),W,H,.46,.5),(0,0))
img.alpha_composite(Image.new('RGBA',(W,H),(11,29,48,200)))
y=head(img,8,'ERINNERUNGEN','NIE MEHR','VERPENNEN','Das Handy meldet sich, bevor du einen Spieltag verschläfst. Und sagt dir, wo du gelandet bist.')
def notif(y,title,body,when):
    lay=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(lay)
    d.rounded_rectangle((70,y,W-70,y+166),radius=36,fill=(245,247,250,240))
    from icons_small import icon
    lay.alpha_composite(icon(84),(100,y+40))
    text(d,(W-104,y+30),when,f(B6,26),(86,105,124),'ra')
    text(d,(208,y+24),title,f(B8,34),NAVY)
    for i,l in enumerate(wrap(d,body,f(B6,30),W-104-208)[:2]): text(d,(208,y+70+i*38),l,f(B6,30),(40,52,66))
    img.alpha_composite(lay)
notif(y+10,'Morgen ist Spieltag','Stollen geputzt, Trikot gewaschen, nur deine Tipps fehlen noch. 5 Stück, Kalle.','Sa 18:00')
notif(y+190,'Letzter Aufruf!','Die Jungs laufen sich schon warm. Du dich hoffentlich auch: 3 Tipps fehlen.','So 12:00')
notif(y+370,'Abpfiff! Spieltag 17 ist durch','Spieltagssieger! 12 Punkte. Die nächste Runde geht auf dich.','So 18:40')
d=ImageDraw.Draw(img)
d.rounded_rectangle((70,H-190,W-70,H-60),radius=36,fill=LIME)
text(d,(110,H-165),'JETZT MITMACHEN!',f(DISP,62),LIMEINK)
text(d,(112,H-100),'Kostenlos, ohne App Store. Link und Team-Code in der Gruppe.',f(B6,28),LIMEINK)
save(img,'08-erinnerungen')
print('ok')
