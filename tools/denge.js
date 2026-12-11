// Ekonomi denge raporu: 6 oyuncu profili aynı şehirlerden başlar, 1/7/30/60/90 (+uzun) günlerde ölçülür.
// Kullanım: node tools/denge.js [il1,il2,...] [--json]  (ortam: PROFIL=hizli,yavas  GERCEK_GUN=35  OYUN_GUN_TAVAN=600  DENGE='{...}')
const fs = require('fs'), path = require('path');
global.window = global;
const src = p => fs.readFileSync(path.join(__dirname, '..', 'js', p), 'utf8');
eval(src('iller.js')); eval(src('veri.js')); eval(src('sim.js'));
const G = global;
const ILLER = (process.argv[2] || 'mugla,istanbul').split(',');
const JSON_CIKTI = process.argv.includes('--json');

// Ortak bot iskeleti; profil parametreleri davranışı değiştirir.
//  aralik: kaç oyun saatinde bir karar verir · tampon: harcamadan önce kasada tutulan kat
//  kredi: krediyle büyür mü · aracEsik: kapasite doluluk eşiği · buyuk: büyük araca erken geçer
//  oto: yalnızca otomatik araçlar (toplu bakım, teklif kabul) ve seyrek büyüme
const PROFIL = {
  yavas:    { ad: 'Yavaş (rahat oyuncu) · 1x, 45 dk/gün', hiz: 1, seansDk: 45, aralik: 12, tampon: 2.0, kredi: false, aracEsik: 0.8, buyuk: false, subeHiz: 0.5 },
  hizli:    { ad: 'Hızlı (verimli oyuncu) · 3x, 60 dk/gün', hiz: 3, seansDk: 60, aralik: 6,  tampon: 1.1, kredi: false, aracEsik: 0.5, buyuk: false, subeHiz: 1 },
  kredili:  { ad: 'Kredili · 3x, 60 dk/gün', hiz: 3, seansDk: 60, aralik: 6,  tampon: 1.1, kredi: true,  aracEsik: 0.5, buyuk: false, subeHiz: 1 },
  kredisiz: { ad: 'Kredisiz, temkinli · 2x, 60 dk/gün', hiz: 2, seansDk: 60, aralik: 6,  tampon: 1.5, kredi: false, aracEsik: 0.6, buyuk: false, subeHiz: 0.8 },
  oto:      { ad: 'Otomasyon ağırlıklı · 2x, 30 dk/gün', hiz: 2, seansDk: 30, aralik: 24, tampon: 1.5, kredi: false, aracEsik: 0.6, buyuk: false, subeHiz: 0.6, oto: true },
  agresif:  { ad: 'Agresif yatırımcı · 5x, 60 dk/gün', hiz: 5, seansDk: 60, aralik: 4,  tampon: 1.0, kredi: true,  aracEsik: 0.4, buyuk: true,  subeHiz: 1.5 }
};

