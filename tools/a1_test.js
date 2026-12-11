// A1 testleri: rota politikası, donanım, ekspertiz, kasko paketleri, yük sigortası.
// Kullanım: node tools/a1_test.js
const fs = require('fs'), path = require('path');
global.window = global;
// Sabit tohumlu rastgele sayı üreteci: olasılık testleri her makinede aynı sonucu verir
let _tohum = 5; Math.random = () => { _tohum = (_tohum + 0x6D2B79F5) | 0; let x = Math.imul(_tohum ^ (_tohum >>> 15), 1 | _tohum); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
for (const f of ['iller', 'veri', 'sim']) eval(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'));
const G = global;
let gecen = 0, kalan = 0; const hatalar = [];
const test = (ad, k, d) => { if (k) gecen++; else { kalan++; hatalar.push(ad + (d !== undefined ? ' → ' + JSON.stringify(d) : '')); } };
let saat = Date.now(); G.simdi = () => saat;
const yeni = () => { const s = G.yeniOyun('ankara'); s.para = 5e9; s.seviye = 20; return s; };
const yakin = (a, b, tol) => Math.abs(a - b) <= tol;

// ---- Rota ----
{
  const s = yeni(); G.subeAc(s, 'konya'); saat += 6 * 3600e3; G.zamanlayiciKontrol(s);
  const h = G.hatKur(s, 'ankara', 'konya'); G.aracAl(s, 'kamyon', { t: 'h', id: h.id }, 1, true); saat += 3600e3; G.zamanlayiciKontrol(s);
  const a = G.hattakiAraclar(s, h.id)[0];
  test('Yeni hat dengeli', G.etkinRota(s, h) === 'dengeli');
  const v0 = G.aracHatHiz(s, a, h); h.rota = 'hizli'; const v1 = G.aracHatHiz(s, a, h); h.rota = 'guvenli'; const v2 = G.aracHatHiz(s, a, h);
  test('Hızlı rota %12 hızlı', yakin(v1 / v0, 1.12, 1e-9), v1 / v0);
  test('Güvenli rota %12 yavaş', yakin(v2 / v0, 0.88, 1e-9), v2 / v0);
  h.rota = 'hizli'; s.etki.push({ tur: 'hiz', carpan: 0.7, bitis: s.gun + 2, il: 'konya', ad: 'Kar' });
  test('Karda otomatik güvenli rota', G.etkinRota(s, h) === 'guvenli');
  s.ayar.rotaKar = false; test('Otomatik kural kapatılabilir', G.etkinRota(s, h) === 'hizli');
  s.etki = []; s.ayar.rotaKar = true;
}

// ---- Olay olasılığı: rota ve donanım (Monte Carlo) ----
function olaySay(rota, donanim, saatSay) {
  const s = yeni(); G.subeAc(s, 'izmir'); saat += 8 * 3600e3; G.zamanlayiciKontrol(s);
  const h = G.hatKur(s, 'ankara', 'izmir'); h.rota = rota;
  G.aracAl(s, 'kamyon', { t: 'h', id: h.id }, 150, true); saat += 3600e3; G.zamanlayiciKontrol(s);
  if (donanim) s.arac.forEach(a => { a.don = a.don || {}; donanim.forEach(k => { a.don[k] = true; }); });
  s.arac.forEach(a => { a.durum = 100; });
  for (let i = 0; i < saatSay; i++) { G.ilerle(s, 1); s.arac.forEach(a => { a.durum = 100; a.ariza = 0; a.mola = 0; }); }
  const say = {}; s.yolLog.forEach(o => { say[o.id] = (say[o.id] || 0) + 1; });
  return { say, toplam: s.yolLog.length, s };
}
{
  // yolLog 80 kayıtla sınırlı; olayları saymak için kaydı büyütüyoruz
  const eski = Array.prototype.unshift;
  const sayac = {}; const oUyg = G._olayUygula;
  const sayim = (rota, don) => {
    const s = yeni(); G.subeAc(s, 'izmir'); saat += 8 * 3600e3; G.zamanlayiciKontrol(s);
    const h = G.hatKur(s, 'ankara', 'izmir'); h.rota = rota;
    G.aracAl(s, 'kamyon', { t: 'h', id: h.id }, 150, true); saat += 3600e3; G.zamanlayiciKontrol(s);
    if (don) s.arac.forEach(a => { don.forEach(k => { a.don[k] = true; }); });
    const say = {};
    for (let i = 0; i < 400; i++) {
      const once = s.yolLog.length ? s.yolLog[0] : null;
      G.ilerle(s, 1);
      for (const o of s.yolLog) { if (o === once) break; say[o.id] = (say[o.id] || 0) + 1; }
      s.arac.forEach(a => { a.durum = 100; a.ariza = 0; a.mola = 0; });
    }
    return say;
  };
  void eski; void sayac; void oUyg; void olaySay;
  const d = sayim('dengeli'), hz = sayim('hizli'), gv = sayim('guvenli');
  const risk = x => (x.kaza || 0) + (x.lastik || 0) + (x.radar || 0) + (x.motor || 0);
  test('Hızlı rotada riskli olay daha çok', risk(hz) > risk(d) * 1.25, { hizli: risk(hz), dengeli: risk(d) });
  test('Güvenli rotada riskli olay daha az', risk(gv) < risk(d) * 0.75, { guvenli: risk(gv), dengeli: risk(d) });
  const sn = sayim('dengeli', ['sinir']);
  test('Hız sınırlayıcı radar cezasını neredeyse sıfırlar', (sn.radar || 0) < Math.max(3, (d.radar || 0) * 0.3), { sinir: sn.radar || 0, yok: d.radar || 0 });
  const nv = sayim('dengeli', ['nav']);
  test('Navigasyon yol çalışması gecikmesini azaltır', (nv.trafik || 0) < (d.trafik || 0) * 0.75, { nav: nv.trafik || 0, yok: d.trafik || 0 });
}

// ---- Donanım ----
{
  const s = yeni();
  const pv = s.arac.find(a => a.tip === 'panelvan'); const p0 = s.para;
  test('Donanım takılır', G.donanimTak(s, pv.id, 'raf') === null && pv.don.raf === true);
  test('Donanım bedeli kasadan düşer', yakin(p0 - s.para, G.donanimFiyat('panelvan', 'raf'), 1));
  test('Aynı donanım iki kez takılmaz', typeof G.donanimTak(s, pv.id, 'raf') === 'string');
  s.arac.forEach(a => { a.don = {}; });
  const k0 = G.subeKapasite(s, 'ankara'); s.arac.forEach(a => { if (G.ARAC[a.tip].yerel) a.don.raf = true; }); s._on = null; const k1 = G.subeKapasite(s, 'ankara');
  test('Raf sistemi şehir içi kapasiteyi %10 artırır', yakin(k1 / k0, 1.1, 1e-9), k1 / k0);
  G.subeAc(s, 'eskisehir'); saat += 8 * 3600e3; G.zamanlayiciKontrol(s);
  const h = G.hatKur(s, 'ankara', 'eskisehir'); G.aracAl(s, 'tir', { t: 'h', id: h.id }, 1, true);
  const tir = s.arac[s.arac.length - 1];
  test('Raf sistemi tıra takılmaz', typeof G.donanimTak(s, tir.id, 'raf') === 'string');
  const r = G.topluDonanim(s, 'nav');
  test('Toplu donanım tüm uygun araçlara takar', r.n === s.arac.length && s.arac.every(a => a.don.nav), r);
}

// ---- Ekspertiz ve ikinci el ----
{
  const s = yeni(); s.ikinciEl = [];
  for (const k of ['motor', 'sasi', 'km', null]) s.ikinciEl.push({ id: 900 + s.ikinciEl.length, tip: 'panelvan', yas: 100, durum: 70, km: 10000, fiyat: 400000, kusur: k, don: { kam: true }, sehir: 'X' });
  s.sube.ankara.seviye = 5;
  const p0 = s.para; const r = G.ekspertizYap(s, 900);
  test('Ekspertiz ücreti alınır', yakin(p0 - s.para, G.ekspertizUcret({ fiyat: 400000 }), 1), p0 - s.para);
  test('Ekspertiz kusuru gösterir', r.kusur === 'motor');
  test('Kusur çıkınca %15 indirim', s.ikinciEl[0].fiyat === 340000, s.ikinciEl[0].fiyat);
  test('Ekspertiz iki kez yapılmaz', typeof G.ekspertizYap(s, 900) === 'string');
  const tam = G.ekspertizYap(s, 903); test('Kusursuz araçta indirim yok', !tam.kusur && s.ikinciEl[3].fiyat === 400000);
  const am = G.ikinciElAl(s, 900, { t: 's', il: 'ankara' }).arac;
  test('Motor kusuru: arıza eğilimi', am.zayif === true && am.durum === 70);
  const as = G.ikinciElAl(s, 901, { t: 's', il: 'ankara' }).arac;
  test('Şasi kusuru: durum -25', as.durum === 45);
  const ak = G.ikinciElAl(s, 902, { t: 's', il: 'ankara' }).arac;
  test('Km kusuru: araç yaşlı', ak.yas === 300 && ak.km === 20000);
  test('İkinci el donanımıyla gelir', ak.don.kam === true);
  test('İkinci el anında teslim', !ak.teslim);
}

// ---- Kasko paketleri ----
{
  const s = yeni(); const a = s.arac[0];
  const kazaMaliyet = () => { const once = s.gunluk.gider.bakim; G._olayUygula(s, a, 'lastik'); return s.gunluk.gider.bakim - once; };
  a.kasko = false; const tam = kazaMaliyet();
  a.kasko = true; s.ayar.kaskoPaket = 'standart'; const std = kazaMaliyet();
  s.ayar.kaskoPaket = 'tam'; const tm = kazaMaliyet();
  s.ayar.kaskoPaket = 'temel'; const tml = kazaMaliyet();
  test('Kaskosuz araçta onarımın tamamı ödenir', tam > 0);
  test('Standart kasko %80 karşılar', yakin(std, tam * 0.2, 20), { std, tam });
  test('Tam kasko %95 karşılar', yakin(tm, tam * 0.05, 20), { tm, tam });
  test('Temel kaskoda muafiyet ve %60', yakin(tml, Math.min(tam, 5000) + Math.max(0, tam - 5000) * 0.4, 20), { tml, tam });
  const once = s.gunluk.gider.ceza; G._olayUygula(s, a, 'radar');
  test('Kasko cezayı karşılamaz', s.gunluk.gider.ceza > once);
  // Prim: yalnız kaskolu araçlar
  s.arac.forEach(x => { x.kasko = false; }); s.gunluk.gider.sigorta = 0; G.ilerle(s, 1); const p1 = s.gunluk.gider.sigorta;
  s.arac.forEach(x => { x.kasko = true; }); s.ayar.kaskoPaket = 'standart'; s.gunluk.gider.sigorta = 0; G.ilerle(s, 1); const p2 = s.gunluk.gider.sigorta;
  const bek = s.arac.reduce((t, x) => t + G.ARAC[x.tip].fiyat * G.KASKO.standart.prim, 0) / 24;
  test('Kasko primi araç başına', yakin(p2 - p1, bek, 1), { fark: p2 - p1, bek });
  s.ayar.kasko = true; G.aracAl(s, 'moto', { t: 's', il: 'ankara' }, 1, true);
  test('Yeni araçlara otomatik kasko ayarı', s.arac[s.arac.length - 1].kasko === true);
}

// ---- Yük sigortası ----
{
  const s = yeni();
  const ode = (tur) => { const once = s.gunluk.gider.tazminat; G._tazminatOde(s, 100000, tur); return s.gunluk.gider.tazminat - once; };
  s.ayar.yukSigorta = 'yok'; test('Sigortasız: tazminatın tamamı', ode('hassas') === 100000);
  s.ayar.yukSigorta = 'hassas'; test('Hassas paket hassas hasarın %90\'ını öder', ode('hassas') === 10000);
  test('Hassas paket kayıp/hırsızlığı karşılamaz', ode('kayip') === 100000);
  s.ayar.yukSigorta = 'tum'; test('Tüm gönderiler paketi kaybı da öder', ode('kayip') === 10000);
  // Prim teslimat gelirine oranla
  s.ayar.yukSigorta = 'yok'; s.gunluk.gider.sigorta = 0; G.ilerle(s, 1); const g1 = s.gunluk.gider.sigorta;
  s.ayar.yukSigorta = 'tum'; s.gunluk.gider.sigorta = 0; const gelOnce = s.gunluk.gelir.teslim + s.gunluk.gelir.anlasma + (s.gunluk.gelir.partner || 0); G.ilerle(s, 1);
  const gel = s.gunluk.gelir.teslim + s.gunluk.gelir.anlasma + (s.gunluk.gelir.partner || 0) - gelOnce; const g2 = s.gunluk.gider.sigorta;
  test('Yük sigortası primi gelirin %0,7\'si', gel <= 0 || yakin(g2 - g1, gel * 0.007, Math.max(5, gel * 0.002)), { prim: g2 - g1, gel });
  // Kargo hırsızlığı tür: yuk
  s.ayar.yukSigorta = 'tum'; const a = { id: 999, tip: 'tir', plaka: '06 KH 999', yer: { t: 'g' }, don: {}, durum: 100 }; const t0 = s.gunluk.gider.tazminat; G._olayUygula(s, a, 'hirsiz');
  test('Kargo hırsızlığı tazminatı sigortayla paylaşılır', s.gunluk.gider.tazminat > t0 && s.yolLog[0].yukSig > 0);
}

// ---- Depo kapasitesi ----
{
  const s = yeni();
  test('Yeni şube depo seviyesi 1', s.sube.ankara.depo === 1 && G.depoKap(s, 'ankara') === 3000);
  const eskiKap = G.subeKapasite; G.subeKapasite = () => 1e6; // yalnız depo etkisini ölç
  s.sube.ankara.dagQ = [{ n: 2000, nh: 0, v: 0, b: 0, due: 9999, k: 's', src: 'o', d: 'ankara' }];
  const k1 = G.kabulOrani(s, 'ankara');
  test('Depo %70 altında kabul etkilenmez', k1 > 0.5, k1);
  s.sube.ankara.dagQ[0].n = 2850; s.arac.forEach(a => { a.sofor = a.sofor; });
  const k2 = G.kabulOrani(s, 'ankara');
  test('Depo dolunca kabul düşer', k2 <= 0.2, k2);
  const p0 = s.para; test('Depo yükseltilir', G.depoYukselt(s, 'ankara') === null && s.sube.ankara.depo === 2 && s.para < p0);
  test('Depo büyüyünce kabul toparlanır', G.kabulOrani(s, 'ankara') > k2);
  G.subeKapasite = eskiKap;
  test('Ayırım bandı +%40', G.ayirimKur(s, 'ankara') === null && G.depoKap(s, 'ankara') === Math.round(7000 * 1.4));
  test('Ayırım bandı ikinci kez kurulmaz', typeof G.ayirimKur(s, 'ankara') === 'string');
  s.sube.ankara.depo = 5; test('Depo 5. seviyeden öteye geçmez', typeof G.depoYukselt(s, 'ankara') === 'string');
  // Göç v4: mevcut şubeler seviyeleriyle eşit depo alır
  const v3 = JSON.parse(JSON.stringify(s)); v3.v = 3; Object.values(v3.sube).forEach(b => { delete b.depo; b.seviye = 4; }); delete v3.spot;
  G.kayitDuzelt(v3); test('Göç v4: depo = şube seviyesi', Object.values(v3.sube).every(b => b.depo === 4) && Array.isArray(v3.spot));
}

// ---- Boş dönüş ve spot yük ----
{
  const s = yeni(); G.subeAc(s, 'kirikkale'); saat += 6 * 3600e3; G.zamanlayiciKontrol(s);
  const h = G.hatKur(s, 'ankara', 'kirikkale'); G.aracAl(s, 'kamyon', { t: 'h', id: h.id }, 2, true); saat += 3600e3; G.zamanlayiciKontrol(s);
  for (let i = 0; i < 48; i++) G.ilerle(s, 1);
  const dl = G.hatDoluluk(h);
  test('Gidiş ve dönüş doluluğu ayrı ölçülür', dl && dl.ab >= 0 && dl.ba >= 0 && h.dun.kap > 0, dl);
  // Yapay dengesizlik: bir yön dolu, öbürü boş
  h.dun = { ab: 900, ba: 50, kap: 1000 }; s.spot = [];
  let n = 0; for (let i = 0; i < 40 && !s.spot.length; i++) { G.spotUret(s); n++; }
  test('Boş dönen hatta spot teklif oluşur', s.spot.length === 1 && s.spot[0].yon === 'ba', s.spot);
  const x = s.spot[0]; const q0 = G.hatBekleyen(h).ba;
  test('Spot kabul edilince hat kuyruğuna girer', G.spotKabul(s, x.id) === null && G.hatBekleyen(h).ba >= q0 + x.n - 1 && !s.spot.length);
  // Teslimde spot geliri ayrı kalemde
  const g0 = s.gunluk.gelir.spot || 0; for (let i = 0; i < 72; i++) G.ilerle(s, 1);
  const spotTop = s.gecmis.reduce((t, k) => t + (k.detay.gelir.spot || 0), 0) + (s.gunluk.gelir.spot || 0) - g0;
  test('Spot yük teslim edilince gelir yazılır', spotTop > 0, spotTop);
  h.dun = { ab: 500, ba: 480, kap: 1000 }; s.spot = []; for (let i = 0; i < 20; i++) G.spotUret(s);
  test('Dengeli hatta spot teklif çıkmaz', s.spot.length === 0);
  h.dun = { ab: 900, ba: 50, kap: 1000 }; s.spot = []; for (let i = 0; i < 40 && !s.spot.length; i++) G.spotUret(s);
  const sid = s.spot[0] && s.spot[0].id; s.gun += 3; G.spotUret(s);
  test('Süresi geçen spot teklif silinir', !s.spot.some(z => z.id === sid));
}

console.log(`A1 testleri: ${gecen} geçti, ${kalan} kaldı`);
if (hatalar.length) { hatalar.forEach(h => console.log(' ✗ ' + h)); process.exit(1); }
