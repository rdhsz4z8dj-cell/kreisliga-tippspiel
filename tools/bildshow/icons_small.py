from PIL import Image, ImageDraw
def icon(s):
    im=Image.open('/home/user/tippspiel-web/site/icons/icon-192.png').convert('RGBA').resize((s,s),Image.LANCZOS)
    m=Image.new('L',(s,s),0); ImageDraw.Draw(m).rounded_rectangle((0,0,s-1,s-1),radius=int(s*.24),fill=255); im.putalpha(m); return im
