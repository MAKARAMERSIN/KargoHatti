"""App Store ekran görüntülerini üretir (6.9 inç, 1320x2868).
Kullanım: python3 -I tools/magaza_gorsel.py <port> <kayit.json> <cikti_klasoru>"""
import sys, time, json
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

port, kayit, out = sys.argv[1], sys.argv[2], sys.argv[3]
veri = open(kayit, encoding='utf-8').read()
W, H = 1320, 2868
FB = '/usr/share/fonts/opentype/inter/Inter-Black.otf'
FS = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf'

SAHNELER = [
    ('harita', 'TÜRKİYE\'Yİ BAĞLA', '81 il, tek kargo ağı'),
    ('filo', 'FİLONU BÜYÜT', 'Motokuryeden tıra, kargo uçağına'),
    ('op', 'CANLI TAKİP', 'Hangi kamyon nerede, anında gör'),
    ('ag', 'HATLARI KUR', 'Şehirleri bağla, kazancın tamamı senin'),
    ('finans', 'KASAYI DOLDUR', 'Her kuruşu gör, kârını büyüt'),
    ('gorev', 'HER GÜN ÖDÜL', 'Görevler, şans çarkı ve başarımlar'),
]


def ekran_al():
    yollar = {}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 440, 'height': 956}, device_scale_factor=3, is_mobile=True, has_touch=True)
        ctx.add_init_script("localStorage.setItem('kargohatti_kayit_v1', " + json.dumps(veri) + "); window.G = window;")
        pg = ctx.new_page()
        pg.goto(f'http://127.0.0.1:{port}/index.html'); time.sleep(1.5)
        while pg.is_visible('#modal.on'):
            pg.click('#modal button'); time.sleep(0.3)
        pg.evaluate("() => { S.ayar.hiz = 0; S.bildirim = []; document.getElementById('toast').innerHTML=''; }")
        # harita: ağı göster
        time.sleep(1.4)
        pg.evaluate("() => { const e=document.querySelector('.nuri'); if(e) e.remove(); }")
        pg.screenshot(path=f'{out}/ham-harita.png'); yollar['harita'] = f'{out}/ham-harita.png'
        pg.click('[data-a="haritaMod"][data-x="op"]'); time.sleep(0.8)
        pg.evaluate("() => document.getElementById('ekran').scrollTop = 560"); time.sleep(0.3)
        pg.screenshot(path=f'{out}/ham-op.png'); yollar['op'] = f'{out}/ham-op.png'
        pg.click('[data-a="haritaMod"][data-x="harita"]'); time.sleep(0.4)
        pg.click('nav [data-x="filo"]'); time.sleep(0.4); pg.click('#ekran [data-a="aracAlAc"]'); time.sleep(0.6)
        pg.screenshot(path=f'{out}/ham-filo.png'); yollar['filo'] = f'{out}/ham-filo.png'
        pg.click('#sheet [data-a="sheetKapat"]'); time.sleep(0.4)
        pg.click('nav [data-x="ag"]'); time.sleep(0.4); pg.click('[data-a="agSek"][data-x="hat"]'); time.sleep(0.6)
        pg.screenshot(path=f'{out}/ham-ag.png'); yollar['ag'] = f'{out}/ham-ag.png'
        pg.click('nav [data-x="finans"]'); time.sleep(0.6)
        pg.evaluate("() => document.getElementById('ekran').scrollTop = 470"); time.sleep(0.3)
        pg.screenshot(path=f'{out}/ham-finans.png'); yollar['finans'] = f'{out}/ham-finans.png'
        pg.click('nav [data-x="harita"]'); time.sleep(0.5); pg.click('[data-a="gorevler"]'); time.sleep(0.8)
        pg.screenshot(path=f'{out}/ham-gorev.png'); yollar['gorev'] = f'{out}/ham-gorev.png'
        b.close()
    return yollar


def cercevele(ham, baslik, alt, dosya):
    zemin = Image.new('RGB', (W, H), (13, 21, 38))
    d = ImageDraw.Draw(zemin)
    for y in range(H):  # dikey degrade
        t = y / H
        d.line([(0, y), (W, y)], fill=(int(24 - 10 * t), int(38 - 16 * t), int(74 - 34 * t)))
    f1 = ImageFont.truetype(FB, 118); f2 = ImageFont.truetype(FS, 54)
    def ortala(metin, f, y, renk):
        w = d.textlength(metin, font=f); d.text(((W - w) / 2, y), metin, font=f, fill=renk)
    ortala(baslik, f1, 170, (255, 255, 255))
    ortala(alt, f2, 330, (255, 164, 92))
    ekran = Image.open(ham).convert('RGB')
    oran = 0.80; ew, eh = int(W * oran), int(W * oran * ekran.height / ekran.width)
    ekran = ekran.resize((ew, eh), Image.LANCZOS)
    x, y = (W - ew) // 2, 470
    # telefon çerçevesi
    kenar = 26
    d.rounded_rectangle((x - kenar, y - kenar, x + ew + kenar, y + eh + kenar), radius=110, fill=(8, 12, 22), outline=(60, 75, 110), width=6)
    maske = Image.new('L', (ew, eh), 0); ImageDraw.Draw(maske).rounded_rectangle((0, 0, ew - 1, eh - 1), radius=86, fill=255)
    zemin.paste(ekran, (x, y), maske)
    zemin.save(dosya)


yollar = ekran_al()
for i, (k, b, a) in enumerate(SAHNELER, 1):
    cercevele(yollar[k], b, a, f'{out}/appstore-{i}.png')
print('tamam')
