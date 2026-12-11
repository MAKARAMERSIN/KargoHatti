// A2-4 testleri: kurumsal yatırımlar ve reklam kampanyası
const fs = require('fs'), path = require('path');
global.window = global;
for (const f of ['iller', 'veri', 'sim']) eval(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'));
const G = global;
let gecen = 0, kalan = 0; const hatalar = [];
const test = (ad, k, d) => { if (k) gecen++; else { kalan++; hatalar.push(ad + (d !== undefined ? ' → ' + JSON.stringify(d) : '')); } };
let saat = Date.now(); G.simdi = () => saat;
const yakin = (a, b) => Math.abs(a - b) < 1e-9;

{
  const s = G.yeniOyun('ankara'); s.para = 1e9;
  test('Başlangıçta yatırım yok', Object.keys(G.YATIRIM).every(id => G.yatirimKademe(s, id) === 0));
  test('Çarpanlar nötr', ['bakim', 'risk', 'talep', 'yonetim', 'yakit', 'kira'].every(t => G.yatirimCarpan(s, t) === 1) && G.yatirimCarpan(s, 'anlasma') === 0);
  s.seviye = 5; test('Seviye kilidi', typeof G.yatirimBaslat(s, 'atolye') === 'string' && !s.insaat);
  s.seviye = 20; const p0 = s.para;
  test('Yatırım başlar', G.yatirimBaslat(s, 'atolye') === null && s.insaat && s.insaat.id === 'atolye');
  test('Para kesildi', s.para === p0 - G.YATIRIM.atolye.fiyat[0]);
  test('Yatırım gideri kayda geçti', s.gunluk.gider.yatirim >= G.YATIRIM.atolye.fiyat[0]);
  test('Aynı anda ikinci inşaat yok', typeof G.yatirimBaslat(s, 'akademi') === 'string');
  test('Etki inşaat bitmeden yok', G.yatirimCarpan(s, 'bakim') === 1);
  test('Kalan süre', Math.abs(G.kalanSure(s, 'insaat') - 2 * 3600e3) < 1000);
  G.sureKisalt(s, 'insaat', 'x', 30 * 60e3); test('Reklamla kısalır', Math.abs(G.kalanSure(s, 'insaat') - 1.5 * 3600e3) < 1000);
  saat += 2 * 3600e3; G.zamanlayiciKontrol(s);
  test('İnşaat bitti', !s.insaat && G.yatirimKademe(s, 'atolye') === 1);
  test('Bakım çarpanı 0.88', yakin(G.yatirimCarpan(s, 'bakim'), 0.88));
  const a = { tip: 'kamyon', durum: 50 }; test('Bakım maliyeti düşer', G.bakimMaliyet(a, s) === Math.round(G.ARAC.kamyon.fiyat * 0.0015 * 50 * 0.88));
  test('Durumsuz çağrı eski davranış', G.bakimMaliyet(a) === Math.round(G.ARAC.kamyon.fiyat * 0.0015 * 50));
  // Elmasla anında bitir
  G.yatirimBaslat(s, 'atolye'); G.sureKisalt(s, 'insaat', 'x'); test('Anında bitirme', G.yatirimKademe(s, 'atolye') === 2 && !s.insaat);
  G.yatirimBaslat(s, 'atolye'); G.sureKisalt(s, 'insaat', 'x');
  test('Tavan kademede durur', G.yatirimSonraki(s, 'atolye') === null && typeof G.yatirimBaslat(s, 'atolye') === 'string');
  test('3 kademe çarpanı', yakin(G.yatirimCarpan(s, 'bakim'), 0.88 ** 3));
  // Genel merkez: anlaşma sınırı ve yönetim
  const m0 = G.maxAnlasma(s); G.yatirimBaslat(s, 'merkez'); G.sureKisalt(s, 'insaat', 'x');
  test('Genel merkez anlaşma +1', G.maxAnlasma(s) === m0 + 1);
  test('Yönetim çarpanı', yakin(G.yatirimCarpan(s, 'yonetim'), 0.88));
  // Yakıt ve talep etkiCarpan üzerinden
  G.yatirimBaslat(s, 'yakit'); G.sureKisalt(s, 'insaat', 'x'); G.yatirimBaslat(s, 'yazilim'); G.sureKisalt(s, 'insaat', 'x');
  test('Yakıt çarpanı', yakin(G.yatirimCarpan(s, 'yakit'), 0.95));
  test('Talep çarpanı', yakin(G.yatirimCarpan(s, 'talep'), 1.04));
  // Para yetersiz
  s.para = 10; test('Para yetmezse başlamaz', typeof G.yatirimBaslat(s, 'ges') === 'string' && !s.insaat);
}
{
  // Talep gerçekten artıyor mu: aynı tohumla iki oyun
  const olc = yaz => { const s = G.yeniOyun('istanbul'); s.seviye = 20; if (yaz) s.yatirim = { yazilim: 3 }; return G.gunlukTalep(s, 'istanbul'); };
  { const a = olc(false), b = olc(true); test('Yazılım talebi artırır', Math.abs(b / a - 1.04 ** 3) < 0.01, { a, b }); }
}
{
  // Risk çarpanı olayları azaltır (aynı rastgele dizide)
  const say = risk => {
    const s = G.yeniOyun('ankara'); s.seviye = 20; s.para = 5e8; s.sube.ankara.seviye = 5;
    G.aracAl(s, 'panelvan', { t: 's', il: 'ankara' }, 30, true); s.arac.forEach(a => { delete a.teslim; });
    if (risk) s.yatirim = { akademi: 3 };
    let n = 0; const g0 = s.bildirim ? s.bildirim.length : 0;
    for (let i = 0; i < 40; i++) { G.ilerle(s, 24); }
    return s.ist.olay || s.gecmis.reduce((t, k) => t + (k.detay.olay || 0), 0) || s.gecmis.reduce((t, k) => t + (k.detay.gider.bakim || 0) + (k.detay.gider.ceza || 0), 0);
  };
  const a = say(false), b = say(true); test('Akademi olay maliyetini azaltır', b < a, { a, b });
}
{
  // Kampanya
  const s = G.yeniOyun('ankara'); s.para = 1e9; s.seviye = 5;
  test('Kampanya kilidi', typeof G.kampanyaBaslat(s) === 'string');
  s.seviye = 10; const f = G.kampanyaFiyat(s); const p0 = s.para;
  test('Kampanya başlar', G.kampanyaBaslat(s) === null && s.para === p0 - f && G.kampanyaAktif(s));
  test('Talep %8 artar', yakin(s.etki.filter(e => e.tur === 'talep').reduce((c, e) => c * e.carpan, 1), 1.08));
  test('İkinci kampanya yok', typeof G.kampanyaBaslat(s) === 'string');
  for (let i = 0; i < G.KAMPANYA.gun; i++) G.ilerle(s, 24);
  test('Kampanya süre sonunda biter', !G.kampanyaAktif(s));
  test('Fiyat şubeyle büyür', (() => { const a = G.kampanyaFiyat(s); s.sube.izmir = JSON.parse(JSON.stringify(s.sube.ankara)); return G.kampanyaFiyat(s) > a; })());
}
{
  // Kayıt: göç ve bozuk veri onarımı
  const k = JSON.parse(JSON.stringify(G.yeniOyun('ankara'))); k.v = 7; delete k.yatirim; delete k.insaat;
  G.kayitDuzelt(k); test('Göç v8', k.v === G.KAYIT_SURUMU && k.yatirim && typeof k.yatirim === 'object' && k.insaat === null);
  const b = JSON.parse(JSON.stringify(G.yeniOyun('ankara')));
  b.yatirim = { atolye: 9, uydurma: 2, akademi: 'x', merkez: 2.7 }; b.insaat = { id: 'yok', bitis: 5 };
  G.kayitDuzelt(b);
  test('Kademe tavana kırpılır', b.yatirim.atolye === 3 && b.yatirim.akademi === 0 && b.yatirim.merkez === 2 && !('uydurma' in b.yatirim), b.yatirim);
  test('Bozuk inşaat silinir', b.insaat === null);
  const c = JSON.parse(JSON.stringify(G.yeniOyun('ankara'))); c.insaat = { id: 'ges', kademe: 1, bitis: saat + 1000, sure: 1000 };
  G.kayitDuzelt(c); test('Geçerli inşaat korunur', c.insaat && c.insaat.id === 'ges');
  saat += 2000; G.zamanlayiciKontrol(c); test('Yeniden açılışta inşaat tamamlanır', c.yatirim.ges === 1);
}
console.log(`A2-4 testleri: ${gecen} geçti, ${kalan} kaldı`);
if (hatalar.length) { hatalar.forEach(h => console.log(' ✗ ' + h)); process.exit(1); }
