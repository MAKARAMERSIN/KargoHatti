"""A3 arayüz testi. Kullanım: python3 -I tools/a23_ui_test.py <klasor> [w] [h]"""
import sys, time, os, mimetypes
from playwright.sync_api import sync_playwright
out = sys.argv[1]; W = int(sys.argv[2]) if len(sys.argv) > 2 else 390; H = int(sys.argv[3]) if len(sys.argv) > 3 else 844
kok = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
hatalar, notlar = [], []
def kontrol(ad, k, d=''): (notlar if k else hatalar).append(('✓ ' if k else '✗ ') + ad + (f' ({d})' if d != '' else ''))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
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
    S("(() => { const s = G.S; s.seviye = 14; s.para = 4e8; s.gem = 500; for (let i = 0; i < 6; i++) G.ilerle(s, 24); })()")
    dokun('[data-a="gorevler"]', 'görevler'); time.sleep(0.6)
    m = pg.text_content('#sheet')
    kontrol('Etkinlik kartı', 'Haftalık etkinlik:' in m and 'Bronz' not in m or '🥉' in m)
    kontrol('Sezon kartı', 'Sezonu' in m and 'Kademe' in m)
    kontrol('Giriş serisi', 'gün seri' in m and 'Sadakat Mavisi' in m)
    pg.screenshot(path=f'{out}/a3-gorevler.png')
    dokun('[data-a="girisAl"]', 'giriş al'); time.sleep(0.5)
    kontrol('Giriş ödülü alındı', S("G.S.odul.girisSeri") == 1)
    S("(() => { G.S.etkinlik.puan = 500; G.S.sezon.puan = 700; })()")
    dokun('[data-a="gorevSek"][data-x="gunluk"]', 'günlük sekmesi'); time.sleep(0.5)
    dokun('[data-a="etkinlikOdul"][data-x="bronz"]', 'bronz'); time.sleep(0.4)
    kontrol('Etkinlik bronz alındı', S("!!G.S.etkinlik.alinan.bronz"))
    dokun('[data-a="sezonHepsi"]', 'sezon hepsi'); time.sleep(0.4)
    kontrol('Sezon ödülleri alındı', S("Object.keys(G.S.sezon.alinan).length") == 4, S("JSON.stringify(G.S.sezon.alinan)"))
    pg.screenshot(path=f'{out}/a3-gorevler-2.png')
    dokun('[data-a="sheetKapat"]', 'kapat'); time.sleep(0.3)
    dokun('#nav-market', 'market'); time.sleep(0.5)
    m = pg.text_content('#ekran')
    kontrol('Koleksiyon ve bina bölümü', 'Koleksiyon' in m and 'Şube binası' in m and 'Neon Gece' in m)
    pg.evaluate("() => { const e = [...document.querySelectorAll('h3')].find(h => h.textContent.includes('Şube binası')); if (e) e.scrollIntoView(); }"); time.sleep(0.3)
    dokun('[data-a="kozmetik"][data-x="bina:neon"]', 'neon'); time.sleep(0.4)
    dokun('#modal .btn:not(.ikincil)', 'onay'); time.sleep(0.5)
    kontrol('Neon bina alındı ve seçildi', S("G.S.bina.sahip.neon && G.etkinBina(G.S) === 'neon'"))
    pg.screenshot(path=f'{out}/a3-market.png')
    b.close()
print('\n'.join(notlar)); print('HATALAR:'); print('\n'.join(hatalar) if hatalar else 'yok')