function bot(s, p, merkez) {
  const harca = m => s.para > m * p.tampon;
  // Şube kapasitesi
  for (const x of Object.keys(s.sube)) {
    const kap = G.subeKapasite(s, x), bek = G.subeBekleyen(s, x), b = s.sube[x];
    if (bek > kap * p.aracEsik) {
      const bos = G.subeAracSiniri(b) - G.subedekiAraclar(s, x).length;
      const tip = s.seviye >= 6 && (p.buyuk || s.seviye >= 8) ? 'epanel' : 'panelvan';
      if (bos > 0 && harca(G.ARAC[tip].fiyat)) G.aracAl(s, tip, { t: 's', il: x }, 1, true);
      else if (bos <= 0 && b.seviye < 5 && harca(G.subeYukseltMaliyet(s, x))) G.subeYukselt(s, x);
    }
  }
  // Depo: %60 dolunca yükselt; büyük depoya ayırım bandı
  for (const x of Object.keys(s.sube)) {
    const b = s.sube[x]; const bek = G.subeBekleyen(s, x), dk = G.depoKap(s, x);
    if (bek > dk * 0.6 && (b.depo || 1) < 5 && harca(G.depoYukseltMaliyet(s, x))) G.depoYukselt(s, x);
    else if (bek > dk * 0.6 && !b.ayirim && (b.depo || 1) >= 2 && harca(G.ayirimMaliyet(s, x))) G.ayirimKur(s, x);
  }
  // Spot yük: aktif oyuncular kârlı olanları kabul eder
  if (!p.oto) for (const x of (s.spot || []).slice()) if (x.fiyat >= 220) G.spotKabul(s, x.id);
  // Hat kapasitesi
  for (const h of s.hat) {
    const bi = G.hatBilgi(s, h), q = G.hatBekleyen(h);
    if (Math.max(q.ab, q.ba) > bi.gunlukKap * p.aracEsik * 0.8 || bi.arac === 0) {
      const tip = s.seviye >= 7 ? 'tir' : s.seviye >= 4 ? 'kamyon' : 'kamyonet';
      if (harca(G.ARAC[tip].fiyat)) G.aracAl(s, tip, { t: 'h', id: h.id }, 1, true);
    }
  }
  // Yeni şube (profilin hızına göre olasılıkla)
  if (G.subeSayisi(s) < G.maxSube(s) && G.kurulumdakiler(s).length < G.ruhsatSlot(s) && Math.random() < p.subeHiz) {
    const aday = G.ILLER.filter(i => !s.sube[i.id]).sort((a, b) => b.pop / (G.km(merkez, b.id) + 300) - a.pop / (G.km(merkez, a.id) + 300))[0];
    if (aday) {
      const m = G.subeAcmaMaliyet(s, aday.id) + G.ARAC.panelvan.fiyat + (s.seviye >= 2 ? G.ARAC.kamyonet.fiyat + 400000 : 0);
      if (!harca(m) && p.kredi && G.krediLimit(s) > m && s.kredi.length < 3) G.krediCek(s, Math.round(m * 1.2 / 1000) * 1000, 60);
      if (harca(m)) {
        if (G.subeAc(s, aday.id)) return; G.aracAl(s, 'panelvan', { t: 's', il: aday.id }, 1, true);
        if (s.seviye >= 2) {
          const en = Object.keys(s.sube).filter(x => x !== aday.id).sort((a, b) => G.km(a, aday.id) - G.km(b, aday.id))[0];
          const h = G.hatKur(s, en, aday.id); if (h && h.id) G.aracAl(s, 'kamyonet', { t: 'h', id: h.id }, 1, true);
        }
      }
    }
  }
  if (s.seviye >= 2 && s.hat.length === 0 && G.subeSayisi(s) >= 2) {
    const [a, b] = Object.keys(s.sube); const h = G.hatKur(s, a, b); if (h && h.id) G.aracAl(s, 'kamyonet', { t: 'h', id: h.id }, 1, true);
  }
  // Krediyi para bolsa kapat
  if (s.kredi.length && s.para > 0) for (const k of s.kredi.slice()) if (s.para > k.kalan * 2.5) G.krediKapat(s, k.id, k.kalan);
  if (p.oto) s.ayar.otoBakim = true; else G.topluBakim(s, 45);
  if (s.bekleyenOlay) G.olaySec(s, 0);
  for (const t of s.teklif.slice()) G.teklifKabul(s, t.id);
  // Otomasyon profili yöneticilerle oynar: parası 30 günlük maaşı geçince en iyi adayı alır, politikaları açar
  if (p.oto && s.yonAday) for (const r in G.YONETICI) if (!G.yonetici(s, r) && s.seviye >= G.YONETICI[r].seviye) { const k = (s.yonAday[r] || []).slice().sort((a, b) => b.yildiz - a.yildiz)[0]; if (k && s.para > 30 * k.maas) G.yonIseAl(s, r, k.id); }
  if (p.oto) { G.politikaAyarla(s, 'kriz', 'dengeli'); G.politikaAyarla(s, 'spot', 'karli'); G.politikaAyarla(s, 'anlasma', 'secici'); G.politikaAyarla(s, 'ihale', 'temkinli'); G.politikaAyarla(s, 'kredi', 'acik'); }
  // Kurumsal yatırım: parası maliyetin 3 katından fazlaysa sıradaki en ucuz yatırımı yap
  if (!s.insaat) { const ad = Object.keys(G.YATIRIM).filter(id => s.seviye >= G.YATIRIM[id].seviye && G.yatirimSonraki(s, id)).sort((a, b) => G.yatirimSonraki(s, a).fiyat - G.yatirimSonraki(s, b).fiyat)[0];
    if (ad && s.para > 3 * G.yatirimSonraki(s, ad).fiyat) G.yatirimBaslat(s, ad); }
  // İhaleler: piyasanın %8 altında teklif; kiralama: garajda yeterli araç varsa kabul
  if (!p.oto) for (const x of (s.ihale || [])) if (!x.teklif) G.ihaleTeklif(s, x.id, Math.round(x.referans * 0.92));
  if (!p.oto) for (const x of (s.tahsis || []).filter(z => !z.aktif)) if (G.tahsisUygun(s, x).filter(a => a.yer.t === 'g').length >= x.adet) G.tahsisKabul(s, x.id);
  if (s.gorev) s.gorev.liste.forEach(g => G.gorevAl(s, g.id));
  Object.keys(s.basarim).forEach(id => G.basarimAl(s, id));
  s.bildirim = [];
}

