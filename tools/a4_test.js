// A4 testleri: rakip satın alma, uluslararası taşımacılık, holding
const fs = require('fs'), path = require('path');
global.window = global;
let _tohum = 11; Math.random = () => { _tohum = (_tohum + 0x6D2B79F5) | 0; let x = Math.imul(_tohum ^ (_tohum >>> 15), 1 | _tohum); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
for (const f of ['iller', 'veri', 'sim']) eval(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'));
const G = global;
let gecen = 0, kalan = 0; const hatalar = [];
const test = (ad, k, d) => { if (k) gecen++; else { kalan++; hatalar.push(ad + (d !== undefined ? ' → ' + JSON.stringify(d) : '')); } };
let saat = Date.now(); G.simdi = () => saat;
const subeKur = (s, iller, sv) => { const es = s.seviye; s.seviye = 80; for (const il of iller) { G.subeAc(s, il); if (s.sube[il]) { delete s.sube[il].kurulum; s.sube[il].seviye = sv || 3; } } s.seviye = es; };

// ---------- Rakip satın alma ----------
{
  const s = G.yeniOyun('ankara'); s.para = 1e11; s.seviye = 10; s.prestij.puan = 700;
  const r = s.rakip[0]; const d0 = G.rakipDeger(s, r);
  test('Rakip değeri pozitif', d0 > 0, d0);
  test('Seviye kilidi', /seviye/.test(G.devralmaKosul(s, r)));
  s.seviye = 30; s.prestij.puan = 100; test('Prestij kilidi', /prestij/.test(G.devralmaKosul(s, r)));
  s.prestij.puan = 700;
  const buyuk = s.rakip.find(x => G.genelPayRakip(s, x) > G.genelPayOyuncu(s));
  test('Senden büyük rakip krizde değilse alınamaz', !buyuk || /büyük/.test(G.devralmaKosul(s, buyuk)));
  const kr = s.rakip[1]; kr.kasa = -1e6; const dk = G.rakipDeger(s, kr); kr.kasa = 0; const dn = G.rakipDeger(s, kr); kr.kasa = -1e6;
  test('Krizdeki rakip indirimli', dk < dn * 0.7, [dk, dn]);
  test('Krizdeki rakip alınabilir', G.devralmaKosul(s, kr) === null, G.devralmaKosul(s, kr));
  const n0 = G.subeSayisi(s), iller = Object.keys(kr.sube).filter(il => !s.sube[il]).length, p0 = s.para, pr0 = s.prestij.puan;
  const sn = G.rakipSatinAl(s, kr.id);
  test('Satın alındı', !sn.hata && kr.iflas && kr.satinAlindi != null, sn);
  test('Bedel ödendi', s.para <= p0 - dk + 1);
  test('Şubeler geçti', G.subeSayisi(s) === n0 + Math.min(iller, G.maxSube(s) - n0), [G.subeSayisi(s), n0, iller]);
  test('Prestij arttı', s.prestij.puan > pr0);
  test('Alınan şirket ikinci kez alınamaz', !!G.rakipSatinAl(s, kr.id).hata);
  test('Pazar payında yok', !G.pazarPay(s, Object.keys(s.sube)[0])[kr.id]);
  s.para = 10; test('Para yetmezse alınmaz', !!G.rakipSatinAl(s, s.rakip[2].id).hata || s.rakip[2].iflas);
  for (let g = 0; g < 20; g++) G.ilerle(s, 24); test('Satın almadan sonra oyun sürer', Number.isFinite(s.para));
}
// ---------- Uluslararası ----------
{
  const s = G.yeniOyun('edirne'); s.para = 5e9; s.seviye = 20; s.prestij.puan = 500; s.sube.edirne.seviye = 2;
  test('Seviye kilidi', /seviye/.test(G.kapiKosul(s, 'kapikule')));
  s.seviye = 30; test('Şube seviyesi kilidi', /seviyede olmalı/.test(G.kapiKosul(s, 'kapikule')));
  s.sube.edirne.seviye = 4; test('Şubesi olmayan kapı açılmaz', /şuben olmalı/.test(G.kapiKosul(s, 'habur')));
  const p0 = s.para; test('Kapı açılır', G.kapiAc(s, 'kapikule') === null && s.para === p0 - G.KAPI.kapikule.acilis);
  test('İkinci kez açılmaz', typeof G.kapiAc(s, 'kapikule') === 'string');
  G.aracAl(s, 'panelvan', { t: 's', il: 'edirne' }, 1, true); const pv = s.arac[s.arac.length - 1]; delete pv.teslim;
  test('Panelvan kapıya gitmez', /yalnızca tır/.test(G.kapiAracVer(s, 'kapikule', pv.id)));
  // garajda tır: sıfır tır satın alıp garaja çek
  subeKur(s, ['istanbul'], 3); G.hatKur(s, 'edirne', 'istanbul'); G.aracAl(s, 'tir', { t: 'h', id: s.hat[0].id }, 3, true); s.arac.forEach(a => delete a.teslim);
  const tirlar = s.arac.filter(a => a.tip === 'tir');
  tirlar.forEach(a => G.kapiAracVer(s, 'kapikule', a.id));
  test('3 tır kapıda', G.kapiAraclari(s, 'kapikule').length === 3);
  test('Kapıdaki tır taşınamaz', typeof G.aracTasi(s, tirlar[0].id, { t: 'g' }) === 'string');
  test('Kapıdaki tır satılamaz', G.aracSat(s, tirlar[0].id) === 0);
  test('Kapıdaki tır kiralanamaz', !G.tahsisUygun(s, { tip: 'tir' }).length);
  const sf = G.kapiSefer(s, 'kapikule'); test('Sefer süresi gümrükle uzar', sf.saat > 2 * 1400 / G.ARAC.tir.hiz && sf.gunluk > 0.3 && sf.gunluk < 0.7, sf);
  G.ilerle(s, 24);
  const d = s.dis.kapikule; const gun = s.gunluk;
  test('Uluslararası gelir yazıldı', gun.gelir.dis > 0 && d.dunPaket > 0, [gun.gelir.dis, d.dunPaket]);
  test('Gümrük gideri yazıldı', gun.gider.gumruk > 0);
  test('Kapı kârlı', d.dunGelir > d.dunGider, d);
  test('Kur sınırda', s.kur >= 0.8 && s.kur <= 1.3);
  test('Geri çek', G.kapiAracCek(s, tirlar[0].id) === null && tirlar[0].yer.t === 'g');
  for (let g = 0; g < 200; g++) G.ilerle(s, 24);
  test('Kur 200 günde sınırda kalır', s.kur >= 0.8 && s.kur <= 1.3, s.kur);
  test('Uzun koşuda kasa sayı', Number.isFinite(s.para));
  const b = JSON.parse(JSON.stringify(s)); delete b.dis.kapikule; G.kayitDuzelt(b);
  test('Kapısı silinen tır garaja döner', b.arac.filter(a => a.tip === 'tir').every(a => a.yer.t !== 'u'));
  const c = JSON.parse(JSON.stringify(s)); c.dis.uydurma = {}; c.kur = 9; G.kayitDuzelt(c); test('Bozuk dış kayıt onarılır', !c.dis.uydurma && c.kur === 1);
}
// ---------- Holding ----------
{
  const s = G.yeniOyun('ankara'); s.para = 2e10; s.seviye = 20;
  test('Holding kilidi', typeof G.holdingKur(s) === 'string' && !s.holding);
  s.seviye = 40; const p0 = s.para;
  test('Holding kurulur', G.holdingKur(s) === null && s.holding && s.para === p0 - G.HOLDING.kurulus);
  test('İkinci holding yok', typeof G.holdingKur(s) === 'string');
  const t0 = G.gunlukTalep(s, 'ankara');
  test('İştirak alınır', G.istirakAl(s, 'teknoloji') === null && s.holding.istirak.teknoloji);
  test('Teknoloji talebi %3 artırır', Math.abs(G.gunlukTalep(s, 'ankara') / t0 - 1.03) < 0.005);
  const dk0 = G.depoKap(s, 'ankara'); G.istirakAl(s, 'depoculuk'); test('Depoculuk depo +%20', Math.abs(G.depoKap(s, 'ankara') / dk0 - 1.2) < 0.01);
  G.istirakAl(s, 'gumruk'); test('Gümrük çarpanı', Math.abs(G.holdingCarpan(s, 'gumruk') - 0.7) < 1e-9);
  test('Aynı iştirak iki kez alınmaz', typeof G.istirakAl(s, 'gumruk') === 'string');
  G.ilerle(s, 24); const gun = s.gunluk;
  test('İştirak kârı yazıldı', Math.round(gun.gelir.istirak) === G.ISTIRAK.teknoloji.gunluk + G.ISTIRAK.depoculuk.gunluk + G.ISTIRAK.gumruk.gunluk, gun.gelir.istirak);
  s.para = 1; test('Para yetmezse iştirak yok', typeof G.istirakAl(s, 'hava') === 'string');
  const b = JSON.parse(JSON.stringify(s)); b.holding.istirak.uydurma = {}; G.kayitDuzelt(b); test('Bozuk iştirak silinir', !b.holding.istirak.uydurma && b.holding.istirak.teknoloji);
  const k = JSON.parse(JSON.stringify(G.yeniOyun('ankara'))); k.v = 10; delete k.dis; delete k.kur; delete k.holding; G.kayitDuzelt(k);
  test('Göç v11', k.v === G.KAYIT_SURUMU && k.dis && k.kur === 1 && k.holding === null);
}
console.log(`A4 testleri: ${gecen} geçti, ${kalan} kaldı`);
if (hatalar.length) { hatalar.forEach(h => console.log(' ✗ ' + h)); process.exit(1); }
