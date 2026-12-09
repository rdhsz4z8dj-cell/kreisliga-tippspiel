from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps
import math
FD='/home/user/build/font/'; IMG='/home/user/tippspiel/img/'; K='/home/user/build/kit/'; O=K+'out/'
DISP=FD+'bc800i.ttf'; D7=FD+'Barlow_Condensed_ital_wght_1_700_.ttf'; B6=FD+'Barlow_wght_600_.ttf'; B8=FD+'Barlow_wght_800_.ttf'
NAVY=(11,29,48); BL=(21,87,192); TQ=(24,178,204); LIME=(200,245,60); PU=(123,77,255); BG=(238,243,248); WHITE=(255,255,255); LIMEINK=(31,44,0)
f=lambda p,s:ImageFont.truetype(p,s)
def cover(im,w,h,fx=.5,fy=.5):
    r=max(w/im.width,h/im.height); im=im.resize((math.ceil(im.width*r),math.ceil(im.height*r)),Image.LANCZOS)
    x=int((im.width-w)*fx); y=int((im.height-h)*fy); return im.crop((x,y,x+w,y+h))
def grad(w,h,stops):
    g=Image.new('RGBA',(w,h)); px=g.load()
    for y in range(h):
        t=y/(h-1)
        for i in range(len(stops)-1):
            if stops[i][0]<=t<=stops[i+1][0]:
                a,b=stops[i],stops[i+1]; u=(t-a[0])/max(1e-6,b[0]-a[0]); c=tuple(int(a[1][k]+(b[1][k]-a[1][k])*u) for k in range(4)); break
        for x in range(w): px[x,y]=c
    return g
def text(d,xy,s,font,fill,anchor='la',shadow=None):
    if shadow: d.text((xy[0]+shadow[0],xy[1]+shadow[1]),s,font=font,fill=shadow[2],anchor=anchor)
    d.text(xy,s,font=font,fill=fill,anchor=anchor)
def band(img,y,h,txt,fill=LIME,ink=LIMEINK,angle=-3,size=None):
    w=img.width+200; b=Image.new('RGBA',(w,h),fill+(255,)); d=ImageDraw.Draw(b)
    fnt=f(DISP,size or int(h*.62)); seg=txt+'   +++   '; tw=d.textlength(seg,font=fnt); x=-40
    while x<w: d.text((x,h/2),seg,font=fnt,fill=ink,anchor='lm'); x+=tw
    b=b.rotate(angle,expand=True,resample=Image.BICUBIC); img.alpha_composite(b,(-100,int(y-b.height/2+h/2)))
def phone(shot,w):
    s=Image.open(shot).convert('RGBA'); h=int(w*s.height/s.width); s=s.resize((w,h),Image.LANCZOS)
    pad=int(w*.035); r=int(w*.13)
    body=Image.new('RGBA',(w+2*pad,h+2*pad),(0,0,0,0)); d=ImageDraw.Draw(body)
    d.rounded_rectangle((0,0,body.width-1,body.height-1),radius=r+pad,fill=(14,20,30,255))
    m=Image.new('L',(w,h),0); ImageDraw.Draw(m).rounded_rectangle((0,0,w-1,h-1),radius=r,fill=255)
    body.paste(s,(pad,pad),m)
    d.rounded_rectangle((body.width/2-w*.15,pad+w*.025,body.width/2+w*.15,pad+w*.025+w*.075),radius=int(w*.04),fill=(14,20,30,255))
    sh=Image.new('RGBA',(body.width+120,body.height+120),(0,0,0,0)); ImageDraw.Draw(sh).rounded_rectangle((60,80,60+body.width,80+body.height),radius=r+pad,fill=(11,29,48,110))
    sh=sh.filter(ImageFilter.GaussianBlur(30)); sh.alpha_composite(body,(60,60)); return sh
def ball(d,c,r,fill=NAVY,bg=WHITE):
    d.ellipse((c[0]-r,c[1]-r,c[0]+r,c[1]+r),fill=bg,outline=fill,width=max(3,int(r*.09)))
    pent=lambda cx,cy,rr,rot:[(cx+rr*math.cos(math.radians(rot+i*72)),cy+rr*math.sin(math.radians(rot+i*72))) for i in range(5)]
    d.polygon(pent(c[0],c[1],r*.34,-90),fill=fill)
def bullet(d,x,y,num,title,sub,col=LIME,ink=LIMEINK,w=880,tcol=NAVY,scol=(86,105,124)):
    d.rounded_rectangle((x,y,x+84,y+84),radius=24,fill=col); text(d,(x+42,y+44),str(num),f(DISP,58),ink,'mm')
    text(d,(x+112,y+2),title,f(DISP,52),tcol); 
    if sub: text(d,(x+112,y+56),sub,f(B6,32),scol)

