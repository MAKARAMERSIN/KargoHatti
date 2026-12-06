"""Derin akış testi: araç alma, şube, hat, çark, reklam ödülü, kaydet/yükle."""
import sys, time, json
from playwright.sync_api import sync_playwright
port, out = sys.argv[1], sys.argv[2]
hatalar = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 430, 'height': 932}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.on('console', lambda m: hatalar.append(f'{m.type}: {m.text}') if m.type == 'error' and '404' not in m.text else None)
    pg.on('pageerror', lambda e: hatalar.append(f'pageerror: {e}'))
    pg.add_init_script("window.G = window")
    pg.goto(f'http://127.0.0.1:{port}/index.html?test=1'); time.sleep(0.8)
    pg.click('[data-a="basIl"][data-x="izmir"]'); pg.click('[data-a="oyunBaslat"]'); time.sleep(0.5)
    for _ in range(4): pg.click('#modal [data-a="hosgeldin"]'); time.sleep(0.2)
    def adim(ad, f):
        try: f(); time.sleep(0.4)
        except Exception as e: hatalar.append(f'{ad}: {e}')
    # para ve seviye ver
    pg.evaluate("() => { S.para = 80e6; S.xp = G.xpGerek(5); G.ilerle(S, 1); S.bildirim = []; }")
    time.sleep(0.5)
    if pg.is_visible('#modal.on'): pg.click('#modal [data-a="modalKapat"]')
    # Araç al
    adim('filo', lambda: pg.click('nav [data-x="filo"]'))
    adim('aracAlAc', lambda: pg.click('#ekran [data-a="aracAlAc"]'))
    adim('adet5', lambda: pg.click('[data-a="alimAdet"][data-x="5"]'))
    pg.screenshot(path=f'{out}/10-aracal.png')
    adim('aracAl', lambda: pg.click('#sheet [data-a="aracAl"]'))
    # Şube aç (Manisa, Aydın, Ankara, İstanbul)
    for il in ['manisa', 'aydin', 'istanbul', 'ankara']:
        pg.evaluate(f"() => G.subeAc(S, '{il}')")
    pg.evaluate("() => { G.aracAl(S,'panelvan',{t:'s',il:'istanbul'},4,true); G.aracAl(S,'panelvan',{t:'s',il:'ankara'},2,true); G.aracAl(S,'panelvan',{t:'s',il:'manisa'},1,true); G.aracAl(S,'panelvan',{t:'s',il:'aydin'},1,true); }")
    # Hat kur UI ile
    adim('ag', lambda: pg.click('nav [data-x="ag"]'))
    adim('hatSek', lambda: pg.click('[data-a="agSek"][data-x="hat"]'))
    adim('hatKurAc', lambda: pg.click('#ekran [data-a="hatKurAc"]'))
    pg.screenshot(path=f'{out}/11-hatkur.png')
    adim('hatKur', lambda: pg.click('#sheet [data-a="hatKur"][data-x="manisa"]'))
    adim('hattaArac', lambda: pg.click('#sheet [data-a="aracAlAc"]'))
    pg.screenshot(path=f'{out}/12-hatarac.png')
    adim('hattaAl', lambda: pg.click('#sheet [data-a="aracAl"]'))
    pg.evaluate("() => { for (const [a,b] of [['izmir','aydin'],['izmir','istanbul'],['istanbul','ankara']]) { const h=G.hatKur(S,a,b); G.aracAl(S, S.seviye>=4?'kamyon':'kamyonet', {t:'h',id:h.id}, 2, true); } G.merkezKur && (S.sube.izmir.seviye=3, G.merkezKur(S,'izmir')); }")
    # zaman ilerlet
    pg.evaluate("() => { for (let i=0;i<24*3;i++) G.ilerle(S,1); }")
    time.sleep(0.3)
    while pg.is_visible('#modal.on'):
        pg.click('#modal button'); time.sleep(0.2)
    adim('harita', lambda: pg.click('nav [data-x="harita"]'))
    time.sleep(1.2)
    pg.screenshot(path=f'{out}/13-harita-ag.png')
    # il sheet
    pg.evaluate("() => 0")
    adim('ilsheet', lambda: pg.click('[data-a="ag"]') if False else pg.evaluate("() => document.querySelector('#il-istanbul').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))"))
    # Finans
    adim('finans', lambda: pg.click('nav [data-x="finans"]'))
    pg.screenshot(path=f'{out}/14-finans.png', full_page=False)
    # Görevler + çark
    adim('gorev', lambda: pg.click('[data-a="gorevler"]'))
    adim('giris', lambda: pg.click('#sheet [data-a="girisAl"]'))
    adim('carkAc', lambda: pg.click('#sheet [data-a="carkAc"]'))
    adim('cevir', lambda: pg.click('#sheet [data-a="carkCevir"]'))
    time.sleep(4.8)
    pg.screenshot(path=f'{out}/15-cark.png')
    if pg.is_visible('#modal.on'): pg.click('#modal [data-a="modalKapat"]')
    adim('kapat', lambda: pg.click('#sheet [data-a="sheetKapat"]'))
    # Market: test satın alma ve reklam ödülü
    adim('market', lambda: pg.click('nav [data-x="market"]'))
    gem0 = pg.evaluate("() => S.gem")
    adim('reklamGem', lambda: pg.click('#ekran [data-a="reklamOdul"][data-x="gem"]'))
    time.sleep(2)
    adim('satinGem', lambda: pg.click('#ekran [data-a="satinAl"][data-x="gem_s"]'))
    time.sleep(0.5)
    adim('satinPatron', lambda: pg.click('#ekran [data-a="satinAl"][data-x="patron"]'))
    time.sleep(0.5)
    gem1 = pg.evaluate("() => S.gem")
    print('elmas', gem0, '->', gem1, 'patron', pg.evaluate("() => G.patronAktif(S)"))
    pg.screenshot(path=f'{out}/16-market.png')
    # olay
    pg.evaluate("() => { S.bekleyenOlay = null; G.olayUret(S); }")
    time.sleep(0.5)
    adim('olayAc', lambda: pg.click('[data-a="olayAc"]'))
    pg.screenshot(path=f'{out}/17-olay.png')
    adim('olaySec', lambda: pg.click('#sheet [data-a="olaySec"][data-x="0"]'))
    if pg.is_visible('#modal.on'): pg.click('#modal [data-a="modalKapat"]')
    # kaydet + yeniden yükle + çevrimdışı
    pg.evaluate("() => { S.netSaatlik = 50000; G.kaydetHemen(); }")
    boyut = pg.evaluate("() => localStorage.getItem('kargohatti_kayit_v1').length")
    pg.evaluate("() => { const k = JSON.parse(localStorage.getItem('kargohatti_kayit_v1')); k.sonAktif = Date.now() - 3*3600e3; localStorage.setItem('kargohatti_kayit_v1', JSON.stringify(k)); }")
    pg.reload(); time.sleep(1.5)
    pg.screenshot(path=f'{out}/18-cevrimdisi.png')
    print('kayit boyutu', boyut, 'sube', pg.evaluate("() => Object.keys(S.sube).length"), 'hat', pg.evaluate("() => S.hat.length"))
    print('\n'.join(hatalar) or 'hata yok')
    b.close()
