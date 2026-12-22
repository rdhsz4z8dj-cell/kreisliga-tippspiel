"""Werbe-Kit Rückrunde: Feed-Bilder (1080x1350) und Status-Bilder (1080x1920).
Braucht: Fotos in photos/, App-Screens in shots/ (tools/shoot2.js), Barlow-Schriften in font/."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
import math, os, sys
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
FD = B + 'font/'; PH = B + 'photos/'; SH = B + 'shots/'; O = B + 'out/'
os.makedirs(O, exist_ok=True)
DISP = FD + 'BarlowCondensed-ExtraBoldItalic.ttf'; B6 = FD + 'Barlow-SemiBold.ttf'; B7 = FD + 'Barlow-Bold.ttf'; B8 = FD + 'Barlow-ExtraBold.ttf'
NAVY = (11, 29, 48); BL = (21, 87, 192); TQ = (24, 178, 204); LIME = (200, 245, 60); PU = (123, 77, 255)
WHITE = (255, 255, 255); LIMEINK = (31, 44, 0); RED = (229, 56, 59)
f = lambda p, s: ImageFont.truetype(p, s)
W = 1080


def cover(name, w, h, fx=.5, fy=.5, zoom=1.0):
    im = Image.open(PH + name + '.jpg').convert('RGB')
    r = max(w / im.width, h / im.height) * zoom
    im = im.resize((math.ceil(im.width * r), math.ceil(im.height * r)), Image.LANCZOS)
    x = int((im.width - w) * fx); y = int((im.height - h) * fy)
    im = im.crop((x, y, x + w, y + h))
    im = ImageEnhance.Contrast(im).enhance(1.06)
    return im.convert('RGBA')


def vgrad(w, h, stops):
    """stops: (t, (r,g,b,a)) – vertikaler Verlauf, schnell über 1px-Spalte."""
    col = Image.new('RGBA', (1, h))
    px = col.load()
    for y in range(h):
        t = y / max(1, h - 1)
        for i in range(len(stops) - 1):
            a, b = stops[i], stops[i + 1]
            if a[0] <= t <= b[0]:
                u = (t - a[0]) / max(1e-6, b[0] - a[0])
                px[0, y] = tuple(int(a[1][k] + (b[1][k] - a[1][k]) * u) for k in range(4))
                break
    return col.resize((w, h))


def label(img, x, y, s, size, bg, ink, angle=-3, padx=26, pady=10, font=DISP):
    """Textzeile auf farbigem Block (wie aufgeklebtes Tape), leicht schräg."""
    fn = f(font, size)
    d = ImageDraw.Draw(img)
    l, t, r, b = d.textbbox((0, 0), s, font=fn)
    w, h = r - l + 2 * padx, int(size * .86) + 2 * pady
    lay = Image.new('RGBA', (w, h), bg + (255,))
    ImageDraw.Draw(lay).text((padx - l, h / 2), s, font=fn, fill=ink, anchor='lm')
    lay = lay.rotate(angle, expand=True, resample=Image.BICUBIC)
    sh = Image.new('RGBA', (lay.width + 60, lay.height + 60), (0, 0, 0, 0))
    sh.paste((0, 0, 0, 90), (30, 38), lay.split()[3])
    sh = sh.filter(ImageFilter.GaussianBlur(12))
    sh.alpha_composite(lay, (30, 30))
    img.alpha_composite(sh, (int(x - 30), int(y - 30)))
    return y + lay.height


def pill(img, x, y, s, bg, ink, size=34):
    d = ImageDraw.Draw(img); fn = f(DISP, size)
    w = d.textlength(s, font=fn) + 44
    d.rounded_rectangle((x, y, x + w, y + size + 22), radius=(size + 22) // 2, fill=bg)
    d.text((x + w / 2, y + (size + 22) / 2 + 1), s, font=fn, fill=ink, anchor='mm')
    return x + w


def wrap(d, s, font, maxw):
    out = []; line = ''
    for w in s.split():
        t = (line + ' ' + w).strip()
        if d.textlength(t, font=font) <= maxw: line = t
        else: out.append(line); line = w
    out.append(line); return out


def para(img, x, y, s, size, fill, maxw, font=B7, lh=1.28, shadow=True):
    d = ImageDraw.Draw(img); fn = f(font, size)
    lines = wrap(d, s, fn, maxw)
    if shadow:
        sh = Image.new('RGBA', img.size, (0, 0, 0, 0)); sd = ImageDraw.Draw(sh)
        for i, l in enumerate(lines): sd.text((x, y + i * size * lh + 3), l, font=fn, fill=(0, 0, 0, 170))
        img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(6)))
    for i, l in enumerate(lines): d.text((x, y + i * size * lh), l, font=fn, fill=fill)
    return y + len(lines) * size * lh


def phone(shot, w, crop_h=None, angle=0):
    s = Image.open(SH + shot + '.png').convert('RGBA')
    if crop_h: s = s.crop((0, 0, s.width, int(s.width * crop_h)))
    h = int(w * s.height / s.width); s = s.resize((w, h), Image.LANCZOS)
    pad = int(w * .035); r = int(w * .12)
    body = Image.new('RGBA', (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0)); d = ImageDraw.Draw(body)
    d.rounded_rectangle((0, 0, body.width - 1, body.height - 1), radius=r + pad, fill=(14, 20, 30, 255))
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), radius=r, fill=255)
    body.paste(s, (pad, pad), m)
    d.rounded_rectangle((body.width / 2 - w * .14, pad + w * .022, body.width / 2 + w * .14, pad + w * .022 + w * .07), radius=int(w * .035), fill=(14, 20, 30, 255))
    if angle: body = body.rotate(angle, expand=True, resample=Image.BICUBIC)
    sh = Image.new('RGBA', (body.width + 160, body.height + 160), (0, 0, 0, 0))
    sh.paste((5, 12, 22, 150), (80, 110), body.split()[3])
    small = sh.resize((sh.width // 4, sh.height // 4)).filter(ImageFilter.GaussianBlur(9)).resize(sh.size)
    small.alpha_composite(body, (80, 80)); return small


def card(shot, box, w, angle=0, radius=36):
    """Ausschnitt eines Screens als schwebende Karte. box in Screen-Anteilen (x0,y0,x1,y1)."""
    s = Image.open(SH + shot + '.png').convert('RGBA')
    s = s.crop((int(box[0] * s.width), int(box[1] * s.height), int(box[2] * s.width), int(box[3] * s.height)))
    h = int(w * s.height / s.width); s = s.resize((w, h), Image.LANCZOS)
    c = Image.new('RGBA', (w + 20, h + 20), (0, 0, 0, 0)); ImageDraw.Draw(c).rounded_rectangle((0, 0, w + 19, h + 19), radius=radius + 10, fill=WHITE)
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), radius=radius, fill=255)
    c.paste(s, (10, 10), m)
    if angle: c = c.rotate(angle, expand=True, resample=Image.BICUBIC)
    sh = Image.new('RGBA', (c.width + 160, c.height + 160), (0, 0, 0, 0))
    sh.paste((5, 12, 22, 140), (80, 105), c.split()[3])
    sh = sh.resize((sh.width // 4, sh.height // 4)).filter(ImageFilter.GaussianBlur(8)).resize(sh.size)
    sh.alpha_composite(c, (80, 80)); return sh


def band(img, y, h, txt, fill=LIME, ink=LIMEINK, angle=-3):
    w = img.width + 240; b = Image.new('RGBA', (w, h), fill + (255,)); d = ImageDraw.Draw(b)
    fn = f(DISP, int(h * .6)); seg = txt + '   +++   '; tw = d.textlength(seg, font=fn); x = -60
    while x < w: d.text((x, h / 2 + 2), seg, font=fn, fill=ink, anchor='lm'); x += tw
    b = b.rotate(angle, expand=True, resample=Image.BICUBIC); img.alpha_composite(b, (-120, int(y - b.height / 2 + h / 2)))


def icon(s):
    im = Image.open(B + 'icon-192.png').convert('RGBA').resize((s, s), Image.LANCZOS)
    m = Image.new('L', (s, s), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, s - 1, s - 1), radius=int(s * .24), fill=255); im.putalpha(m); return im


def notif(img, x, y, w, title, body, when):
    lay = Image.new('RGBA', img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    h = 176
    d.rounded_rectangle((x, y, x + w, y + h), radius=38, fill=(246, 248, 251, 245))
    lay.alpha_composite(icon(86), (x + 30, y + 44))
    d.text((x + w - 34, y + 30), when, font=f(B6, 26), fill=(86, 105, 124), anchor='ra')
    d.text((x + 140, y + 26), title, font=f(B8, 35), fill=NAVY)
    for i, l in enumerate(wrap(d, body, f(B6, 30), w - 175)[:2]): d.text((x + 140, y + 74 + i * 39), l, font=f(B6, 30), fill=(40, 52, 66))
    sh = Image.new('RGBA', img.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).rounded_rectangle((x, y + 14, x + w, y + h + 14), radius=38, fill=(0, 0, 0, 110))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(18))); img.alpha_composite(lay)


def corner(img, n, total, dark=True):
    d = ImageDraw.Draw(img)
    pill(img, 60, 60, 'TIPPSPIEL · KREISLIGA A NAHE', NAVY if not dark else WHITE, WHITE if not dark else NAVY, 30)
    if n: d.text((W - 60, 86), f'{n}/{total}', font=f(DISP, 40), fill=WHITE, anchor='rm', stroke_width=0)


def shade_top(img, h, a=170):
    img.alpha_composite(vgrad(img.width, h, [(0, (11, 29, 48, a)), (1, (11, 29, 48, 0))]))


def shade_bottom(img, h, a=235, col=NAVY):
    img.alpha_composite(vgrad(img.width, h, [(0, col + (0,)), (.55, col + (int(a * .8),)), (1, col + (a,))]), (0, img.height - h))


def save(img, name):
    img.convert('RGB').save(O + name + '.jpg', quality=90, optimize=True)
    print('ok', name)


T = 7
H = 1350

# ---------- FEED 1: Titel ----------
img = cover('368', W, H, .5, .62, zoom=1.12)
shade_top(img, 380, 150); shade_bottom(img, 640, 250)
corner(img, 1, T)
y = label(img, 52, 760, 'DIE RÜCKRUNDE', 132, WHITE, NAVY, angle=-4)
y = label(img, 70, y - 30, 'WIRD GETIPPT.', 132, LIME, LIMEINK, angle=-4)
para(img, 70, y + 20, 'Unser eigenes Tippspiel für Sotzweiler-Bergweiler. Jedes Spiel der A-Klasse Nahe, eine Rangliste, ein Tipp-König.', 37, WHITE, W - 150)
band(img, 1290, 72, 'WISCHEN  >>>   WER NICHT TIPPT, HOLT DIE BRATWURST', fill=PU, ink=WHITE, angle=-2)
save(img, 'feed-01-titel')

# ---------- FEED 2: Tippen ----------
img = cover('207', W, H, .5, .30, zoom=1.0)
shade_top(img, 560, 200); shade_bottom(img, 520, 200, BL)
corner(img, 2, T)
y = label(img, 52, 150, 'TIPPEN IN', 120, WHITE, NAVY, angle=-3)
y = label(img, 64, y - 26, '3 SEKUNDEN.', 120, LIME, LIMEINK, angle=-3)
para(img, 70, y + 14, 'Schnelltipp antippen, fertig. Speichert von selbst.', 36, WHITE, 470)
p = phone('v-tippen', 440, angle=5)
img.alpha_composite(p, (W - p.width + 70, 520))
x = 60
for lab, col, ink in [('EXAKT 4', LIME, LIMEINK), ('DIFFERENZ 3', (211, 241, 246), (10, 95, 110)), ('TENDENZ 2', WHITE, NAVY)]:
    pill(img, 70, 1080 + [0, 74, 148][['EXAKT 4', 'DIFFERENZ 3', 'TENDENZ 2'].index(lab)], lab, col, ink, 38)
save(img, 'feed-02-tippen')

# ---------- FEED 3: Rangliste ----------
img = cover('335', W, H, .5, .25, zoom=1.0)
shade_top(img, 520, 190); shade_bottom(img, 700, 245, PU)
corner(img, 3, T)
y = label(img, 52, 150, 'WER WIRD', 124, WHITE, NAVY, angle=-3)
y = label(img, 64, y - 26, 'TIPP-KÖNIG?', 124, LIME, LIMEINK, angle=-3)
para(img, 70, y + 14, 'Live-Rangliste mit Podest. Jede Woche neu gemischt.', 36, WHITE, 520)
c = card('v-rang', (0, .335, 1, .655), 640, angle=-2.5)
img.alpha_composite(c, (W // 2 - c.width // 2 + 90, 760))
save(img, 'feed-03-rangliste')

# ---------- FEED 4: Bericht ----------
img = cover('281', W, H, .5, .35, zoom=1.0)
shade_top(img, 560, 200); shade_bottom(img, 560, 220)
corner(img, 4, T)
y = label(img, 52, 150, 'STOFF FÜR', 124, WHITE, NAVY, angle=3)
y = label(img, 64, y - 26, 'DIE KABINE.', 124, RED, WHITE, angle=3)
para(img, 70, y + 18, 'Nach jedem Spieltag der Bericht: Tippkönig, größte Überraschung, Rote Laterne.', 36, WHITE, 500)
p = phone('v-bericht', 440, angle=-5)
img.alpha_composite(p, (W - p.width + 60, 560))
save(img, 'feed-04-bericht')

# ---------- FEED 5: Profil + Karten ----------
img = cover('339', W, H, .5, .55, zoom=1.0)
shade_top(img, 560, 200); shade_bottom(img, 620, 240, NAVY)
corner(img, 5, T)
y = label(img, 52, 150, 'DEIN PROFIL.', 124, WHITE, NAVY, angle=-3)
y = label(img, 64, y - 26, 'DEINE KARTEN.', 124, PU, WHITE, angle=-3)
para(img, 70, y + 14, 'Trefferquote, Tippverlauf, Tipp-Typ. Dazu 12 Sammelkarten, die deine Tipps verraten.', 36, WHITE, 560)
c = card('v-karten', (0, .44, 1, .80), 780, angle=3)
img.alpha_composite(c, (W - c.width + 40, H - c.height + 120))
save(img, 'feed-05-profil')

# ---------- FEED 6: Erinnerungen ----------
img = cover('206', W, H, .5, .42, zoom=1.0)
shade_top(img, 560, 200); img.alpha_composite(Image.new('RGBA', (W, H), (11, 29, 48, 60))); shade_bottom(img, 820, 240)
corner(img, 6, T)
y = label(img, 52, 150, 'NIE MEHR', 124, WHITE, NAVY, angle=-3)
y = label(img, 64, y - 26, 'VERPENNEN.', 124, LIME, LIMEINK, angle=-3)
para(img, 70, y + 14, 'Das Handy trommelt, bevor du einen Spieltag verschläfst.', 36, WHITE, 520)
notif(img, 60, 790, W - 120, 'Morgen ist Spieltag', 'Stollen geputzt, Trikot gewaschen, nur deine Tipps fehlen noch. 5 Stück, Kalle.', 'Sa 18:00')
notif(img, 60, 990, W - 120, 'Letzter Aufruf!', 'Die Jungs laufen sich schon warm. Du dich hoffentlich auch: 3 Tipps fehlen.', 'So 12:00')
notif(img, 60, 1190, W - 120, 'Abpfiff! Spieltag 17 ist durch', 'Spieltagssieger! 12 Punkte. Die nächste Runde geht auf dich.', 'So 18:40')
save(img, 'feed-06-erinnerungen')

# ---------- FEED 7: Mitmachen ----------
img = cover('200', W, H, .5, .2, zoom=1.0)
img.alpha_composite(Image.new('RGBA', (W, H), (11, 29, 48, 90))); shade_bottom(img, 1000, 255)
corner(img, 7, T)
y = label(img, 52, 150, 'SO BIST DU', 124, WHITE, NAVY, angle=-3)
y = label(img, 64, y - 26, 'DABEI.', 124, LIME, LIMEINK, angle=-3)
d = ImageDraw.Draw(img)
steps = [('Link aus der Gruppe öffnen', 'Kein App Store, läuft im Browser.'),
         ('Mit TSV-Deckel anmelden', 'Gleicher Benutzername, gleiches Passwort.'),
         ('Aufs Handy holen', '„Zum Home-Bildschirm“ und Erinnerungen an.')]
yy = 640
for i, (t, s) in enumerate(steps):
    d.rounded_rectangle((70, yy, 160, yy + 90), radius=26, fill=LIME)
    d.text((115, yy + 47), str(i + 1), font=f(DISP, 62), fill=LIMEINK, anchor='mm')
    d.text((190, yy + 2), t, font=f(DISP, 54), fill=WHITE)
    d.text((192, yy + 58), s, font=f(B6, 31), fill=(205, 220, 236))
    yy += 130
# Login-Ticket
tk = Image.new('RGBA', (W - 140, 230), (0, 0, 0, 0)); td = ImageDraw.Draw(tk)
td.rounded_rectangle((0, 0, tk.width - 1, 229), radius=34, fill=LIME)
for cx in (0, tk.width): td.ellipse((cx - 30, 85, cx + 30, 145), fill=(0, 0, 0, 0))
td.line((300, 30, 300, 200), fill=LIMEINK + (120,), width=4)
td.text((150, 78), 'DEIN', font=f(DISP, 50), fill=LIMEINK, anchor='mm'); td.text((150, 140), 'LOGIN', font=f(DISP, 50), fill=LIMEINK, anchor='mm')
td.text((340 + (tk.width - 340) / 2, 118), 'TSV-DECKEL', font=f(DISP, 104), fill=LIMEINK, anchor='mm')
img.alpha_composite(tk.rotate(-2, expand=True, resample=Image.BICUBIC), (60, 1050))
save(img, 'feed-07-mitmachen')

# ---------- STATUS (1080x1920) ----------
H = 1920
# S1 Teaser mit Hund
img = cover('362', W, H, .5, .55, zoom=1.0)
shade_top(img, 760, 210); shade_bottom(img, 560, 210)
y = label(img, 52, 170, 'SOGAR DER HUND', 118, WHITE, NAVY, angle=-3)
y = label(img, 64, y - 24, 'HAT SCHON', 118, WHITE, NAVY, angle=-3)
y = label(img, 76, y - 24, 'GETIPPT.', 118, LIME, LIMEINK, angle=-3)
d = ImageDraw.Draw(img)
para(img, 76, y + 24, 'Tipp: 2:1 für uns.', 44, WHITE, 800, font=B8)
para(img, 70, 1620, 'Und du? Das Tippspiel zur Rückrunde kommt. Link in der Gruppe.', 44, WHITE, W - 140, font=B7)
save(img, 'status-01-hund')

# S2 Jetzt live
img = cover('228', W, H, .42, .5, zoom=1.0)
shade_top(img, 700, 200); shade_bottom(img, 800, 240, BL)
y = label(img, 52, 170, 'DAS TIPPSPIEL', 118, WHITE, NAVY, angle=-3)
y = label(img, 64, y - 24, 'IST LIVE!', 140, LIME, LIMEINK, angle=-3)
p = phone('v-home', 560, angle=4)
img.alpha_composite(p, (W // 2 - p.width // 2 + 40, 560))
band(img, 1640, 96, 'LOGIN: TSV-DECKEL   +++   LINK IN DER GRUPPE', fill=LIME, ink=LIMEINK, angle=-3)
band(img, 1770, 80, 'SOTZWEILER-BERGWEILER   +++   KREISLIGA A NAHE', fill=PU, ink=WHITE, angle=2)
save(img, 'status-02-live')

# S3 Bratwurst
img = cover('206', W, H, .5, .5, zoom=1.0)
shade_top(img, 760, 215); shade_bottom(img, 700, 230)
y = label(img, 52, 170, 'WER NICHT', 128, WHITE, NAVY, angle=-3)
y = label(img, 64, y - 24, 'TIPPT,', 128, WHITE, NAVY, angle=-3)
y = label(img, 76, y - 24, 'HOLT DIE', 128, WHITE, NAVY, angle=-3)
y = label(img, 88, y - 24, 'BRATWURST.', 128, RED, WHITE, angle=-3)
para(img, 70, 1560, 'Tippschluss ist Anpfiff. Rückrunde ab 24.02.', 46, WHITE, W - 140, font=B8)
para(img, 70, 1680, 'Link in der Gruppe. Anmelden mit TSV-Deckel.', 40, (220, 232, 244), W - 140, font=B7)
save(img, 'status-03-bratwurst')
