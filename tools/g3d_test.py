"""3D araç galerisi testi. Kullanım: python3 -I tools/a23_ui_test.py <klasor> [w] [h]"""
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
    S("(() => { const s = G.S; s.seviye = 30; s.para = 5e9; s.gem = 500; s.sube.ankara.seviye = 5; G.aracAl(s, 'kamyonet', { t: 's', il: 'ankara' }, 1, true); s.arac.forEach(a => delete a.teslim); const a = s.arac[s.arac.length - 1]; a.don = { sogutucu: true, kam: true, nav: true }; })()")
    dokun('#nav-filo', 'filo'); time.sleep(0.5)
    dokun('[data-a="aracAlAc"]', 'araç al'); time.sleep(1.2)
    kontrol('Araç al: 3D tuval', pg.locator('#sheet .g3d canvas').count() == 1)
    pg.screenshot(path=f'{out}/g3d-al-panelvan.png')
    for tip in ['tir', 'ucak', 'moto', 'kamyon', 'epanel']:
        dokun(f'[data-a="alimTip"][data-x="{tip}"]', tip); time.sleep(1.0)
        kontrol(f'{tip} modeli', S("G3D && document.querySelector('#sheet .g3d').dataset.g3d.startsWith('" + tip + "|')"))
        pg.screenshot(path=f'{out}/g3d-al-{tip}.png')
    # sürükleyerek çevirme
    bb = pg.locator('#sheet .g3d').bounding_box()
    pg.mouse.move(bb['x'] + 60, bb['y'] + 100); pg.mouse.down(); pg.mouse.move(bb['x'] + 260, bb['y'] + 100, steps=8); pg.mouse.up(); time.sleep(0.3)
    dokun('[data-a="sheetKapat"]', 'kapat'); time.sleep(0.4)
    # araç ayrıntısı (donanımlı kamyonet)
    S("(() => { const a = G.S.arac[G.S.arac.length - 1]; document.querySelector('[data-a=\"aracAc\"][data-x=\"' + a.id + '\"]') ? 0 : 0; })()")
    aid = S("G.S.arac[G.S.arac.length - 1].id")
    pg.evaluate("id => { const b = document.querySelector('[data-a=\"aracAc\"][data-x=\"' + id + '\"]'); if (b) b.click(); }", aid); time.sleep(1.2)
    kontrol('Araç ayrıntısı: 3D', pg.locator('#sheet .g3d canvas').count() == 1 and 'sogutucu' in (S("document.querySelector('#sheet .g3d') && document.querySelector('#sheet .g3d').dataset.g3d") or ''))
    pg.screenshot(path=f'{out}/g3d-detay.png')
    dokun('[data-a="sheetKapat"]', 'kapat'); time.sleep(0.4)
    dokun('#nav-market', 'market'); time.sleep(0.6)
    pg.evaluate("() => { const e = document.querySelector('#ekran .g3d'); if (e) e.scrollIntoView(); }"); time.sleep(1.0)
    kontrol('Market kaplama önizleme', pg.locator('#ekran .g3d canvas').count() == 1)
    dokun('[data-a="kaplama"][data-x="mor"]', 'mor'); time.sleep(1.0)
    kontrol('Satın almadan önce önizler', S("!G.S.kaplama.sahip.mor") and 'Gece Moru' in pg.text_content('#ekran'))
    pg.evaluate("() => { const e = document.querySelector('#ekran .g3d'); if (e) e.scrollIntoView(); }"); time.sleep(0.8)
    pg.screenshot(path=f'{out}/g3d-market.png')
    b.close()
print('\n'.join(notlar)); print('HATALAR:'); print('\n'.join(hatalar) if hatalar else 'yok')
