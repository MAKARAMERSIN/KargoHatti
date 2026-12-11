// A3 testleri: kozmetik mağaza, günlük ödül, haftalık etkinlik, sezon
const fs = require('fs'), path = require('path');
global.window = global;
let _tohum = 3; Math.random = () => { _tohum = (_tohum + 0x6D2B79F5) | 0; let x = Math.imul(_tohum ^ (_tohum >>> 15), 1 | _tohum); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
for (const f of ['iller', 'veri', 'sim']) eval(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'));
const G = global;
let gecen = 0, kalan = 0; const hatalar = [];
const test = (ad, k, d) => { if (k) gecen++; else { kalan++; hatalar.push(ad + (d !== undefined ? ' → ' + JSON.stringify(d) : '')); } };
let saat = Date.UTC(2027, 0, 4, 9); G.simdi = () => saat; // 4 Ocak 2027 Pazartesi
const GUN = 864e5;

// ---------- Kozmetik ----------
{
  const s = G.yeniOyun('ankara');
  test('Bina varsayılan', G.etkinBina(s) === 'standart');
  s.bina.secili = 'neon'; test('Sahip olunmayan bina kullanılmaz', G.etkinBina(s) === 'standart');
  s.bina.sahip.neon = true; test('Sahip olunan bina', G.etkinBina(s) === 'neon');
  s.bina.secili = 'altin'; test('Patron binası abonelik yokken kullanılmaz', G.etkinBina(s) === 'standart');
  s.market.patronBitis = Date.now() + GUN; test('Patron binası abonelikte', G.etkinBina(s) === 'altin');
  const k = G.koleksiyon(s); test('Koleksiyon sayımı', k.toplam > 20 && k.acik >= 4, k);
  test('Satılmayan kozmetikler var', ['gece', 'sadakat', 'kis'].every(id => G.KAPLAMA[id].fiyat === -1) && G.BINA.kristal.fiyat === -1);
  test('Çift renkli kaplamalar', ['okyanus', 'karbon', 'lav', 'ayyildiz'].every(id => G.KAPLAMA[id].ikinci && G.KAPLAMA[id].fiyat > 0));
  const b = JSON.parse(JSON.stringify(G.yeniOyun('ankara'))); delete b.bina; b.v = 9; G.kayitDuzelt(b);
  test('Göç: bina alanı', b.bina && b.bina.sahip.standart && b.bina.secili === 'standart');
  const c = JSON.parse(JSON.stringify(G.yeniOyun('ankara'))); c.bina = { secili: 'uydurma', sahip: {} }; c.kaplama.secili = 'yok'; G.kayitDuzelt(c);
  test('Bozuk kozmetik seçimi onarılır', c.bina.secili === 'standart' && c.bina.sahip.standart && c.kaplama.secili === 'standart');
}

// ---------- Günlük giriş ödülü ----------
{
  G.saatGuvenilir = () => true; // saat koruması ayrı testte; burada takvim mantığı denenir
  let saat2 = Date.UTC(2027, 0, 4, 9); G.simdi = () => saat2;
  const s = G.yeniOyun('ankara'); s.netSaatlik = 100000;
  let r = G.girisAl(s);
  test('İlk giriş ödülü', r && r.gun === 1 && r.seri === 1 && r.gem === G.GIRIS_ODUL[0].gem, r);
  test('Aynı gün ikinci kez alınmaz', G.girisAl(s) === null);
  for (let g = 2; g <= 7; g++) { saat2 += 864e5; r = G.girisAl(s); }
  test('7. gün sandık ve kalkan', r.gun === 7 && r.sandik && r.kalkanKazanildi && s.odul.kalkan === 1, r);
  test('Seri 7', s.odul.girisSeri === 7);
  // bir gün atla: kalkan seriyi korur
  saat2 += 2 * 864e5; const d1 = G.girisDurum(s);
  test('Kalkan gerekli görünür', d1.kalkanGerek && d1.seri === 7, d1);
  r = G.girisAl(s); test('Kalkan seriyi korudu', r.kalkanKullanildi && r.seri === 8 && s.odul.kalkan === 0 && r.gun === 1, r);
  // iki gün atla: seri bozulur
  saat2 += 3 * 864e5; const d2 = G.girisDurum(s); test('Seri bozuldu görünür', d2.bozuldu && d2.seri === 0, d2);
  r = G.girisAl(s); test('Seri baştan', r.seri === 1 && r.gun === 1, r);
  // 28 gün seri: sadakat kaplaması
  const s2 = G.yeniOyun('izmir'); let son;
  for (let g = 0; g < 28; g++) { saat2 += 864e5; son = G.girisAl(s2); }
  test('28 gün sadakat kaplaması', son.sadakat && s2.kaplama.sahip.sadakat && s2.odul.girisSeri === 28, son);
  test('Sandıktan kozmetik ya da elmas', (() => { const s3 = G.yeniOyun('bursa'); let k = 0, e = 0; for (let g = 0; g < 70; g++) { saat2 += 864e5; const x = G.girisAl(s3); if (x.sandik) { if (x.sandik.gem) e++; else k++; } } return k > 0 && e > 0; })());
  test('Saat güvenilmezse ödül yok', (() => { const s4 = G.yeniOyun('bursa'); const eski = G.saatGuvenilir; G.saatGuvenilir = () => false; const x = G.girisAl(s4); G.saatGuvenilir = eski; return x === null; })());
  const b = JSON.parse(JSON.stringify(G.yeniOyun('ankara'))); b.odul = { girisTarih: '2027-01-01', girisSira: 'x', kalkan: 9 }; G.kayitDuzelt(b);
  test('Bozuk ödül verisi onarılır', b.odul.girisSira === 0 && b.odul.kalkan === 1 && b.odul.girisSeri === 0, b.odul);
}

// ---------- Haftalık etkinlik ----------
{
  G.saatGuvenilir = () => true;
  let saat3 = new Date(2027, 0, 4, 10).getTime(); G.simdi = () => saat3; // Pazartesi
  const h0 = G.haftaNo(saat3);
  test('Hafta içinde aynı hafta', G.haftaNo(new Date(2027, 0, 10, 23).getTime()) === h0);
  test('Pazartesi yeni hafta', G.haftaNo(new Date(2027, 0, 11, 0, 30).getTime()) === h0 + 1);
  test('Hafta bitişi Pazartesi 00:00', G.haftaBitis(saat3) === new Date(2027, 0, 11).getTime());
  const idler = new Set(); for (let k = 0; k < G.ETKINLIK.length; k++) idler.add(G.etkinlikTanim({}, (saat3 = new Date(2027, 0, 4 + 7 * k, 10).getTime())).id);
  test('Etkinlikler sırayla döner', idler.size === G.ETKINLIK.length, [...idler]);
  // talep etkisi: Kara Cuma haftasını bul
  let k = 0; while (G.etkinlikTanim({}).id !== 'karacuma' && k < 10) { saat3 += 7 * 864e5; k++; }
  const s = G.yeniOyun('istanbul'); s.seviye = 10; s.para = 5e8;
  const t0 = G.gunlukTalep(s, 'istanbul'); s.gun = 5; G.etkinlik(s);
  test('Kara Cuma talebi artırır', Math.abs(G.gunlukTalep(s, 'istanbul') / t0 - 1.2) < 0.02, [t0, G.gunlukTalep(s, 'istanbul')]);
  s.gun = 1; test('İlk günlerde etkinlik etkisiz', Math.abs(G.gunlukTalep(s, 'istanbul') / t0 - 1) < 0.02);
  s.gun = 5;
  // puan: oyun günleri ile birikir, günlük tavan
  for (let g = 0; g < 60; g++) G.ilerle(s, 24);
  const e = G.etkinlik(s);
  test('Günlük puan tavanı', e.puan === G.ETKINLIK_GUN_TAVAN && e.gunPuan === G.ETKINLIK_GUN_TAVAN, e.puan);
  saat3 += 864e5; for (let g = 0; g < 5; g++) G.ilerle(s, 24);
  test('Yeni gün puan devam', G.etkinlik(s).puan > G.ETKINLIK_GUN_TAVAN && G.etkinlik(s).gunPuan < 80, G.etkinlik(s));
  // ödüller
  s.etkinlik.puan = 1000; const g0 = s.gem;
  const r1 = G.etkinlikOdulAl(s, 'bronz'); test('Bronz ödül', r1 && s.gem === g0 + 15);
  test('Aynı ödül iki kez alınmaz', G.etkinlikOdulAl(s, 'bronz') === null);
  const r3 = G.etkinlikOdulAl(s, 'altin'); test('Altın ödül kozmetik', r3 && r3.kozmetik === 'gece' && s.kaplama.sahip.gece);
  s.etkinlik.puan = 10; test('Puan yetmezse ödül yok', G.etkinlikOdulAl(s, 'gumus') === null);
  // hafta değişince sıfırlanır
  saat3 += 7 * 864e5; const e2 = G.etkinlik(s);
  test('Yeni haftada sıfır', e2.puan === 0 && !e2.alinan.bronz && e2.id !== 'karacuma');
  // ikinci Altın'da kozmetik yerine elmas
  s.etkinlik.puan = 1000; const g1 = s.gem; const r4 = G.etkinlikOdulAl(s, 'altin'); test('İkinci Altın: elmas', r4 && !r4.kozmetik && s.gem === g1 + 100, r4);
  // görev: Filo Bakım haftasında bakım puanı
  while (G.etkinlikTanim({}).id !== 'bakim') saat3 += 7 * 864e5;
  const s2 = G.yeniOyun('ankara'); s2.gun = 5; s2.para = 1e8; s2.seviye = 10; s2.sube.ankara.seviye = 5; G.aracAl(s2, 'kamyonet', { t: 's', il: 'ankara' }, 3, true); s2.arac.forEach(a => { delete a.teslim; a.durum = 40; });
  const bm = G.bakimMaliyet(s2.arac[0], s2); G.etkinlik(s2);
  const a0 = s2.arac[0]; test('Bakım haftası indirimi', Math.abs(G.bakimMaliyet(a0, s2) / (G.ARAC[a0.tip].fiyat * 0.0015 * 60) - 0.7) < 0.01, [a0.tip, G.bakimMaliyet(a0, s2)]);
  s2.arac.forEach(a => G.bakimYap(s2, a.id));
  const nb = s2.arac.length; test('Bakım görevi puanı', G.etkinlik(s2).puan === nb * 8 && G.etkinlik(s2).gorevSay === nb, [nb, G.etkinlik(s2).puan]);
  const b = JSON.parse(JSON.stringify(s2)); b.etkinlik.id = 'uydurma'; G.kayitDuzelt(b); test('Bozuk etkinlik kaydı silinir', b.etkinlik === null);
}

// ---------- Sezon ----------
{
  G.saatGuvenilir = () => true;
  let saat4 = new Date(2027, 2, 1, 10).getTime(); G.simdi = () => saat4;
  const no = G.sezonNo(saat4);
  test('Sezon 4 hafta sürer', G.sezonNo(saat4 + 6 * 864e5) === no || G.sezonNo(saat4 - 6 * 864e5) === no);
  const seen = new Set(); for (let k = 0; k < 4; k++) seen.add(G.sezonTanim(no + k).id); test('4 sezon döner', seen.size === 4);
  const s = G.yeniOyun('ankara'); s.gun = 5;
  const z = G.sezon(s); test('Sezon bitişi gelecekte ve 29 günden kısa', z.bitis > saat4 && z.bitis - saat4 <= 29 * 864e5, (z.bitis - saat4) / 864e5);
  G.girisAl(s); test('Giriş sezon puanı', G.sezon(s).puan === 10);
  for (let g = 0; g < 40; g++) G.ilerle(s, 24);
  test('Etkinlik puanı sezona da yazılır', G.sezon(s).puan === 10 + G.etkinlik(s).puan, [G.sezon(s).puan, G.etkinlik(s).puan]);
  s.sezon.puan = 3000; const t = G.sezon(s).tanim;
  const r10 = G.sezonOdulAl(s, 9); test('10. kademe sezon kaplaması', r10 && r10.kozmetik === t.kaplama && s.kaplama.sahip[t.kaplama], r10);
  const r20 = G.sezonOdulAl(s, 19); test('20. kademe sezon binası', r20 && r20.kozmetik === t.bina && s.bina.sahip[t.bina], r20);
  const g0 = s.gem; const r1 = G.sezonOdulAl(s, 0); test('1. kademe elmas', r1 && s.gem === g0 + G.SEZON_KADEME[0].gem);
  test('Tekrar alınmaz', G.sezonOdulAl(s, 0) === null);
  s.sezon.puan = 100; test('Puan yetmezse yok', G.sezonOdulAl(s, 5) === null);
  const top = G.SEZON_KADEME.reduce((t2, k) => t2 + k.gem, 0); test('Sezon elmas toplamı makul (≤ 200)', top > 60 && top <= 200, top);
  // yeni sezon sıfırlanır
  saat4 += 30 * 864e5; const z2 = G.sezon(s); test('Yeni sezonda sıfır', z2.no !== no && z2.puan === 0 && !z2.alinan[0]);
  const b = JSON.parse(JSON.stringify(s)); b.sezon = { no: 'x', puan: -1 }; G.kayitDuzelt(b); test('Bozuk sezon silinir', b.sezon === null);
}
//__DEVAM__
console.log(`A3 testleri: ${gecen} geçti, ${kalan} kaldı`);
if (hatalar.length) { hatalar.forEach(h => console.log(' ✗ ' + h)); process.exit(1); }
