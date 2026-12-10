// A2 testleri: rakip şirketler
const fs = require('fs'), path = require('path');
global.window = global;
for (const f of ['iller', 'veri', 'sim']) eval(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'));
const G = global;
let gecen = 0, kalan = 0; const hatalar = [];
const test = (ad, k, d) => { if (k) gecen++; else { kalan++; hatalar.push(ad + (d !== undefined ? ' → ' + JSON.stringify(d) : '')); } };
let saat = Date.now(); G.simdi = () => saat;

{
  const s = G.yeniOyun('istanbul');
  test('Yeni oyunda 3 rakip', s.rakip.length === 3 && s.rakip.every(r => Object.keys(r.sube).length > 0));
  const p = G.pazarPay(s, 'istanbul'); const top = Object.values(p).reduce((a, b) => a + b, 0);
  test('Pazar payları toplamı 1', Math.abs(top - 1) < 1e-9, p);
  test('Rakipli ilde oyuncu payı < 1', p.oyuncu < 1 && p.yildirim > 0 && p.prestij > 0);
  test('Rakipsiz ilde oyuncu %100', G.pazarPay(G.yeniOyun('hakkari'), 'hakkari').oyuncu === 1);
  test('Talep çarpanı sınırlı', G.rakipTalepCarpan(s, 'istanbul') >= 0.5 && G.rakipTalepCarpan(s, 'istanbul') <= 1.15);
  // Fiyat politikası ve reklam payı artırır
  const p0 = G.pazarPay(s, 'istanbul').oyuncu; s.ayar.fiyat = 'ucuz'; const p1 = G.pazarPay(s, 'istanbul').oyuncu; s.ayar.fiyat = 'normal';
  test('Ucuz fiyat pazar payını artırır', p1 > p0, { p0, p1 });
  s.sube.istanbul.reklamBitis = s.gun + 3; test('Reklam pazar payını artırır', G.pazarPay(s, 'istanbul').oyuncu > p0); s.sube.istanbul.reklamBitis = 0;
  s.sube.istanbul.seviye = 4; test('Şube seviyesi pazar payını artırır', G.pazarPay(s, 'istanbul').oyuncu > p0);
  s.sube.istanbul.seviye = 1; const it = s.itibar; s.itibar = 90; test('İtibar pazar payını artırır', G.pazarPay(s, 'istanbul').oyuncu > p0); s.itibar = it;
  // Rakip kampanyası rakibin payını artırır
  const y = s.rakip.find(r => r.id === 'yildirim'); const py = G.pazarPay(s, 'istanbul').yildirim;
  y.kampanya = { bolge: 'marmara', bitis: s.gun + 5 }; test('Kampanya rakip payını artırır', G.pazarPay(s, 'istanbul').yildirim > py); y.kampanya = null;
  // Talep gerçekten etkileniyor
  const t0 = G.gunlukTalep(s, 'istanbul'); const eski = s.rakip; s.rakip = []; const t1 = G.gunlukTalep(s, 'istanbul'); s.rakip = eski;
  test('Rakipler talebi düşürür', t0 < t1, { t0, t1 });
}
{
  // Rakip ekonomisi: büyür, kasa tutarlı
  const s = G.yeniOyun('mugla');
  const once = s.rakip.map(r => Object.keys(r.sube).length);
  for (let g = 0; g < 120; g++) G.rakipGunSonu(s);
  test('Rakipler zamanla büyür', s.rakip.some((r, i) => Object.keys(r.sube).length > once[i]));
  test('Rakip güçleri 1-3 arası', s.rakip.every(r => Object.values(r.sube).every(g => g >= 1 && g <= 3)));
  test('Rakip kasaları sayı', s.rakip.every(r => Number.isFinite(r.kasa)));
  test('Bölgesel rakip bölgesinde kalır', (() => { const a = s.rakip.find(r => r.id === 'anadolu'); const bolgeDolu = G.ILLER.every(i => !a.bolge.includes(i.region) || a.sube[i.id]); return bolgeDolu || Object.keys(a.sube).every(il => a.bolge.includes(G.IL[il].region) || G.RAKIP_TANIM[1].bas[il]); })());
  // Kriz ve iflas
  const r = s.rakip[0]; r.kasa = -2e7; const n0 = Object.values(r.sube).reduce((a, b) => a + b, 0);
  G.rakipGunSonu(s); test('Kasası eksiye düşen rakip küçülür', Object.values(r.sube).reduce((a, b) => a + b, 0) < n0 || r.iflas);
  r.kasa = -9e7; G.rakipGunSonu(s); test('Büyük zarar iflas getirir', r.iflas === true && !Object.keys(r.sube).length);
  test('İflas eden rakip pazar payı almaz', G.ILLER.every(i => !(G.pazarPay(s, i.id)[r.id])));
}
{
  // Göç v5
  const s = G.yeniOyun('ankara'); const k = JSON.parse(JSON.stringify(s)); k.v = 4; delete k.rakip;
  G.kayitDuzelt(k); test('Göç v5: eski kayda rakipler eklenir', Array.isArray(k.rakip) && k.rakip.length === 3 && k.v === G.KAYIT_SURUMU);
  test('Göç sonrası kayıt geçerli', G.kayitHatasi(k) === null, G.kayitHatasi(k));
}
console.log(`A2 testleri: ${gecen} geçti, ${kalan} kaldı`);
if (hatalar.length) { hatalar.forEach(h => console.log(' ✗ ' + h)); process.exit(1); }
