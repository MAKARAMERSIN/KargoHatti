// A2-5 testleri: yöneticiler, politikalar, kriz otomasyonu, otomasyon profilleri
const fs = require('fs'), path = require('path');
global.window = global;
// Sabit tohumlu rastgele sayı üreteci: olasılık testleri her makinede aynı sonucu verir
let _tohum = 7; Math.random = () => { _tohum = (_tohum + 0x6D2B79F5) | 0; let x = Math.imul(_tohum ^ (_tohum >>> 15), 1 | _tohum); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
for (const f of ['iller', 'veri', 'sim']) eval(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'));
const G = global;
let gecen = 0, kalan = 0; const hatalar = [];
const test = (ad, k, d) => { if (k) gecen++; else { kalan++; hatalar.push(ad + (d !== undefined ? ' → ' + JSON.stringify(d) : '')); } };
let saat = Date.now(); G.simdi = () => saat;
const yeni = (il, sv) => { const s = G.yeniOyun(il || 'ankara'); s.seviye = sv || 20; s.para = 1e9; G.yonAdayYenile(s); return s; };
const al = (s, rol) => G.yonIseAl(s, rol, s.yonAday[rol][0].id);

{
  const s = yeni('ankara', 3);
  test('Adaylar her görev için 2', Object.keys(G.YONETICI).every(r => s.yonAday[r].length === 2));
  test('Aday yıldızları 1–5', Object.values(s.yonAday).flat().every(k => k.yildiz >= 1 && k.yildiz <= 5 && k.maas > 0));
  test('Seviye kilidi', typeof al(s, 'filo') === 'string' && !G.yonetici(s, 'filo'));
  s.seviye = 20; const k = s.yonAday.filo[0]; const p0 = s.para;
  test('İşe alım', al(s, 'filo') === null && G.yonetici(s, 'filo').ad === k.ad);
  test('İşe alım bedeli', s.para === p0 - k.maas * 10);
  test('Aday listeden düştü', s.yonAday.filo.length === 1);
  test('İkinci filo müdürü alınmaz', typeof al(s, 'filo') === 'string');
  G.ilerle(s, 24); G.ilerle(s, 24);
  test('Günlük yönetici maaşı', s.gecmis[s.gecmis.length - 1].detay.gider.yonetici === k.maas, s.gecmis[s.gecmis.length - 1].detay.gider.yonetici);
  const p1 = s.para; test('Çıkarma tazminatı', G.yonKov(s, 'filo') === null && s.para === p1 - k.maas * 15 && !G.yonetici(s, 'filo'));
  s.para = 10; G.yonAdayYenile(s); test('Para yetmezse alınmaz', typeof al(s, 'satis') === 'string');
  for (let i = 0; i < 8; i++) G.ilerle(s, 24); test('Adaylar haftada yenilenir', s.gun - s.yonAdayGun < 7);
}
{
  // Politikalar yöneticisiz işlemez
  const s = yeni();
  test('Varsayılan politika', G.politika(s, 'kriz') === 'sor' && G.politika(s, 'spot') === 'kapali');
  test('Geçersiz politika reddedilir', typeof G.politikaAyarla(s, 'kriz', 'uydurma') === 'string');
  G.politikaAyarla(s, 'kriz', 'tasarruf');
  test('Yöneticisiz politika etkin değil', !G.politikaEtkin(s, 'kriz'));
  s.bekleyenOlay = null; G.olayUret(s); const b = s.bekleyenOlay; G.krizOto(s);
  test('Yöneticisizken karar bekler', s.bekleyenOlay === b && !!b);
  al(s, 'operasyon'); test('Yönetici gelince etkin', G.politikaEtkin(s, 'kriz'));
  G.krizOto(s); test('Kriz otomatik çözüldü', s.bekleyenOlay === null && s.ist.otoKarar === 1);
}
{
  // Kriz seçimi: 5 yıldızlı yöneticiyle politika tutarlılığı
  const s = yeni(); s.yonetici = { operasyon: { ad: 'X', yildiz: 5, maas: 1, basGun: 0 } };
  const b = { secenek: [{ ad: 'Önlem', maliyet: 50000 }, { ad: 'Hiçbir şey', maliyet: 0 }] };
  const say = pol => { G.politikaAyarla(s, 'kriz', pol); let o = 0; for (let i = 0; i < 400; i++) if (G.krizSecim(s, b) === 0) o++; return o / 400; };
  const tas = say('tasarruf'), guv = say('guvenli');
  test('Tasarruflu çoğunlukla ucuz seçer', tas < 0.15, tas);
  test('Güvenli çoğunlukla önlem alır', guv > 0.85, guv);
  s.gecmis = [{ net: 1e6 }, { net: 1e6 }, { net: 1e6 }]; const den1 = say('dengeli');
  s.gecmis = [{ net: 20000 }, { net: 20000 }, { net: 20000 }]; const den2 = say('dengeli');
  test('Dengeli: kazanç yüksekse önlem', den1 > 0.85, den1); test('Dengeli: önlem pahalıysa ucuz', den2 < 0.15, den2);
  s.yonetici.operasyon.yildiz = 1; G.politikaAyarla(s, 'kriz', 'guvenli'); let o = 0; for (let i = 0; i < 400; i++) if (G.krizSecim(s, b) === 0) o++;
  test('Düşük yıldız daha çok hata yapar', o / 400 < guv && o / 400 > 0.45, o / 400);
  s.para = 100; G.politikaAyarla(s, 'kriz', 'guvenli'); s.yonetici.operasyon.yildiz = 5;
  test('Para yetmeyen önlem seçilmez', [...Array(50)].every(() => G.krizSecim(s, b) === 1));
}
{
  // Filo müdürü: şoförsüz araç ve arıza
  const s = yeni('izmir'); s.sube.izmir.seviye = 5;
  G.aracAl(s, 'panelvan', { t: 's', il: 'izmir' }, 3, false); s.arac.forEach(a => { delete a.teslim; });
  const sofsuz = () => s.arac.filter(a => !a.sofor).length;
  test('Başta şoförsüz araç var', sofsuz() >= 3);
  al(s, 'filo'); G.ilerle(s, 24);
  test('Filo müdürü şoför buldu', sofsuz() === 0, sofsuz());
  s.arac[0].ariza = 12; s.arac[0].durum = 30; G.ilerle(s, 2);
  test('Arızalı araç servise gitti', s.arac[0].ariza <= 0 && s.arac[0].durum > 90, [s.arac[0].ariza, s.arac[0].durum]);
  test('Bakım indirimi (yıldız)', (() => { const a = { tip: 'kamyon', durum: 50 }; const y = G.yonYildiz(s, 'filo'); return G.bakimMaliyet(a, s) === Math.round(G.ARAC.kamyon.fiyat * 0.0015 * 50 * (1 - 0.02 * y)); })());
}
{
  // Satış müdürü: teklif kabulü ve ihale
  const s = yeni('istanbul'); al(s, 'satis');
  s.teklif = [{ id: 501, firma: 'A', il: 'istanbul', paket: 10, fiyat: 260, sure: 7, sla: 0.9, tur: 'normal', ceza: 1, bonus: 1, son: s.gun + 2 },
              { id: 502, firma: 'B', il: 'istanbul', paket: 1e7, fiyat: 260, sure: 7, sla: 0.9, tur: 'normal', ceza: 1, bonus: 1, son: s.gun + 2 }];
  G.politikaAyarla(s, 'anlasma', 'secici'); G.ilerle(s, 24);
  test('Seçici küçük teklifi alır', s.anlasma.some(a => a.firma === 'A'));
  test('Seçici dev teklifi almaz', !s.anlasma.some(a => a.firma === 'B'));
  s.ihale = [{ id: 601, firma: 'M', sektor: 'P', tur: 'normal', iller: ['istanbul', 'ankara'], paket: 100, referans: 300, sure: 30, sla: 0.9, son: s.gun + 3, teklif: null, rakipler: [], minPrestij: 0 }];
  G.politikaAyarla(s, 'ihale', 'agresif'); G.ilerle(s, 24);
  test('Agresif ihale teklifi %10 altında', s.ihale.find(x => x.id === 601) ? s.ihale.find(x => x.id === 601).teklif === 270 : s.anlasma.some(a => a.ihale === 601 && a.fiyat === 270));
}
{
  // Finans müdürü: kredi kapama ve faiz
  const s = yeni(); const f0 = G.krediFaiz(s, 30);
  s.yonetici = { finans: { ad: 'F', yildiz: 4, maas: 1, basGun: 0 } };
  test('Faiz indirimi', Math.abs(G.krediFaiz(s, 30) - f0 * 0.88) < 1e-5, [f0, G.krediFaiz(s, 30)]);
  G.krediCek(s, 1e6, 30); G.politikaAyarla(s, 'kredi', 'acik'); G.ilerle(s, 24);
  test('Kredi erken kapandı', s.kredi.length === 0);
}
{
  // İK müdürü: düşük memnuniyete zam
  const s = yeni(); G.adayYenile(s); const p = G.iseAl(s, s.aday[0].id); p.mem = 5; const m0 = p.maas;
  s.yonetici = { ik: { ad: 'I', yildiz: 3, maas: 1, basGun: 0 } }; G.ilerle(s, 24);
  test('İK zam yaptı', p.maas > m0, [m0, p.maas]);
}
{
  // Spot politikası
  const s = yeni('ankara'); al(s, 'operasyon'); G.politikaAyarla(s, 'spot', 'karli');
  test('Spot politikası etkin', G.politikaEtkin(s, 'spot'));
}
{
  // Patron profilleri
  const s = yeni(); G.politikaAyarla(s, 'kriz', 'guvenli');
  test('Patronsuz profil kaydedilmez', typeof G.profilKaydet(s, 0, 'A') === 'string');
  s.market.patronBitis = Date.now() + 864e5;
  test('Profil kaydı', G.profilKaydet(s, 0, 'Güvenli mod') === null && s.otoProfil[0].politika.kriz === 'guvenli');
  G.politikaAyarla(s, 'kriz', 'tasarruf'); test('Profil uygulanır', G.profilUygula(s, 0) === null && G.politika(s, 'kriz') === 'guvenli');
  test('Boş profil uygulanmaz', typeof G.profilUygula(s, 2) === 'string');
  test('Geçersiz yer', typeof G.profilKaydet(s, 7, 'x') === 'string');
  s.market.patronBitis = 0; test('Abonelik bitince uygulanmaz ama veri kalır', typeof G.profilUygula(s, 0) === 'string' && s.otoProfil[0]);
}
{
  // Kayıt
  const k = JSON.parse(JSON.stringify(G.yeniOyun('ankara'))); k.v = 8; delete k.yonetici; delete k.otoProfil; delete k.ayar.politika;
  G.kayitDuzelt(k); test('Göç v9', k.v === G.KAYIT_SURUMU && k.yonetici && Array.isArray(k.otoProfil) && k.ayar.politika);
  const b = JSON.parse(JSON.stringify(G.yeniOyun('ankara')));
  b.yonetici = { filo: { ad: 'A', yildiz: 9, maas: 100 }, uydurma: { ad: 'B', yildiz: 3, maas: 5 }, ik: { ad: 'C', yildiz: 3.4, maas: 500 }, finans: { ad: 'D', yildiz: 2, maas: 'x' } };
  b.ayar.politika = { kriz: 'saçma', spot: 'hepsi', yok: 'x' }; b.otoProfil = [null, { ad: 'a', politika: {} }, 5, 6, 7];
  G.kayitDuzelt(b);
  test('Bozuk yöneticiler silinir', !b.yonetici.filo && !b.yonetici.uydurma && !b.yonetici.finans && b.yonetici.ik.yildiz === 3, b.yonetici);
  test('Bozuk politika silinir', !('kriz' in b.ayar.politika) && b.ayar.politika.spot === 'hepsi' && !('yok' in b.ayar.politika));
  test('Profil listesi kırpılır', b.otoProfil.length === 3 && b.otoProfil[2] === null);
}
{
  // Uzun koşu: tüm yöneticiler ve politikalar açık
  const s = yeni('ankara', 20); s.para = 3e8; s.prestij.puan = 400;
  for (const r in G.YONETICI) al(s, r);
  for (const k in G.POLITIKA) G.politikaAyarla(s, k, G.POLITIKA[k].sec[G.POLITIKA[k].sec.length - 1][0]);
  for (let g = 0; g < 90; g++) G.ilerle(s, 24);
  test('90 gün sonra para sayı', Number.isFinite(s.para));
  test('Bekleyen kriz kalmadı', !s.bekleyenOlay);
  test('Otomatik karar verildi', (s.ist.otoKarar || 0) > 5, s.ist.otoKarar);
}
console.log(`A2-5 testleri: ${gecen} geçti, ${kalan} kaldı`);
if (hatalar.length) { hatalar.forEach(h => console.log(' ✗ ' + h)); process.exit(1); }
