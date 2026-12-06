"""Kargo Hattı ikonunu ve açılış görselini çizer. Kullanım: python3 -I tools/ikon_ciz.py <cikti_klasoru>"""
import sys, math
from PIL import Image, ImageDraw, ImageFilter

out = sys.argv[1]
S = 4096  # büyük çiz, sonra küçült


def gradyan(w, h, c1, c2):
    g = Image.new('RGB', (w, h))
    px = g.load()
    for y in range(h):
        for x in range(0, w, 8):
            t = (x + y) / (w + h)
            c = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
            for k in range(8):
                if x + k < w:
                    px[x + k, y] = c
    return g


def ikon():
    im = gradyan(S, S, (16, 28, 54), (30, 52, 96))
    d = ImageDraw.Draw(im)
    # rota: kesik çizgili eğri
    pts = []
    for i in range(200):
        t = i / 199
        x = S * 0.12 + t * S * 0.76
        y = S * 0.80 - math.sin(t * math.pi) * S * 0.16 - t * S * 0.08
        pts.append((x, y))
    for i in range(0, len(pts) - 6, 12):
        d.line(pts[i:i + 7], fill=(255, 164, 92), width=int(S * 0.022), joint='curve')
    # uç noktalar
    for (x, y) in (pts[0], pts[-1]):
        r = S * 0.045
        d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 122, 26), outline=(255, 255, 255), width=int(S * 0.012))
    # izometrik koli
    cx, cy, a = S * 0.5, S * 0.43, S * 0.25
    ust = [(cx, cy - a * 0.58), (cx + a, cy - a * 0.08), (cx, cy + a * 0.42), (cx - a, cy - a * 0.08)]
    sol = [(cx - a, cy - a * 0.08), (cx, cy + a * 0.42), (cx, cy + a * 1.32), (cx - a, cy + a * 0.82)]
    sag = [(cx + a, cy - a * 0.08), (cx, cy + a * 0.42), (cx, cy + a * 1.32), (cx + a, cy + a * 0.82)]
    golge = Image.new('L', (S, S), 0)
    ImageDraw.Draw(golge).polygon([(x + S * 0.03, y + S * 0.05) for x, y in sol + sag], fill=150)
    golge = golge.filter(ImageFilter.GaussianBlur(S * 0.03))
    im.paste((5, 10, 22), (0, 0), golge)
    d = ImageDraw.Draw(im)
    d.polygon(ust, fill=(255, 176, 110))
    d.polygon(sol, fill=(255, 122, 26))
    d.polygon(sag, fill=(214, 92, 10))
    # bant: üst yüzde T-L kenarının ortasından R-B kenarının ortasına, sonra sağ yüzde aşağı
    T, R_, B, L = ust
    mid = lambda p, q: ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
    m1, m2 = mid(T, L), mid(R_, B)
    vx, vy = (L[0] - T[0]), (L[1] - T[1]); n = math.hypot(vx, vy); vx, vy = vx / n * a * 0.13, vy / n * a * 0.13
    d.polygon([(m1[0] - vx, m1[1] - vy), (m1[0] + vx, m1[1] + vy), (m2[0] + vx, m2[1] + vy), (m2[0] - vx, m2[1] - vy)], fill=(250, 232, 210))
    alt = (m2[0], m2[1] + a * 0.9)
    d.polygon([(m2[0] - vx, m2[1] - vy), (m2[0] + vx, m2[1] + vy), (alt[0] + vx, alt[1] + vy), (alt[0] - vx, alt[1] - vy)], fill=(232, 208, 180))
    # kenar çizgileri
    for p in (ust, sol, sag):
        d.line(p + [p[0]], fill=(120, 50, 5), width=int(S * 0.006), joint='curve')
    return im.resize((1024, 1024), Image.LANCZOS)


ik = ikon()
ik.save(f'{out}/ikon-1024.png')
ik.resize((512, 512), Image.LANCZOS).save(f'{out}/ikon-512.png')
ik.resize((192, 192), Image.LANCZOS).save(f'{out}/ikon-192.png')
# açılış ekranı: koyu zemin ortada ikon
sp = Image.new('RGB', (2732, 2732), (13, 21, 38))
k = ik.resize((560, 560), Image.LANCZOS)
maske = Image.new('L', (560, 560), 0)
ImageDraw.Draw(maske).rounded_rectangle((0, 0, 559, 559), radius=126, fill=255)
sp.paste(k, ((2732 - 560) // 2, (2732 - 560) // 2), maske)
sp.save(f'{out}/splash-2732.png')
print('tamam')
