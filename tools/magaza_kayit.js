// Mağaza görselleri için orta seviye bir oyun kaydı üretir. Kullanım: node tools/magaza_kayit.js <cikti.json>
const fs = require('fs'), path = require('path');
global.window = global;
for (const f of ['iller', 'veri', 'sim']) eval(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'));
const G = global; const il = 'ankara';
const s = G.yeniOyun(il, 'Anadolu Kargo');
const hedef = ['istanbul', 'kocaeli', 'bursa', 'izmir', 'konya', 'eskisehir', 'kayseri', 'antalya', 'adana', 'samsun', 'mersin', 'gaziantep'];
for (let g = 0; g < 36; g++) {
  for (let h = 0; h < 24; h++) {
    G.ilerle(s, 1);
    if (h % 4) continue;
    for (const x of Object.keys(s.sube)) { const b = s.sube[x]; if (G.subeBekleyen(s, x) > G.subeKapasite(s, x) * 0.4) { const bos = G.subeAracSiniri(b) - G.subedekiAraclar(s, x).length; if (bos > 0 && s.para > 900000) G.aracAl(s, s.seviye >= 6 ? 'epanel' : 'panelvan', { t: 's', il: x }, 1, true); else if (bos <= 0 && b.seviye < 5 && s.para > G.subeYukseltMaliyet(s, x) * 1.2) G.subeYukselt(s, x); } }
    const yeni = hedef.find(x => !s.sube[x]);
    if (yeni && G.subeSayisi(s) < G.maxSube(s) && s.para > G.subeAcmaMaliyet(s, yeni) + 1.5e6) { G.subeAc(s, yeni); G.aracAl(s, 'panelvan', { t: 's', il: yeni }, 2, true); }
    if (s.seviye >= 2) for (const x of Object.keys(s.sube)) {
      if (x === il || s.hat.some(h2 => h2.a === x || h2.b === x)) continue;
      const en = Object.keys(s.sube).filter(y => y !== x).sort((a, b) => G.km(a, x) - G.km(b, x))[0];
      if (s.para > G.hatKurmaMaliyet(s, en, x) + 2e6) { const h2 = G.hatKur(s, en, x); if (h2 && h2.id) G.aracAl(s, s.seviye >= 4 ? 'kamyon' : 'kamyonet', { t: 'h', id: h2.id }, 1, true); }
    }
    for (const h2 of s.hat) { const bi = G.hatBilgi(s, h2), q = G.hatBekleyen(h2); if (Math.max(q.ab, q.ba) > bi.gunlukKap * 0.4 && s.para > 5e6) G.aracAl(s, s.seviye >= 7 ? 'tir' : s.seviye >= 4 ? 'kamyon' : 'kamyonet', { t: 'h', id: h2.id }, 1, true); }
    G.topluBakim(s, 50); if (s.bekleyenOlay) G.olaySec(s, 0);
    if (s.seviye >= 5 && !Object.values(s.sube).some(b => b.merkez)) { s.sube[il].seviye = Math.max(3, s.sube[il].seviye); G.merkezKur(s, il); }
    for (const t of s.teklif.slice()) G.teklifKabul(s, t.id);
    if (s.gorev) s.gorev.liste.forEach(g2 => G.gorevAl(s, g2.id));
    Object.keys(s.basarim).forEach(id => G.basarimAl(s, id));
  }
}
for (const h2 of s.hat) if (!G.hattakiAraclar(s, h2.id).length) { s.para += 4e6; G.aracAl(s, 'kamyon', { t: 'h', id: h2.id }, 1, true); }
while (s.saat !== 14) G.ilerle(s, 1);
G.olayUret(s); s.bildirim = []; s.tut.adim = 2; s.ayar.hiz = 1; s.sonAktif = Date.now(); s.gem = 245;
s.kaplama.sahip.yesil = true; s.odul.girisTarih = ''; s.tut.ipucu = {};
fs.writeFileSync(process.argv[2], JSON.stringify(s, (k, v) => k[0] === '_' ? undefined : v));
console.log('gün', s.gun, 'seviye', s.seviye, 'şube', G.subeSayisi(s), 'hat', s.hat.length, 'araç', s.arac.length, 'kasa', G.para(s.para), 'dün net', G.para(s.gecmis.at(-1).net));
