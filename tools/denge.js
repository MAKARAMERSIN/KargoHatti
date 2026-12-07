// Ekonomi denge raporu: 6 oyuncu profili aynı şehirlerden başlar, 1/7/30/60/90 (+uzun) günlerde ölçülür.
// Kullanım: node tools/denge.js [gun=180] [il1,il2,...] [--json]
const fs = require('fs'), path = require('path');
global.window = global;
const src = p => fs.readFileSync(path.join(__dirname, '..', 'js', p), 'utf8');
eval(src('iller.js')); eval(src('veri.js')); eval(src('sim.js'));
const G = global;
const GUN = +(process.argv[2] || 180);
const ILLER = (process.argv[3] || 'mugla,konya,istanbul').split(',');
const JSON_CIKTI = process.argv.includes('--json');
const NOKTALAR = [1, 7, 30, 60, 90, 120, 180, 240, 300, 360].filter(g => g <= GUN);

// Ortak bot iskeleti; profil parametreleri davranışı değiştirir.
//  aralik: kaç oyun saatinde bir karar verir · tampon: harcamadan önce kasada tutulan kat
//  kredi: krediyle büyür mü · aracEsik: kapasite doluluk eşiği · buyuk: büyük araca erken geçer
//  oto: yalnızca otomatik araçlar (toplu bakım, teklif kabul) ve seyrek büyüme
const PROFIL = {
  yavas:    { ad: 'Yavaş (rahat oyuncu)',     aralik: 12, tampon: 2.0, kredi: false, aracEsik: 0.8, buyuk: false, subeHiz: 0.5 },
  hizli:    { ad: 'Hızlı (verimli oyuncu)',   aralik: 6,  tampon: 1.1, kredi: false, aracEsik: 0.5, buyuk: false, subeHiz: 1 },
  kredili:  { ad: 'Kredili',                  aralik: 6,  tampon: 1.1, kredi: true,  aracEsik: 0.5, buyuk: false, subeHiz: 1 },
  kredisiz: { ad: 'Kredisiz, temkinli',       aralik: 6,  tampon: 1.5, kredi: false, aracEsik: 0.6, buyuk: false, subeHiz: 0.8 },
  oto:      { ad: 'Otomasyon ağırlıklı',      aralik: 24, tampon: 1.5, kredi: false, aracEsik: 0.6, buyuk: false, subeHiz: 0.6, oto: true },
  agresif:  { ad: 'Agresif yatırımcı',        aralik: 4,  tampon: 1.0, kredi: true,  aracEsik: 0.4, buyuk: true,  subeHiz: 1.5 }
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
  // Hat kapasitesi
  for (const h of s.hat) {
    const bi = G.hatBilgi(s, h), q = G.hatBekleyen(h);
    if (Math.max(q.ab, q.ba) > bi.gunlukKap * p.aracEsik * 0.8 || bi.arac === 0) {
      const tip = s.seviye >= 7 ? 'tir' : s.seviye >= 4 ? 'kamyon' : 'kamyonet';
      if (harca(G.ARAC[tip].fiyat)) G.aracAl(s, tip, { t: 'h', id: h.id }, 1, true);
    }
  }
  // Yeni şube (profilin hızına göre olasılıkla)
  if (G.subeSayisi(s) < G.maxSube(s) && Math.random() < p.subeHiz) {
    const aday = G.ILLER.filter(i => !s.sube[i.id]).sort((a, b) => b.pop / (G.km(merkez, b.id) + 300) - a.pop / (G.km(merkez, a.id) + 300))[0];
    if (aday) {
      const m = G.subeAcmaMaliyet(s, aday.id) + G.ARAC.panelvan.fiyat + (s.seviye >= 2 ? G.ARAC.kamyonet.fiyat + 400000 : 0);
      if (!harca(m) && p.kredi && G.krediLimit(s) > m && s.kredi.length < 3) G.krediCek(s, Math.round(m * 1.2 / 1000) * 1000, 60);
      if (harca(m)) {
        G.subeAc(s, aday.id); G.aracAl(s, 'panelvan', { t: 's', il: aday.id }, 1, true);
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
  if (s.gorev) s.gorev.liste.forEach(g => G.gorevAl(s, g.id));
  Object.keys(s.basarim).forEach(id => G.basarimAl(s, id));
  s.bildirim = [];
}

function oyna(profilAd, il) {
  const p = PROFIL[profilAd]; const s = G.yeniOyun(il);
  const olcum = {}; let negatifGun = 0, sube10 = null, sube40 = null, sube81 = null, krediCekim = 0;
  const eskiCek = G.krediCek; G.krediCek = function (...a) { const r = eskiCek.apply(this, a); if (!r) krediCekim++; return r; };
  for (let g = 1; g <= GUN; g++) {
    for (let h = 0; h < 24; h++) { G.ilerle(s, 1); if (h % p.aralik === 0) bot(s, p, il); }
    if (s.para < 0) negatifGun++;
    const n = G.subeSayisi(s);
    if (n >= 10 && !sube10) sube10 = g; if (n >= 40 && !sube40) sube40 = g; if (n >= 81 && !sube81) sube81 = g;
    if (NOKTALAR.includes(g)) {
      const k = s.gecmis[s.gecmis.length - 1];
      const son7 = s.gecmis.slice(-7); const net7 = son7.reduce((t, x) => t + x.net, 0) / son7.length;
      const gider7 = son7.reduce((t, x) => t + x.gider, 0) / son7.length;
      olcum[g] = { sv: s.seviye, sube: n, arac: s.arac.length, kasa: Math.round(s.para), net: Math.round(net7), gider: Math.round(gider7), borc: Math.round(s.kredi.reduce((t, x) => t + x.kalan, 0)), itibar: Math.round(s.itibar), kacan: k.kacan, teslim: k.teslim };
    }
  }
  G.krediCek = eskiCek;
  return { olcum, negatifGun, sube10, sube40, sube81, krediCekim };
}

const sonuc = {};
const t0 = Date.now();
const SECILI = process.env.PROFIL ? process.env.PROFIL.split(',') : Object.keys(PROFIL);
if (process.env.DENGE) Object.assign(G.DENGE, JSON.parse(process.env.DENGE));
for (const pa of SECILI) {
  sonuc[pa] = ILLER.map(il => oyna(pa, il));
}
if (JSON_CIKTI) { console.log(JSON.stringify(sonuc)); process.exit(0); }

const ort = (dizi, f) => { const v = dizi.map(f).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const P = x => x == null ? '—' : G.para(x);
console.log(`Denge raporu · ${GUN} gün · başlangıç illeri: ${ILLER.join(', ')} · ${((Date.now() - t0) / 1000).toFixed(0)} sn\n`);
for (const pa of SECILI) {
  const r = sonuc[pa];
  console.log(`■ ${PROFIL[pa].ad}`);
  console.log('   gün  sv  şube  araç        kasa    net/gün(7g)      borç  itibar');
  for (const g of NOKTALAR) {
    const o = k => ort(r, x => x.olcum[g] && x.olcum[g][k]);
    console.log(`  ${String(g).padStart(4)} ${String(Math.round(o('sv'))).padStart(3)} ${String(Math.round(o('sube'))).padStart(5)} ${String(Math.round(o('arac'))).padStart(5)} ${P(o('kasa')).padStart(12)} ${P(o('net')).padStart(14)} ${P(o('borc')).padStart(10)} ${String(Math.round(o('itibar'))).padStart(6)}`);
  }
  const gun = k => { const v = r.map(x => x[k]); return v.every(x => x) ? Math.round(ort(r, x => x[k])) + '. gün' : v.filter(Boolean).length ? `${v.filter(Boolean).length}/${v.length} oyunda (${Math.round(ort(r, x => x[k]))}. gün ort.)` : 'ulaşılmadı'; };
  console.log(`   10 şube: ${gun('sube10')} · 40 şube: ${gun('sube40')} · 81 il: ${gun('sube81')} · eksi kasa günü: ${Math.round(ort(r, x => x.negatifGun))} · kredi çekimi: ${Math.round(ort(r, x => x.krediCekim))}\n`);
}
