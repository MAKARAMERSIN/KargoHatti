"""Oyunu iPhone boyutunda açar, temel akışı dener, ekran görüntüsü alır ve konsol hatalarını yazar.
Kullanım: python3 -I tools/ekran_test.py <port> <cikti_klasoru>"""
import sys, time
from playwright.sync_api import sync_playwright

port, out = sys.argv[1], sys.argv[2]
url = f"http://127.0.0.1:{port}/index.html?test=1"
hatalar = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 430, 'height': 932}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.on('console', lambda m: hatalar.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
    pg.on('pageerror', lambda e: hatalar.append(f'pageerror: {e}'))
    pg.goto(url); time.sleep(1)
    pg.screenshot(path=f'{out}/01-baslangic.png')
    pg.fill('#ilAraBas', 'muğ'); time.sleep(0.3)
    pg.click('[data-a="basIl"][data-x="mugla"]'); time.sleep(0.3)
    pg.click('[data-a="oyunBaslat"]'); time.sleep(0.8)
    pg.screenshot(path=f'{out}/02-hosgeldin.png')
    for _ in range(4):
        pg.click('#modal [data-a="hosgeldin"]'); time.sleep(0.3)
    time.sleep(1)
    pg.screenshot(path=f'{out}/03-harita.png')
    # hızı 5x yap ve biraz bekle
    pg.click('[data-a="hiz"][data-x="5"]'); time.sleep(6)
    pg.screenshot(path=f'{out}/04-harita-5x.png')
    pg.evaluate("G => 0", None)
    for sek in ['filo', 'ag', 'finans', 'market']:
        pg.click(f'nav [data-x="{sek}"]'); time.sleep(0.6)
        pg.screenshot(path=f'{out}/05-{sek}.png')
    pg.click('nav [data-x="harita"]'); time.sleep(0.5)
    pg.click('[data-a="gorevler"]'); time.sleep(0.6)
    pg.screenshot(path=f'{out}/06-gorevler.png')
    pg.click('[data-a="sheetKapat"]'); time.sleep(0.4)
    print('\n'.join(hatalar) or 'konsol temiz')
    b.close()