# ---------- 1) Ankündigung 1080x1080 ----------
W=H=1080; img=Image.new('RGBA',(W,H),NAVY+(255,))
img.alpha_composite(cover(Image.open(IMG+'team.jpg').convert('RGBA'),W,700,.46,.9),(0,0))
img.alpha_composite(grad(W,H,[(0,(11,29,48,0)),(.38,(11,29,48,0)),(.66,(11,29,48,255)),(1,(11,29,48,255))]))
d=ImageDraw.Draw(img)
d.rounded_rectangle((60,60,330,124),radius=32,fill=LIME); text(d,(195,93),'KREISLIGA A NAHE',f(DISP,38),LIMEINK,'mm')
text(d,(60,560),'DAS TIPPSPIEL',f(DISP,150),WHITE,shadow=(5,7,(0,0,0,120)))
text(d,(60,705),'IST DA!',f(DISP,150),LIME,shadow=(5,7,(0,0,0,120)))
text(d,(64,890),'Tipp die Rückrunde, sammle Karten,',f(B6,40),(201,216,232))
text(d,(64,940),'und hol dir den Titel als Tipp-König.',f(B6,40),(201,216,232))
band(img,1010,64,'WER NICHT TIPPT, HOLT DIE BRATWURST',fill=PU,ink=WHITE,angle=-2)
img.convert('RGB').save(O+'1-ankuendigung.jpg',quality=92)

