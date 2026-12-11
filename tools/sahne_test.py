"""3D şube sahnesi testi. Kullanım: python3 -I tools/a23_ui_test.py <klasor> [w] [h]"""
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
    S("""(() => { const s = G.S; s.seviye = 30; s.para = 5e9; const b = s.sube.ankara; b.seviye = 5; b.merkez = true; b.ayirim = true; b.depo = 3;
      G.aracAl(s, 'panelvan', { t: 's', il: 'ankara' }, 4, true); G.aracAl(s, 'kamyonet', { t: 's', il: 'ankara' }, 2, true);
      G.subeAc(s, 'konya'); delete s.sube.konya.kurulum; G.hatKur(s, 'ankara', 'konya'); G.aracAl(s, 'tir', { t: 'h', id: s.hat[0].id }, 2, true);
      s.arac.forEach(a => delete a.teslim); s.arac[1].kaplama = 'mor'; G.subeAc(s, 'izmir'); })()""")
    pg.evaluate("() => G.UI_devam && G.UI_devam()"); time.sleep(0.5)
    dokun('#nav-ag', 'ağ'); time.sleep(0.5)
    pg.evaluate("() => { const e = [...document.querySelectorAll('[data-a=\"ilAc\"]')].find(x => x.dataset.x === 'ankara'); if (e) e.click(); }"); time.sleep(1.5)
    kontrol('Şube sahnesi tuvali', pg.locator('#sheet .g3d-sahne canvas').count() == 1, S("document.querySelector('#sheet .g3d') && document.querySelector('#sheet .g3d').dataset.g3d"))
    pg.screenshot(path=f'{out}/sahne-ankara.png'); time.sleep(2.0); pg.screenshot(path=f'{out}/sahne-ankara-2.png')
    dokun('[data-a="sheetKapat"]', 'kapat'); time.sleep(0.4)
    pg.evaluate("() => { const e = [...document.querySelectorAll('[data-a=\"ilAc\"]')].find(x => x.dataset.x === 'izmir'); if (e) e.click(); }"); time.sleep(1.5)
    kontrol('Kurulumdaki şube sahnesi', '1|' in (S("document.querySelector('#sheet .g3d') && document.querySelector('#sheet .g3d').dataset.g3d") or '') )
    pg.screenshot(path=f'{out}/sahne-izmir.png')
    b.close()
print('\n'.join(notlar)); print('HATALAR:'); print('\n'.join(hatalar) if hatalar else 'yok')
