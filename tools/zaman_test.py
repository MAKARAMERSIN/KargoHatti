"""Gerçek zamanlı süreler (ruhsat, araç teslimatı) ve hızlandırma dokunmatik testi.
Kullanım: python3 -I tools/zaman_test.py <cikti_klasoru> [genislik] [yukseklik]"""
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
    ctx.add_init_script("try { localStorage.setItem('kargohatti_grafik_v1', '2d'); } catch (e) {}")
    def sun(route):
        yol = route.request.url.split('://', 1)[1].split('/', 1)[1].split('?')[0] or 'index.html'
        dosya = os.path.normpath(os.path.join(kok, yol))
        if not dosya.startswith(kok) or not os.path.isfile(dosya): return route.fulfill(status=404, body='')
        route.fulfill(status=200, body=open(dosya, 'rb').read(), content_type=mimetypes.guess_type(dosya)[0] or 'application/octet-stream')
    ctx.route('http://kargohatti.yerel/**', sun)
    pg = ctx.new_page()
    pg.on('console', lambda m: hatalar.append(f'konsol: {m.text}') if m.type == 'error' and '404' not in m.text else None)
    pg.on('pageerror', lambda e: hatalar.append(f'sayfa hatası: {e}'))
    pg.goto('http://kargohatti.yerel/index.html?test=1'); time.sleep(0.8)
    def dokun(sec, ad=None):
        try:
            el = pg.locator(sec).first; el.scroll_into_view_if_needed(timeout=2000); bb = el.bounding_box()
            pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); time.sleep(0.4); return True
        except Exception as e:
            hatalar.append(f'dokunulamadı {ad or sec}: {str(e)[:80]}'); return False
    S = lambda ifade: pg.evaluate(f"() => ({ifade})")
    pg.fill('#ilAraBas', 'ank'); time.sleep(0.2)
    dokun('[data-a="basIl"][data-x="ankara"]'); dokun('[data-a="oyunBaslat"]'); time.sleep(0.5)
    for _ in range(4): dokun('#modal [data-a="hosgeldin"]')
    S("G.S.ayar.hiz = 0"); S("G.S.para = 80000000"); S("G.S.gem = 500")
    # Şube aç (ilk şubeler 5 dk)
    S("G.UI_ac ? 0 : 0")
    pg.evaluate("() => { document.querySelector('[data-a=\"git\"][data-x=\"harita\"]') }")
    r = S("G.subeAc(G.S, 'kirikkale')"); kontrol('Şube açma başarılı', r is None, r)
    kontrol('İlk şubelerde ruhsat 5 dk', abs(S("G.kalanSure(G.S, 'sube', 'kirikkale')") - 300000) < 5000, S("G.kalanSure(G.S, 'sube', 'kirikkale')"))
    kontrol('Kurulumdaki şube yönlendirmede yok', S("G.aktifSubeler(G.S).indexOf('kirikkale') < 0"))
    # Sheet'i aç
    pg.evaluate("() => G.UI_testAc && G.UI_testAc()")
    S("document.querySelector('#harita') && 1")
    pg.evaluate("() => { const e = new Event('click'); }")
    # il sheet'ini doğrudan açmak için harita ilini dokun
    # haritadaki ile gerçek dokunuş: önce ile yakınlaş
    S("G.S.ayar.hiz = 0")
    for _ in range(2): dokun('[data-a="zoom"][data-x="0.7"]', 'yakınlaş')
    try:
        bb = pg.locator('#il-kirikkale').bounding_box()
        pg.touchscreen.tap(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2)
    except Exception as e: hatalar.append('il dokunuşu: ' + str(e)[:60])
    time.sleep(0.7)
    if not pg.is_visible('#sheet'):
        S("(() => { const el = document.querySelector('path.il[data-id=\"kirikkale\"], [data-il=\"kirikkale\"]'); return !!el })()")
    metin = pg.inner_text('#sheet') if pg.is_visible('#sheet') else ''
    notlar.append('sheet: ' + metin[:120].replace('\n', ' | '))
    if 'Ruhsat bekleniyor' in metin:
        kontrol('Ruhsat kartı görünüyor', True)
        pg.screenshot(path=f'{out}/z1-ruhsat.png')
        k0 = S("G.kalanSure(G.S, 'sube', 'kirikkale')")
        dokun('[data-a="reklamOdul"][data-x="hiz:sube:kirikkale"]', 'reklamla hızlandır'); time.sleep(2.2)
        kontrol('Reklamla hızlandırma (5 dk → tamamlandı)', S("!G.S.sube.kirikkale.kurulum"), S("G.kalanSure(G.S, 'sube', 'kirikkale')"))
    else:
        hatalar.append('il sheet açılamadı; motor seviyesinde devam')
        S("G.sureKisalt(G.S, 'sube', 'kirikkale', 30*60e3)")
        kontrol('Süre kısaltma motor seviyesinde', S("!G.S.sube.kirikkale.kurulum"))
    kontrol('Açılınca yönlendirmeye girer', S("G.aktifSubeler(G.S).indexOf('kirikkale') >= 0"))
    # 3. şube: uzun ruhsat ve slot sınırı
    S("G.S.seviye = 6")
    r1 = S("G.subeAc(G.S, 'konya')"); r2 = S("G.subeAc(G.S, 'kayseri')"); r3 = S("G.subeAc(G.S, 'eskisehir')")
    kontrol('İlk 2 yeni şubeden sonra ruhsat uzar', S("G.kalanSure(G.S, 'sube', 'kayseri')") > 20 * 60e3, S("Math.round(G.kalanSure(G.S, 'sube', 'kayseri')/60e3)") )
    kontrol('Ruhsat slotu (2) dolunca yeni başvuru reddedilir', r1 is None and r2 is None and isinstance(r3, str), r3)
    # Araç teslimatı
    ra = S("G.aracAl(G.S, 'panelvan', {t:'s', il:'ankara'}, 1, true)")
    aid = S("G.S.arac[G.S.arac.length-1].id")
    kontrol('Sıfır panelvan 15 dk teslimat', abs(S(f"G.kalanSure(G.S, 'arac', {aid})") - 900000) < 5000)
    kontrol('Teslimattaki araç çalışmaz', S(f"!G.aracCalisir(G.S.arac.find(a => a.id === {aid}))"))
    time.sleep(0.5); pg.evaluate("() => document.querySelector('#perde').click()"); time.sleep(0.6)
    dokun('#nav-filo', 'filo'); time.sleep(0.5)
    kontrol('Filo listesinde teslimat etiketi', '🚚' in pg.inner_text('#main'))
    S(f"G.UI_aracAc && G.UI_aracAc({aid})")
    pg.locator(f'[data-a="aracAc"][data-x="{aid}"]').first.dispatch_event('click'); time.sleep(0.6)
    am = pg.inner_text('#sheet') if pg.is_visible('#sheet') else ''
    kontrol('Araç ekranında teslimat kartı', 'Bayiden teslimat bekleniyor' in am)
    pg.screenshot(path=f'{out}/z2-teslimat.png')
    g0 = S("G.S.gem")
    dokun('[data-a="hizlandir"][data-x="arac:%d"]' % aid, 'elmasla'); time.sleep(0.6)
    kontrol('Elmasla hemen teslim (15 dk = 2 elmas)', S(f"!G.S.arac.find(a => a.id === {aid}).teslim") and g0 - S("G.S.gem") == 2, g0 - S("G.S.gem"))
    # İkinci el anında gelir
    il_id = S("G.S.ikinciEl.find(x => G.ARAC[x.tip].yerel) && G.S.ikinciEl.find(x => G.ARAC[x.tip].yerel).id")
    if il_id:
        S(f"G.ikinciElAl(G.S, {il_id}, {{t:'s', il:'ankara'}})")
        kontrol('İkinci el anında teslim', S("!G.S.arac[G.S.arac.length-1].teslim"))
    # Kayıt ve yeniden açılış: süreler korunur
    S("G.kaydetHemen()"); time.sleep(0.4)
    pg.reload(); time.sleep(1.2)
    kontrol('Yeniden açılışta ruhsat süresi korunur', S("!!(G.S && G.S.sube.konya && G.S.sube.konya.kurulum)"))
    b.close()
print('\n'.join(notlar))
print('HATALAR:'); print('\n'.join(hatalar) if hatalar else 'yok')
