// Rastgele hamlelerle oyunu zorlar ve tutarlılık kurallarını kontrol eder.
// Kullanım: node tools/fuzz_test.js [tohum_sayisi] [gun]
const fs = require('fs'), path = require('path');
global.window = global;
for (const f of ['iller', 'veri', 'sim']) eval(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'));
const G = global;
if (process.env.NANBUL) { const eG = G.gelirEkle, eD = G.giderEkle; G.gelirEkle = (s, t, x) => { if (!isFinite(x)) throw new Error('NaN gelir ' + t); return eG(s, t, x); }; G.giderEkle = (s, t, x) => { if (!isFinite(x)) throw new Error('NaN gider ' + t); return eD(s, t, x); }; }
const TUR = +(process.argv[2] || 5), GUN = +(process.argv[3] || 120);
const hatalar = {};
const kaydet = (k, m) => { hatalar[k] = hatalar[k] || { n: 0, ornek: m }; hatalar[k].n++; };
const sec = a => a[Math.floor(Math.random() * a.length)];

function kontrol(s, an) {
  const sayi = (v, ad) => { if (typeof v !== 'number' || !isFinite(v)) kaydet('NaN:' + ad, `${an} ${ad}=${v}`); };
  sayi(s.para, 'para'); sayi(s.gem, 'gem'); sayi(s.xp, 'xp'); sayi(s.itibar, 'itibar');
  if (s.gem < 0) kaydet('negatif elmas', an + ' ' + s.gem);
  if (G.kurulumdakiler(s).length > G.ruhsatSlot(s)) kaydet('ruhsat sınırı aşıldı', an);
  if (s.arac.some(a => a.teslim && a.teslim < G.simdi() - 60e3 * 61)) kaydet('teslimatı geçmiş araç bekliyor', an);
  for (const il in s.sube) { const d = s.sube[il].depo; if (!(d >= 1 && d <= 5)) kaydet('depo seviyesi bozuk', an); }
  if ((s.spot || []).length > 6) kaydet('spot sınırı aşıldı', an);
  if (s.arac.some(a => a.yer.t === 'a' && !(s.tahsis || []).some(x => x.id === a.yer.id && x.aktif))) kaydet('sahipsiz tahsisli araç', an);
  if ((s.tahsis || []).some(x => x.aktif && G.tahsisliAraclar(s, x.id).length !== x.adet)) kaydet('tahsis araç sayısı tutarsız', an);
  if ((s.ihale || []).length > 2) kaydet('ihale sınırı aşıldı', an);
  for (const k in (s.yatirim || {})) if (!G.YATIRIM[k] || !(s.yatirim[k] >= 0 && s.yatirim[k] <= G.YATIRIM[k].fiyat.length)) kaydet('yatırım kademesi bozuk', an);
  if (s.insaat && (!G.YATIRIM[s.insaat.id] || s.insaat.kademe !== G.yatirimKademe(s, s.insaat.id) + 1)) kaydet('inşaat kaydı tutarsız', an);
  if (s.etki.filter(e => e.kampanya).length > 1) kaydet('çift kampanya', an);
  if (s.etkinlik && (!(s.etkinlik.puan >= 0) || s.etkinlik.gunPuan > G.ETKINLIK_GUN_TAVAN)) kaydet('etkinlik puanı bozuk', an);
  if (s.sezon && !(s.sezon.puan >= 0)) kaydet('sezon puanı bozuk', an);
  if (!G.BINA[s.bina.secili] || !s.bina.sahip.standart) kaydet('bina kozmetiği bozuk', an);
  if (s.arac.some(a => a.yer.t === 'u' && (!s.dis || !s.dis[a.yer.id] || a.tip !== 'tir'))) kaydet('kapıdaki araç tutarsız', an);
  if (!(s.kur >= 0.8 && s.kur <= 1.3)) kaydet('kur sınır dışı', an);
  if ((s.rakip || []).some(r => r.iflas && Object.keys(r.sube || {}).length)) kaydet('iflas eden rakipte şube kaldı', an);
  for (const r in (s.yonetici || {})) { const y = s.yonetici[r]; if (!G.YONETICI[r] || !(y.yildiz >= 1 && y.yildiz <= 5) || !(y.maas > 0)) kaydet('yönetici kaydı bozuk', an); }
  for (const k in (s.ayar.politika || {})) if (!G.POLITIKA[k] || !G.POLITIKA[k].sec.some(x => x[0] === s.ayar.politika[k])) kaydet('politika bozuk', an);
  if (s.anlasma.some(a => !(a.paket >= 0) || !(a.fiyat > 0))) kaydet('anlaşma verisi bozuk', an);
  for (const r of s.rakip || []) { if (!Number.isFinite(r.kasa) || Object.values(r.sube).some(g => !(g >= 1 && g <= 3))) kaydet('rakip verisi bozuk', an + ' ' + r.id); }
  const kh = G.kayitHatasi(s); if (kh) kaydet('kayıt doğrulanamıyor: ' + kh, an);
  if (G.paraHata) { kaydet('reddedilen para işlemi', an + ' ' + G.paraHata); G.paraHata = 0; }
  if (!Number.isInteger(s.gem)) kaydet('elmas tam sayı değil', an + ' ' + s.gem);
  for (const il in s.sube) for (const b of s.sube[il].dagQ) { if (!(b.n >= -1e-6) || !isFinite(b.v)) kaydet('bozuk dağıtım kuyruğu', an + JSON.stringify(b)); }
  for (const h of s.hat) for (const q of [h.qAB, h.qBA, h.yolda]) for (const b of q) { if (!(b.n >= -1e-6) || !isFinite(b.v)) kaydet('bozuk hat kuyruğu', an); if (!s.sube[b.d] && !b.varis) kaydet('şubesi olmayan hedef kuyrukta', an + ' ' + b.d); }
  for (const a of s.arac) {
    if (a.sofor) { const p = s.per.find(x => x.id === a.sofor); if (!p) kaydet('araçta olmayan şoför', an); else if (p.arac !== a.id) kaydet('şoför-araç eşleşmesi bozuk', an); else if (G.ARAC[a.tip].rol !== p.rol) kaydet('yanlış rolde şoför', an + ' ' + a.tip + '/' + p.rol); }
    if (a.yer.t === 's' && !s.sube[a.yer.il]) kaydet('şubesi olmayan araç', an);
    if (a.yer.t === 'h' && !s.hat.find(h => h.id === a.yer.id)) kaydet('hattı olmayan araç', an);
    if (a.yer.t === 's' && !G.ARAC[a.tip].yerel) kaydet('şehir içinde hat aracı', an + ' ' + a.tip);
    sayi(a.durum, 'durum'); if (a.durum < 0 || a.durum > 100) kaydet('durum aralık dışı', an);
  }
  for (const p of s.per) if (p.arac && !s.arac.find(a => a.id === p.arac && a.sofor === p.id)) kaydet('personelin aracı yok', an);
  for (const il in s.sube) { const n = G.subedekiAraclar(s, il).length, lim = G.subeAracSiniri(s.sube[il]); if (n > lim) kaydet('park sınırı aşıldı', `${an} ${il} ${n}/${lim}`); }
  if (G.subeSayisi(s) > G.maxSube(s)) kaydet('şube sınırı aşıldı', an);
  try { JSON.stringify(s); } catch (e) { kaydet('kayıt JSON olamıyor', e.message); }
}

const EYLEM = {
  subeAc: s => G.subeAc(s, sec(G.ILLER).id),
  subeYukselt: s => G.subeYukselt(s, sec(Object.keys(s.sube))),
  depoYukselt: s => G.depoYukselt(s, sec(Object.keys(s.sube))),
  ayirimKur: s => G.ayirimKur(s, sec(Object.keys(s.sube))),
  spotKabul: s => { if (s.spot && s.spot.length) G.spotKabul(s, sec(s.spot).id); },
  tahsisKabul: s => { const l = (s.tahsis || []).filter(x => !x.aktif); if (l.length) G.tahsisKabul(s, sec(l).id); },
  tahsisIptal: s => { const l = (s.tahsis || []).filter(x => x.aktif); if (l.length) G.tahsisIptal(s, sec(l).id); },
  tahsisUret: s => G.tahsisUret(s),
  yatirim: s => G.yatirimBaslat(s, sec(Object.keys(G.YATIRIM))),
  insaatBitir: s => G.sureKisalt(s, 'insaat', 'x', Math.random() < 0.5 ? null : 3600e3),
  kampanya: s => G.kampanyaBaslat(s),
  giris: s => G.girisAl(s),
  kapiAc: s => { const ids = Object.keys(G.KAPI); G.kapiAc(s, sec(ids)); },
  kapiTir: s => { const ids = Object.keys(s.dis || {}); const t2 = s.arac.filter(a => a.tip === 'tir'); if (ids.length && t2.length) G.kapiAracVer(s, sec(ids), sec(t2).id); },
  kapiCek: s => { const a = s.arac.filter(x => x.yer.t === 'u'); if (a.length) G.kapiAracCek(s, sec(a).id); },
  rakipAl: s => { const r = (s.rakip || []).filter(x => !x.iflas); if (r.length) G.rakipSatinAl(s, sec(r).id); },
  holding: s => { G.holdingKur(s); if (s.holding) G.istirakAl(s, sec(Object.keys(G.ISTIRAK))); },
  etkinlikOdul: s => { if (s.etkinlik) s.etkinlik.puan += 200; G.etkinlikOdulAl(s, sec(G.ETKINLIK_KADEME).id); },
  sezonOdul: s => { G.sezonPuanEkle(s, 300); G.sezonOdulAl(s, Math.floor(Math.random() * 22) - 1); },
  yonAl: s => { if (!s.yonAday) G.yonAdayYenile(s); const r = sec(Object.keys(G.YONETICI)); const l = s.yonAday[r] || []; if (l.length) G.yonIseAl(s, r, sec(l).id); },
  yonKov: s => { const l = Object.keys(s.yonetici || {}); if (l.length && Math.random() < 0.3) G.yonKov(s, sec(l)); },
  politika: s => { const k = sec(Object.keys(G.POLITIKA)); G.politikaAyarla(s, k, sec(G.POLITIKA[k].sec)[0]); },
  krizOto: s => { if (!s.bekleyenOlay) G.olayUret(s); G.krizOto(s); },
  profil: s => { if (Math.random() < 0.5) s.market.patronBitis = Date.now() + 864e5; const i = Math.floor(Math.random() * 4); Math.random() < 0.5 ? G.profilKaydet(s, i, 'P') : G.profilUygula(s, i); },
  ihaleUret: s => { s.prestij.puan = Math.max(s.prestij.puan || 0, 300); G.ihaleUret(s); },
  ihaleTeklif: s => { const l = s.ihale || []; if (l.length) { const x = sec(l); G.ihaleTeklif(s, x.id, Math.round(x.referans * (0.7 + Math.random() * 0.6))); } },
  spotRed: s => { if (s.spot && s.spot.length) G.spotRed(s, sec(s.spot).id); },
  rota: s => { if (s.hat.length) sec(s.hat).rota = sec(['guvenli', 'dengeli', 'hizli']); },
  donanim: s => { if (s.arac.length) G.donanimTak(s, sec(s.arac).id, sec(Object.keys(G.DONANIM))); },
  kasko: s => { if (s.arac.length) G.kaskoAyarla(s, sec(s.arac).id, Math.random() < 0.6); },
  ekspertiz: s => { if (s.ikinciEl.length) G.ekspertizYap(s, sec(s.ikinciEl).id); },
  merkez: s => G.merkezKur(s, sec(Object.keys(s.sube))),
  reklam: s => G.reklamVer(s, sec(Object.keys(s.sube))),
  hatKur: s => { const k = Object.keys(s.sube); return G.hatKur(s, sec(k), sec(k)); },
  hatKapat: s => s.hat.length && G.hatKapat(s, sec(s.hat).id),
  aracAlYerel: s => G.aracAl(s, sec(G.ARAC_SIRA), { t: 's', il: sec(Object.keys(s.sube)) }, 1 + Math.floor(Math.random() * 5), Math.random() < 0.7),
  aracAlHat: s => s.hat.length && G.aracAl(s, sec(G.ARAC_SIRA), { t: 'h', id: sec(s.hat).id }, 1 + Math.floor(Math.random() * 3), Math.random() < 0.7),
  ikinciEl: s => s.ikinciEl.length && G.ikinciElAl(s, sec(s.ikinciEl).id, Math.random() < 0.5 || !s.hat.length ? { t: 's', il: sec(Object.keys(s.sube)) } : { t: 'h', id: sec(s.hat).id }),
  sat: s => s.arac.length > 2 && G.aracSat(s, sec(s.arac).id),
  tasi: s => s.arac.length && G.aracTasi(s, sec(s.arac).id, Math.random() < 0.5 || !s.hat.length ? { t: 's', il: sec(Object.keys(s.sube)) } : { t: 'h', id: sec(s.hat).id }),
  bakim: s => s.arac.length && G.bakimYap(s, sec(s.arac).id),
  topluBakim: s => G.topluBakim(s, 60),
  yenile: s => s.arac.length && G.yenile(s, sec(s.arac).id),
  iseAl: s => s.aday.length && G.iseAl(s, sec(s.aday).id),
  topluIseAl: s => G.topluIseAl(s),
  kov: s => s.per.length > 2 && G.kov(s, sec(s.per).id),
  zam: s => G.zamYap(s, Math.random() < 0.5 ? null : (s.per[0] || {}).id, 0.05),
  ustalar: s => G.ustalariYerlestir(s),
  ata: s => { const p = sec(s.per), a = sec(s.arac); if (p && a && G.ARAC[a.tip].rol === p.rol) G.ata(s, p, a); },
  krediCek: s => G.krediCek(s, Math.round(G.krediLimit(s) * Math.random()), 30),
  krediKapat: s => s.kredi.length && G.krediKapat(s, s.kredi[0].id),
  teklif: s => s.teklif.length && (Math.random() < 0.7 ? G.teklifKabul(s, s.teklif[0].id) : G.teklifReddet(s, s.teklif[0].id)),
  olay: s => s.bekleyenOlay && G.olaySec(s, Math.floor(Math.random() * s.bekleyenOlay.secenek.length)),
  gorev: s => s.gorev && s.gorev.liste.forEach(g => G.gorevAl(s, g.id)),
  basarim: s => Object.keys(s.basarim).forEach(id => G.basarimAl(s, id)),
  ayar: s => { s.ayar.taseron = Math.random() < 0.8; s.ayar.fiyat = sec(['ucuz', 'normal', 'premium']); s.ayar.otoBakim = Math.random() < 0.5; },
  para: s => { if (Math.random() < 0.1) s.para += 5e7; }
};
const ad = Object.keys(EYLEM);
const t0 = Date.now(); let sayac = {};
for (let t = 0; t < TUR; t++) {
  let sanal = Date.now(); G.simdi = () => sanal; // oyun saati başına 15 sn (1x); ara ara çevrimdışı boşluk
  const s = G.yeniOyun(sec(G.ILLER).id);
  for (let g = 0; g < GUN; g++) {
    for (let h = 0; h < 24; h++) {
      { const once = s.para; try { sanal += Math.random() < 0.02 ? 3 * 3600e3 : 15000; G.ilerle(s, 1); } catch (er) { kaydet('istisna:saat', er.stack.split('\n').slice(0, 4).join(' | ')); } if (isFinite(once) && !isFinite(s.para)) kaydet('NaN yapan: saat işleme', ''); }
      for (let k = 0; k < 2; k++) {
        const e = sec(ad);
        const once = s.para;
        try { EYLEM[e](s); sayac[e] = (sayac[e] || 0) + 1; } catch (er) { kaydet('istisna:' + e, er.stack.split('\n').slice(0, 4).join(' | ')); }
        if (isFinite(once) && !isFinite(s.para)) kaydet('NaN yapan eylem:' + e, '');
      }
      s.bildirim = [];
      if (h % 6 === 0) kontrol(s, `tur${t} gün${s.gun} saat${s.saat}`);
    }
  }
  console.log(`tur ${t + 1}: ${G.IL[s.merkezIl].name} · gün ${s.gun} · sv ${s.seviye} · şube ${G.subeSayisi(s)} · hat ${s.hat.length} · araç ${s.arac.length} · kasa ${G.para(s.para)} · kayıt ${(JSON.stringify(s, (k, v) => k[0] === '_' ? undefined : v).length / 1024).toFixed(0)} KB`);
}
console.log('süre', ((Date.now() - t0) / 1000).toFixed(1), 'sn · toplam eylem', Object.values(sayac).reduce((a, b) => a + b, 0));
console.log(Object.keys(hatalar).length ? 'BULUNAN SORUNLAR:\n' + Object.entries(hatalar).map(([k, v]) => `  ${k} (${v.n} kez) — ${v.ornek}`).join('\n') : 'Sorun bulunmadı.');
