"""A2-4 arayüz testi: kurumsal yatırımlar. Kullanım: python3 -I tools/a23_ui_test.py <klasor> [w] [h]"""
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
    kontrol('Yatırım düğmesi', pg.locator('[data-a="yatirimAc"]').count() == 1)
    dokun('[data-a="yatirimAc"]', 'yatırımlar'); time.sleep(0.5)
    m = pg.text_content('#sheet') if pg.locator('#sheet').count() else pg.text_content('body')
    kontrol('Sayfa açıldı', 'Kurumsal yatırımlar' in m and 'Merkezi Bakım Atölyesi' in m and 'Ulusal reklam kampanyası' in m)
    kontrol('Kilitli yatırım gösterilir', '15. seviyede açılır' in m)
    pg.screenshot(path=f'{out}/a24-yatirimlar.png')
    dokun('[data-a="yatirimYap"][data-x="atolye"]', 'atölye'); time.sleep(0.4)
    dokun('#modal .btn:not(.ikincil)', 'onay'); time.sleep(0.5)
    kontrol('İnşaat başladı', S("G.S.insaat && G.S.insaat.id") == 'atolye', S("JSON.stringify(G.S.insaat)"))
    m = pg.text_content('body')
    kontrol('İnşaat sayacı görünür', '1. kademe inşaatı' in m)
    kontrol('Diğer yatırımlar kapalı', pg.locator('[data-a="yatirimYap"].kapali').count() >= 3)
    pg.screenshot(path=f'{out}/a24-insaat.png')
    dokun('[data-a="hizlandir"][data-x="insaat:x"]', 'elmasla bitir'); time.sleep(0.4)
    if pg.locator('#modal .btn:not(.ikincil)').count() and pg.locator('#modal').is_visible(): dokun('#modal .btn:not(.ikincil)', 'onay2'); time.sleep(0.4)
    kontrol('Elmasla tamamlandı', S("G.yatirimKademe(G.S, 'atolye')") == 1 and S("G.S.insaat") is None)
    kontrol('Kademe etiketi 1/3', '1/3' in pg.text_content('body'))
    dokun('[data-a="kampanya"]', 'kampanya'); time.sleep(0.4)
    kontrol('Kampanya başladı', S("!!G.kampanyaAktif(G.S)") and 'Kampanya sürüyor' in pg.text_content('body'))
    pg.screenshot(path=f'{out}/a24-son.png')
    b.close()
print('\n'.join(notlar)); print('HATALAR:'); print('\n'.join(hatalar) if hatalar else 'yok')
