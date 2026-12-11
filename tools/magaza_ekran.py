"""App Store ekran görüntüleri: oyunu 430x932 @3x açar, sahneleri kurar, başlıklı tanıtım karelerine (1290x2796) dönüştürür.
Kullanım: python3 -I tools/magaza_ekran.py <çıktı klasörü>"""
import sys, time, os, mimetypes
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont, ImageFilter
kok = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
out = sys.argv[1]; os.makedirs(out, exist_ok=True); ham = os.path.join(out, 'ham'); os.makedirs(ham, exist_ok=True)
FONT_B = '/usr/share/fonts/opentype/inter/InterDisplay-ExtraBold.otf'; FONT_M = '/usr/share/fonts/opentype/inter/InterDisplay-Medium.otf'
KARELER = [
    ('01-harita', '81 ile ulaş', '3D Türkiye haritasında kargo ağını kur'),
    ('02-sube', 'Şubeni 3D yönet', 'Rampalar, ayırım bandı, aktarma merkezi'),
    ('03-arac', 'Filonu kur', 'Motokuryeden kargo uçağına 7 araç tipi'),
    ('04-yonetim', 'Rakiplerini geç', 'İhaleler, yöneticiler, kurumsal yatırımlar'),
    ('05-finans', 'Her kuruşu izle', 'Ayrıntılı finans ve performans çizelgeleri'),
    ('06-etkinlik', 'Her hafta yeni etkinlik', 'Günlük ödüller ve ücretsiz sezon yolu'),
]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': 430, 'height': 932}, device_scale_factor=3, is_mobile=True, has_touch=True)
    ctx.add_init_script("window.G = window; try { localStorage.setItem('kargohatti_grafik_v1', 'yuksek'); } catch (e) {}")
    def sun(route):
        yol = route.request.url.split('://', 1)[1].split('/', 1)[1].split('?')[0] or 'index.html'
        d = os.path.normpath(os.path.join(kok, yol))
        if not d.startswith(kok) or not os.path.isfile(d): return route.fulfill(status=404, body='')
        route.fulfill(status=200, body=open(d, 'rb').read(), content_type=mimetypes.guess_type(d)[0] or 'application/octet-stream')
    ctx.route('http://kargohatti.yerel/**', sun)
    pg = ctx.new_page()
    pg.goto('http://kargohatti.yerel/index.html?test=1'); time.sleep(0.8)
    pg.fill('#ilAraBas', 'ank'); pg.click('[data-a="basIl"][data-x="ankara"]'); pg.fill('#sirketAd', 'Anadolu Kargo'); pg.click('[data-a="oyunBaslat"]'); time.sleep(0.6)
    for _ in range(4):
        try: pg.click('#modal [data-a="hosgeldin"]', timeout=700)
        except Exception: pass
    S = lambda e: pg.evaluate(f"() => ({e})")
    # Gelişmiş bir şirket kur: 14 şube, hatlar, araçlar, rakipler, yöneticiler, 25 günlük geçmiş
    S("""(() => { const s = G.S; s.seviye = 32; s.para = 2.4e9; s.gem = 340; s.prestij.puan = 520; s.ayar.hiz = 0; s.tut && (s.tut.adim = 99);
      const iller = ['istanbul','izmir','bursa','konya','antalya','eskisehir','kayseri','samsun','trabzon','adana','gaziantep','diyarbakir','erzurum'];
      for (const il of iller) { G.subeAc(s, il); if (s.sube[il]) delete s.sube[il].kurulum; } Object.values(s.sube).forEach(b => { delete b.kurulum; b.seviye = 4; b.depo = 3; b.ayirim = true; });
      s.sube.ankara.seviye = 5; s.sube.ankara.merkez = true; s.sube.istanbul.merkez = true; s.sube.istanbul.seviye = 5;
      for (const [a, c] of [['ankara','istanbul'],['ankara','izmir'],['ankara','konya'],['istanbul','bursa'],['konya','antalya'],['ankara','eskisehir'],['ankara','kayseri'],['kayseri','samsun'],['samsun','trabzon'],['konya','adana'],['adana','gaziantep'],['gaziantep','diyarbakir'],['diyarbakir','erzurum'],['trabzon','erzurum']]) G.hatKur(s, a, c);
      for (const il of Object.keys(s.sube)) G.aracAl(s, 'panelvan', { t: 's', il }, 4, true);
      s.hat.forEach((h, i) => { G.aracAl(s, i % 3 ? 'tir' : 'kamyon', { t: 'h', id: h.id }, 3, true); });
      G.aracAl(s, 'ucak', { t: 'h', id: s.hat[0].id }, 1, true);
      s.arac.forEach((a, i) => { delete a.teslim; a.kaplama = ['standart','standart','karbon','okyanus'][i % 4]; });
      Object.assign(s.kaplama.sahip, { karbon: true, okyanus: true, ayyildiz: true });
      G.yonAdayYenile(s); for (const r of ['filo','operasyon','satis']) G.yonIseAl(s, r, s.yonAday[r][0].id);
      for (let i = 0; i < 25; i++) G.ilerle(s, 24); s.para = 2.4e9; s.gem = 340; s.ayar.hiz = 0; s.bekleyenOlay = null; s.bildirim = [];
      if (s.etkinlik) s.etkinlik.puan = 520; if (s.sezon) s.sezon.puan = 1650; s.ayar.hiz = 1; G.ilerle(s, 9); s.ayar.hiz = 0; s.bekleyenOlay = null; s.para = 2.4e9; })()""")
    pg.add_style_tag(content='.nuri{display:none!important}#toast{display:none!important}')
    pg.evaluate("() => { document.querySelectorAll('#toast .tst').forEach(t => t.remove()); G.UI_devam && G.UI_devam(); }"); time.sleep(0.5)
    temizle = "() => { document.querySelectorAll('#toast .tst, .nuri').forEach(t => t.remove()); const m = document.querySelector('#modal'); if (m) m.classList.remove('on'); }"
    _tik = pg.click
    def tikla(sec, **k): pg.evaluate(temizle); _tik(sec, **k)
    pg.click = tikla
    def cek(ad, bekle=2.5):
        time.sleep(bekle); pg.evaluate(temizle); time.sleep(0.2); pg.screenshot(path=os.path.join(ham, ad + '.png'))
    # 1 harita
    pg.click('#nav-filo'); time.sleep(0.4); pg.click('#nav-harita'); time.sleep(1.0)
    S("H3D.anindaMerkezle('sivas', 900)"); cek('01-harita', 4.0)
    # 2 şube sahnesi
    pg.evaluate("() => { const e = document.createElement('div'); }")
    S("H3D.anindaMerkezle('ankara', 300)"); time.sleep(1)
    pg.evaluate("() => { const b = [...document.querySelectorAll('[data-a]')]; }")
    pg.click('#nav-ag'); time.sleep(0.5)
    pg.evaluate("() => { const e = [...document.querySelectorAll('[data-a=\"ilAc\"]')].find(x => x.dataset.x === 'ankara'); if (e) e.click(); }"); cek('02-sube', 3.5)
    pg.click('[data-a="sheetKapat"]'); time.sleep(0.4)
    # 3 araç galerisi (tır, karbon kaplama)
    S("(() => { G.S.kaplama.secili = 'karbon'; })()")
    pg.click('#nav-filo'); time.sleep(0.4); pg.click('[data-a="aracAlAc"]'); time.sleep(0.8)
    pg.click('[data-a="alimTip"][data-x="tir"]'); cek('03-arac', 3.0)
    pg.click('[data-a="sheetKapat"]'); time.sleep(0.4)
    # 4 yönetim paneli
    pg.click('#nav-harita'); time.sleep(0.5); pg.click('[data-a="haritaMod"][data-x="yonetim"]'); cek('04-yonetim', 1.2)
    # 5 finans
    pg.click('#nav-finans'); time.sleep(0.6)
    pg.evaluate("() => { const e = document.querySelector('.grafik-kap'); if (e) e.closest('.kart').scrollIntoView({ block: 'start' }); document.querySelector('#ekran').scrollTop -= 60; }"); time.sleep(0.4)
    bb = pg.locator('.grafik-kap svg').first.bounding_box(); pg.mouse.move(bb['x'] + bb['width'] * 0.7, bb['y'] + bb['height'] * 0.4); cek('05-finans', 0.6)
    # 6 etkinlik ve sezon
    pg.click('#nav-harita'); time.sleep(0.4); pg.click('[data-a="haritaMod"][data-x="harita"]'); time.sleep(0.6)
    pg.click('[data-a="gorevler"]'); time.sleep(0.7)
    pg.evaluate("() => { const e = [...document.querySelectorAll('#sheet .kart')].find(k => k.textContent.includes('Haftalık etkinlik')); if (e) e.scrollIntoView({ block: 'start' }); }"); cek('06-etkinlik', 0.8)
    b.close()
