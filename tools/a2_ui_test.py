"""A2 arayüz testi: pazar payı ve rakipler ekranı. Kullanım: python3 -I tools/a2_ui_test.py <klasor> [w] [h]"""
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
    pg.fill('#ilAraBas', 'ist'); time.sleep(0.2)
    dokun('[data-a="basIl"][data-x="istanbul"]'); dokun('[data-a="oyunBaslat"]'); time.sleep(0.5)
    for _ in range(4): dokun('#modal [data-a="hosgeldin"]')
    S("G.S.ayar.hiz = 0")
    dokun('#nav-ag', 'ağ'); time.sleep(0.4)
    kontrol('Ağ ekranında pazar ve prestij düğmeleri', 'Pazar ·' in pg.inner_text('#main') and 'Prestij' in pg.inner_text('#main'))
    dokun('[data-a="rakipAc"]', 'rakipler'); time.sleep(0.5)
    sh = pg.text_content('#sheet') or ''
    kontrol('Rakipler ekranı', 'Türkiye geneli pazar payı' in sh and 'Yıldırım Kargo' in sh and 'Prestij Lojistik' in sh and 'Anadolu Ekspres' in sh)
    pg.screenshot(path=f'{out}/a2-rakip.png')
    pg.evaluate("() => document.querySelector('#perde').click()"); time.sleep(0.6)
    dokun('[data-a="agSek"][data-x="sube"]'); dokun('[data-a="ilAc"][data-x="istanbul"]', 'istanbul'); time.sleep(0.5)
    sh = pg.text_content('#sheet') or ''
    kontrol('Şube ekranında pazar payı', 'Pazar payı' in sh and 'Sen' in sh and 'Yıldırım Kargo' in sh)
    pg.screenshot(path=f'{out}/a2-pazar.png')
    pg.evaluate("() => document.querySelector('#perde').click()"); time.sleep(0.6)
    dokun('[data-a="prestijAc"]', 'prestij'); time.sleep(0.5)
    sh = pg.text_content('#sheet') or ''
    kontrol('Prestij ekranı', 'Prestiji oluşturanlar' in sh and 'Zamanında teslim' in sh and 'Soğuk zincir' in sh)
    pg.screenshot(path=f'{out}/a2-prestij.png')
    pg.evaluate("() => document.querySelector('#perde').click()"); time.sleep(0.6)
    S("(() => { G.S.seviye = 5; G.S.teklif = [{ id: 501, firma: 'Teknoport', il: 'istanbul', paket: 300, fiyat: 450, sure: 10, sla: 0.9, tur: 'soguk', ceza: 5000, bonus: 50000, son: G.S.gun + 2 }, { id: 502, firma: 'Moda Dolabı', il: 'istanbul', paket: 300, fiyat: 470, sure: 10, sla: 0.9, tur: 'degerli', ceza: 5000, bonus: 50000, son: G.S.gun + 2 }]; G.S.prestij.puan = 250; })()")
    dokun('[data-a="agSek"][data-x="anlasma"]', 'anlaşmalar'); time.sleep(0.4)
    m = pg.inner_text('#main')
    kontrol('Teklifte kargo türü ve gereksinim', 'Soğuk zincir' in m and 'soğutucu takmalısın' in m and 'prestij gerekir' in m)
    pg.screenshot(path=f'{out}/a2-teklif.png', full_page=False)
    dokun('[data-a="teklifKabul"][data-x="501"]', 'kabul'); time.sleep(0.4)
    kontrol('Soğutucusuz soğuk zincir reddedildi', S("G.S.anlasma.length") == 0)
    b.close()
print('\n'.join(notlar)); print('HATALAR:'); print('\n'.join(hatalar) if hatalar else 'yok')
