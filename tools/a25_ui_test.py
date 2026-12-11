"""A2-5 arayüz testi: yöneticiler. Kullanım: python3 -I tools/a23_ui_test.py <klasor> [w] [h]"""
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
    S("(() => { const s = G.S; s.seviye = 12; s.para = 5e8; s.gem = 200; })()")
    dokun('#nav-ag', 'ağ'); time.sleep(0.4)
    dokun('[data-a="yoneticiAc"]', 'yöneticiler'); time.sleep(0.5)
    m = pg.text_content('#sheet')
    kontrol('Sayfa açıldı', 'Yöneticiler' in m and 'Filo Müdürü' in m and 'Finans Müdürü' in m and 'Adaylar' in m)
    kontrol('Patron profili kilitli bilgi', 'Patron Kartı ile' in m)
    pg.screenshot(path=f'{out}/a25-yoneticiler.png')
    dokun('[data-a="yonAl"][data-x^="operasyon|"]', 'operasyon al'); time.sleep(0.4)
    dokun('#modal .btn:not(.ikincil)', 'onay'); time.sleep(0.5)
    kontrol('Operasyon müdürü işe alındı', S("!!G.yonetici(G.S, 'operasyon')"))
    m = pg.text_content('#sheet')
    kontrol('Politika seçenekleri görünür', 'Kriz kararları' in m and 'Bana sor' in m and 'Spot yükler' in m)
    dokun('[data-a="politika"][data-x="kriz|guvenli"]', 'güvenli'); time.sleep(0.4)
    kontrol('Politika değişti', S("G.politika(G.S, 'kriz')") == 'guvenli' and 'Para yettikçe hep önlem alınır.' in pg.text_content('#sheet'))
    S("(() => { G.S.bekleyenOlay = null; G.olayUret(G.S); G.krizOto(G.S); })()")
    kontrol('Kriz otomatik çözüldü', S("G.S.bekleyenOlay") is None and S("G.S.ist.otoKarar") == 1)
    pg.screenshot(path=f'{out}/a25-politika.png')
    S("(() => { G.S.market.patronBitis = Date.now() + 864e5; })()"); pg.evaluate("() => G.UI_devam && G.UI_devam()")
    dokun('#sheet [data-a="profilKaydet"][data-x="0"]', 'profil kaydet'); time.sleep(0.4)
    kontrol('Profil kaydedildi', S("!!(G.S.otoProfil[0] && G.S.otoProfil[0].politika.kriz === 'guvenli')"))
    dokun('[data-a="yonKov"][data-x="operasyon"]', 'çıkar'); time.sleep(0.4)
    dokun('#modal .btn:not(.ikincil)', 'onay çıkar'); time.sleep(0.5)
    kontrol('Yönetici çıkarıldı', S("!G.yonetici(G.S, 'operasyon')"))
    pg.screenshot(path=f'{out}/a25-son.png')
    b.close()
print('\n'.join(notlar)); print('HATALAR:'); print('\n'.join(hatalar) if hatalar else 'yok')
