from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps
import math
FD='/home/user/build/font/'; IMG='/home/user/tippspiel/img/'; K='/home/user/build/kit/'; O='/home/user/build/show/out/'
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

