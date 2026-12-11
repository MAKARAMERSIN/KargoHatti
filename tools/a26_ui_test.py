"""A2-6 arayüz testi: yönetim paneli. Kullanım: python3 -I tools/a23_ui_test.py <klasor> [w] [h]"""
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
    dokun('[data-a="haritaMod"][data-x="yonetim"]', 'yönetim'); time.sleep(0.5)
    m = pg.text_content('#main')
    kontrol('Panel açıldı (gün 1)', 'Şirket değeri' in m and '81 il hedefi' in m and 'Yapılacaklar' in m and 'Pazar sıralaması' in m)
    kontrol('İlk gün boş dağılım notu', 'İlk gün bitince' in m)
    pg.screenshot(path=f'{out}/a26-gun1.png')
    # Gelişmiş şirket: birkaç gün oyna, yönetici/yatırım/teklif kur
    S("""(() => { const s = G.S; s.seviye = 14; s.para = 4e8; s.prestij.puan = 420; for (let i = 0; i < 9; i++) G.ilerle(s, 24);
      G.yonAdayYenile(s); G.yonIseAl(s, 'filo', s.yonAday.filo[0].id); G.yatirimBaslat(s, 'atolye');
      s.kredi.push({ id: 991, anapara: 1e6, kalan: 5e5, taksit: 1, faizGun: 0.001, gun: 30, basGun: s.gun, odenenFaiz: 0 }); })()""")
    dokun('[data-a="haritaMod"][data-x="op"]', 'op'); time.sleep(0.3); dokun('[data-a="haritaMod"][data-x="yonetim"]', 'yönetim'); time.sleep(0.5)
    m = pg.text_content('#main')
    kontrol('Gelir dağılımı', 'Gelir kaynakları' in m and 'Teslimat' in m and 'En büyük giderler' in m)
    kontrol('Kredi önerisi', 'kredileri kapatıp' in m)
    kontrol('Boş yönetici önerisi', 'görevi boş' in m)
    kontrol('İnşaat durumu', 'Merkezi Bakım Atölyesi 1. kademe inşaatı' in m)
    kontrol('Filo müdürü listede', '★' in m)
    pg.screenshot(path=f'{out}/a26-panel.png', full_page=True)
    dokun('[data-a="yoneticiAc"]', 'yöneticiler önerisi'); time.sleep(0.4)
    kontrol('Öneri düğmesi sayfa açar', 'Yöneticiler' in pg.text_content('#sheet'))
    dokun('#sheet [data-a="sheetKapat"], #sheet .kapat', 'kapat'); time.sleep(0.3)
    dokun('[data-a="haritaMod"][data-x="harita"]', 'harita'); time.sleep(0.5)
    kontrol('Haritaya dönüş', pg.locator('svg').count() > 0 and 'Şirket değeri' not in pg.text_content('#main'))
    b.close()
print('\n'.join(notlar)); print('HATALAR:'); print('\n'.join(hatalar) if hatalar else 'yok')
