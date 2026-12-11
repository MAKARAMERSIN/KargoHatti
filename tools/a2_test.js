// A2 testleri: rakip şirketler
const fs = require('fs'), path = require('path');
global.window = global;
// Sabit tohumlu rastgele sayı üreteci: olasılık testleri her makinede aynı sonucu verir
let _tohum = 5; Math.random = () => { _tohum = (_tohum + 0x6D2B79F5) | 0; let x = Math.imul(_tohum ^ (_tohum >>> 15), 1 | _tohum); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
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
// ---- Prestij ----
{
  const s = G.yeniOyun('ankara'); s.para = 5e9;
  test('Yeni oyunda prestij 0', s.prestij.puan === 0 && G.prestijKademe(s) === 0);
  const h = G.prestijHedef(s); test('Prestij hedefi 0-1000', h >= 0 && h <= 1000, h);
  const b = G.prestijBilesen(s); const ws = Object.values(b).reduce((a, x) => a + x.w, 0);
  test('Prestij ağırlıkları toplamı 1', Math.abs(ws - 1) < 1e-9, ws);
  s.prestij.puan = 0; G.prestijGunSonu(s); test('Prestij hedefe doğru kayar (%20)', s.prestij.puan === Math.round(h * 0.2), s.prestij.puan);
  const p0 = G.pazarPay(s, 'ankara').oyuncu; s.prestij.puan = 900; const p1 = G.pazarPay(s, 'ankara').oyuncu;
  test('Prestij pazar payını artırır', p1 > p0, { p0, p1 });
  s.prestij.puan = 199; const once = G.prestijKademe(s); s.prestij.puan = 200; test('200 puanda Bölgesel kademe', once === 0 && G.prestijKademe(s) === 1);
}
// ---- Kargo türleri ----
{
  const s = G.yeniOyun('ankara'); s.para = 5e9; s.seviye = 10; s.prestij.puan = 0;
  const tk = (tur) => { const t = { id: 900 + s.teklif.length, firma: 'X', il: 'ankara', paket: 100, fiyat: 300, sure: 10, sla: 0.9, tur, ceza: 1000, bonus: 1000, son: s.gun + 2 }; s.teklif.push(t); return t.id; };
  test('Değerli: prestij yoksa reddedilir', typeof G.teklifKabul(s, tk('degerli')) === 'string');
  s.prestij.puan = 650; test('Değerli: prestij varsa kabul', G.teklifKabul(s, tk('degerli')) === null);
  test('Soğuk zincir: soğutucusuz reddedilir', typeof G.teklifKabul(s, tk('soguk')) === 'string');
  const pv = s.arac.find(a => a.tip === 'panelvan'); G.donanimTak(s, pv.id, 'sogutucu');
  test('Soğuk zincir: soğutuculu araçla kabul', G.teklifKabul(s, tk('soguk')) === null);
  // Soğutucu kaldırılırsa günlük ceza
  delete pv.don.sogutucu; const g0 = s.gun; for (let i = 0; i < 48 && s.gun === g0; i++) G.ilerle(s, 1);
  const cezaVar = s.gunluk.gider.ceza > 0;
  test('Soğutuculu araç kalmazsa ceza', !!cezaVar);
  // Acil gönderi teslim hedefi kısa
  s.anlasma = [{ id: 77, firma: 'Y', il: 'ankara', paket: 2400, fiyat: 300, sure: 5, sla: 0.9, tur: 'acil', ceza: 0, bonus: 0, kalan: 5, gT: 0, gG: 0, topT: 0, topG: 0 }];
  s.sube.ankara.dagQ = []; s.saat = 10; G.ilerle(s, 1);
  const acilQ = s.sube.ankara.dagQ.filter(x => x.src === 'c77' && x.k === 's');
  test('Acil gönderinin teslim süresi 14 saat', acilQ.length && acilQ.every(x => Math.abs(x.due - x.b - 14) < 1.01), acilQ.map(x => x.due - x.b));
  test('Kırılabilirin hasar riskli payı yüksek', G.KARGO_TUR.kirilabilir.hassas > G.KARGO_TUR.normal.hassas * 3);
  // Teklif üretimi türleri prestije göre sınırlar
  s.prestij.puan = 0; s.teklif = []; for (let i = 0; i < 200; i++) { G._teklifUret ? G._teklifUret(s) : 0; }
}
{
  const s = G.yeniOyun('ankara'); const k = JSON.parse(JSON.stringify(s)); k.v = 5; delete k.prestij; k.anlasma = [{ id: 1, il: 'ankara', paket: 1, fiyat: 1, sure: 1, sla: 0.9, kalan: 1, gT: 0, gG: 0, topT: 0, topG: 0, firma: 'x' }];
  G.kayitDuzelt(k); test('Göç v6: prestij ve anlaşma türü', k.prestij && Number.isFinite(k.prestij.puan) && k.anlasma[0].tur === 'normal');
}

console.log(`A2 testleri: ${gecen} geçti, ${kalan} kaldı`);
if (hatalar.length) { hatalar.forEach(h => console.log(' ✗ ' + h)); process.exit(1); }