// Sanal saat: oyun saati 15 sn / hız gerçek zaman. Oturum bitince günün kalanı çevrimdışı geçer
// (ruhsatlar ve teslimatlar işler, çevrimdışı kazanç 8 saate kadar eklenir).
const GERCEK_GUN = +(process.env.GERCEK_GUN || 35), OYUN_GUN_TAVAN = +(process.env.OYUN_GUN_TAVAN || 600);
const GNOKTA = [1, 3, 7, 14, 21, 28, 35, 42].filter(g => g <= GERCEK_GUN);
function oyna(profilAd, il) {
  const p = PROFIL[profilAd];
  let saat = Date.UTC(2027, 0, 1, 19); G.simdi = () => saat;
  const s = G.yeniOyun(il);
  const olcum = {}; let negatifGun = 0, krediCekim = 0, gGun = 0, rGun = 0, seans = 0;
  const kilometre = {}; // hedef -> {g: gerçek gün, o: oyun günü}
  const eskiCek = G.krediCek; G.krediCek = function (...a) { const r = eskiCek.apply(this, a); if (!r) krediCekim++; return r; };
  const saatMs = 15000 / p.hiz;
  while (rGun < GERCEK_GUN && gGun < OYUN_GUN_TAVAN && !kilometre[81]) {
    for (let h = 0; h < 24; h++) {
      G.ilerle(s, 1); saat += saatMs; seans += saatMs;
      if (h % p.aralik === 0) bot(s, p, il);
      if (seans >= p.seansDk * 60e3) {
        // günün geri kalanı çevrimdışı
        const bosluk = 24 * 3600e3 - seans; saat += bosluk; seans = 0; rGun++;
        const k = Math.min(bosluk, 8 * 3600e3) / 1000;
        if (s.netSaatlik > 0) G.gelirEkle(s, 'diger', s.netSaatlik * k / 240);
        G.zamanlayiciKontrol(s);
        const n = G.subeSayisi(s) - G.kurulumdakiler(s).length;
        for (const hedef of [10, 40, 81]) if (n >= hedef && !kilometre[hedef]) kilometre[hedef] = { g: rGun, o: gGun };
        if (GNOKTA.includes(rGun)) {
          const son7 = s.gecmis.slice(-7); const net7 = son7.length ? son7.reduce((t, x) => t + x.net, 0) / son7.length : 0;
          olcum[rGun] = { oyunGun: gGun, sv: s.seviye, sube: n, arac: s.arac.length, kasa: Math.round(s.para), net: Math.round(net7), borc: Math.round(s.kredi.reduce((t, x) => t + x.kalan, 0)), itibar: Math.round(s.itibar) };
        }
      }
    }
    gGun++; if (s.para < 0) negatifGun++;
  }
  G.krediCek = eskiCek;
  return { olcum, negatifGun, krediCekim, kilometre, gGun, rGun };
}

const sonuc = {};
const t0 = Date.now();
const SECILI = process.env.PROFIL ? process.env.PROFIL.split(',') : Object.keys(PROFIL);
if (process.env.DENGE) Object.assign(G.DENGE, JSON.parse(process.env.DENGE));
for (const pa of SECILI) {
  sonuc[pa] = ILLER.map(il => oyna(pa, il));
  if (process.env.ARA) process.stderr.write(`${pa} bitti (${((Date.now() - t0) / 1000).toFixed(0)} sn)\n`);
}
if (JSON_CIKTI) { console.log(JSON.stringify(sonuc)); process.exit(0); }

const ort = (dizi, f) => { const v = dizi.map(f).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const P = x => x == null ? '—' : G.para(x);
console.log(`Denge raporu (gerçek zaman) · ${GERCEK_GUN} gerçek gün · oyun günü tavanı ${OYUN_GUN_TAVAN} · iller: ${ILLER.join(', ')} · ${((Date.now() - t0) / 1000).toFixed(0)} sn\n`);
for (const pa of SECILI) {
  const r = sonuc[pa];
  console.log(`■ ${PROFIL[pa].ad}`);
  console.log(' g.gün  oyun g.  sv  şube  araç        kasa   net/oyun g.(7)      borç');
  for (const g of GNOKTA) {
    const o = k => ort(r, x => x.olcum[g] && x.olcum[g][k]);
    if (o('sv') == null) continue;
    console.log(`  ${String(g).padStart(4)} ${String(Math.round(o('oyunGun'))).padStart(8)} ${String(Math.round(o('sv'))).padStart(3)} ${String(Math.round(o('sube'))).padStart(5)} ${String(Math.round(o('arac'))).padStart(5)} ${P(o('kasa')).padStart(12)} ${P(o('net')).padStart(14)} ${P(o('borc')).padStart(10)}`);
  }
  const km = h => { const v = r.map(x => x.kilometre[h]).filter(Boolean); return v.length ? `${Math.round(ort(v, x => x.g))}. gerçek gün (oyun günü ${Math.round(ort(v, x => x.o))})${v.length < r.length ? ` · ${v.length}/${r.length} oyunda` : ''}` : 'ulaşılmadı'; };
  console.log(`   10 şube: ${km(10)}\n   40 şube: ${km(40)}\n   81 il:   ${km(81)}`);
  console.log(`   eksi kasa (oyun günü): ${Math.round(ort(r, x => x.negatifGun))} · kredi çekimi: ${Math.round(ort(r, x => x.krediCekim))} · bitiş: ${Math.round(ort(r, x => x.rGun))} gerçek / ${Math.round(ort(r, x => x.gGun))} oyun günü\n`);
}
