"""Ersetzt für die Kit-Screenshots die alten, kleinen App-Fotos (app/img) durch Ausschnitte
aus den hochaufgelösten Kirmes-Originalen (photos/, auf 2400px verkleinert). Die App selbst bleibt unverändert."""
from PIL import Image
P = 'photos/'
mp = {'goal.jpg': ('362', .5, .62), 'smoke.jpg': ('228', .5, .45), 'redsmoke.jpg': ('206', .5, .35), 'fans2.jpg': ('228', 0, .5),
      'stadium.jpg': ('228', .5, .5), 'turf.jpg': ('362', .5, .95), 'corner.jpg': ('368', .5, .7), 'mud.jpg': ('207', .5, .4),
      'fans.jpg': ('200', .5, .4), 'flare.jpg': ('200', .2, .3)}
for old, (src, fx, fy) in mp.items():
    o = Image.open('app/img/' + old); ar = o.width / o.height
    im = Image.open(P + src + '.jpg'); w = min(im.width, int(im.height * ar)); h = int(w / ar)
    x = int((im.width - w) * fx); y = int((im.height - h) * fy)
    tw = 1600 if ar >= 1 else 1100
    im.crop((x, y, x + w, y + h)).resize((tw, int(tw / ar)), Image.LANCZOS).save('app/img/' + old, quality=90)
