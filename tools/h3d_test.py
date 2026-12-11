"""3D harita testi. Kullanım: python3 -I tools/a23_ui_test.py <klasor> [w] [h]"""
import sys, time, os, mimetypes
from playwright.sync_api import sync_playwright
out = sys.argv[1]; W = int(sys.argv[2]) if len(sys.argv) > 2 else 390; H = int(sys.argv[3]) if len(sys.argv) > 3 else 844
kok = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
hatalar, notlar = [], []
def kontrol(ad, k, d=''): (notlar if k else hatalar).append(('✓ ' if k else '✗ ') + ad + (f' ({d})' if d != '' else ''))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, is_mobile=True, has_touch=True)
    ctx.add_init_script("window.G = window")
    def sun(route):
        yol = route.request.url.split('://', 1)[1].split('/', 1)[1].split('?')[0] or 'index.html'
        d = os.path.normpath(os.path.join(kok, yol))
        if not d.startswith(kok) or not os.path.isfile(d): return route.fulfill(status=404, body='')
        route.fulfill(status=200, body=open(d, 'rb').read(), content_type=mimetypes.guess_type(d)[0] or 'application/octet-stream')
    ctx.route('http://kargohatti.yerel/**', sun)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: hatalar.append(f'sayfa hatası: {e}'))
    pg.on('console', lambda m: hatalar.append(f'konsol: {m.text}') if m.type == 'error' and '404' not in m.text else None)
    pg.goto('http://kargohatti.yerel/index.html?test=1'); time.sleep(0.8)
    def dokun(sec, ad=None, tekrar=True):
        try:
            el = pg.locator(sec).first; el.scroll_into_view_if_needed(timeout=2000); bb = el.bounding_box()
            pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); time.sleep(0.45); return True
        except Exception as e:
            if tekrar: time.sleep(0.6); return dokun(sec, ad, False)
            hatalar.append(f'dokunulamadı {ad or sec}: {str(e)[:70]}'); return False
    S = lambda e: pg.evaluate(f"() => ({e})")
    pg.fill('#ilAraBas', 'ank'); time.sleep(0.2)
    dokun('[data-a="basIl"][data-x="ankara"]'); dokun('[data-a="oyunBaslat"]'); time.sleep(0.5)
    for _ in range(4): dokun('#modal [data-a="hosgeldin"]')
    S("G.S.ayar.hiz = 0")
    S("H3D.kaliteAyarla('yuksek')"); time.sleep(1.5)
    kontrol('WebGL var', S("H3D.destek()"))
    kontrol('3D tuval', pg.locator('#harita canvas.h3d-tuval').count() == 1)
    pg.screenshot(path=f'{out}/h3d-1.png')
    # Gelişmiş ağ: birkaç şube, hat ve araç
    S("""(() => { const s = G.S; s.seviye = 30; s.para = 5e9; for (const il of ['izmir','istanbul','bursa','konya','antalya','eskisehir']) G.subeAc(s, il);
      Object.values(s.sube).forEach(b => { delete b.kurulum; b.seviye = 3; }); s.sube.ankara.merkez = true; s.sube.istanbul.merkez = true; G.subeAc(s, 'kayseri');
      for (const [a, b] of [['ankara','istanbul'],['ankara','izmir'],['ankara','konya'],['istanbul','bursa'],['konya','antalya'],['ankara','eskisehir']]) { G.hatKur(s, a, b); }
      for (const il of Object.keys(s.sube)) if (!s.sube[il].kurulum) G.aracAl(s, 'panelvan', { t: 's', il }, 3, true);
      s.hat.forEach(h => { G.aracAl(s, 'tir', { t: 'h', id: h.id }, 2, true); G.aracAl(s, 'kamyon', { t: 'h', id: h.id }, 1, true); });
      s.arac.forEach(a => delete a.teslim); s.ayar.hiz = 3; G.ilerle(s, 9); return s.hat.length; })()""")
    pg.evaluate("() => G.UI_devam && G.UI_devam()"); time.sleep(2.5)
    kontrol('Hat sayısı', S("G.S.hat.length") >= 4, S("G.S.hat.length"))
    pg.screenshot(path=f'{out}/h3d-2.png')
    S("H3D.anindaMerkezle('ankara', 260)"); time.sleep(2.5); pg.screenshot(path=f'{out}/h3d-3.png')
    S("H3D.anindaMerkezle('istanbul', 120)"); time.sleep(2.5); pg.screenshot(path=f'{out}/h3d-4.png')
    # 3D'de ile dokunma: ekranın ortasındaki il açılmalı
    S("(() => { document.querySelectorAll('#modal').forEach(m => m.classList.remove('acik')); })()")
    S("H3D.anindaMerkezle('konya', 300)"); time.sleep(1.5)
    r = pg.evaluate("() => { const c = document.querySelector('#harita canvas').getBoundingClientRect(); return [c.left + c.width / 2, c.top + c.height * 0.45]; }")
    pg.touchscreen.tap(r[0], r[1]); time.sleep(0.8)
    kontrol('3D il dokunuşu sayfa açar', S("!!document.querySelector('#sheet.acik') || !!(document.querySelector('#sheet') && document.querySelector('#sheet').classList.contains('ac'))") or len(pg.text_content('#sheet') or '') > 20, (pg.text_content('#sheet') or '')[:60])
    pg.screenshot(path=f'{out}/h3d-5.png')
    # 2D'ye geçiş ayarı
    S("(() => { H3D.tercihYaz('2d'); })()"); pg.evaluate("() => G.UI_devam && G.UI_devam()")
    notlar.append('fps ' + str(S("JSON.stringify(H3D.kaliteBilgi())")))
    b.close()
print('\n'.join(notlar)); print('HATALAR:'); print('\n'.join(hatalar) if hatalar else 'yok')
