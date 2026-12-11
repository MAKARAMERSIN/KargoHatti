"""Finans çizelgeleri testi. Kullanım: python3 -I tools/a23_ui_test.py <klasor> [w] [h]"""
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
    S("(() => { const s = G.S; s.seviye = 14; s.para = 4e8; for (let i = 0; i < 20; i++) G.ilerle(s, 24); })()")
    dokun('#nav-finans', 'finans'); time.sleep(0.6)
    pg.evaluate("() => { const e = document.querySelector('.grafik-kap'); if (e) e.scrollIntoView({ block: 'center' }); }"); time.sleep(0.4)
    kontrol('Dönem seçici', pg.locator('[data-a="finDonem"]').count() == 3)
    kontrol('Çizgi grafikler', pg.locator('.grafik-kap').count() >= 3, pg.locator('.grafik-kap').count())
    kontrol('Dağılım çubukları', pg.locator('.dg-sat').count() >= 3)
    bb = pg.locator('.grafik-kap svg').first.bounding_box()
    pg.mouse.move(bb['x'] + bb['width'] * 0.6, bb['y'] + bb['height'] * 0.5); time.sleep(0.3)
    ip = pg.locator('.gr-ipucu').first
    kontrol('Dokununca ipucu', ip.is_visible() and 'gün' in ip.inner_text(), ip.inner_text() if ip.is_visible() else '')
    pg.screenshot(path=f'{out}/finans-1.png')
    dokun('[data-a="finDonem"][data-x="7"]', '7 gün'); time.sleep(0.5)
    kontrol('7 günlük dönem', S("JSON.parse(decodeURIComponent(document.querySelector('.grafik-kap').dataset.gr)).e.length") == 7)
    pg.evaluate("() => { const e = [...document.querySelectorAll('.kart')].find(k => k.textContent.includes('nereden geldi')); if (e) e.scrollIntoView({ block: 'start' }); }"); time.sleep(0.4)
    pg.screenshot(path=f'{out}/finans-2.png')
    b.close()
print('\n'.join(notlar)); print('HATALAR:'); print('\n'.join(hatalar) if hatalar else 'yok')
