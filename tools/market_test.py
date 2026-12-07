"""Market ekranı dokunmatik testi (tarayıcı test modu: satın almalar sahte işlemle yapılır).
Kullanım: python3 -I tools/market_test.py <cikti_klasoru> [genislik] [yukseklik]"""
import sys, time, os, mimetypes, json
from playwright.sync_api import sync_playwright
out = sys.argv[1]; W = int(sys.argv[2]) if len(sys.argv) > 2 else 390; H = int(sys.argv[3]) if len(sys.argv) > 3 else 844
kok = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
hatalar, notlar = [], []
def kontrol(ad, kosul, detay=''):
    (notlar if kosul else hatalar).append(('✓ ' if kosul else '✗ ') + ad + (f' ({detay})' if detay != '' else ''))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, is_mobile=True, has_touch=True)
    ctx.add_init_script("window.G = window")
    def sun(route):
        yol = route.request.url.split('://', 1)[1].split('/', 1)[1].split('?')[0] or 'index.html'
        dosya = os.path.normpath(os.path.join(kok, yol))
        if not dosya.startswith(kok) or not os.path.isfile(dosya): return route.fulfill(status=404, body='')
        route.fulfill(status=200, body=open(dosya, 'rb').read(), content_type=mimetypes.guess_type(dosya)[0] or 'application/octet-stream')
    ctx.route('http://kargohatti.yerel/**', sun)
    pg = ctx.new_page()
    pg.on('console', lambda m: hatalar.append(f'konsol: {m.text}') if m.type == 'error' and '404' not in m.text else None)
    pg.on('pageerror', lambda e: hatalar.append(f'sayfa hatası: {e}'))
    pg.on('dialog', lambda d: d.accept())
    pg.goto('http://kargohatti.yerel/index.html?test=1'); time.sleep(0.8)
    def dokun(sec, ad=None):
        try:
            el = pg.locator(sec).first; el.scroll_into_view_if_needed(timeout=2000); bb = el.bounding_box()
            pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); time.sleep(0.4); return True
        except Exception as e:
            hatalar.append(f'dokunulamadı {ad or sec}: {str(e)[:80]}'); return False
    def onayla():
        # Oyunun kendi onay penceresi varsa "evet" düğmesine bas
        for _ in range(3):
            if pg.is_visible('#modal.on'):
                dokun('#modal .kutu button:last-child', 'onay'); time.sleep(0.3)
    S = lambda ifade: pg.evaluate(f"() => {ifade}")
    pg.fill('#ilAraBas', 'izmi'); time.sleep(0.2)
    dokun('[data-a="basIl"][data-x="izmir"]'); dokun('[data-a="oyunBaslat"]'); time.sleep(0.5)
    for _ in range(4): dokun('#modal [data-a="hosgeldin"]')
    dokun('#nav-market'); time.sleep(0.4)
    metin = pg.inner_text('#main')
    kontrol('Kasa takviyesi satılmıyor', 'Kasa takviyesi' not in metin)
    kontrol('Elmasla 2 kat gelir satılmıyor', '1 saat 2 kat' not in metin and '4 saat 2 kat' not in metin)
    kontrol('Patron listesinde gelir artışı yok', 'gelirlere +' not in metin and '+%10' not in metin)
    kontrol('İlk alım bonusu hesap başına açıklaması', 'hesap başına bir kez' in metin)
    kontrol('Başlangıç Paketi görünüyor (ilk dönem)', 'Başlangıç Paketi' in metin)
    pg.screenshot(path=f'{out}/m1-market.png')
    for i, baslik in enumerate(['Patron Kartı', 'Elmasla al', 'Şirket logosu']):
        pg.evaluate("(b) => { const h=[...document.querySelectorAll('#main h3, #main b')].find(x=>x.textContent.trim().startsWith(b)); if(h) h.scrollIntoView({block:'start'}) }", baslik); time.sleep(0.3)
        pg.screenshot(path=f'{out}/m1-{i}.png')
    # Başlangıç Paketi
    p0 = S('S_para = G.S.para'); g0 = S('G.S.gem'); a0 = S('G.S.arac.length')
    dokun('[data-a="satinAl"][data-x="baslangic"]', 'başlangıç'); time.sleep(0.5)
    kontrol('Başlangıç: +250 elmas', S('G.S.gem') - g0 == 250, S('G.S.gem') - g0)
    kontrol('Başlangıç: +250.000 ₺', round(S('G.S.para') - p0) == 250000, S('G.S.para') - p0)
    kontrol('Başlangıç: araç verilmez', S('G.S.arac.length') == a0)
    kontrol('Başlangıç kartı satın alınca kaybolur', pg.locator('[data-a="satinAl"][data-x="baslangic"]').count() == 0)
    # İlk elmas alımı
    g1 = S('G.S.gem'); dokun('[data-a="satinAl"][data-x="gem_s"]', 'elmas'); time.sleep(0.5)
    kontrol('İlk elmas alımı 2 kat', S('G.S.gem') - g1 == 160, S('G.S.gem') - g1)
    g2 = S('G.S.gem'); dokun('[data-a="satinAl"][data-x="gem_l"]', 'elmas2'); time.sleep(0.5)
    kontrol('İkinci elmas alımı 1 kat', S('G.S.gem') - g2 == 1200, S('G.S.gem') - g2)
    kontrol('Bonus etiketi kalktı', 'İlk alımda 2 kat' not in pg.inner_text('#main'))
    # Logo satın al ve seç
    g3 = S('G.S.gem'); dokun('[data-a="kozmetik"][data-x="logo:roket"]', 'logo'); time.sleep(0.3); onayla(); time.sleep(0.3)
    kontrol('Logo elmasla alındı', S('G.S.logo.sahip.roket === true') and g3 - S('G.S.gem') == 80, g3 - S('G.S.gem'))
    kontrol('Logo üst çubukta görünüyor', pg.inner_text('[data-v="logo"]') == '🚀', pg.inner_text('[data-v="logo"]'))
    dokun('[data-a="kozmetik"][data-x="tema:orman"]', 'tema'); time.sleep(0.3); onayla(); time.sleep(0.3)
    kontrol('Harita teması uygulandı', S('document.body.dataset.tema') == 'orman', S('document.body.dataset.tema'))
    # Patron kozmetiği aboneliksiz seçilemez
    dokun('[data-a="kozmetik"][data-x="logo:patron"]', 'patron logo'); time.sleep(0.3)
    kontrol('Aboneliksiz Patron logosu seçilemez', S('G.etkinLogo(G.S)') == 'roket')
    # Elmas marketi: bakım günde 1
    dokun('[data-a="gemHarca"][data-x="bakim"]', 'bakım1'); time.sleep(0.3)
    g4 = S('G.S.gem'); dokun('[data-a="gemHarca"][data-x="bakim"]', 'bakım2'); time.sleep(0.3)
    kontrol('Bakım günde 1 kez', S('G.S.gem') == g4)
    # Patron Kartı
    dokun('[data-a="satinAl"][data-x="patron"]', 'patron'); time.sleep(0.6)
    kontrol('Patron aktif', S('G.patronAktif(G.S)'))
    kontrol('Patron gelir çarpanı 1', S('G.gelirCarpan(G.S)') == 1)
    kontrol('Patron rozeti üst çubukta', S("document.querySelector('[data-v=logo]').classList.contains('patron')"))
    g5 = S('G.S.gem'); dokun('[data-a="patronGem"]', 'patron günlük'); time.sleep(0.3)
    kontrol('Patron günlük 15 elmas', S('G.S.gem') - g5 == 15, S('G.S.gem') - g5)
    dokun('[data-a="patronGem"]', 'patron günlük 2'); time.sleep(0.3)
    kontrol('Patron günlük ödülü günde bir kez', S('G.S.gem') - g5 == 15)
    dokun('[data-a="patronRapor"]', 'rapor'); time.sleep(0.6)
    rapor = pg.inner_text('#sheet') if pg.is_visible('#sheet') else ''
    kontrol('Patron raporu açıldı', 'Şube performansı' in rapor and 'Hat dengesi' in rapor)
    pg.screenshot(path=f'{out}/m2-rapor.png')
    pg.evaluate("() => { document.querySelector('#perde').click() }"); time.sleep(0.6)
    # Abonelik bitince Patron logosu varsayılana döner
    dokun('[data-a="kozmetik"][data-x="logo:patron"]', 'patron logo seç'); time.sleep(0.3)
    kontrol('Abonelikte Patron logosu seçildi', S('G.etkinLogo(G.S)') == 'patron')
    S('G.S.market.patronBitis = Date.now() - 1000'); time.sleep(1.2)
    kontrol('Abonelik bitince logo varsayılana döner', pg.inner_text('[data-v="logo"]') == '📦', pg.inner_text('[data-v="logo"]'))
    kontrol('Patron Siyahı kalıcı', S('G.S.kaplama.sahip.patron === true'))
    # Saat geri alma: günlük ödüller bekletilir
    S("G.S.zaman.enIleri = Date.now() + 5*3600e3"); S("G.S.odul.girisTarih = ''")
    dokun('[data-a="gorevler"]', 'görevler'); time.sleep(0.5)
    notlar.append('görev sheet: ' + (pg.inner_text('#sheet')[:160].replace('\n',' | ') if pg.is_visible('#sheet') else 'kapalı'))
    kontrol('Saat geri alınmışken giriş ödülü kapalı', 'Yarın yine gel' in pg.inner_text('#sheet'))
    g6 = S('G.S.gem'); S("document.querySelector('[data-a=girisAl]') && document.querySelector('[data-a=girisAl]').click()"); time.sleep(0.3)
    kontrol('Saat geri alınmışken giriş ödülü verilmez', S('G.S.gem') == g6)
    # Kayıt: diskteki kayıt sürüm 2 ve geçerli
    S('G.kaydetHemen()'); time.sleep(0.5)
    k = S("JSON.parse(localStorage.getItem('kargohatti_kayit_v1'))")
    kontrol('Kayıt güncel sürümde', k and k.get('v') == S('G.KAYIT_SURUMU'))
    kontrol('Yedek kayıt var', S("!!localStorage.getItem('kargohatti_yedek_v1')"))
    # Bozuk ana kayıtla yeniden açılış: yedekten kurtarma ekranı
    # Sayfa kapanırken oyun kaydı yeniden yazar (doğru davranış); bozulmayı kapanıştan sonra taklit etmek için yazmayı durdur
    S("G.Depo.kaydet = async () => true")
    S("localStorage.setItem('kargohatti_kayit_v1', '{bozuk')")
    notlar.append('yedek uzunluk: ' + str(S("(localStorage.getItem('kargohatti_yedek_v1')||'').length")))
    pg.reload(); time.sleep(1.2)
    notlar.append('durum: ' + str(S('G.Depo && G.Depo.durum')) + ' modal: ' + (pg.inner_text('#modal')[:80] if pg.is_visible('#modal.on') else 'yok'))
    kontrol('Bozuk kayıtta yedekten açılır', S("G.Depo.durum") == 'yedek' and pg.is_visible('#modal.on') and 'Kayıt kurtarıldı' in pg.inner_text('#modal'))
    pg.screenshot(path=f'{out}/m3-kurtarma.png')
    b.close()
print('\n'.join(notlar))
print('HATALAR:'); print('\n'.join(hatalar) if hatalar else 'yok')
