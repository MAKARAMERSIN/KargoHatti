"""Gerçek dokunuşlarla oynanış testi. Kullanım: python3 -I tools/oyna_test.py <port> <cikti> <genislik> <yukseklik>"""
import sys, time
from playwright.sync_api import sync_playwright
port, out, W, H = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
hatalar, notlar = [], []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, is_mobile=True, has_touch=True)
    ctx.add_init_script("window.G = window")
    if port == 'yerel':
        # Sunucu olmadan: istekler doğrudan proje klasöründen yanıtlanır
        import os, mimetypes
        kok = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
        def sun(route):
            yol = route.request.url.split('://', 1)[1].split('/', 1)[1].split('?')[0] or 'index.html'
            dosya = os.path.normpath(os.path.join(kok, yol))
            if not dosya.startswith(os.path.normpath(kok)) or not os.path.isfile(dosya): return route.fulfill(status=404, body='')
            route.fulfill(status=200, body=open(dosya, 'rb').read(), content_type=mimetypes.guess_type(dosya)[0] or 'application/octet-stream')
        ctx.route('http://kargohatti.yerel/**', sun)
    pg = ctx.new_page()
    pg.on('console', lambda m: hatalar.append(f'{m.type}: {m.text}') if m.type == 'error' and '404' not in m.text else None)
    pg.on('pageerror', lambda e: hatalar.append(f'pageerror: {e}'))
    pg.goto('http://kargohatti.yerel/index.html?test=1' if port == 'yerel' else f'http://127.0.0.1:{port}/index.html?test=1'); time.sleep(0.8)
    def dokun(sec, ad=None):
        try:
            el = pg.locator(sec).first; el.scroll_into_view_if_needed(timeout=2000); bb = el.bounding_box()
            pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); time.sleep(0.35); return True
        except Exception as e:
            hatalar.append(f'dokunulamadı {ad or sec}: {str(e)[:80]}'); return False
    def modal_kapat():
        for _ in range(6):
            if not pg.is_visible('#modal.on'): return
            dokun('#modal .kutu button:last-child', 'modal')
    pg.fill('#ilAraBas', 'anta'); time.sleep(0.2)
    dokun('[data-a="basIl"][data-x="antalya"]'); dokun('[data-a="oyunBaslat"]'); time.sleep(0.5)
    for _ in range(4): dokun('#modal [data-a="hosgeldin"]')
    pg.screenshot(path=f'{out}/a1-ilk.png')
    # header taşma kontrolü
    tasma = pg.evaluate("() => { const u=document.querySelector('.ust'); return [...u.querySelectorAll('.satir')].map(s=>s.scrollWidth-s.clientWidth) }")
    notlar.append(f'üst çubuk taşma: {tasma}')
    # 5x ile bir gün oyna
    dokun('[data-a="hiz"][data-x="5"]')
    pg.evaluate("() => { for(let i=0;i<20;i++) G.ilerle(S,1) }"); time.sleep(1)
    modal_kapat()
    pg.screenshot(path=f'{out}/a2-gun1.png')
    # Nuri ipucu var mı
    notlar.append('nuri: ' + (pg.locator('.nuri p').first.inner_text() if pg.locator('.nuri p').count() else 'yok'))
    # haritada Antalya'ya dokun -> şube sheet
    bb = pg.locator('#il-antalya').bounding_box()
    pg.touchscreen.tap(bb['x'] + bb['width'] * 0.5, bb['y'] + bb['height'] * 0.5); time.sleep(0.6)
    notlar.append('il sheet başlık: ' + (pg.locator('#sheet .bas h2').inner_text() if pg.is_visible('#sheet.on') else 'AÇILMADI'))
    pg.screenshot(path=f'{out}/a3-sube.png')
    dokun('#sheet [data-a="aracAlAc"]'); dokun('#sheet [data-a="aracAl"]'); time.sleep(0.4)
    notlar.append(f'araç sayısı: {pg.evaluate("() => S.arac.length")}')
    # komşu ile (Isparta) - haritadan dokun ve şube aç
    pg.evaluate("() => { S.para += 3e6 }")
    bb = pg.locator('#il-isparta').bounding_box()
    if bb and bb['y'] > 0:
        pg.touchscreen.tap(bb['x'] + bb['width'] * 0.5, bb['y'] + bb['height'] * 0.5); time.sleep(0.6)
        dokun('#sheet [data-a="subeAc"]'); time.sleep(0.4)
    else: notlar.append('Isparta görünmüyor')
    notlar.append(f'şube: {pg.evaluate("() => Object.keys(S.sube)")}')
    pg.screenshot(path=f'{out}/a4-yenisube.png')
    if pg.is_visible('#sheet.on'): dokun('#sheet [data-a="sheetKapat"]')
    # seviye 2'ye kadar ilerle (sheet açıkken seviye modalı)
    pg.evaluate("() => { S.xp = G.xpGerek(S.seviye) - 1; G.ilerle(S, 6) }"); time.sleep(0.8)
    notlar.append('seviye modalı: ' + ('açık' if pg.is_visible('#modal.on') else 'yok'))
    pg.screenshot(path=f'{out}/a5-seviye.png')
    modal_kapat()
    # hat kur UI
    dokun('nav [data-x="ag"]'); dokun('[data-a="agSek"][data-x="hat"]'); dokun('#ekran [data-a="hatKurAc"]')
    dokun('#sheet [data-a="hatKur"]'); time.sleep(0.4)
    dokun('#sheet [data-a="aracAlAc"]'); dokun('#sheet [data-a="aracAl"]')
    notlar.append(f'hat: {pg.evaluate("() => S.hat.map(h => h.a+\'-\'+h.b+\':\'+G.hattakiAraclar(S,h.id).length)")}')
    # hattı kapat -> garaj
    dokun('#ekran [data-a="hatAc"]'); dokun('#sheet [data-a="hatKapat"]'); dokun('#modal [data-a="onay"][data-x="1"]')
    notlar.append(f'garajda: {pg.evaluate("() => G.garajdakiler(S).length")}')
    dokun('nav [data-x="filo"]'); dokun('[data-a="filtre"][data-x="garaj"]')
    pg.screenshot(path=f'{out}/a6-garaj.png')
    # gün sonu + geçiş reklamı (test modu)
    pg.evaluate("() => { S.oyunSuresi = 2000; S.reklam.sonGecis = 0; S.tut.adim = 2; while (S.gun % 2 === 0) G.ilerle(S, 1); }"); time.sleep(0.3)
    notlar.append('geçiş reklamı göründü: ' + str(pg.locator('.testreklam').count() > 0 or (time.sleep(1.6) or pg.locator('.testreklam').count() > 0)))
    time.sleep(2)
    modal_kapat()
    # çevrimdışı
    pg.evaluate("() => { S.netSaatlik = 120000; S.sonAktif = Date.now() - 5*3600e3; document.dispatchEvent(new Event('visibilitychange')); }"); time.sleep(0.6)
    notlar.append('çevrimdışı modal: ' + (pg.locator('#modal .kutu h2').inner_text() if pg.is_visible('#modal.on') else 'yok'))
    pg.screenshot(path=f'{out}/a7-cevrimdisi.png')
    para0 = pg.evaluate("() => S.para")
    dokun('#modal [data-a="reklamOdul"][data-x="cevrim"]'); time.sleep(2.2)
    notlar.append(f'2 kat çevrimdışı eklendi: {round(pg.evaluate("() => S.para") - para0)}')
    # ayarlar ve sıfırlama
    dokun('[data-a="ayarlar"]'); pg.screenshot(path=f'{out}/a8-ayarlar.png')
    dokun('#sheet [data-a="sifirla"]'); dokun('#modal [data-a="onay"][data-x="1"]'); time.sleep(0.6)
    notlar.append('sıfırlama sonrası başlangıç ekranı: ' + str(pg.is_visible('.baslangic')))
    print('\n'.join(notlar)); print('HATALAR:\n' + ('\n'.join(hatalar) or 'yok'))
    b.close()
