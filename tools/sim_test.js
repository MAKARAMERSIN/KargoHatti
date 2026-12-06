// Ekonomi testi: basit bir bot oyunu oynar, günlük özet basar.
// Kullanım: node tools/sim_test.js [il] [gun]
const fs = require('fs');
const path = require('path');
global.window = global;
const src = p => fs.readFileSync(path.join(__dirname, '..', 'js', p), 'utf8');
eval(src('iller.js')); eval(src('veri.js')); eval(src('sim.js'));
const G = global;
const il = process.argv[2] || 'mugla';
const GUN = +(process.argv[3] || 60);
const s = G.yeniOyun(il);

function bot() {
  // talebi karşıla: bekleyen > kapasite ise araç al
  for (const x of Object.keys(s.sube)) {
    const kap = G.subeKapasite(s, x); const bek = G.subeBekleyen(s, x);
    const b = s.sube[x];
    if (bek > kap * 0.5) {
      const bos = G.subeAracSiniri(b) - G.subedekiAraclar(s, x).length;
      const tip = s.seviye >= 6 ? 'epanel' : 'panelvan';
      if (bos > 0 && s.para > G.ARAC[tip].fiyat * 1.3) G.aracAl(s, tip, { t: 's', il: x }, 1, true);
      else if (bos <= 0 && b.seviye < 5 && s.para > G.subeYukseltMaliyet(s, x) * 1.3) G.subeYukselt(s, x);
    }
  }
  // hatlar: bekleyen kuyruk varsa araç ekle
  for (const h of s.hat) {
    const bi = G.hatBilgi(s, h); const q = G.hatBekleyen(h);
    if (Math.max(q.ab, q.ba) > bi.gunlukKap * 0.4 || bi.arac === 0) {
      const tip = s.seviye >= 7 ? 'tir' : s.seviye >= 4 ? 'kamyon' : 'kamyonet';
      if (s.para > G.ARAC[tip].fiyat * 1.2) G.aracAl(s, tip, { t: 'h', id: h.id }, 1, true);
    }
  }
  // yeni şube: en kalabalık şehirler
  if (G.subeSayisi(s) < G.maxSube(s)) {
    const aday = G.ILLER.filter(i => !s.sube[i.id]).sort((a, b) => b.pop / (G.km(il, b.id) + 300) - a.pop / (G.km(il, a.id) + 300))[0];
    const m = G.subeAcmaMaliyet(s, aday.id) + G.ARAC.panelvan.fiyat;
    if (s.para > m * 1.1) {
      G.subeAc(s, aday.id); G.aracAl(s, 'panelvan', { t: 's', il: aday.id }, 1, true);
      if (s.seviye >= 2) {
        // en yakın şubeye bağla
        const en = Object.keys(s.sube).filter(x => x !== aday.id).sort((a, b) => G.km(a, aday.id) - G.km(b, aday.id))[0];
        const h = G.hatKur(s, en, aday.id); if (h && h.id) G.aracAl(s, 'kamyonet', { t: 'h', id: h.id }, 1, true);
      }
    }
  }
  if (s.seviye >= 2 && s.hat.length === 0 && G.subeSayisi(s) >= 2) {
    const [a, b] = Object.keys(s.sube); const h = G.hatKur(s, a, b); if (h && h.id) G.aracAl(s, 'kamyonet', { t: 'h', id: h.id }, 1, true);
  }
  G.topluBakim(s, 45);
  if (s.bekleyenOlay) G.olaySec(s, 0);
  for (const t of s.teklif.slice()) G.teklifKabul(s, t.id);
  if (s.gorev) s.gorev.liste.forEach(g => G.gorevAl(s, g.id));
  Object.keys(s.basarim).forEach(id => G.basarimAl(s, id));
  s.bildirim = [];
}

console.log('gun sev  kasa        net/gun     teslim  gec%  taseron kacan itibar sube hat arac per  bekleyen');
for (let g = 0; g < GUN; g++) {
  for (let h = 0; h < 24; h++) { G.ilerle(s, 1); if (h % 6 === 0) bot(); }
  const k = s.gecmis[s.gecmis.length - 1];
  if (g < 10 || g % 5 === 0 || g === GUN - 1)
    console.log(String(k.gun).padStart(3), String(s.seviye).padStart(3), G.para(s.para).padStart(12), G.para(k.net).padStart(11), String(k.teslim).padStart(7), String(Math.round(k.gec / Math.max(1, k.teslim) * 100)).padStart(5), String(k.partner).padStart(8), String(k.kacan).padStart(6), String(k.itibar).padStart(6), String(G.subeSayisi(s)).padStart(4), String(s.hat.length).padStart(3), String(s.arac.length).padStart(4), String(s.per.length).padStart(4), String(Math.round(G.bekleyenToplam(s))).padStart(9));
}
const d = s.gecmis[s.gecmis.length - 1].detay;
console.log('son gün gelir', JSON.stringify(Object.fromEntries(Object.entries(d.gelir).map(([k, v]) => [k, Math.round(v)]))));
console.log('son gün gider', JSON.stringify(Object.fromEntries(Object.entries(d.gider).map(([k, v]) => [k, Math.round(v)]))));
console.log('kayıt boyutu', JSON.stringify(s).length);
const boy = {}; for (const k in s) boy[k] = JSON.stringify(s[k] === undefined ? null : s[k]).length;
console.log('en büyük alanlar', Object.entries(boy).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => k + ':' + v).join(' '));
let qa = 0, ya = 0, da = 0; s.hat.forEach(h => { qa += h.qAB.length + h.qBA.length; ya += h.yolda.length; }); Object.values(s.sube).forEach(b => { da += b.dagQ.length; });
console.log('hat kuyruk', qa, 'yolda', ya, 'dağıtım kuyruk', da);
