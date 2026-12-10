"""A2-3 arayüz testi: ihaleler ve araç kiralama. Kullanım: python3 -I tools/a23_ui_test.py <klasor> [w] [h]"""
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
    # Kurulum: seviye, para, 3 kamyonet, açık bir kiralama teklifi ve bir ihale
    S("""(() => { const s = G.S; s.seviye = 12; s.para = 5e8; s.sube.ankara.seviye = 5; G.aracAl(s, 'kamyonet', { t: 's', il: 'ankara' }, 3, true);
      s.arac.forEach(a => { delete a.teslim; });
      s.tahsis = [{ id: 801, firma: 'Bozkır Gıda', tip: 'kamyonet', adet: 2, sure: 21, gunluk: 28000, gerek: null, bonus: 120000, cayma: 280000, son: s.gun + 3, aktif: false, kalan: 21, eksikGun: 0 }];
      s.prestij.puan = 100; })()""")
    dokun('#nav-ag', 'ağ'); time.sleep(0.3); dokun('[data-a="agSek"][data-x="anlasma"]', 'anlaşmalar'); time.sleep(0.4)
    m = pg.inner_text('#main')
    kontrol('Düşük prestijde ihale kilidi', 'İhaleler 200 prestijde açılır' in m)
    kontrol('Kiralama teklifi görünür', 'Araç kiralama' in m and 'Bozkır Gıda' in m and '3/2' in m, m[:300])
    pg.screenshot(path=f'{out}/a23-kiralama-teklif.png')
    dokun('[data-a="tahsisKabul"][data-x="801"]', 'kiralama kabul'); time.sleep(0.5)
    kontrol('Kiralama kabul edildi', S("G.S.arac.filter(a => a.yer.t === 'a').length") == 2)
    m = pg.inner_text('#main')
    kontrol('Aktif kiralama kartı', 'Erken bitir' in m and '21 gün kaldı' in m)
    # İhale
    S("""(() => { const s = G.S; s.prestij.puan = 450; G.subeAc(s, 'konya'); delete s.sube.konya.kurulum; G.yonlendirmeKur(s);
      s.ihale = [{ id: 811, firma: 'Market Zinciri', sektor: 'Perakende', tur: 'normal', iller: ['ankara', 'konya', 'izmir'], paket: 1800, referans: 290, sure: 30, sla: 0.9, son: s.gun + 2, teklif: null, rakipler: [{ id: 'anadolu', fiyat: 300, puan: 0.9, kap: 1 }], minPrestij: 0 }]; })()""")
    pg.evaluate("() => G.UI_devam && G.UI_devam()"); dokun('[data-a="agSek"][data-x="anlasma"]'); time.sleep(0.4)
    m = pg.text_content('#main')
    kontrol('İhale kartı', 'İhaleler (1)' in m and 'Market Zinciri' in m and 'kazanma şansı' in m)
    pg.screenshot(path=f'{out}/a23-ihale.png')
    sans0 = pg.inner_text('#main').split('kazanma şansı')[1][:6]
    dokun('[data-a="ihaleAdim"][data-x="811|-15"]', '-15'); time.sleep(0.3)
    sans1 = pg.inner_text('#main').split('kazanma şansı')[1][:6]
    kontrol('Fiyat düşünce şans değişti', sans0 != sans1, f'{sans0.strip()} → {sans1.strip()}')
    dokun('[data-a="ihaleTeklif"]', 'teklif ver'); time.sleep(0.4)
    kontrol('Teklif kaydedildi', S("G.S.ihale[0].teklif") == 247, S("G.S.ihale[0].teklif"))
    kontrol('Teklif sonrası bilgi', 'Teklifin:' in pg.inner_text('#main'))
    # Araç ekranı kiralama durumunu gösterir
    S("G.S.ayar.hiz = 0")
    b.close()
print('\n'.join(notlar)); print('HATALAR:'); print('\n'.join(hatalar) if hatalar else 'yok')
