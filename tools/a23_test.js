// A2-3 testleri: araç kiralama (tahsisli anlaşma) ve ihaleler
const fs = require('fs'), path = require('path');
global.window = global;
// Sabit tohumlu rastgele sayı üreteci: olasılık testleri her makinede aynı sonucu verir
let _tohum = 7; Math.random = () => { _tohum = (_tohum + 0x6D2B79F5) | 0; let x = Math.imul(_tohum ^ (_tohum >>> 15), 1 | _tohum); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
for (const f of ['iller', 'veri', 'sim']) eval(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'));
const G = global;
let gecen = 0, kalan = 0; const hatalar = [];
const test = (ad, k, d) => { if (k) gecen++; else { kalan++; hatalar.push(ad + (d !== undefined ? ' → ' + JSON.stringify(d) : '')); } };
let saat = Date.now(); G.simdi = () => saat;
const gunGec = (s, n) => { for (let i = 0; i < n; i++) G.ilerle(s, 24); };

// ---------- Araç kiralama ----------
{
  const s = G.yeniOyun('ankara'); s.seviye = 12; s.para = 1e9; Object.values(s.sube).forEach(b => b.seviye = 5);
  G.aracAl(s, 'kamyonet', { t: 's', il: 'ankara' }, 3, true); saat += 48 * 3600e3; G.zamanlayiciKontrol(s);
  test('Araçlar teslim alındı', s.arac.filter(a => a.tip === 'kamyonet' && !a.teslim).length === 3, s.arac.map(a => [a.tip, a.teslim]));
  s.tahsis = [{ id: 901, firma: 'Test Lojistik', tip: 'kamyonet', adet: 3, sure: 5, gunluk: 30000, gerek: null, bonus: 50000, cayma: 450000, son: s.gun + 3, aktif: false, kalan: 5, eksikGun: 0 }];
  test('Uygun araç 3', G.tahsisUygun(s, s.tahsis[0]).length === 3);
  test('Kabul başarılı', G.tahsisKabul(s, 901) === null);
  const ar = G.tahsisliAraclar(s, 901);
  test('3 araç tahsisli', ar.length === 3 && ar.every(a => a.yer.t === 'a'));
  test('Tahsisli araç taşınamaz', typeof G.aracTasi(s, ar[0].id, { t: 'g' }) === 'string');
  test('Tahsisli araç satılamaz', G.aracSat(s, ar[0].id) === 0 && s.arac.includes(ar[0]));
  test('Tahsisli araç uygun listesinde yok', G.tahsisUygun(s, { tip: 'kamyonet' }).length === 0);
  const d0 = ar[0].durum;
  gunGec(s, 1);
  test('Günlük kiralama geliri yazıldı', s.gunluk.gelir.tahsis === 90000, s.gunluk.gelir);
  test('Araç aşındı', ar[0].durum < d0);
  gunGec(s, 4);
  test('Süre bitince anlaşma kalktı', !(s.tahsis || []).some(x => x.id === 901));
  test('Araçlar garaja döndü', s.arac.filter(a => a.tip === 'kamyonet').every(a => a.yer.t === 'g'), s.arac.map(a=>a.yer));
}
{
  // Şoförsüz araç: gelir yok, ceza var; iptal cayma keser
  const s = G.yeniOyun('izmir'); s.seviye = 12; s.para = 1e9; Object.values(s.sube).forEach(b => b.seviye = 5);
  G.aracAl(s, 'kamyonet', { t: 's', il: 'izmir' }, 2, false); saat += 48 * 3600e3; G.zamanlayiciKontrol(s);
  s.tahsis = [{ id: 902, firma: 'X', tip: 'kamyonet', adet: 2, sure: 10, gunluk: 30000, gerek: null, bonus: 1, cayma: 300000, son: s.gun + 3, aktif: false, kalan: 10, eksikGun: 0 }];
  test('Şoförsüz de kabul edilir', G.tahsisKabul(s, 902) === null);
  gunGec(s, 1);
  const x = s.tahsis.find(z => z.id === 902);
  test('Şoförsüz gün eksik sayılır', x && x.eksikGun === 1);
  const kasa = s.para; const it = s.itibar;
  test('İptal başarılı', G.tahsisIptal(s, 902) === null);
  test('Cayma bedeli kesildi', s.para <= kasa - 300000 + 1, { once: kasa, sonra: s.para });
  test('İptalde itibar düştü', s.itibar < it);
  test('İptalde araçlar garajda', s.arac.filter(a => a.tip === 'kamyonet').every(a => a.yer.t === 'g'));
}
{
  // Yetersiz araçta kabul edilmez; soğutucu şartı
  const s = G.yeniOyun('bursa'); s.seviye = 12; s.para = 1e9; Object.values(s.sube).forEach(b => b.seviye = 5);
  G.aracAl(s, 'kamyonet', { t: 's', il: 'bursa' }, 2, true); saat += 48 * 3600e3; G.zamanlayiciKontrol(s);
  s.tahsis = [{ id: 903, firma: 'X', tip: 'kamyonet', adet: 3, sure: 10, gunluk: 1, gerek: null, bonus: 1, cayma: 1, son: s.gun + 3, aktif: false, kalan: 10, eksikGun: 0 },
              { id: 904, firma: 'Y', tip: 'kamyonet', adet: 1, sure: 10, gunluk: 1, gerek: 'sogutucu', bonus: 1, cayma: 1, son: s.gun + 3, aktif: false, kalan: 10, eksikGun: 0 }];
  test('Eksik araçta red', typeof G.tahsisKabul(s, 903) === 'string' && !s.arac.some(a => a.yer.t === 'a'));
  test('Soğutucusuz red', typeof G.tahsisKabul(s, 904) === 'string');
  G.tahsisReddet(s, 903); test('Reddet teklifi siler', !s.tahsis.some(z => z.id === 903));
  // Teklif üretimi
  s.tahsis = []; for (let i = 0; i < 60; i++) G.tahsisUret(s);
  test('Teklif üretilir, en fazla 2 bekleyen', s.tahsis.length >= 1 && s.tahsis.length <= 2);
  test('Teklif alanları geçerli', s.tahsis.every(x => G.ARAC[x.tip] && x.gunluk > 0 && x.adet >= 2 && x.cayma > 0 && x.tip !== 'ucak'));
}
{
  // Kayıt: bozuk tahsis yeri garaja döner; göç v7
  const s = G.yeniOyun('ankara'); s.para = 1e8; G.aracAl(s, 'moto', { t: 's', il: 'ankara' }, 1, true);
  s.arac[s.arac.length - 1].yer = { t: 'a', id: 12345 };
  G.kayitDuzelt(s); test('Sahipsiz tahsisli araç garaja', s.arac[s.arac.length - 1].yer.t === 'g');
  const k = JSON.parse(JSON.stringify(G.yeniOyun('ankara'))); k.v = 6; delete k.tahsis; delete k.ihale;
  G.kayitDuzelt(k); test('Göç v7', Array.isArray(k.tahsis) && Array.isArray(k.ihale) && k.v === G.KAYIT_SURUMU, k.v);
}

// ---------- İhaleler ----------
{
  const s = G.yeniOyun('istanbul'); s.seviye = 20; s.para = 1e9; Object.values(s.sube).forEach(b => b.seviye = 5);
  s.seviye = 60; for (const il of ['ankara', 'izmir', 'bursa']) { G.subeAc(s, il); } saat += 1e10; G.zamanlayiciKontrol(s);
  test('Test şubeleri açıldı', G.aktifSubeler(s).length === 4, G.aktifSubeler(s));
  s.prestij.puan = 100; s.ihale = []; for (let i = 0; i < 50; i++) G.ihaleUret(s);
  test('Düşük prestijde ihale yok', s.ihale.length === 0);
  s.prestij.puan = 500; for (let i = 0; i < 80; i++) G.ihaleUret(s);
  test('İhale üretilir, en fazla 2', s.ihale.length >= 1 && s.ihale.length <= 2);
  test('İhale alanları geçerli', s.ihale.every(x => x.iller.length >= 2 && x.paket > 0 && x.referans > 0 && G.KARGO_TUR[x.tur]));
  // Kontrollü ihale: düşük fiyat kazanır
  const x = { id: 701, firma: 'Market Zinciri', sektor: 'Perakende', tur: 'normal', iller: ['istanbul', 'ankara'], paket: 2000, referans: 300, sure: 30, sla: 0.9, son: s.gun, teklif: null, rakipler: [{ id: 'yildirim', fiyat: 290, puan: 0.6 }], minPrestij: 0 };
  s.ihale = [x];
  test('Şans fiyat düştükçe artar', G.ihaleSans(s, x, 250) > G.ihaleSans(s, x, 340));
  test('Puan fiyat düştükçe artar', G.ihalePuan(s, x, 250) > G.ihalePuan(s, x, 340));
  test('Teklif verilir', G.ihaleTeklif(s, 701, 230) === null && x.teklif === 230);
  test('Geçersiz fiyat reddedilir', typeof G.ihaleTeklif(s, 701, -5) === 'string');
  const anl0 = s.anlasma.length; s.ihale = [Object.assign({}, x, { teklif: 230 })];
  G.ilerle(s, 24);
  const yeni = s.anlasma.filter(a => a.ihale === 701);
  test('Kazanınca her şube için anlaşma', yeni.length === 2 && yeni.every(a => a.fiyat === 230 && a.kalan > 0), yeni.length);
  test('Paketler toplamı ihale paketine yakın', Math.abs(yeni.reduce((t, a) => t + a.paket, 0) - 2000) <= 20);
  test('İhale anlaşmaları sınıra sayılmaz', s.anlasma.filter(a => !a.ihale).length === anl0);
  test('Kazanılan ihale listeden kalkar', !s.ihale.some(z => z.id === 701));
  // Yüksek fiyat kaybeder, rakip güçlenir
  const y = s.rakip.find(r => r.id === 'yildirim'); const m0 = y.marka;
  s.ihale = [Object.assign({}, x, { id: 702, son: s.gun, teklif: 420 })];
  G.ilerle(s, 24);
  test('Pahalı teklif kaybeder', !s.anlasma.some(a => a.ihale === 702));
  test('Kazanan rakibin markası artar', y.marka > m0);
  // Soğuk zincir ihalesinde soğutucu şartı
  const sx = Object.assign({}, x, { id: 703, tur: 'soguk', son: s.gun + 3 }); s.ihale = [sx];
  test('Soğutucusuz soğuk ihaleye teklif verilemez', typeof G.ihaleTeklif(s, 703, 280) === 'string');
  s.prestij.puan = 0; sx.minPrestij = 200; test('Prestij yetmezse teklif yok', typeof G.ihaleTeklif(s, 703, 280) === 'string');
}
{
  // Uzun simülasyon: kasa ve veriler sayı kalır
  const s = G.yeniOyun('ankara'); s.seviye = 15; s.para = 5e8; s.prestij.puan = 400;
  s.seviye = 60; for (const il of ['konya', 'eskisehir', 'kayseri']) G.subeAc(s, il); saat += 1e10; G.zamanlayiciKontrol(s); s.seviye = 15;
  G.aracAl(s, 'kamyonet', { t: 's', il: 'ankara' }, 6, true); saat += 72 * 3600e3; G.zamanlayiciKontrol(s);
  for (let g = 0; g < 120; g++) {
    (s.tahsis || []).filter(x => !x.aktif).forEach(x => G.tahsisKabul(s, x.id));
    (s.ihale || []).filter(x => !x.teklif).forEach(x => G.ihaleTeklif(s, x.id, Math.round(x.referans * 0.92)));
    G.ilerle(s, 24);
  }
  test('120 gün sonra kasa sayı', Number.isFinite(s.para));
  test('Tahsis kayıtları tutarlı', s.arac.filter(a => a.yer.t === 'a').every(a => s.tahsis.some(x => x.id === a.yer.id && x.aktif)));
  test('Aktif tahsislerde araç sayısı doğru', s.tahsis.filter(x => x.aktif).every(x => G.tahsisliAraclar(s, x.id).length === x.adet));
  test('Kayıt doğrulamadan geçer', (() => { const k = JSON.parse(JSON.stringify(s)); G.kayitDuzelt(k); return !G.kayitHatasi || !G.kayitHatasi(k); })());
}

console.log(`A2-3 testleri: ${gecen} geçti, ${kalan} kaldı`);
if (hatalar.length) { hatalar.forEach(h => console.log(' ✗ ' + h)); process.exit(1); }
