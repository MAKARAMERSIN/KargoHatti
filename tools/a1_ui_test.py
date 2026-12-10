"""A1 arayüz testi: rota politikası, araç donanımı ve kaskosu, sigorta paneli, ekspertiz.
Kullanım: python3 -I tools/a1_ui_test.py <cikti_klasoru> [genislik] [yukseklik]"""
import sys, time, os, mimetypes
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
            pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); time.sleep(0.45); return True
        except Exception as e:
            hatalar.append(f'dokunulamadı {ad or sec}: {str(e)[:80]}'); return False
    def kapat():
        pg.evaluate("() => document.querySelector('#perde').click()"); time.sleep(0.6)
    S = lambda ifade: pg.evaluate(f"() => ({ifade})")
    pg.fill('#ilAraBas', 'ank'); time.sleep(0.2)
    dokun('[data-a="basIl"][data-x="ankara"]'); dokun('[data-a="oyunBaslat"]'); time.sleep(0.5)
    for _ in range(4): dokun('#modal [data-a="hosgeldin"]')
    S("G.S.ayar.hiz = 0"); S("G.S.para = 900000000"); S("G.S.seviye = 8")
    S("G.subeAc(G.S, 'konya')"); S("G.sureKisalt(G.S, 'sube', 'konya')")
    S("G.hatKur(G.S, 'ankara', 'konya')"); S("G.aracAl(G.S, 'kamyon', {t:'h', id: G.S.hat[0].id}, 1, true)")
    S("G.S.arac.forEach(a => { delete a.teslim; })")
    # --- Hat ekranı: rota ---
    dokun('#nav-ag', 'ağ'); dokun('[data-a="agSek"][data-x="hat"]', 'hatlar'); time.sleep(0.3)
    hid = S("G.S.hat[0].id")
    dokun(f'[data-a="hatAc"][data-x="{hid}"]', 'hat') or S(f"document.querySelector('[data-x=\"{hid}\"]')")
    time.sleep(0.5)
    sh = pg.inner_text('#sheet') if pg.is_visible('#sheet') else ''
    kontrol('Hat ekranında rota politikası', 'Rota politikası' in sh, sh[:80])
    dokun(f'[data-a="rotaSec"][data-x="{hid}:hizli"]', 'hızlı rota')
    kontrol('Rota hızlı yapıldı', S("G.S.hat[0].rota") == 'hizli')
    pg.screenshot(path=f'{out}/a1-rota.png')
    kapat()
    # --- Araç ekranı: kasko ve donanım ---
    dokun('#nav-filo', 'filo'); time.sleep(0.4)
    aid = S("G.S.arac.find(a => a.tip === 'panelvan').id")
    dokun(f'[data-a="aracAc"][data-x="{aid}"]', 'araç'); time.sleep(0.5)
    sh = pg.inner_text('#sheet') if pg.is_visible('#sheet') else ''
    kontrol('Araç ekranında donanım ve kasko', 'Donanım' in sh and 'Kasko' in sh)
    p0 = S("G.S.para"); dokun(f'[data-a="donanimTak"][data-x="{aid}:raf"]', 'raf')
    kontrol('Donanım takıldı (raf)', S(f"G.S.arac.find(a => a.id === {aid}).don.raf === true") and S("G.S.para") < p0)
    dokun(f'[data-a="kaskoArac"][data-x="{aid}"]', 'kasko')
    kontrol('Araç başına kasko açıldı', S(f"G.S.arac.find(a => a.id === {aid}).kasko === true"))
    pg.screenshot(path=f'{out}/a1-arac.png')
    kapat()
    # --- Sigorta paneli ---
    dokun('#nav-finans', 'finans'); time.sleep(0.4)
    dokun('[data-a="sigortaAc"]', 'sigorta'); time.sleep(0.5)
    sh = pg.text_content('#sheet') if pg.is_visible('#sheet') else ''
    kontrol('Sigorta paneli açıldı', 'Kasko paketi' in sh and 'Yük sigortası' in sh and 'Filo donanımı' in sh)
    dokun('[data-a="kaskoPaket"][data-x="tam"]', 'tam paket'); kontrol('Kasko paketi seçildi', S("G.S.ayar.kaskoPaket") == 'tam')
    dokun('[data-a="yukSigorta"][data-x="tum"]', 'yük tüm'); kontrol('Yük sigortası seçildi', S("G.S.ayar.yukSigorta") == 'tum')
    dokun('[data-a="kaskoToplu"][data-x="1"]', 'tümüne kasko'); kontrol('Tüm filoya kasko', S("G.S.arac.every(a => a.kasko)"))
    dokun('[data-a="donanimToplu"][data-x="nav"]', 'toplu nav'); kontrol('Toplu navigasyon', S("G.S.arac.every(a => a.don.nav)"))
    dokun('[data-a="rotaToplu"][data-x="guvenli"]', 'tüm güvenli'); kontrol('Tüm hatlar güvenli', S("G.S.hat.every(h => h.rota === 'guvenli')"))
    pg.screenshot(path=f'{out}/a1-sigorta.png')
    kapat()
    # --- Ekspertiz ---
    S("G.S.ikinciEl.unshift({ id: 9001, tip: 'panelvan', yas: 300, durum: 72, km: 40000, fiyat: 420000, kusur: 'motor', don: { kam: true }, sehir: 'Bursa' })")
    dokun('#nav-filo', 'filo'); dokun('[data-a="filoSek"][data-x="pazar"]', 'ikinci el'); time.sleep(0.4)
    dokun('[data-a="ilanAl"][data-x="9001"]', 'ilan'); time.sleep(0.5)
    sh = pg.inner_text('#sheet') if pg.is_visible('#sheet') else ''
    kontrol('İlanda ekspertiz seçeneği', 'Ekspertiz yaptır' in sh)
    dokun('[data-a="ekspertiz"][data-x="9001"]', 'ekspertiz'); time.sleep(0.4)
    sh = pg.inner_text('#sheet') if pg.is_visible('#sheet') else ''
    kontrol('Ekspertiz raporu ve indirim', 'Ekspertiz raporu' in sh and S("G.S.ikinciEl.find(x => x.id === 9001).fiyat") == 357000, S("G.S.ikinciEl.find(x => x.id === 9001).fiyat"))
    pg.screenshot(path=f'{out}/a1-ekspertiz.png')
    dokun('[data-a="ilanAlOnay"][data-x="9001"]', 'satın al'); time.sleep(0.4)
    kontrol('Kusuru bilinen araç alındı', S("G.S.arac.some(a => a.zayif && a.don.kam)"))
    # --- Depo ---
    kapat()
    S("G.S.sube.ankara.dagQ.push({ n: 2500, nh: 0, v: 0, b: G.S.mutlak, due: G.S.mutlak + 30, k: 's', src: 'o', d: 'ankara' })")
    dokun('#nav-ag', 'ağ'); dokun('[data-a="agSek"][data-x="sube"]', 'şubeler'); time.sleep(0.3)
    pg.evaluate("() => G.UI_test = 1")
    dokun('[data-a="ilAc"][data-x="ankara"]', 'ankara şube') or None
    time.sleep(0.5)
    sh = pg.text_content('#sheet') if pg.is_visible('#sheet') else ''
    kontrol('Şube ekranında depo kartı', 'Depo · seviye' in sh, sh[:60])
    kontrol('Depo doluyor uyarısı', 'Depo doluyor' in sh)
    pg.screenshot(path=f'{out}/a1-depo.png')
    d0 = S("G.S.sube.ankara.depo"); dokun('[data-a="depoYukselt"][data-x="ankara"]', 'depo yükselt')
    kontrol('Depo yükseltildi', S("G.S.sube.ankara.depo") == d0 + 1)
    dokun('[data-a="ayirimKur"][data-x="ankara"]', 'ayırım'); kontrol('Ayırım bandı kuruldu', S("G.S.sube.ankara.ayirim === true"))
    kapat()
    # --- Spot ---
    S("(() => { const h = G.S.hat[0]; h.dun = { ab: 900, ba: 40, kap: 1000 }; G.S.spot = []; for (let i = 0; i < 40 && !G.S.spot.length; i++) G.spotUret(G.S); })()")
    dokun('[data-a="agSek"][data-x="spot"]', 'spot sekmesi'); time.sleep(0.3)
    kontrol('Spot sekmesinde teklif', 'Kabul et' in pg.inner_text('#main'))
    pg.screenshot(path=f'{out}/a1-spot.png')
    sid = S("G.S.spot[0] && G.S.spot[0].id")
    dokun(f'[data-a="spotKabul"][data-x="{sid}"]', 'spot kabul')
    kontrol('Spot kabul edildi', S("G.S.spot.length === 0") and S("G.hatBekleyen(G.S.hat[0]).ba > 0"))
    # --- Hat doluluk ---
    dokun('[data-a="agSek"][data-x="hat"]', 'hatlar'); dokun(f'[data-a="hatAc"][data-x="{hid}"]', 'hat'); time.sleep(0.5)
    kontrol('Hat ekranında gidiş/dönüş doluluğu', 'Doluluk (dün)' in (pg.text_content('#sheet') or ''))
    kapat()
    # --- Çevrimdışı rapor ---
    S("(() => { G.S.gecmis.push({ gun: 1, gelir: 500000, gider: 300000, net: 200000, teslim: 4000, gec: 200, kacan: 0, itibar: 50, detay: G.S.gunluk }); G.S.netSaatlik = 20000; G.S.sonAktif = Date.now() - 3 * 3600e3; G.S.sube.konya.kurulum = Date.now() - 1000; })()")
    pg.evaluate("() => G.UI_devam()"); time.sleep(0.6)
    md = pg.inner_text('#modal') if pg.is_visible('#modal.on') else ''
    kontrol('Çevrimdışı rapor dökümü', 'Teslim edilen paket' in md and 'Zamanında teslim' in md and 'Gider' in md, md[:80])
    kontrol('Çevrimdışı önemli gelişmeler (ruhsat)', 'ruhsatı çıktı' in md)
    pg.screenshot(path=f'{out}/a1-cevrimdisi.png')
    b.close()
print('\n'.join(notlar))
print('HATALAR:'); print('\n'.join(hatalar) if hatalar else 'yok')