# ---------- 2) Status / Story 1080x1920 ----------
W,H=1080,1920; img=Image.new('RGBA',(W,H),BG+(255,))
img.alpha_composite(cover(Image.open(IMG+'redsmoke.jpg').convert('RGBA'),W,900,.6,.4),(0,0))
img.alpha_composite(grad(W,900,[(0,(11,29,48,90)),(.6,(11,29,48,60)),(1,(238,243,248,255))]),(0,0))
d=ImageDraw.Draw(img)
text(d,(70,150),'TIPP DIE',f(DISP,170),WHITE,shadow=(5,7,(0,0,0,110)))
text(d,(70,320),'KREISLIGA!',f(DISP,170),LIME,shadow=(5,7,(0,0,0,110)))
text(d,(74,530),'Unser eigenes Tippspiel. Nur für uns.',f(B8,44),WHITE,shadow=(2,3,(0,0,0,140)))
p=phone(K+'s-home.png',560); img.alpha_composite(p,(W//2-p.width//2,640))
band(img,1650,96,'JETZT TIPPEN · LINK IN DER GRUPPE',angle=-3)
band(img,1760,74,'SOTZWEILER-BERGWEILER',fill=PU,ink=WHITE,angle=2)
img.convert('RGB').save(O+'2-status.jpg',quality=90)

# ---------- 3) Features 1080x1350 ----------
W,H=1080,1350; img=Image.new('RGBA',(W,H),BG+(255,)); d=ImageDraw.Draw(img)
d.rectangle((0,0,W,430),fill=BL); img.alpha_composite(grad(W,430,[(0,(21,87,192,255)),(1,(24,178,204,255))]),(0,0)); d=ImageDraw.Draw(img)
text(d,(70,80),'SO LÄUFT’S',f(DISP,140),WHITE)
text(d,(74,240),'Tipp jedes Spiel der Kreisliga A Nahe.',f(B6,40),WHITE)
text(d,(74,292),'Punkte gibt’s für jeden Treffer:',f(B6,40),WHITE)
x=74
for lab,pt,col,ink in [('EXAKT',4,LIME,LIMEINK),('DIFFERENZ',3,(211,241,246),(10,95,110)),('TENDENZ',2,WHITE,NAVY)]:
    fn=f(DISP,44); tw=d.textlength(f'{lab}  {pt}',font=fn)+56
    d.rounded_rectangle((x,352,x+tw,420),radius=34,fill=col); text(d,(x+28,387),f'{lab}  {pt}',fn,ink,'lm'); x+=tw+18
p=phone(K+'s-tippen.png',360); img.alpha_composite(p,(W-p.width+30,470))
items=[('Tippen','Schnelltipps und Formcheck'),('Rangliste','Podest, Profile, Verlauf'),('Bericht','Wer lag richtig?'),('Sammelkarten','Hasborn-Fanboy & Co.'),('Erinnerungen','Damit keiner mehr pennt')]
y=520
for i,(t,s) in enumerate(items):
    d=ImageDraw.Draw(img); d.rounded_rectangle((70,y,90,y+0),radius=0)
    d.rounded_rectangle((70,y,140,y+70),radius=22,fill=[LIME,PU,TQ,LIME,PU][i]); text(d,(105,y+37),str(i+1),f(DISP,50),[LIMEINK,WHITE,WHITE,LIMEINK,WHITE][i],'mm')
    text(d,(165,y-2),t.upper(),f(DISP,48),NAVY); text(d,(167,y+48),s,f(B6,26),(86,105,124)); y+=150
img.convert('RGB').save(O+'3-so-laeufts.jpg',quality=92)

# ---------- 4) Anleitung 1080x1350 ----------
W,H=1080,1350; img=Image.new('RGBA',(W,H),BG+(255,)); d=ImageDraw.Draw(img)
img.alpha_composite(cover(Image.open(IMG+'turf.jpg').convert('RGBA'),W,330,.5,.4),(0,0))
img.alpha_composite(grad(W,330,[(0,(11,29,48,170)),(1,(11,29,48,220))]),(0,0)); d=ImageDraw.Draw(img)
text(d,(70,55),'AB AUFS HANDY',f(DISP,130),WHITE)
text(d,(74,205),'Die App braucht keinen Store. 1 Minute, fertig.',f(B6,40),(201,216,232))
def card(x,y,w,h,title,steps,col,ink):
    d=ImageDraw.Draw(img); d.rounded_rectangle((x,y,x+w,y+h),radius=36,fill=WHITE)
    d.rounded_rectangle((x,y,x+w,y+96),radius=36,fill=col); d.rectangle((x,y+60,x+w,y+96),fill=col)
    text(d,(x+36,y+50),title,f(DISP,58),ink,'lm')
    yy=y+130
    for i,s in enumerate(steps):
        d.ellipse((x+36,yy,x+92,yy+56),fill=NAVY); text(d,(x+64,yy+29),str(i+1),f(DISP,40),WHITE,'mm')
        lines=s.split('\n')
        for j,l in enumerate(lines): text(d,(x+112,yy+4+j*40),l,f(B6,34),NAVY)
        yy+=84
card(70,370,940,486,'IPHONE (SAFARI)',['Link aus der Gruppe in Safari öffnen','Unten auf „Teilen“ tippen','„Zum Home-Bildschirm“ wählen','App vom Home-Bildschirm starten'],BL,WHITE)
card(70,886,940,402,'ANDROID (CHROME)',['Link in Chrome öffnen','Menü öffnen, „App installieren“','Registrieren mit dem Team-Code'],LIME,LIMEINK)
d=ImageDraw.Draw(img)
text(d,(W//2,1320),'Danach „Erinnerungen einschalten“ tippen. Fertig.',f(B8,36),NAVY,'mm')
img.convert('RGB').save(O+'4-anleitung.jpg',quality=92)

# ---------- Sticker 512x512 webp ----------
def sticker(name,lines,bg,ink,angle,extra=None):
    S=512; c=Image.new('RGBA',(S,S),(0,0,0,0)); lay=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(lay)
    fonts=[f(DISP,sz) for _,sz in lines]
    ws=[d.textlength(t,font=fn) for (t,_),fn in zip(lines,fonts)]; hs=[sz*0.92 for _,sz in lines]
    bw=max(ws)+70; bh=sum(hs)+60+(135 if extra else 0); x0=(S-bw)/2; y0=(S-bh)/2
    d.rounded_rectangle((x0,y0,x0+bw,y0+bh),radius=40,fill=bg)
    y=y0+30+(135 if extra else 0)
    if extra: extra(d,(S/2,y0+70))
    for (t,sz),fn,w in zip(lines,fonts,ws): d.text((S/2,y),t,font=fn,fill=ink,anchor='ma'); y+=sz*0.92
    lay=lay.rotate(angle,resample=Image.BICUBIC)
    a=lay.split()[3]; outline=a.filter(ImageFilter.MaxFilter(25)); wl=Image.new('RGBA',(S,S),(255,255,255,255)); wl.putalpha(outline)
    sh=Image.new('RGBA',(S,S),(0,0,0,0)); sh.putalpha(outline.point(lambda v:v*0.35)); sh=sh.filter(ImageFilter.GaussianBlur(8))
    c.alpha_composite(sh,(0,6)); c.alpha_composite(wl); c.alpha_composite(lay)
    c.save(O+f'sticker-{name}.webp','WEBP',quality=90); c.save(K+f'prev-{name}.png')
def crown(d,c):
    x,y=c; d.polygon([(x-70,y+40),(x-80,y-30),(x-35,y+5),(x,y-50),(x+35,y+5),(x+80,y-30),(x+70,y+40)],fill=LIME,outline=NAVY,width=6)
sticker('tippkoenig',[('TIPP-',110),('KÖNIG',120)],NAVY,LIME,-6,crown)
sticker('bratwurst',[('WER NICHT',70),('TIPPT, HOLT',70),('DIE BRATWURST',70)],LIME,LIMEINK,4)
sticker('exakt',[('EXAKT!',130),('+4 PUNKTE',64)],PU,WHITE,-4)
sticker('laterne',[('ROTE',100),('LATERNE',100)],(229,56,59),WHITE,5)
sticker('hasttippt',[('HAST DU',84),('SCHON',84),('GETIPPT?',84)],BL,WHITE,-3,lambda d,c:ball(d,c,52))
print('ok')
