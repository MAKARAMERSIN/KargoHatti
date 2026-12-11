"""A4 arayüz testi. Kullanım: python3 -I tools/a23_ui_test.py <klasor> [w] [h]"""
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
    pg.fill('#ilAraBas', 'edi'); time.sleep(0.2)
    dokun('[data-a="basIl"][data-x="edirne"]'); dokun('[data-a="oyunBaslat"]'); time.sleep(0.5)
    for _ in range(4): dokun('#modal [data-a="hosgeldin"]')
    S("G.S.ayar.hiz = 0")
    S("""(() => { const s = G.S; s.seviye = 30; s.para = 6e10; s.prestij.puan = 700; s.sube.edirne.seviye = 4; s.seviye = 80; G.subeAc(s, 'istanbul'); delete s.sube.istanbul.kurulum; s.seviye = 30;
      G.hatKur(s, 'edirne', 'istanbul'); G.aracAl(s, 'tir', { t: 'h', id: s.hat[0].id }, 2, true); s.arac.forEach(a => delete a.teslim); s.rakip[1].kasa = -5e6; })()""")
    dokun('#nav-ag', 'ağ'); time.sleep(0.5)
    kontrol('Uluslararası ve holding düğmeleri', pg.locator('[data-a="disAc"]').count() == 1 and pg.locator('[data-a="holdingAc"]').count() == 1)
    dokun('[data-a="disAc"]', 'uluslararası'); time.sleep(0.5)
    m = pg.text_content('#sheet'); kontrol('Kapılar listelenir', 'Kapıkule Sınır Kapısı' in m and 'Mersin Limanı' in m and 'Döviz kuru' in m)
    dokun('[data-a="kapiAc"][data-x="kapikule"]', 'kapı aç'); time.sleep(0.4); dokun('#modal .btn:not(.ikincil)', 'onay'); time.sleep(0.5)
    kontrol('Gümrük ofisi açıldı', S("!!G.S.dis.kapikule"))
    dokun('[data-a="kapiTirVer"][data-x="kapikule"]', 'tır gönder'); time.sleep(0.5)
    kontrol('Tır kapıya gitti', S("G.kapiAraclari(G.S, 'kapikule').length") == 1)
    pg.screenshot(path=f'{out}/a4-dis.png')
    dokun('[data-a="sheetKapat"]', 'kapat'); time.sleep(0.3)
    dokun('[data-a="rakipAc"]', 'rakipler'); time.sleep(0.5)
    kontrol('Satın alma kartı', 'Şirketi satın al' in pg.text_content('#sheet'))
    rid = S("G.S.rakip[1].id")
    pg.evaluate("id => { const b = document.querySelector('[data-a=\"rakipAl\"][data-x=\"' + id + '\"]'); if (b) b.scrollIntoView(); }", rid); time.sleep(0.3)
    dokun(f'[data-a="rakipAl"][data-x="{rid}"]', 'rakip al'); time.sleep(0.4); dokun('#modal .btn:not(.ikincil)', 'onay'); time.sleep(0.6)
    kontrol('Rakip satın alındı', S("!!G.S.rakip[1].satinAlindi"))
    pg.screenshot(path=f'{out}/a4-rakip.png')
    S("(() => { document.querySelector('#modal').classList.remove('on'); G.S.seviye = 40; })()")
    dokun('[data-a="sheetKapat"]', 'kapat'); time.sleep(0.3); dokun('[data-a="holdingAc"]', 'holding'); time.sleep(0.5)
    dokun('[data-a="holdingKur"]', 'holding kur'); time.sleep(0.4); dokun('#modal .btn:not(.ikincil)', 'onay'); time.sleep(0.5)
    kontrol('Holding kuruldu', S("!!G.S.holding"))
    dokun('[data-a="istirakAl"][data-x="gumruk"]', 'iştirak'); time.sleep(0.4); dokun('#modal .btn:not(.ikincil)', 'onay'); time.sleep(0.5)
    kontrol('İştirak alındı', S("!!(G.S.holding && G.S.holding.istirak.gumruk)"))
    pg.screenshot(path=f'{out}/a4-holding.png')
    b.close()
print('\n'.join(notlar)); print('HATALAR:'); print('\n'.join(hatalar) if hatalar else 'yok')