# Tanıtım kareleri
W, H = 1290, 2796
fb = ImageFont.truetype(FONT_B, 112); fm = ImageFont.truetype(FONT_M, 54)
for ad, baslik, alt in KARELER:
    kare = Image.new('RGB', (W, H), '#0d1526'); d = ImageDraw.Draw(kare)
    for y in range(H):  # dikey degrade + turuncu parıltı
        k = y / H; d.line([(0, y), (W, y)], fill=(int(13 + 18 * (1 - k)), int(21 + 16 * (1 - k)), int(38 + 40 * (1 - k))))
    parilti = Image.new('RGB', (W, H), (0, 0, 0)); dp = ImageDraw.Draw(parilti); dp.ellipse([W * 0.15, -380, W * 0.85, 520], fill=(255, 122, 26))
    kare = Image.blend(kare, Image.composite(parilti.filter(ImageFilter.GaussianBlur(160)), kare, Image.new('L', (W, H), 255)), 0.22)
    d = ImageDraw.Draw(kare)
    d.text((W / 2, 250), baslik, font=fb, fill='#ffffff', anchor='mm'); d.text((W / 2, 385), alt, font=fm, fill='#c3cde2', anchor='mm')
    ekran = Image.open(os.path.join(ham, ad + '.png')).convert('RGB')
    sw = int(W * 0.84); sh = int(ekran.height * sw / ekran.width); ekran = ekran.resize((sw, sh), Image.LANCZOS)
    x0, y0 = (W - sw) // 2, 520; r = 70
    golge = Image.new('L', (W, H), 0); ImageDraw.Draw(golge).rounded_rectangle([x0 - 10, y0 + 20, x0 + sw + 10, y0 + sh + 40], r + 10, fill=170)
    kare.paste(Image.new('RGB', (W, H), (0, 0, 0)), (0, 0), golge.filter(ImageFilter.GaussianBlur(40)))
    d = ImageDraw.Draw(kare); d.rounded_rectangle([x0 - 14, y0 - 14, x0 + sw + 14, y0 + sh + 14], r + 14, fill='#1e2c4a')
    maske = Image.new('L', (sw, sh), 0); ImageDraw.Draw(maske).rounded_rectangle([0, 0, sw, sh], r, fill=255)
    kare.paste(ekran, (x0, y0), maske)
    kare.save(os.path.join(out, ad + '.png'), optimize=False); print('kare', ad, kare.size)
