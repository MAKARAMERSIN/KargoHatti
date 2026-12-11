/* Kargo Hattı - oyun motoru (arayüzden bağımsız) */
(function (G) {
  'use strict';
  const R = Math.random;
  const rnd = (a, b) => a + R() * (b - a);
  const rint = (a, b) => Math.floor(rnd(a, b + 1));
  const sec = arr => arr[Math.floor(R() * arr.length)];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // Saatlik müşteri yoğunluğu (toplam 1)
  const SAAT_EGRI = [0, 0, 0, 0, 0, 0, 0.01, 0.03, 0.06, 0.08, 0.09, 0.09, 0.09, 0.09, 0.09, 0.09, 0.08, 0.07, 0.06, 0.04, 0.02, 0.01, 0, 0];
  const MESAI_SAAT = G.MESAI_BIT - G.MESAI_BAS;
  const YEREL_PAY = 0.4;
  const HASSAS_PAY = 0.15;
  const AYNIGUN_PAY = 0.25; // yerel paketlerin
  const TASERON_PAY = 0.30;
  const PARTNER_TESLIM_UCRET = 80;

  // ---- Statik mesafe ve çekim matrisi ----
  const IDS = G.ILLER.map(i => i.id);
  const IX = {}; IDS.forEach((id, i) => { IX[id] = i; });
  const N = IDS.length;
  const KM = []; const W = [];
  for (let i = 0; i < N; i++) {
    KM.push(new Float32Array(N)); W.push(new Float32Array(N));
    const a = G.ILLER[i];
    let top = 0;
    for (let j = 0; j < N; j++) {
      const b = G.ILLER[j];
      const km = Math.hypot(a.cx - b.cx, a.cy - b.cy) * G.KM_BIRIM;
      KM[i][j] = km;
      if (i !== j) { const w = Math.pow(b.pop, 0.9) / Math.pow(km + 50, 0.7); W[i][j] = w; top += w; }
    }
    for (let j = 0; j < N; j++) W[i][j] /= top;
  }
  G.km = (a, b) => KM[IX[a]][IX[b]];
  // Ekonomi denge ayarları (tools/denge.js ile ölçülür)
  const DENGE = G.DENGE = { subeTaban: 350000, subePop: 0.8, subeDog: 0.1, subeKare: 0.008, yonetimSube: 0.004, yonetimTavan: 0.35, xpTaban: 400, xpUs: 2.8, xpKirilma: 10, xpEk: 0.05, ruhsatTabanDk: 25, ruhsatSubeDk: 7, ruhsatTavanDk: 480 };
  const popOlcek = il => clamp(Math.pow(G.IL[il].pop / 1e6, 0.7), 0.3, 12);
  G.popOlcek = popOlcek;
  const sehirlerArasiFiyat = km => 220 + 0.1 * km;
  const YEREL_FIYAT = 180;

  // ---- Yardımcılar ----
  function yeniId(s, tur) { s.sayac[tur] = (s.sayac[tur] || 0) + 1; return s.sayac[tur]; }
  function plakaUret(s, il) {
    const harf = 'ABCDEFGHJKLMNPRSTUVYZ';
    let p;
    do { p = String(G.IL[il].plate).padStart(2, '0') + ' K' + harf[rint(0, harf.length - 1)] + ' ' + rint(100, 999); }
    while (s.arac.some(a => a.plaka === p));
    return p;
  }
  function kisiUret(rol, kalite) {
    kalite = kalite == null ? R() : kalite;
    const r = G.ROL[rol];
    const hiz = Math.round(clamp(55 + kalite * 40 + rnd(-8, 8), 50, 100));
    const dikkat = Math.round(clamp(55 + kalite * 40 + rnd(-10, 10), 50, 100));
    const maas = Math.round((r.maasMin + (r.maasMax - r.maasMin) * clamp(kalite + rnd(-0.1, 0.1), 0, 1)) / 10) * 10;
    return {
      ad: sec(G.ISIM) + ' ' + sec(G.SOYAD), rol, hiz, dikkat, maas, mem: rint(65, 85),
      ozellik: R() < 0.55 ? sec(G.OZELLIK).id : null, kidem: 0
    };
  }
  function bucketEkle(q, b, anahtarFn) {
    const k = anahtarFn(b);
    for (let i = q.length - 1; i >= 0 && i >= q.length - 60; i--) {
      const x = q[i];
      if (anahtarFn(x) === k) {
        const t = x.n + b.n;
        x.b = (x.b * x.n + b.b * b.n) / t; x.due = (x.due * x.n + b.due * b.n) / t;
        x.n = t; x.nh += b.nh; x.v += b.v; return;
      }
    }
    q.push(b);
  }
  const blok = b => Math.floor(b.b / 12);
  const dagAnahtar = b => b.k + '|' + b.src + '|' + blok(b);
  const hatAnahtar = b => b.src === 'spot' ? b.d + '|spot' : b.d;
  const ykey = x => x.d + '|' + x.k + (x.src === 'spot' ? '|spot' : '');
  function kuyrukAl(q, kap) {
    // q'dan en fazla kap kadar paket al (baştan), parçalı bucket'ları böl
    const alinan = [];
    while (kap > 0.0001 && q.length) {
      const x = q[0];
      if (x.n <= kap) { alinan.push(q.shift()); kap -= x.n; }
      else {
        const f = kap / x.n;
        const p = { ...x, n: kap, nh: x.nh * f, v: x.v * f };
        x.n -= kap; x.nh -= p.nh; x.v -= p.v; alinan.push(p); kap = 0;
      }
    }
    return alinan;
  }
  const qToplam = q => q.reduce((t, x) => t + x.n, 0);

  // ---- Yeni oyun ----
  G.yeniOyun = function (merkezIl, sirketAdi) {
    const s = {
      v: G.KAYIT_SURUMU, sirket: sirketAdi || 'Kargo Hattı', merkezIl,
      para: G.BASLANGIC_PARA, gem: 20, xp: 0, seviye: 1, itibar: 55,
      gun: 1, saat: 8, mutlak: 8, kalanSaat: 0,
      sube: {}, hat: [], arac: [], per: [], aday: [], ikinciEl: [],
      anlasma: [], teklif: [], spot: [], tahsis: [], ihale: [], yatirim: {}, insaat: null, dis: {}, kur: 1, holding: null, yonetici: {}, yonAday: null, yonAdayGun: 0, otoProfil: [], rakip: null, prestij: { puan: 0 }, etki: [], bekleyenOlay: null, olayGecmis: {},
      gorev: null, basarim: {}, kredi: [],
      ist: { teslim: 0, gelir: 0, anlasma: 0, partner: 0, enYuksekGun: 0 },
      gunluk: null, gecmis: [], netSaatlik: 0,
      ayar: { taseron: true, fiyat: 'normal', otoBakim: false, kasko: false, kaskoPaket: 'standart', yukSigorta: 'yok', rotaKar: true, ses: true, titresim: true, bildirim: false, politika: {} },
      yolLog: [],
      boost: { bitis: 0 }, kaplama: { secili: 'standart', sahip: { standart: true } },
      market: { reklamsiz: false, baslangic: false, patronBitis: 0, ilkBonus: false, islenen: {}, iade: {} },
      logo: { secili: 'kutu', sahip: { kutu: true } }, tema: { secili: 'gece', sahip: { gece: true } }, bina: { secili: 'standart', sahip: { standart: true } },
      zaman: { enIleri: Date.now(), geriSayi: 0 },
      odul: { girisTarih: '', girisSira: 0, girisSeri: 0, girisToplam: 0, kalkan: 0, carkTarih: '', carkReklamTarih: '' },
      reklam: { tarih: '', sayi: 0, sonGecis: 0 },
      tut: { adim: 0, ipucu: {} }, oyunSuresi: 0, sonKayit: Date.now(),
      sayac: {}, bildirim: []
    };
    s.sube[merkezIl] = yeniSube(s, 1);
    const pv = aracEkle(s, 'panelvan', { t: 's', il: merkezIl });
    const mt = aracEkle(s, 'moto', { t: 's', il: merkezIl });
    const k1 = perEkle(s, kisiUret('kurye', 0.55)); const k2 = perEkle(s, kisiUret('kurye', 0.45));
    ata(s, k1, pv); ata(s, k2, mt);
    gunlukSifirla(s);
    adayYenile(s); ikinciElYenile(s); gorevUret(s);
    rakipKur(s);
    yonlendirmeKur(s);
    return s;
  };

  function yeniSube(s, seviye) {
    return { seviye, depo: 1, merkez: false, kuruldu: s.gun, dagQ: [], reklamBitis: 0, gunT: 0, gunG: 0, dunT: 0, dunG: 0, dunGelen: 0, gunGelen: 0 };
  }
  function aracEkle(s, tip, yer, ekstra) {
    const a = Object.assign({ id: yeniId(s, 'arac'), tip, plaka: plakaUret(s, yer.t === 's' ? yer.il : s.merkezIl), yer, sofor: null, durum: 100, km: 0, yas: 0, ariza: 0, kaplama: s.kaplama.secili, kasko: !!s.ayar.kasko, don: {} }, ekstra || {});
    s.arac.push(a); return a;
  }
  function perEkle(s, k) { const p = Object.assign({ id: yeniId(s, 'per'), arac: null }, k); s.per.push(p); return p; }
  function ata(s, p, a) {
    if (a.sofor) { const eski = s.per.find(x => x.id === a.sofor); if (eski) eski.arac = null; }
    if (p.arac) { const ea = s.arac.find(x => x.id === p.arac); if (ea) ea.sofor = null; }
    p.arac = a.id; a.sofor = p.id;
  }
  G.ata = ata;

  function gunlukSifirla(s) {
    s.gunluk = {
      gelir: { teslim: 0, partner: 0, anlasma: 0, spot: 0, tahsis: 0, dis: 0, istirak: 0, diger: 0 },
      gider: { maas: 0, yakit: 0, kira: 0, bakim: 0, sigorta: 0, faiz: 0, ceza: 0, tazminat: 0, yonetim: 0, yonetici: 0, gumruk: 0, yatirim: 0, diger: 0 },
      teslim: 0, gec: 0, partner: 0, hasar: 0, gelen: 0, kacan: 0, olay: 0, olayTutar: 0
    };
  }
  // ---- Para ve elmas: tek giriş noktası. NaN, sonsuz ve aşırı değerler reddedilir. ----
  const PARA_TAVAN = 1e14, GEM_TAVAN = 9999999;
  const gecerliTutar = x => typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= PARA_TAVAN;
  G.paraHata = 0;
  G.gelirEkle = function (s, tur, x) {
    if (!gecerliTutar(x)) { G.paraHata++; return false; }
    s.para = Math.max(-PARA_TAVAN, Math.min(PARA_TAVAN, s.para + x)); s.gunluk.gelir[tur] = (s.gunluk.gelir[tur] || 0) + x; s.ist.gelir += x; return true;
  };
  G.giderEkle = function (s, tur, x) {
    if (!gecerliTutar(x)) { G.paraHata++; return false; }
    s.para = Math.max(-PARA_TAVAN, Math.min(PARA_TAVAN, s.para - x)); s.gunluk.gider[tur] = (s.gunluk.gider[tur] || 0) + x; return true;
  };
  G.gemEkle = function (s, n) {
    if (!Number.isInteger(n) || n <= 0 || n > GEM_TAVAN) { G.paraHata++; return 0; }
    const once = s.gem; s.gem = Math.min(GEM_TAVAN, s.gem + n); return s.gem - once;
  };
  G.gemHarca = function (s, n) {
    if (!Number.isInteger(n) || n <= 0 || !(s.gem >= n)) return false;
    s.gem -= n; return true;
  };
  // Elmas geri alma (iade): bakiye sıfırın altına inmez. Düşülen miktarı döndürür.
  G.gemDus = function (s, n) {
    if (!Number.isInteger(n) || n <= 0) return 0;
    const d = Math.min(s.gem, n); s.gem -= d; return d;
  };

  // ---- Saat güvenliği: cihaz saati geri alınırsa zamana bağlı ödüller durur ----
  const SAAT_TOLERANS = 10 * 60e3, SAAT_KILIT_TAVAN = 48 * 3600e3;
  G.saatKontrol = function (s, simdi) {
    simdi = simdi || Date.now();
    const z = s.zaman || (s.zaman = { enIleri: simdi, geriSayi: 0 });
    if (simdi >= z.enIleri) { z.enIleri = simdi; z.kilit = false; return { guvenilir: true, geri: 0 }; }
    const geri = z.enIleri - simdi;
    if (geri <= SAAT_TOLERANS) { z.kilit = false; return { guvenilir: true, geri: 0 }; }
    // Kilit en fazla 48 saat sürer: yanlışlıkla ileri alınmış saat oyuncuyu uzun süre cezalandırmaz.
    if (geri > SAAT_KILIT_TAVAN) z.enIleri = simdi + SAAT_KILIT_TAVAN;
    return { guvenilir: false, geri };
  };
  G.saatGuvenilir = (s, simdi) => G.saatKontrol(s, simdi).guvenilir;

  // ---- Sorgular ----
  G.subeSayisi = s => Object.keys(s.sube).length;
  // ---- Gerçek zamanlı süreler (ruhsat, araç teslimatı). G.simdi testlerde sanal saatle değiştirilir. ----
  G.simdi = () => Date.now();
  G.aktifSubeler = s => Object.keys(s.sube).filter(il => !s.sube[il].kurulum);
  // Ruhsat süresi şube sayısıyla uzar (ilk şubeler 5 dk, sonlara doğru en fazla 8 saat); büyük şehir biraz daha uzun.
  G.ruhsatSure = (s, il) => { const n = G.subeSayisi(s); if (n < 3) return 5 * 60e3; return Math.round(Math.min(DENGE.ruhsatTavanDk, DENGE.ruhsatTabanDk + DENGE.ruhsatSubeDk * n) * clamp(0.85 + 0.1 * Math.sqrt(popOlcek(il)), 0.9, 1.3) * G.etkinlikCarpan(s, 'ruhsat')) * 60e3; };
  // Aynı anda yürüyebilecek ruhsat başvurusu: 2, 15. seviyede 3, 30. seviyede 4
  G.ruhsatSlot = s => 2 + Math.floor(s.seviye / 15);
  G.kurulumdakiler = s => Object.keys(s.sube).filter(il => s.sube[il].kurulum);
  G.kalanSure = (s, tur, id) => { const x = tur === 'insaat' ? s.insaat && s.insaat.bitis : tur === 'sube' ? s.sube[id] && s.sube[id].kurulum : (s.arac.find(a => a.id === id) || {}).teslim; return x ? Math.max(0, x - G.simdi()) : 0; };
  // Kalan süreyi kısaltır (reklam/elmas). ms verilmezse hemen bitirir.
  G.sureKisalt = function (s, tur, id, ms) {
    if (tur === 'insaat') { if (!s.insaat) return false; s.insaat.bitis = ms == null ? G.simdi() : s.insaat.bitis - ms; }
    else if (tur === 'sube') { const b = s.sube[id]; if (!b || !b.kurulum) return false; b.kurulum = ms == null ? G.simdi() : b.kurulum - ms; }
    else { const a = s.arac.find(x => x.id === id); if (!a || !a.teslim) return false; a.teslim = ms == null ? G.simdi() : a.teslim - ms; }
    G.zamanlayiciKontrol(s); return true;
  };
  G.zamanlayiciKontrol = function (s) {
    const simdi = G.simdi(); let yol = false, gelen = 0, sonGelen = null;
    for (const il in s.sube) { const b = s.sube[il]; if (b.kurulum && b.kurulum <= simdi) { delete b.kurulum; yol = true; bildir(s, 'tamam', `${G.IL[il].name} şubesi açıldı, ilk gönderiler geliyor!`); } }
    for (const a of s.arac) if (a.teslim && a.teslim <= simdi) { delete a.teslim; gelen++; sonGelen = a; }
    if (gelen === 1) bildir(s, 'tamam', `${G.ARAC[sonGelen.tip].ad} (${sonGelen.plaka}) teslim edildi ve işe başladı.`);
    else if (gelen > 1) bildir(s, 'tamam', `${gelen} yeni araç teslim edildi ve işe başladı.`);
    const ins = insaatKontrol(s);
    if (yol) yonlendirmeKur(s);
    return yol || gelen > 0 || ins;
  };
  G.maxSube = s => Math.min(81, 2 + 2 * s.seviye);
  G.maxAnlasma = s => 1 + Math.floor(s.seviye / 3) + yatirimCarpan(s, 'anlasma');
  G.xpGerek = L => Math.round(DENGE.xpTaban * Math.pow(L, DENGE.xpUs) * (1 + Math.max(0, L - DENGE.xpKirilma) * DENGE.xpEk));
  G.subedekiAraclar = (s, il) => s.arac.filter(a => a.yer.t === 's' && a.yer.il === il);
  G.hattakiAraclar = (s, id) => s.arac.filter(a => a.yer.t === 'h' && a.yer.id === id);
  G.tahsisliAraclar = (s, id) => s.arac.filter(a => a.yer.t === 'a' && a.yer.id === id);
  G.garajdakiler = s => s.arac.filter(a => a.yer.t === 'g');
  G.subeAracSiniri = b => G.SUBE_ARAC_SINIRI[b.seviye];
  G.aracDeger = a => G.ARAC[a.tip].fiyat * 0.85 * Math.pow(0.997, a.yas) * (0.5 + a.durum / 200);
  G.bakimMaliyet = (a, s) => Math.round(G.ARAC[a.tip].fiyat * 0.0015 * (100 - a.durum) * (s ? yatirimCarpan(s, 'bakim') * (1 - 0.02 * G.yonYildiz(s, 'filo')) * G.etkinlikCarpan(s, 'bakim') : 1));
  // Şube sayısı arttıkça yeni şube pahalılaşır (ruhsat, kadro, yerel rekabet). Büyük şehirler daha pahalı.
  G.subeAcmaMaliyet = (s, il) => { const n = G.subeSayisi(s); return Math.round(DENGE.subeTaban * Math.pow(Math.max(0.5, popOlcek(il)), DENGE.subePop) * (1 + DENGE.subeDog * n + DENGE.subeKare * n * n) / 1000) * 1000; };
  // Genel yönetim gideri: ağ büyüdükçe koordinasyon maliyeti gelirden artan bir pay alır.
  G.yonetimOran = s => Math.min(DENGE.yonetimTavan, DENGE.yonetimSube * Math.max(0, G.subeSayisi(s) - 2));
  G.subeYukseltMaliyet = (s, il) => { const b = s.sube[il]; if (b.seviye >= 5) return 0; return Math.round(500000 * Math.pow(Math.max(0.5, popOlcek(il)), 0.7) * G.SUBE_YUKSELT_KAT[b.seviye + 1] / 1000) * 1000; };
  G.merkezMaliyet = (s, il) => Math.round(6e6 * Math.pow(Math.max(0.6, popOlcek(il)), 0.6) / 1000) * 1000;
  G.subeKira = (s, il) => 1800 * s.sube[il].seviye * Math.sqrt(popOlcek(il)) * (s.sube[il].merkez ? 3 : 1);
  G.hatKurmaMaliyet = (s, a, b) => Math.round((100000 + 50 * G.km(a, b)) / 1000) * 1000;
  G.reklamMaliyet = (s, il) => Math.round(Math.max(40000, gunlukTalep(s, il) * 0.25 * 150) / 1000) * 1000;
  G.fiyatCarpan = s => ({ ucuz: 0.85, normal: 1, premium: 1.2 })[s.ayar.fiyat];
  const talepFiyatCarpan = s => ({ ucuz: 1.15, normal: 1, premium: 0.85 })[s.ayar.fiyat];
  G.boostAktif = s => s.boost.bitis > Date.now();
  G.patronAktif = s => s.market.patronBitis > Date.now();
  G.gelirCarpan = s => (G.boostAktif(s) ? 2 : 1);
  // Patron'a özel logo/tema yalnızca abonelik aktifken geçerli; değilse varsayılan gösterilir.
  G.etkinLogo = s => { const k = s.logo && s.logo.secili; return (G.LOGO[k] && (!G.LOGO[k].patron || G.patronAktif(s))) ? k : 'kutu'; };
  G.etkinBina = s => { const k = s.bina && s.bina.secili; return (G.BINA[k] && ((s.bina.sahip && s.bina.sahip[k]) || (G.BINA[k].patron && G.patronAktif(s))) && (!G.BINA[k].patron || G.patronAktif(s))) ? k : 'standart'; };
  // Kozmetik koleksiyonu: açılmış / toplam (Patron'a özel olanlar sayılmaz)
  G.koleksiyon = s => { let a = 0, t = 0; for (const [tablo, d] of [[G.KAPLAMA, s.kaplama], [G.LOGO, s.logo], [G.TEMA, s.tema], [G.BINA, s.bina]]) for (const k in tablo) { if (tablo[k].patron || k === 'patron') continue; t++; if (d && d.sahip && d.sahip[k]) a++; } return { acik: a, toplam: t }; };
  G.etkinTema = s => { const k = s.tema && s.tema.secili; return (G.TEMA[k] && (!G.TEMA[k].patron || G.patronAktif(s))) ? k : 'gece'; };

  function etkiCarpan(s, tur, il) {
    let c = 1;
    for (const e of s.etki) {
      if (e.tur !== tur) continue;
      if (e.il && e.il !== il) continue;
      if (e.bolge && G.IL[il].region !== e.bolge) continue;
      c *= e.carpan;
    }
    if (tur === 'yakit' || tur === 'talep') c *= yatirimCarpan(s, tur);
    if (tur === 'talep' || tur === 'hiz' || tur === 'maas') c *= G.etkinlikCarpan(s, tur);
    if (tur === 'talep') c *= G.holdingCarpan(s, 'talep');
    return c;
  }
  function gunlukTalep(s, il) {
    const b = s.sube[il];
    let d = 900 * popOlcek(il) * (0.5 + s.itibar / 100) * (1 + 0.3 * (b.seviye - 1)) * talepFiyatCarpan(s);
    if (b.reklamBitis > s.gun) d *= 1.25;
    const bolge = G.IL[il].region;
    if (Object.keys(s.sube).some(x => s.sube[x].merkez && G.IL[x].region === bolge)) d *= 1.1;
    d *= etkiCarpan(s, 'talep', il);
    d *= G.rakipTalepCarpan(s, il);
    return d;
  }
  G.gunlukTalep = gunlukTalep;

  // ================== Prestij ==================
  G.prestijBilesen = function (s) {
    const son = s.gecmis.slice(-7); const T = son.reduce((a, k) => a + k.teslim, 0), Gc = son.reduce((a, k) => a + k.gec, 0), H = son.reduce((a, k) => a + (k.hasar || 0), 0);
    const z = T ? 1 - Gc / T : 0.85;
    const mem = s.per.length ? s.per.reduce((a, p) => a + p.mem, 0) / s.per.length : 60;
    return {
      teslim: { ad: 'Zamanında teslim', w: 0.25, v: clamp((z - 0.7) / 0.28, 0, 1) },
      hasar: { ad: 'Hasarsız teslim', w: 0.1, v: T ? clamp(1 - H / T * 50, 0, 1) : 0.5 },
      ag: { ad: 'Şube ağı', w: 0.2, v: Math.pow(G.subeSayisi(s) / 81, 0.7) },
      filo: { ad: 'Filo büyüklüğü', w: 0.1, v: Math.min(1, Math.pow(s.arac.length / 300, 0.6)) },
      kurumsal: { ad: 'Kurumsal müşteriler', w: 0.15, v: Math.min(1, (s.anlasma.length + (s.ist.anlasmaBasari || 0) / 4) / 6) },
      finans: { ad: 'Finansal istikrar', w: 0.1, v: clamp((G.krediNotu(s) - 300) / 700, 0, 1) },
      personel: { ad: 'Çalışan memnuniyeti', w: 0.1, v: clamp(mem / 100, 0, 1) }
    };
  };
  G.prestijHedef = s => { const b = G.prestijBilesen(s); let t = 0; for (const k in b) t += b[k].w * b[k].v; return Math.round(t * 1000); };
  G.prestijKademe = s => { const p = (s.prestij && s.prestij.puan) || 0; let i = 0; G.PRESTIJ_KADEME.forEach((k, j) => { if (p >= k.min) i = j; }); return i; };
  function prestijGunSonu(s) {
    s.prestij = s.prestij || { puan: 0 };
    const once = G.prestijKademe(s);
    const hedef = G.prestijHedef(s);
    s.prestij.puan = Math.round(s.prestij.puan + (hedef - s.prestij.puan) * 0.2);
    const sonra = G.prestijKademe(s);
    if (sonra > once) bildir(s, 'tamam', `🏆 Prestij yükseldi: ${G.PRESTIJ_KADEME[sonra].ad}! Daha büyük kurumsal teklifler gelecek.`);
  }
  G.prestijGunSonu = prestijGunSonu;
  // Prestij pazar payında çekim gücünü artırır (en fazla +%30)
  const prestijCarpan = s => 0.9 + 0.2 * (((s.prestij && s.prestij.puan) || 0) / 1000);

  // ================== Rakip şirketler ==================
  // Pazar payı modeli: her ilde oyuncunun ve rakiplerin "çekim gücü" oranlanır.
  // Oyuncunun talebi payıyla ölçeklenir: payı %60 civarındayken eski talep korunur (dengeyi bozmamak için).
  const rakipFiyat = (s, r, il) => r.fiyat * (r.kampanya && r.kampanya.bitis > s.gun && r.kampanya.bolge === G.IL[il].region ? 0.9 : 1);
  G.rakipFiyat = rakipFiyat;
  function rakipGuc(s, r, il) { const g = r.sube && r.sube[il]; if (!g || r.iflas) return 0; return 0.45 * g * (r.marka / 50) * Math.pow(1 / rakipFiyat(s, r, il), 1.5); }
  function oyuncuGuc(s, il) {
    const b = s.sube[il]; if (!b || b.kurulum) return 0;
    return (0.6 + 0.15 * b.seviye) * (s.itibar / 50) * Math.pow(1 / G.fiyatCarpan(s), 1.5) * (b.reklamBitis > s.gun ? 1.25 : 1) * prestijCarpan(s);
  }
  // İldeki pazar payları: { oyuncu, rakipId: pay ... }
  G.pazarPay = function (s, il) {
    const o = oyuncuGuc(s, il); const p = { oyuncu: o }; let top = o;
    for (const r of s.rakip || []) { const g = rakipGuc(s, r, il); if (g > 0) { p[r.id] = g; top += g; } }
    if (top <= 0) return { oyuncu: 0 };
    for (const k in p) p[k] /= top;
    return p;
  };
  G.rakipTalepCarpan = function (s, il) {
    if (!s.rakip || !s.rakip.length) return 1;
    const pay = G.pazarPay(s, il).oyuncu;
    return clamp(0.7 + 0.5 * pay, 0.5, 1.15);
  };
  function rakipKur(s) {
    s.rakip = G.RAKIP_TANIM.map(d => ({ id: d.id, ad: d.ad, renk: d.renk, strateji: d.strateji, bolge: d.bolge || null, fiyat: d.fiyat, temelFiyat: d.fiyat, kalite: d.kalite, marka: d.marka, kasa: d.kasa, sube: Object.assign({}, d.bas), gecmis: [], kampanya: null, iflas: false, kriz: 0 }));
  }
  G.rakipKur = rakipKur;
  const rakipIlGelir = (s, r, il) => { const g = r.sube[il]; return g * 260000 * Math.pow(popOlcek(il), 0.6) * (G.pazarPay(s, il)[r.id] || 0) * rakipFiyat(s, r, il); };
  const rakipIlGider = (s, r, il) => r.sube[il] * 95000 * Math.pow(popOlcek(il), 0.6);
  G.rakipSubeMaliyet = (s, r, il) => Math.round(2.4e6 * Math.pow(popOlcek(il), 0.6) * (1 + 0.04 * Object.keys(r.sube).length));
  function rakipGunSonu(s) {
    for (const r of s.rakip || []) {
      if (r.iflas) continue;
      let gelir = 0, gider = 0;
      for (const il in r.sube) { gelir += rakipIlGelir(s, r, il); gider += rakipIlGider(s, r, il); }
      const net = gelir - gider; r.kasa += net; r.sonNet = net;
      r.gecmis.push(Math.round(net)); if (r.gecmis.length > 14) r.gecmis.shift();
      // marka kaliteye doğru yavaş kayar
      r.marka = clamp(r.marka + (r.kalite - r.marka) * 0.01, 10, 95);
      // fiyat kampanyası biter
      if (r.kampanya && r.kampanya.bitis <= s.gun) r.kampanya = null;
      // finansal kriz: kasa eksiye düştü
      if (r.kasa < 0) {
        r.kriz++;
        const zayif = Object.keys(r.sube).sort((a, b) => rakipIlGelir(s, r, a) - rakipIlGider(s, r, a) - (rakipIlGelir(s, r, b) - rakipIlGider(s, r, b)))[0];
        if (zayif) { r.kasa += G.rakipSubeMaliyet(s, r, zayif) * 0.3; if (r.sube[zayif] > 1) r.sube[zayif]--; else delete r.sube[zayif]; }
        r.marka = clamp(r.marka - 1.5, 10, 95);
        if (r.kriz === 1) bildir(s, 'bilgi', `📉 ${r.ad} mali sıkıntıda: şube kapatıyor.`);
        if (!Object.keys(r.sube).length || r.kasa < -80e6) { r.iflas = true; r.sube = {}; bildir(s, 'bilgi', `🏳️ ${r.ad} iflas etti! Müşterileri pazara dağıldı.`); }
        continue;
      }
      r.kriz = 0;
      // büyüme: güçlendir ya da yeni il
      // Büyüme yavaş ve kasaya bağlı: günde en fazla bir hamle, olasılıkla
      const yatir = r.kasa * (r.strateji === 'ucuz' ? 0.5 : 0.35);
      const bolgeDolu = r.strateji === 'bolgesel' && G.ILLER.every(i => !r.bolge.includes(i.region) || r.sube[i.id]);
      const adaylar = G.ILLER.filter(i => !r.sube[i.id] && (r.strateji !== 'bolgesel' || bolgeDolu || r.bolge.includes(i.region)));
      const yeni = adaylar.sort((a, b) => b.pop - a.pop)[Math.floor(R() * Math.min(6, adaylar.length))];
      const hamle = R();
      if (yeni && hamle < 0.14) { const m = G.rakipSubeMaliyet(s, r, yeni.id); if (yatir > m) { r.kasa -= m; r.sube[yeni.id] = 1; } }
      else if (hamle < 0.3) {
        const guclen = Object.keys(r.sube).filter(il => r.sube[il] < 3).sort((a, b) => rakipIlGelir(s, r, b) / r.sube[b] - rakipIlGelir(s, r, a) / r.sube[a])[0];
        if (guclen) { const m = G.rakipSubeMaliyet(s, r, guclen) * 0.6; if (yatir > m) { r.kasa -= m; r.sube[guclen]++; } }
      }
      // fiyat saldırısı: oyuncunun güçlü olduğu bölgede indirim kampanyası
      if (!r.kampanya && R() < 0.04) {
        const ortak = Object.keys(r.sube).filter(il => s.sube[il] && (G.pazarPay(s, il).oyuncu || 0) > (G.pazarPay(s, il)[r.id] || 0));
        if (ortak.length) { const bolge = G.IL[sec(ortak)].region; r.kampanya = { bolge, bitis: s.gun + rint(5, 10) }; bildir(s, 'uyari', `🏷️ ${r.ad} ${G.BOLGE[bolge] || bolge} bölgesinde %10 indirim kampanyası başlattı!`); }
      }
    }
  }
  G.rakipGunSonu = rakipGunSonu;

  // Depo kapasitesi: şubede aynı anda bekleyebilecek paket sayısı
  G.depoKap = (s, il) => { const b = s.sube[il]; if (!b) return 0; return Math.round(G.DEPO_KAP[b.depo || 1] * (b.ayirim ? G.AYIRIM.kap : 1) * G.holdingCarpan(s, 'depo')); };
  G.depoYukseltMaliyet = (s, il) => { const b = s.sube[il]; const d = b.depo || 1; if (d >= 5) return 0; return Math.round(250000 * Math.pow(Math.max(0.5, popOlcek(il)), 0.6) * G.DEPO_KAT[d + 1] / 1000) * 1000; };
  G.ayirimMaliyet = (s, il) => Math.round(G.AYIRIM.taban * Math.pow(Math.max(0.5, popOlcek(il)), 0.5) / 1000) * 1000;
  G.depoYukselt = function (s, il) {
    const b = s.sube[il]; if (!b) return 'Şube yok.'; if ((b.depo || 1) >= 5) return 'Depo en üst seviyede.';
    const m = G.depoYukseltMaliyet(s, il); if (s.para < m) return 'Kasada yeterli para yok.';
    G.giderEkle(s, 'yatirim', m); b.depo = (b.depo || 1) + 1; return null;
  };
  G.ayirimKur = function (s, il) {
    const b = s.sube[il]; if (!b) return 'Şube yok.'; if (b.ayirim) return 'Ayırım bandı zaten kurulu.';
    if ((b.depo || 1) < G.AYIRIM.minDepo) return `Önce depoyu ${G.AYIRIM.minDepo}. seviyeye yükselt.`;
    const m = G.ayirimMaliyet(s, il); if (s.para < m) return 'Kasada yeterli para yok.';
    G.giderEkle(s, 'yatirim', m); b.ayirim = true; return null;
  };
  function kabulOrani(s, il) { // kapasite ya da depo dolunca yeni siparişlerin ne kadarı kabul edilir
    const b = s.sube[il]; if (!b) return 0;
    const kap = G.subeKapasite(s, il); const bek = qToplam(b.dagQ);
    if (kap <= 0) return 0.02;
    const dk = G.depoKap(s, il);
    const depo = clamp((dk - bek) / (0.3 * dk), 0.02, 1); // depo %70'i aşınca kabul düşer
    return Math.min(clamp(0.9 - bek / kap, 0.02, 1), depo);
  }
  G.kabulOrani = kabulOrani;
  function soforCarpan(s, a, pm) {
    if (!a.sofor) return 0;
    const p = pm ? pm.get(a.sofor) : s.per.find(x => x.id === a.sofor);
    if (!p) return 0;
    let f = 0.8 + (p.hiz - 50) / 250;
    if (p.ozellik === 'hizli') f += 0.1;
    if (p.mem < 30) f *= 0.85;
    return f;
  }
  const don = (a, k) => !!(a.don && a.don[k]);
  G.etkinRota = (s, h) => (s.ayar.rotaKar !== false && (etkiCarpan(s, 'hiz', h.a) < 1 || etkiCarpan(s, 'hiz', h.b) < 1)) ? 'guvenli' : (G.ROTA[h.rota] ? h.rota : 'dengeli');
  const aracHatHiz = (s, a, h) => G.ARAC[a.tip].hiz * etkiCarpan(s, 'hiz', h.a) * etkiCarpan(s, 'hiz', h.b) * G.ROTA[G.etkinRota(s, h)].hiz * (don(a, 'nav') ? 1.05 : 1) * (don(a, 'sinir') ? 0.97 : 1);
  G.aracHatHiz = aracHatHiz;
  function aracCalisir(a) { return a.ariza <= 0 && !(a.mola > 0) && !a.teslim; }
  G.aracCalisir = aracCalisir;
  function durumCarpan(a) { return a.durum < 30 ? 0.6 : a.durum < 50 ? 0.85 : 1; }

  G.subeKapasite = function (s, il, araclar, pm) { // günlük yerel dağıtım kapasitesi
    if (!araclar && s._on && s._on.saat === s.mutlak && s._on.kap[il] !== undefined) return s._on.kap[il];
    let k = 0;
    for (const a of (araclar || G.subedekiAraclar(s, il))) {
      const t = G.ARAC[a.tip]; if (!t.yerel || !aracCalisir(a)) continue;
      k += t.kap * soforCarpan(s, a, pm) * durumCarpan(a) * (don(a, 'raf') ? 1.1 : 1);
    }
    return k * etkiCarpan(s, 'kapasite', il);
  };
  G.hatBilgi = function (s, h, araclar, pm) {
    const km = h.km;
    let kap = 0, hiz = 80, n = 0;
    araclar = araclar || G.hattakiAraclar(s, h.id);
    for (const a of araclar) {
      const t = G.ARAC[a.tip]; if (!t.hat || !aracCalisir(a)) continue;
      const f = soforCarpan(s, a, pm) * durumCarpan(a); if (!f) continue;
      const hz = aracHatHiz(s, a, h);
      const tek = km / hz + 2;
      kap += t.hatKap * f / (2 * tek); hiz = hz; n++;
    }
    const merkezBonus = (s.sube[h.a] && s.sube[h.a].merkez) || (s.sube[h.b] && s.sube[h.b].merkez) ? 1.35 : 1;
    const enHizli = araclar.reduce((m, a) => Math.max(m, G.ARAC[a.tip].hiz || 0), 0) || 75;
    return { saatlikKap: kap * merkezBonus, gunlukKap: kap * merkezBonus * 24, sure: Math.ceil(km / (enHizli * etkiCarpan(s, 'hiz', h.a)) + 2), arac: n };
  };


  // ---- Sefer takibi (hat araçları) ----
  // Her hat aracı döngüsel sefer yapar: A'da yükleme (2 sa) → A→B yolculuk → B'de boşaltma/yükleme (2 sa) → B→A.
  G.ekspertizUcret = ilan => Math.round(Math.max(G.EKSPERTIZ.min, ilan.fiyat * G.EKSPERTIZ.oran) / 100) * 100;
  // Ekspertiz: ücret ödenir, ilanın gerçek durumu görünür. Kusur çıkarsa satıcı indirim yapar.
  G.ekspertizYap = function (s, id) {
    const ilan = s.ikinciEl.find(x => x.id === id); if (!ilan) return 'İlan kalmamış.'; if (ilan.eksp) return 'Bu araca zaten ekspertiz yapıldı.';
    const u = G.ekspertizUcret(ilan); if (s.para < u) return 'Kasada yeterli para yok.';
    G.giderEkle(s, 'diger', u); ilan.eksp = true;
    if (ilan.kusur) { ilan.eskiFiyat = ilan.fiyat; ilan.fiyat = Math.round(ilan.fiyat * (1 - G.EKSPERTIZ.indirim) / 1000) * 1000; }
    return { kusur: ilan.kusur === true ? 'sasi' : ilan.kusur, ucret: u };
  };
  G.donanimTak = function (s, aid, k) {
    const a = s.arac.find(x => x.id === aid); const d = G.DONANIM[k]; if (!a || !d) return 'Geçersiz.';
    if (d.yerel && !G.ARAC[a.tip].yerel) return `${d.ad} yalnızca şehir içi araçlara takılır.`;
    a.don = a.don || {}; if (a.don[k]) return 'Bu donanım zaten takılı.';
    const f = G.donanimFiyat(a.tip, k); if (s.para < f) return 'Kasada yeterli para yok.';
    G.giderEkle(s, 'yatirim', f); a.don[k] = true; return null;
  };
  // Aynı donanımı uygun ve eksik olan tüm araçlara takar
  G.topluDonanim = function (s, k, filtre) {
    let n = 0, top = 0;
    for (const a of s.arac) { if (filtre && !filtre(a)) continue; if (a.don && a.don[k]) continue; if (G.DONANIM[k].yerel && !G.ARAC[a.tip].yerel) continue; if (G.donanimTak(s, a.id, k)) break; n++; top += G.donanimFiyat(a.tip, k); }
    return { n, top };
  };
  G._olayUygula = (s, a, id, p) => olayUygula(s, a, YOL_OLAY.find(o => o.id === id), p);
  G._tazminatOde = (s, tutar, tur) => tazminatOde(s, tutar, tur);
  G.kaskoAyarla = function (s, aid, acik) { const a = s.arac.find(x => x.id === aid); if (a) a.kasko = !!acik; };
  G.zaman = s => s.mutlak + (s.kalanSaat || 0);
  G.seferDurum = function (s, a) {
    if (a.yer.t !== 'h') return null;
    const h = s.hat.find(x => x.id === a.yer.id); if (!h) return null;
    const t = G.ARAC[a.tip];
    if (a.teslim) return { asama: 'teslim', metin: 'Teslimat bekleniyor', h };
    if (!a.sofor) return { asama: 'bekliyor', metin: 'Şoför bekliyor', h };
    if (a.ariza > 0) return { asama: 'arizali', metin: `Tamirde · ${Math.ceil(a.ariza)} sa`, h };
    const hz = aracHatHiz(s, a, h); void t;
    const yol = h.km / hz; const dongu = 2 * yol + 4;
    const simdi = G.zaman(s); const u = (simdi + (a.id * 7.31) % dongu) % dongu;
    const yuk = Math.round(t.hatKap * clamp(h.util == null ? 0.6 : h.util, 0.05, 1) * durumCarpan(a));
    const durMola = a.mola > 0 ? { mola: Math.ceil(a.mola), molaNeden: a.molaNeden } : {};
    if (u < 2) return Object.assign({ asama: 'yukleme', yer: h.a, nereye: h.b, ilerleme: u / 2, kalanSa: 2 - u + yol, yuk, h, metin: `${G.IL[h.a].name}'da yükleniyor` }, durMola);
    if (u < 2 + yol) return Object.assign({ asama: 'yolda', nereden: h.a, nereye: h.b, ilerleme: (u - 2) / yol, kalanSa: 2 + yol - u, yuk, h, metin: `${G.IL[h.b].name} yolunda` }, durMola);
    if (u < 4 + yol) return Object.assign({ asama: 'yukleme', yer: h.b, nereye: h.a, ilerleme: (u - 2 - yol) / 2, kalanSa: 4 + yol - u + yol, yuk, h, metin: `${G.IL[h.b].name}'da boşaltılıp yükleniyor` }, durMola);
    return Object.assign({ asama: 'yolda', nereden: h.b, nereye: h.a, ilerleme: (u - 4 - yol) / yol, kalanSa: dongu - u, yuk, h, metin: `${G.IL[h.a].name} yolunda` }, durMola);
  };

  // ---- Yol olayları ----
  // tur: 'onarim' (kasko %80 karşılar), 'ceza' (kasko karşılamaz), 'gecikme', 'iyi'
  const YOL_OLAY = [
    { id: 'lastik', ikon: '🛞', ad: 'Lastik patladı', tur: 'onarim', hat: 0.0030, yerel: 0.0008, maliyet: a => Math.max(3500, G.ARAC[a.tip].fiyat * 0.004), mola: [2, 4], metin: 'Yedek lastik takılana kadar araç yolda bekledi.' },
    { id: 'radar', ikon: '📸', ad: 'Hız radarı cezası', tur: 'ceza', hat: 0.0025, yerel: 0.0007, maliyet: () => sec([2168, 4512, 9268]), sofor: p => p && p.hiz > 85 ? 1.8 : 1, metin: 'Şoför hız sınırını aştı.' },
    { id: 'kantar', ikon: '⚖️', ad: 'Kantar: aşırı yük cezası', tur: 'ceza', hat: 0.0012, maliyet: a => rnd(15000, 45000) * (a.tip === 'tir' ? 2 : 1), kosul: (s, a, h) => (h && h.util > 0.85), metin: 'Araç izin verilen ağırlığı aştı; yük indirilene kadar bekletildi.', mola: [1, 3] },
    { id: 'park', ikon: '🅿️', ad: 'Park cezası', tur: 'ceza', yerel: 0.0012, maliyet: () => sec([1084, 1084, 2168]), metin: 'Teslimat sırasında yanlış park edildi.' },
    { id: 'kaza', ikon: '💥', ad: 'Trafik kazası', tur: 'onarim', hat: 0.0007, yerel: 0.00035, kaza: true, maliyet: a => G.ARAC[a.tip].fiyat * rnd(0.03, 0.08), sofor: p => p ? 1 + (100 - p.dikkat) / 50 : 1.5, metin: 'Kimse ağır yaralanmadı ama araç servise çekildi.' },
    { id: 'motor', ikon: '🔧', ad: 'Yolda motor arızası', tur: 'onarim', hat: 0.0015, yerel: 0.0005, maliyet: a => Math.max(8000, G.ARAC[a.tip].fiyat * 0.012), kosul: (s, a) => a.durum < 65, ariza: [6, 18], metin: 'Araç çekiciyle servise götürüldü.' },
    { id: 'trafik', ikon: '🚧', ad: 'Yol çalışması, uzun kuyruk', tur: 'gecikme', hat: 0.0030, mola: [2, 5], metin: 'Sefer birkaç saat gecikti.' },
    { id: 'yorgun', ikon: '😴', ad: 'Şoför yorgunluk molası', tur: 'gecikme', hat: 0.0025, kosul: (s, a, h, p) => p && p.mem < 45, mola: [2, 4], metin: 'Mutsuz ve yorgun şoför uzun mola verdi.' },
    { id: 'yakit', ikon: '⛽', ad: 'Mazot hırsızlığı', tur: 'onarim', hat: 0.0005, maliyet: a => G.ARAC[a.tip].yakitKm * rnd(200, 500), metin: 'Dinlenme tesisinde depodan mazot çekildi.' },
    { id: 'zincir', ikon: '❄️', ad: 'Karda mahsur kaldı', tur: 'gecikme', hat: 0.006, kosul: (s, a, h) => h && (etkiCarpan(s, 'hiz', h.a) < 1 || etkiCarpan(s, 'hiz', h.b) < 1), mola: [4, 8], metin: 'Yol açılana kadar araç bekledi.' },
    { id: 'hirsiz', ikon: '🕵️', ad: 'Kargo hırsızlığı', tur: 'yuk', hat: 0.0004, maliyet: a => Math.round(G.ARAC[a.tip].hatKap * rnd(0.05, 0.15)) * 300, metin: 'Mola yerinde araçtan koli çalındı; müşterilere tazminat ödendi.' },
    { id: 'tesekkur', ikon: '🌟', ad: 'Müşteri teşekkür etti', tur: 'iyi', yerel: 0.0012, metin: 'Güler yüzlü teslimat sosyal medyada övüldü. İtibar +0,5' },
    { id: 'bahsis', ikon: '💵', ad: 'Hızlı teslimat primi', tur: 'iyi', hat: 0.0008, maliyet: a => -Math.round(G.ARAC[a.tip].hatKap * 12), metin: 'Acil sevkiyatı erken teslim ettiği için müşteri prim ödedi.' }
  ];
  G.YOL_OLAY = YOL_OLAY;
  // Donanımın olay olasılığına etkisi
  const DON_ETKI = {
    trafik: a => don(a, 'nav') ? 0.5 : 1,
    radar: a => don(a, 'sinir') ? 0.1 : 1,
    kaza: a => don(a, 'sinir') ? 0.75 : 1,
    zincir: a => don(a, 'kis') ? 0.3 : 1,
    lastik: a => don(a, 'kis') ? 0.7 : 1,
    yakit: a => don(a, 'kam') ? 0.2 : 1,
    hirsiz: a => don(a, 'kam') ? 0.4 : 1,
    park: a => don(a, 'kam') ? 0.7 : 1
  };
  G.yukSigortaKapsam = (s, tur) => { const y = s.ayar.yukSigorta || 'yok'; return y === 'tum' ? 0.9 : y === 'hassas' && tur === 'hassas' ? 0.9 : 0; };
  // Tazminatı yük sigortasıyla paylaştırır; şirketin ödediği tutarı döndürür
  function tazminatOde(s, tutar, tur) {
    const k = G.yukSigortaKapsam(s, tur); const sig = Math.round(tutar * k);
    G.giderEkle(s, 'tazminat', tutar - sig); s.gunluk.yukSig = (s.gunluk.yukSig || 0) + sig; return { odenen: tutar - sig, sigorta: sig };
  }
  function yolOlaylari(s, pm, mesai) {
    for (const a of s.arac) {
      if (!a.sofor || a.ariza > 0 || a.mola > 0 || a.teslim || a.yer.t === 'g') continue;
      const t = G.ARAC[a.tip]; const p = pm.get(a.sofor);
      let h = null, alan;
      if (a.yer.t === 'h') { const sd = G.seferDurum(s, a); if (!sd || sd.asama !== 'yolda') continue; h = sd.h; alan = 'hat'; }
      else { if (!mesai || !t.yerel) continue; alan = 'yerel'; }
      for (const o of YOL_OLAY) {
        let olas = o[alan]; if (!olas) continue;
        if (o.kosul && !o.kosul(s, a, h, p)) continue;
        if (o.sofor) olas *= o.sofor(p);
        if (o.tur === 'onarim' && a.durum < 50) olas *= 1.5;
        if (h && (o.tur === 'onarim' || o.tur === 'ceza' || o.tur === 'yuk') && o.id !== 'park') olas *= G.ROTA[G.etkinRota(s, h)].risk;
        olas *= DON_ETKI[o.id] ? DON_ETKI[o.id](a) : 1;
        if (o.tur === 'onarim' || o.tur === 'ceza' || o.tur === 'yuk') olas *= yatirimCarpan(s, 'risk');
        if (R() >= olas) continue;
        olayUygula(s, a, o, p);
        break;
      }
    }
  }
  function olayUygula(s, a, o, p) {
    let tutar = o.maliyet ? Math.round(o.maliyet(a) / 10) * 10 : 0;
    let kasko = 0, yukSig = 0, yukKayip = 0;
    if (o.kaza && don(a, 'kam')) tutar = Math.round(tutar * 0.8);
    if (tutar > 0 && o.tur === 'onarim' && a.kasko) {
      const pk = G.KASKO[s.ayar.kaskoPaket] || G.KASKO.standart;
      kasko = Math.max(0, Math.round(Math.max(0, tutar - pk.muafiyet) * pk.kapsam)); tutar -= kasko;
    }
    if (o.tur === 'yuk') { const r = tazminatOde(s, tutar, 'kayip'); yukSig = r.sigorta; tutar = r.odenen; }
    else if (tutar > 0) G.giderEkle(s, o.tur === 'ceza' ? 'ceza' : 'bakim', tutar);
    else if (tutar < 0) G.gelirEkle(s, 'diger', -tutar);
    // Şehirlerarası kazada yükün bir kısmı hasar görür
    if (o.kaza && a.yer.t === 'h') { const k = Math.round(G.ARAC[a.tip].hatKap * rnd(0.05, 0.2)) * 300; const r = tazminatOde(s, k, 'kayip'); yukKayip = r.odenen; yukSig += r.sigorta; }
    if (o.mola) { a.mola = rint(o.mola[0], o.mola[1]); a.molaNeden = o.ad; }
    if (o.ariza) a.ariza = rint(o.ariza[0], o.ariza[1]);
    if (o.kaza) {
      a.durum = Math.max(5, a.durum - rint(30, 60)); a.ariza = rint(12, 36);
      if (p) p.mem = Math.max(0, p.mem - 10);
      s.itibar = clamp(s.itibar - 0.5, 5, 100);
    }
    if (o.id === 'tesekkur') s.itibar = clamp(s.itibar + 0.5, 5, 100);
    s.gunluk.olay++; s.gunluk.olayTutar += Math.max(0, tutar) + yukKayip;
    const kayit = { g: s.gun, sa: s.saat, id: o.id, ikon: o.ikon, ad: o.ad, plaka: a.plaka, arac: a.id, sofor: p ? p.ad : '', tutar: tutar + yukKayip, kasko, yukSig, metin: o.metin, tur: o.tur };
    s.yolLog.unshift(kayit); if (s.yolLog.length > 80) s.yolLog.length = 80;
    const top = tutar + yukKayip;
    if (o.kaza || top >= 20000) bildir(s, 'uyari', `${o.ikon} ${a.plaka}: ${o.ad}${top > 0 ? ' · ' + G.para(top) : ''}${kasko ? ' (kasko ' + G.para(kasko) + ' ödedi)' : ''}${yukSig ? ' (yük sigortası ' + G.para(yukSig) + ' ödedi)' : ''}`);
  }

  // ---- Yönlendirme (hat ağı üzerinde en kısa yol) ----
  function yonlendirmeKur(s) {
    const subeler = G.aktifSubeler(s);
    const kom = {}; subeler.forEach(x => { kom[x] = []; });
    for (const h of s.hat) {
      if (!kom[h.a] || !kom[h.b]) continue;
      kom[h.a].push({ to: h.b, h: h.id, yon: 'ab', km: h.km });
      kom[h.b].push({ to: h.a, h: h.id, yon: 'ba', km: h.km });
    }
    const sonraki = {}; // sonraki[o][d] = {h, yon}
    for (const o of subeler) {
      const dist = { [o]: 0 }; const ilk = {}; const ziyaret = new Set();
      while (true) {
        let u = null, du = Infinity;
        for (const x in dist) if (!ziyaret.has(x) && dist[x] < du) { u = x; du = dist[x]; }
        if (u === null) break;
        ziyaret.add(u);
        for (const e of kom[u]) {
          const nd = du + e.km + 150; // aktarma cezası
          if (dist[e.to] === undefined || nd < dist[e.to]) { dist[e.to] = nd; ilk[e.to] = u === o ? { h: e.h, yon: e.yon } : ilk[u]; }
        }
      }
      sonraki[o] = ilk;
    }
    s._yol = sonraki;
    // Her şube için hedef dağılımı
    s._dag = {};
    for (const o of subeler) {
      const io = IX[o];
      const kendi = []; let pW = 0, pFiyat = 0, kapsanan = 0;
      for (let j = 0; j < N; j++) {
        if (j === io) continue;
        const d = IDS[j]; const w = W[io][j]; const f = sehirlerArasiFiyat(KM[io][j]);
        if (s.sube[d] && sonraki[o][d]) { kendi.push({ d, w, f }); kapsanan += w; }
        else { pW += w; pFiyat += w * f; }
      }
      s._dag[o] = { kendi, pW, pFiyat: pW ? pFiyat / pW : 0, kapsanan };
    }
  }
  G.yonlendirmeKur = yonlendirmeKur;
  G.yolVarMi = (s, a, b) => !!(s._yol && s._yol[a] && s._yol[a][b]);

  // ---- Zaman ----
  G.ilerle = function (s, oyunSaati) {
    s.kalanSaat += oyunSaati;
    let n = 0;
    while (s.kalanSaat >= 1 && n < 2000) { s.kalanSaat -= 1; saatIsle(s); n++; }
  };

  function saatIsle(s) {
    G.zamanlayiciKontrol(s);
    if (!s._yol) yonlendirmeKur(s);
    const h = s.saat;
    const gc = G.gelirCarpan(s) * G.fiyatCarpan(s);
    const gelirBas = s.gunluk.gelir.teslim + s.gunluk.gelir.anlasma + (s.gunluk.gelir.partner || 0) + (s.gunluk.gelir.spot || 0);
    const subeler = G.aktifSubeler(s);
    // Bu saat için önbellek: kişiler, şube/hat araç grupları, kapasiteler
    const pm = new Map(s.per.map(p => [p.id, p]));
    const sGrup = {}, hGrup = {};
    for (const il of subeler) sGrup[il] = [];
    for (const ht of s.hat) hGrup[ht.id] = [];
    for (const a of s.arac) { if (a.yer.t === 's' && sGrup[a.yer.il]) sGrup[a.yer.il].push(a); else if (a.yer.t === 'h' && hGrup[a.yer.id]) hGrup[a.yer.id].push(a); }
    const hatMap = new Map(s.hat.map(x => [x.id, x]));
    s._on = { saat: s.mutlak, kap: {} };
    for (const il of subeler) s._on.kap[il] = G.subeKapasite(s, il, sGrup[il], pm);

    // 1) Yeni gönderiler
    for (const il of subeler) {
      const b = s.sube[il];
      let n = gunlukTalep(s, il) * SAAT_EGRI[h];
      const dag = s._dag[il];
      // Kurumsal anlaşmalar
      const ekler = [];
      for (const an of s.anlasma) if (an.il === il) ekler.push({ n: an.paket * SAAT_EGRI[h], src: 'c' + an.id, fiyat: an.fiyat, tur: G.KARGO_TUR[an.tur] || G.KARGO_TUR.normal });
      const gruplar = [{ n, src: 'o', fiyat: null, tur: null }].concat(ekler);
      for (const g of gruplar) {
        if (g.n <= 0) continue;
        const fc = g.fiyat ? g.fiyat / 260 : 1; // anlaşma fiyatı ortalama fiyata göre ölçek
        // yerel
        const kab = kabulOrani(s, il);
        const yn = g.n * YEREL_PAY * kab;
        s.gunluk.kacan += g.n * YEREL_PAY * (1 - kab);
        const an = yn * AYNIGUN_PAY;
        if (an > 0) bucketEkle(b.dagQ, { n: an, nh: 0, v: an * YEREL_FIYAT * 1.8 * fc, b: s.mutlak, due: s.mutlak + 10, k: 'a', src: g.src, d: il }, dagAnahtar);
        const sn = yn - an;
        const hp = g.tur ? g.tur.hassas : HASSAS_PAY;
        bucketEkle(b.dagQ, { n: sn, nh: sn * hp, v: sn * YEREL_FIYAT * (1 + 0.4 * HASSAS_PAY) * fc, b: s.mutlak, due: s.mutlak + (g.tur ? g.tur.sure : 30), k: 's', src: g.src, d: il }, dagAnahtar);
        b.gunGelen += yn;
        // şehirler arası
        const sa = g.n * (1 - YEREL_PAY);
        // taşeron
        const pn = sa * dag.pW;
        if (pn > 0) {
          const gelir = pn * dag.pFiyat * TASERON_PAY * fc * (1 + 0.4 * HASSAS_PAY) * gc;
          G.gelirEkle(s, g.src === 'o' ? 'partner' : 'anlasma', gelir);
          s.gunluk.partner += pn; s.ist.partner += pn; xpEkle(s, pn * 0.3);
          if (g.src !== 'o') anlasmaSay(s, g.src, pn, 0);
        }
        for (const k of dag.kendi) {
          const knTum = sa * k.w; if (knTum <= 0) continue;
          const kabD = kabulOrani(s, k.d);
          const kn = knTum * kabD;
          if (knTum - kn > 0) { // varış şubesi dolu: taşerona ya da kaçar
            if (s.ayar.taseron) { G.gelirEkle(s, g.src === 'o' ? 'partner' : 'anlasma', (knTum - kn) * k.f * TASERON_PAY * fc * gc); s.gunluk.partner += knTum - kn; }
            else s.gunluk.kacan += knTum - kn;
          }
          if (kn <= 0) continue;
          const yol = s._yol[il][k.d];
          const hat = hatMap.get(yol.h);
          const q = yol.yon === 'ab' ? hat.qAB : hat.qBA;
          // kuyruk çok uzunsa taşerona ver
          if (s.ayar.taseron && hat._gunlukKap !== undefined && qToplam(q) > Math.max(50, hat._gunlukKap * 1.0)) {
            const gelir = kn * k.f * TASERON_PAY * fc * gc;
            G.gelirEkle(s, g.src === 'o' ? 'partner' : 'anlasma', gelir);
            s.gunluk.partner += kn; s.ist.partner += kn; xpEkle(s, kn * 0.3);
            if (g.src !== 'o') anlasmaSay(s, g.src, kn, 0);
            continue;
          }
          if (g.src !== 'o') anlasmaSay(s, g.src, kn, 0);
          bucketEkle(q, { n: kn, nh: kn * HASSAS_PAY, v: kn * k.f * (1 + 0.4 * HASSAS_PAY) * fc, b: s.mutlak, due: s.mutlak + 30 + KM[IX[il]][IX[k.d]] / 60 + 14, k: 's', src: 'o', d: k.d }, hatAnahtar);
        }
      }
      // Taşeron ağından bu şubeye gelen paketler (teslim ücreti alınır)
      const kapG = G.subeKapasite(s, il), bekG = qToplam(b.dagQ);
      const kabul = kapG > 0 ? Math.min(clamp(0.9 - bekG / kapG, 0, 1), kabulOrani(s, il)) : 0; // taşeron, kaldıramayacağın kadar göndermez
      const gelen = gunlukTalep(s, il) * 0.3 * (1 - dag.kapsanan) * SAAT_EGRI[h] * kabul;
      if (gelen > 0) { bucketEkle(b.dagQ, { n: gelen, nh: gelen * HASSAS_PAY, v: gelen * PARTNER_TESLIM_UCRET, b: s.mutlak, due: s.mutlak + 30, k: 's', src: 'p', d: il }, dagAnahtar); b.gunGelen += gelen; }
    }

    // 2) Hatlar
    let hatYakit = 0;
    for (const ht of s.hat) {
      const bi = G.hatBilgi(s, ht, hGrup[ht.id], pm);
      ht._gunlukKap = bi.gunlukKap;
      ht.yolda = ht.yolda || [];
      let tasinan = 0;
      ht.gun = ht.gun || { ab: 0, ba: 0, kap: 0 }; ht.gun.kap += bi.saatlikKap;
      for (const yon of ['ab', 'ba']) {
        const q = yon === 'ab' ? ht.qAB : ht.qBA;
        const alinan = kuyrukAl(q, bi.saatlikKap);
        for (const x of alinan) ht.gun[yon] += x.n;
        const varis = Math.ceil((s.mutlak + bi.sure) / 3) * 3, at = yon === 'ab' ? ht.b : ht.a; // 3 saatlik gruplar
        const grup = {};
        for (const x of alinan) {
          tasinan += x.n;
          const k = ykey(x);
          if (grup[k]) { const g2 = grup[k]; const t = g2.n + x.n; g2.b = (g2.b * g2.n + x.b * x.n) / t; g2.due = (g2.due * g2.n + x.due * x.n) / t; g2.n = t; g2.nh += x.nh; g2.v += x.v; }
          else {
            if (!ht._yIdx) { ht._yIdx = new Map(); for (const y of ht.yolda) ht._yIdx.set(y.varis + '|' + y.at + '|' + ykey(y), y); }
            const eski = ht._yIdx.get(varis + '|' + at + '|' + ykey(x));
            if (eski) { const t = eski.n + x.n; eski.b = (eski.b * eski.n + x.b * x.n) / t; eski.due = (eski.due * eski.n + x.due * x.n) / t; eski.n = t; eski.nh += x.nh; eski.v += x.v; grup[k] = eski; }
            else { x.varis = varis; x.at = at; grup[k] = x; ht.yolda.push(x); ht._yIdx.set(varis + '|' + at + '|' + ykey(x), x); }
          }
        }
      }
      ht._sonTasinan = tasinan;
      const util = bi.saatlikKap > 0 ? clamp(tasinan / (2 * bi.saatlikKap), 0, 1) : 0;
      ht.util = Math.round((ht.util == null ? util : ht.util * 0.8 + util * 0.2) * 100) / 100;
      for (const a of hGrup[ht.id]) {
        if (!aracCalisir(a) || !a.sofor) continue;
        const t = G.ARAC[a.tip];
        const p = pm.get(a.sofor);
        const yk = t.yakitKm * t.hiz * Math.max(0.15, util) * (p && p.ozellik === 'tutumlu' ? 0.9 : 1) * etkiCarpan(s, 'yakit') * (a.tip === 'ucak' ? G.holdingCarpan(s, 'ucakYakit') : 1) * G.ROTA[G.etkinRota(s, ht)].yakit * (don(a, 'kit') ? 0.9 : 1);
        hatYakit += yk; a.km += t.hiz * Math.max(0.15, util);
        a.durum = Math.max(0, a.durum - t.asinma / 24 * (0.3 + util) * (p && p.ozellik === 'tamirci' ? 0.7 : 1));
      }
      // varışlar
      const kalan = [];
      for (const x of ht.yolda) {
        if (x.varis > s.mutlak) { kalan.push(x); continue; }
        const yer = x.at; delete x.varis; delete x.at;
        if (yer === x.d) { if (s.sube[yer]) { bucketEkle(s.sube[yer].dagQ, x, dagAnahtar); s.sube[yer].gunGelen += x.n; } }
        else {
          const yol = s._yol[yer] && s._yol[yer][x.d];
          const sh = yol && hatMap.get(yol.h);
          if (sh) bucketEkle(yol.yon === 'ab' ? sh.qAB : sh.qBA, x, hatAnahtar);
          else { // yol kalmadı: taşerona devret
            G.gelirEkle(s, 'partner', x.v * TASERON_PAY); s.gunluk.partner += x.n;
          }
        }
      }
      if (kalan.length !== ht.yolda.length) ht._yIdx = null;
      ht.yolda = kalan;
    }
    if (hatYakit) G.giderEkle(s, 'yakit', hatYakit);

    // 3) Şehir içi dağıtım
    const mesai = h >= G.MESAI_BAS && h < G.MESAI_BIT;
    for (const il of subeler) {
      const b = s.sube[il];
      const kap = s._on.kap[il];
      let util = 0;
      if (mesai && kap > 0 && b.dagQ.length) {
        const saatlik = kap / MESAI_SAAT;
        b.dagQ.sort((x, y) => (x.k === 'a' ? 0 : 1) - (y.k === 'a' ? 0 : 1) || x.due - y.due);
        const alinan = kuyrukAl(b.dagQ, saatlik);
        let dikkatTop = 0, dn = 0;
        for (const a of sGrup[il]) { const p = a.sofor && pm.get(a.sofor); if (p) { dikkatTop += p.dikkat + (p.ozellik === 'dikkatli' ? 15 : 0); dn++; } }
        const dikkat = dn ? dikkatTop / dn : 70;
        let tes = 0;
        for (const x of alinan) {
          const gec = s.mutlak > x.due;
          let v = x.v * gc;
          if (gec && x.k === 'a') v *= 0.5;
          const tur = x.src === 'o' || x.src === 'p' ? 'teslim' : x.src === 'spot' ? 'spot' : 'anlasma';
          G.gelirEkle(s, tur, v);
          s.gunluk.teslim += x.n; s.ist.teslim += x.n; b.gunT += x.n; tes += x.n;
          if (gec) { s.gunluk.gec += x.n; b.gunG += x.n; }
          if (x.src[0] === 'c') anlasmaSay(s, x.src, x.n, gec ? x.n : 0);
          // hassas hasar
          const hasarOlas = 0.03 * (1 - (dikkat - 50) / 60);
          const hasar = x.nh * Math.max(0.002, hasarOlas);
          if (hasar > 0) { s.gunluk.hasar += hasar; tazminatOde(s, hasar * 300, 'hassas'); }
        }
        xpEkle(s, tes);
        util = clamp(tes / saatlik, 0, 1);
        gorevIlerle(s, 'teslim', tes);
      }
      // yerel araç yakıtı ve yıpranma
      if (mesai) for (const a of sGrup[il]) {
        if (!aracCalisir(a) || !a.sofor) continue;
        const t = G.ARAC[a.tip]; if (!t.yerel) continue;
        const p = pm.get(a.sofor);
        const u = Math.max(0.2, util);
        G.giderEkle(s, 'yakit', t.yakitGun / MESAI_SAAT * u * (p && p.ozellik === 'tutumlu' ? 0.9 : 1) * etkiCarpan(s, 'yakit') * (don(a, 'kit') ? 0.9 : 1));
        a.km += 10 * u;
        a.durum = Math.max(0, a.durum - t.asinma / MESAI_SAAT * (0.3 + u) * (p && p.ozellik === 'tamirci' ? 0.7 : 1));
      }
    }

    // 4) Sabit giderler (saatlik)
    let maas = 0; for (const p of s.per) maas += p.maas; G.giderEkle(s, 'maas', maas / 24 * etkiCarpan(s, 'maas'));
    let kira = 0; for (const il of subeler) kira += G.subeKira(s, il); G.giderEkle(s, 'kira', kira / 24 * yatirimCarpan(s, 'kira'));
    const kpPrim = (G.KASKO[s.ayar.kaskoPaket] || G.KASKO.standart).prim;
    let sig = 0; for (const a of s.arac) sig += G.ARAC[a.tip].fiyat * (G.TRAFIK_SIGORTA + (a.kasko ? kpPrim : 0)); G.giderEkle(s, 'sigorta', sig / 24);
    const saatGelir = s.gunluk.gelir.teslim + s.gunluk.gelir.anlasma + (s.gunluk.gelir.partner || 0) + (s.gunluk.gelir.spot || 0) - gelirBas;
    if (saatGelir > 0) G.giderEkle(s, 'yonetim', saatGelir * G.yonetimOran(s) * yatirimCarpan(s, 'yonetim'));
    const ysOran = (G.YUK_SIGORTA[s.ayar.yukSigorta] || G.YUK_SIGORTA.yok).oran; if (saatGelir > 0 && ysOran) G.giderEkle(s, 'sigorta', saatGelir * ysOran);

    // 4b) Yol olayları
    yolOlaylari(s, pm, mesai);

    // 5) Arızalar ve otomatik bakım
    for (const a of s.arac) {
      a.yas += 1 / 24;
      if (a.mola > 0) { a.mola -= 1; if (a.mola <= 0) { a.mola = 0; a.molaNeden = null; } }
      if (a.ariza > 0 && !a.teslim && s.yonetici && s.yonetici.filo) { const m = G.bakimMaliyet(a, s) + Math.round(G.ARAC[a.tip].fiyat * 0.02 * yatirimCarpan(s, 'bakim')); if (s.para > m * 3) { G.bakimYap(s, a.id); continue; } }
      if (a.ariza > 0) { a.ariza -= 1; if (a.ariza <= 0) { a.ariza = 0; bildir(s, 'tamam', `${a.plaka} tamirden çıktı.`); } continue; }
      if (s.ayar.otoBakim && s.seviye >= 3 && a.durum < 50) { const m = G.bakimMaliyet(a, s); if (s.para > m) { G.giderEkle(s, 'bakim', m); a.durum = 100; } }
      if (a.durum < 35 && a.sofor && R() < 0.02 * (35 - a.durum) / 35 * (a.zayif ? 2 : 1)) {
        a.ariza = rint(8, 24); a.durum = Math.max(a.durum, 20);
        bildir(s, 'uyari', `${a.plaka} (${G.ARAC[a.tip].ad}) arıza yaptı. Tamir ${a.ariza} saat sürecek.`);
      }
    }

    // 6) Zaman ilerlet
    s.saat++; s.mutlak++;
    if (s.saat >= 24) { s.saat = 0; gunSonu(s); }
    if (s.saat === G.MESAI_BIT) mesaiSonu(s);
  }

  function mesaiSonu(s) {
    // 21:00'de bekleyen paketler için görev kontrolü
    const bek = Object.values(s.sube).reduce((t, b) => t + qToplam(b.dagQ), 0);
    if (bek < 1) gorevIlerle(s, 'bosdepo', 1);
  }

  function xpEkle(s, x) {
    s.xp += x;
    while (s.xp >= G.xpGerek(s.seviye)) {
      s.seviye++;
      const acar = G.SEVIYE_ACAR[s.seviye];
      G.gemEkle(s, 5);
      bildir(s, 'seviye', `Seviye ${s.seviye}! +5 elmas` + (acar ? `. Açılan: ${acar}` : ''), { seviye: s.seviye });
    }
  }

  function anlasmaSay(s, src, n, gec) {
    const id = +src.slice(1); const an = s.anlasma.find(x => x.id === id); if (!an) return;
    an.gT = (an.gT || 0) + n; an.gG = (an.gG || 0) + gec; an.topT = (an.topT || 0) + n; an.topG = (an.topG || 0) + gec;
  }

  function bildir(s, tur, metin, veri) { s.bildirim.push({ tur, metin, veri }); if (s.bildirim.length > 50) s.bildirim.shift(); }
  G.bildir = bildir;

  // ---- Gün sonu ----
  function gunSonu(s) {
    const g = s.gunluk;
    const gelir = Object.values(g.gelir).reduce((a, b) => a + b, 0);
    const gider = Object.values(g.gider).reduce((a, b) => a + b, 0);
    // kredi taksitleri
    for (const k of s.kredi) {
      const faiz = k.kalan * k.faizGun; const taksit = Math.min(k.kalan, k.taksit);
      G.giderEkle(s, 'faiz', faiz); s.para -= taksit; k.kalan -= taksit; k.odenenFaiz = (k.odenenFaiz || 0) + faiz;
      if (k.kalan <= 1) { s.ist.krediKapanan = (s.ist.krediKapanan || 0) + 1; bildir(s, 'tamam', `Kredi borcu bitti. Kredi notun yükseldi.`); }
    }
    s.kredi = s.kredi.filter(k => k.kalan > 1);
    // itibar
    const zamaninda = g.teslim > 0 ? 1 - g.gec / g.teslim : 1;
    let toplamKap = 0, toplamBek = 0;
    for (const il in s.sube) { toplamKap += G.subeKapasite(s, il); toplamBek += qToplam(s.sube[il].dagQ); }
    const birikme = toplamKap > 0 ? toplamBek / toplamKap : (toplamBek > 50 ? 3 : 0);
    let d = (zamaninda - 0.85) * 12 - Math.max(0, birikme - 1) * 1.5 - (g.teslim ? g.hasar / g.teslim * 100 : 0) - (g.kacan > g.teslim * 0.3 ? 0.5 : 0);
    const guler = s.per.filter(p => p.ozellik === 'guleryuz').length;
    d += Math.min(1, guler * 0.1);
    s.itibar = clamp(s.itibar + clamp(d, -3, 2), 5, 100);
    // geçmiş
    const yat = g.gider.yatirim || 0;
    const kayit = { gun: s.gun, gelir: Math.round(gelir), gider: Math.round(gider - yat), yatirim: Math.round(yat), net: Math.round(gelir - gider + yat), kacan: Math.round(g.kacan), teslim: Math.round(g.teslim), gec: Math.round(g.gec), partner: Math.round(g.partner), hasar: Math.round(g.hasar), itibar: Math.round(s.itibar), detay: JSON.parse(JSON.stringify(g)) };
    s.gecmis.push(kayit); if (s.gecmis.length > 30) s.gecmis.shift();
    s.netSaatlik = (gelir - gider + yat) / 24;
    s.ist.enYuksekGun = Math.max(s.ist.enYuksekGun, kayit.net);
    rakipGunSonu(s);
    prestijGunSonu(s);
    for (const h of s.hat) { h.dun = h.gun || { ab: 0, ba: 0, kap: 0 }; h.gun = { ab: 0, ba: 0, kap: 0 }; }
    spotUret(s);
    for (const il in s.sube) { const b = s.sube[il]; b.dunT = b.gunT; b.dunG = b.gunG; b.dunGelen = b.gunGelen; b.gunT = 0; b.gunG = 0; b.gunGelen = 0; }
    // görev: zamanında teslim
    if (g.teslim > 50 && zamaninda >= 0.95) gorevIlerle(s, 'zamaninda', 1);
    if (gelir - gider + yat > 0) gorevIlerle(s, 'kar', gelir - gider + yat);
    // personel memnuniyeti
    personelGunSonu(s);
    // etkiler
    s.etki = s.etki.filter(e => e.bitis > s.gun + 1);
    s.gun++;
    gunlukSifirla(s);
    // anlaşmalar: cezalar ve primler yeni günün raporuna yazılır (oyuncu görebilsin)
    anlasmaGunSonu(s);
    tahsisGunSonu(s); ihaleGunSonu(s); yoneticiGunSonu(s); disGunSonu(s); holdingGunSonu(s); etkinlikGunSonu(s);
    adayYenile(s); ikinciElYenile(s); gorevUret(s);
    if (s.seviye >= 3 && s.teklif.length < 3 && R() < 0.55) teklifUret(s);
    s.teklif = s.teklif.filter(t => t.son >= s.gun);
    if (!s.bekleyenOlay && s.gun > 2 && R() < 0.45) olayUret(s);
    krizOto(s);
    basarimKontrol(s);
    bildir(s, 'gunsonu', `${s.gun - 1}. gün bitti`, kayit);
  }

  // ---- Spot yük borsası: bir yönü boş giden hatlara dönüş yükü teklifleri ----
  // Doluluk: bir yönde taşınan / o yöndeki kapasite
  G.hatDoluluk = h => { const d = h.dun; if (!d || !d.kap) return null; return { ab: clamp(d.ab / d.kap, 0, 1), ba: clamp(d.ba / d.kap, 0, 1) }; };
  function spotUret(s) {
    s.spot = (s.spot || []).filter(x => x.son >= s.gun + 1);
    if (s.seviye < 2) return;
    for (const h of s.hat) {
      const dl = G.hatDoluluk(h); if (!dl || !G.hattakiAraclar(s, h.id).length) continue;
      const bos = dl.ab < dl.ba ? 'ab' : 'ba'; const az = Math.min(dl.ab, dl.ba), cok = Math.max(dl.ab, dl.ba);
      if (az > 0.6 || cok - az < 0.25 || s.spot.some(x => x.hat === h.id) || R() > 0.5) continue;
      const bosKap = (cok - az) * h.dun.kap;
      const n = Math.max(20, Math.round(bosKap * rnd(0.3, 0.7) / 10) * 10);
      const fiyat = Math.round((220 + 0.1 * h.km) * rnd(0.85, 1.35));
      s.spot.push({ id: yeniId(s, 'spot'), hat: h.id, yon: bos, n, fiyat, son: s.gun + 1, firma: sec(G.FIRMA) });
      if (s.spot.length >= 6) break;
    }
  }
  G.spotUret = spotUret;
  G.spotKabul = function (s, id) {
    const x = (s.spot || []).find(z => z.id === id); if (!x) return 'Teklif kalmamış.';
    const h = s.hat.find(z => z.id === x.hat); if (!h) { s.spot = s.spot.filter(z => z !== x); return 'Hat kapatılmış.'; }
    const d = x.yon === 'ab' ? h.b : h.a; if (!s.sube[d] || s.sube[d].kurulum) return 'Varış şubesi açık değil.';
    const q = x.yon === 'ab' ? h.qAB : h.qBA;
    bucketEkle(q, { n: x.n, nh: 0, v: x.n * x.fiyat, b: s.mutlak, due: s.mutlak + 30 + h.km / 60 + 14, k: 's', src: 'spot', d }, hatAnahtar);
    s.spot = s.spot.filter(z => z !== x); s.ist.spot = (s.ist.spot || 0) + 1;
    return null;
  };
  G.spotRed = (s, id) => { s.spot = (s.spot || []).filter(z => z.id !== id); };

  // ================== Günlük giriş ödülü ==================
  // Yerel takvim günü (oyun saatinden bağımsız, gerçek tarih). G.simdi kullanılır; testlerde ileri alınabilir.
  G.tarihStr = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const gunFarki = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  G.SADAKAT_GUN = 28;
  G.girisDurum = function (s) {
    const o = s.odul; const bugun = G.tarihStr(G.simdi());
    const hazir = !o.girisTarih || bugun > o.girisTarih;
    const fark = o.girisTarih ? gunFarki(o.girisTarih, bugun) : 99;
    const korunur = fark <= 1 || (fark === 2 && (o.kalkan || 0) > 0);
    const seri = hazir && !korunur ? 0 : (o.girisSeri || 0);
    const sira = hazir ? (korunur ? (o.girisSira || 0) % 7 : 0) : ((o.girisSira || 1) - 1) % 7;
    return { hazir, sira, seri, kalkan: o.kalkan || 0, kalkanGerek: hazir && fark === 2 && (o.kalkan || 0) > 0, bozuldu: hazir && !korunur && (o.girisSeri || 0) > 0, toplam: o.girisToplam || 0 };
  };
  // 7. gün sandığı: sahip olunmayan satılık bir kozmetik (%40) ya da ek elmas
  function sandikAc(s) {
    if (R() < 0.4) {
      const havuz = [];
      for (const [tur, tablo, d] of [['kaplama', G.KAPLAMA, s.kaplama], ['logo', G.LOGO, s.logo], ['bina', G.BINA, s.bina]]) for (const k in tablo) if (tablo[k].fiyat > 0 && !(d.sahip && d.sahip[k])) havuz.push([tur, k, d, tablo[k]]);
      if (havuz.length) { const [tur, k, d, x] = sec(havuz); d.sahip[k] = true; return { tur, id: k, ad: x.ad }; }
    }
    G.gemEkle(s, 20); return { gem: 20 };
  }
  G.girisAl = function (s) {
    if (!G.saatGuvenilir || !G.saatGuvenilir(s)) return null;
    const dr = G.girisDurum(s); if (!dr.hazir) return null;
    const o = s.odul;
    if (dr.kalkanGerek) o.kalkan--;
    if (dr.seri === 0) { o.girisSira = 0; o.girisSeri = 0; }
    const i = (o.girisSira || 0) % 7; const od = G.GIRIS_ODUL[i];
    const para = Math.round(Math.max(25000, (s.netSaatlik || 0) * od.para) / 1000) * 1000;
    G.gemEkle(s, od.gem); G.gelirEkle(s, 'diger', para);
    o.girisTarih = G.tarihStr(G.simdi()); o.girisSira = (o.girisSira || 0) + 1; o.girisSeri = (o.girisSeri || 0) + 1; o.girisToplam = (o.girisToplam || 0) + 1;
    if (G.sezonPuanEkle) G.sezonPuanEkle(s, 10);
    const sonuc = { gem: od.gem, para, gun: i + 1, seri: o.girisSeri, kalkanKullanildi: dr.kalkanGerek };
    if (i === 6) { sonuc.sandik = sandikAc(s); o.kalkan = 1; sonuc.kalkanKazanildi = true; }
    if (o.girisSeri === G.SADAKAT_GUN && !s.kaplama.sahip.sadakat) { s.kaplama.sahip.sadakat = true; sonuc.sadakat = true; }
    return sonuc;
  };

  // ================== Haftalık etkinlik ==================
  // Hafta numarası: Pazartesi 00:00 yerel saatte başlar (2024-01-01 Pazartesi başlangıç kabul edilir)
  const HAFTA0 = new Date(2024, 0, 1).getTime();
  G.haftaNo = ms => Math.floor((new Date(ms).setHours(0, 0, 0, 0) - HAFTA0 + 3600e3 * 2) / (7 * 864e5));
  G.haftaBitis = ms => { const d = new Date(ms); d.setHours(0, 0, 0, 0); const gun = (d.getDay() + 6) % 7; d.setDate(d.getDate() + 7 - gun); return d.getTime(); };
  G.etkinlikTanim = s => G.ETKINLIK[((G.haftaNo(G.simdi()) % G.ETKINLIK.length) + G.ETKINLIK.length) % G.ETKINLIK.length];
  function etkinlikGuncel(s) {
    const h = G.haftaNo(G.simdi());
    if (!s.etkinlik || s.etkinlik.hafta !== h) s.etkinlik = { hafta: h, id: G.etkinlikTanim(s).id, puan: 0, gunPuan: 0, gunTarih: '', gorevSay: 0, alinan: {} };
    return s.etkinlik;
  }
  G.etkinlik = s => { const e = etkinlikGuncel(s); return Object.assign({ tanim: G.ETKINLIK.find(x => x.id === e.id) || G.etkinlikTanim(s), bitis: G.haftaBitis(G.simdi()) }, e); };
  // Etkinlik etkisi (etkiCarpan ve diğer kancalar okur). Yeni oyunun ilk 2 oyun günü etkisiz (öğretici bozulmasın).
  G.etkinlikCarpan = (s, tur) => { if (!s.etkinlik || s.gun < 3) return 1; const t = G.ETKINLIK.find(x => x.id === s.etkinlik.id); return (t && t.etki[tur]) || 1; };
  function etkinlikPuanEkle(s, p) {
    const e = etkinlikGuncel(s); const bugun = G.tarihStr(G.simdi());
    if (e.gunTarih !== bugun) { e.gunTarih = bugun; e.gunPuan = 0; }
    const ek = Math.max(0, Math.min(p, G.ETKINLIK_GUN_TAVAN - e.gunPuan));
    e.gunPuan += ek; e.puan += ek; sezonGuncel(s).puan += ek; return ek;
  }
  // ---- Sezon ----
  G.sezonNo = ms => Math.floor(G.haftaNo(ms) / G.SEZON_HAFTA);
  G.sezonTanim = no => G.SEZON[((no % G.SEZON.length) + G.SEZON.length) % G.SEZON.length];
  function sezonGuncel(s) {
    const no = G.sezonNo(G.simdi());
    if (!s.sezon || s.sezon.no !== no) s.sezon = { no, puan: 0, alinan: {} };
    return s.sezon;
  }
  G.sezon = s => { const z = sezonGuncel(s); const bas = HAFTA0 + z.no * G.SEZON_HAFTA * 7 * 864e5; return Object.assign({ tanim: G.sezonTanim(z.no), bitis: G.haftaBitis(bas + (G.SEZON_HAFTA * 7 - 1) * 864e5 + 3600e3 * 12) }, z); };
  G.sezonPuanEkle = (s, p) => { sezonGuncel(s).puan += Math.max(0, p); };
  G.sezonOdulAl = function (s, i) {
    const z = sezonGuncel(s); const k = G.SEZON_KADEME[i]; if (!k || z.alinan[i] || z.puan < k.puan) return null;
    z.alinan[i] = true; const t = G.sezonTanim(z.no); const r = { gem: k.gem };
    if (k.kozmetik) { const id = t[k.kozmetik]; const d = s[k.kozmetik]; if (d && !d.sahip[id]) { d.sahip[id] = true; r.kozmetik = id; r.tur = k.kozmetik; } else { r.gem += 50; } }
    if (r.gem) G.gemEkle(s, r.gem);
    return r;
  };
  // Her oyun günü: normal bir gün ~10 puan (son 7 günün ortalamasına göre teslimat)
  function etkinlikGunSonu(s) {
    const son = s.gecmis.slice(-8, -1); const ort = son.length ? son.reduce((t, k) => t + k.teslim, 0) / son.length : 0;
    const dun = s.gecmis[s.gecmis.length - 1]; if (!dun) return;
    etkinlikPuanEkle(s, Math.round(clamp(10 * dun.teslim / Math.max(100, ort || dun.teslim || 1), 0, 14)));
  }
  // Haftanın görevi: gorevIlerle türüne göre birikir, birim dolunca puan verir
  function etkinlikIlerle(s, tip, n) {
    const e = etkinlikGuncel(s); const t = G.ETKINLIK.find(x => x.id === e.id); if (!t || t.gorev !== tip || s.gun < 3) return;
    e.gorevBirikim = (e.gorevBirikim || 0) + n;
    while (e.gorevBirikim >= t.gorevBirim) { e.gorevBirikim -= t.gorevBirim; e.gorevSay++; etkinlikPuanEkle(s, t.gorevPuan); }
  }
  G.etkinlikOdulAl = function (s, kid) {
    const e = etkinlikGuncel(s); const k = G.ETKINLIK_KADEME.find(x => x.id === kid); if (!k) return null;
    if (e.alinan[kid] || e.puan < k.puan) return null;
    e.alinan[kid] = true; const r = { gem: k.gem };
    if (k.kozmetik) { const [tur, id] = k.kozmetik; const d = s[tur]; if (d && !d.sahip[id]) { d.sahip[id] = true; r.kozmetik = id; } else { G.gemEkle(s, 40); r.gem += 40; } }
    G.gemEkle(s, k.gem); s.ist.etkinlikOdul = (s.ist.etkinlikOdul || 0) + 1;
    return r;
  };

  // ================== Rakip şirket satın alma ==================
  // Değer: şubelerinin kurulum değeri + kasa + marka primi. Mali krizdeki (kasa < 0) rakip %35 indirimli devralınır.
  G.DEVRALMA = { seviye: 22, prestij: 600 };
  G.rakipDeger = function (s, r) {
    let sb = 0; for (const il in r.sube) sb += G.rakipSubeMaliyet(s, r, il) * r.sube[il] * 0.8;
    const ham = sb + Math.max(0, r.kasa) + sb * (r.marka / 100) * 0.6;
    return Math.round(ham * (r.kasa < 0 ? 0.65 : 1) / 1e5) * 1e5;
  };
  G.devralmaKosul = function (s, r) {
    if (!r || r.iflas) return 'Bu şirket artık faaliyette değil.';
    if (s.seviye < G.DEVRALMA.seviye) return `Şirket satın almak için ${G.DEVRALMA.seviye}. seviye gerekir.`;
    if (((s.prestij && s.prestij.puan) || 0) < G.DEVRALMA.prestij) return `Şirket satın almak için en az ${G.DEVRALMA.prestij} prestij gerekir.`;
    const pay = G.genelPayOyuncu ? G.genelPayOyuncu(s) : 0; const rp = G.genelPayRakip ? G.genelPayRakip(s, r) : 0;
    if (r.kasa >= 0 && rp > pay) return `${r.ad} senden büyük (pazar payı). Önce onu geçmelisin ya da mali krize girmesini beklemelisin.`;
    return null;
  };
  // Pazar payları (nüfus ağırlıklı)
  function genelPay(s) { const top = { oyuncu: 0 }; let w = 0; for (const i of G.ILLER) { const p = G.pazarPay(s, i.id); let t = 0; for (const k in p) { top[k] = (top[k] || 0) + p[k] * i.pop; t += p[k]; } if (t > 0) w += i.pop; } for (const k in top) top[k] /= Math.max(1, w); return top; }
  G.genelPayOyuncu = s => genelPay(s).oyuncu || 0;
  G.genelPayRakip = (s, r) => genelPay(s)[r.id] || 0;
  G.rakipSatinAl = function (s, id) {
    const r = (s.rakip || []).find(x => x.id === id); const k = G.devralmaKosul(s, r); if (k) return { hata: k };
    const bedel = G.rakipDeger(s, r); if (s.para < bedel) return { hata: `Devralma bedeli ${G.para(bedel)}. Kasada yeterli para yok.` };
    G.giderEkle(s, 'yatirim', bedel);
    // Rakibin şubeleri: oyuncunun şubesi olmayan illerde, şube sınırı elverdiğince oyuncuya geçer; diğerleri kapanır
    const alinan = [], kapanan = [];
    const iller = Object.keys(r.sube).sort((a, b) => popOlcek(b) - popOlcek(a));
    for (const il of iller) {
      if (!s.sube[il] && G.subeSayisi(s) < G.maxSube(s)) { s.sube[il] = yeniSube(s, Math.min(4, 1 + r.sube[il])); alinan.push(il); }
      else kapanan.push(il);
    }
    // Marka gücü prestije, kasa oyuncuya (devralınan nakit) geçer; borç varsa bedelin içinde ödenmiş sayılır
    if (r.kasa > 0) G.gelirEkle(s, 'diger', Math.round(r.kasa * 0.5));
    s.prestij.puan = Math.min(1000, (s.prestij.puan || 0) + Math.round(r.marka * 0.6));
    s.itibar = clamp(s.itibar + 4, 5, 100);
    r.iflas = true; r.satinAlindi = s.gun; r.sube = {};
    s.ist.devralma = (s.ist.devralma || 0) + 1;
    yonlendirmeKur(s); xpEkle(s, 20000); basarimKontrol(s);
    bildir(s, 'tamam', `🤝 ${r.ad} artık senin! ${alinan.length} şube ağına katıldı${kapanan.length ? `, ${kapanan.length} şube kapatıldı (zaten oradaydın ya da şube sınırın doldu)` : ''}.`);
    return { bedel, alinan, kapanan };
  };

  // ================== Uluslararası taşımacılık ==================
  // Kapı ili şubesinde gümrük ofisi açılır; tırlar o kapıya görevlendirilir (yer.t = 'u'). Ağ dışında, kendi günlük hesabıyla çalışır.
  G.kapiAraclari = (s, id) => s.arac.filter(a => a.yer.t === 'u' && a.yer.id === id);
  G.kapiKosul = function (s, id) {
    const k = G.KAPI[id]; if (!k) return 'Kapı bulunamadı.';
    if (s.seviye < G.ULUSLARARASI.seviye) return `Uluslararası taşımacılık ${G.ULUSLARARASI.seviye}. seviyede açılır.`;
    const b = s.sube[k.il]; if (!b || b.kurulum) return `${G.IL[k.il].name} şuben olmalı.`;
    if (b.seviye < G.ULUSLARARASI.subeSeviye) return `${G.IL[k.il].name} şubesi en az ${G.ULUSLARARASI.subeSeviye}. seviyede olmalı.`;
    return null;
  };
  G.kapiAc = function (s, id) {
    const h = G.kapiKosul(s, id); if (h) return h; const k = G.KAPI[id];
    s.dis = s.dis || {}; if (s.dis[id]) return 'Bu kapıda zaten gümrük ofisin var.';
    if (s.para < k.acilis) return `Gümrük ofisi için ${G.para(k.acilis)} gerekir.`;
    G.giderEkle(s, 'yatirim', k.acilis); s.dis[id] = { acilis: s.gun, dunPaket: 0, dunGelir: 0, dunGider: 0, topGelir: 0 };
    xpEkle(s, 3000); return null;
  };
  // Tır görevlendir / geri çek (yalnızca tır; şoförlü ya da şoförsüz, sonra şoför atanabilir)
  G.kapiAracVer = function (s, id, aracId) {
    if (!s.dis || !s.dis[id]) return 'Önce gümrük ofisi aç.';
    const a = s.arac.find(x => x.id === aracId); if (!a) return 'Araç yok.';
    if (a.tip !== 'tir') return 'Uluslararası seferlere yalnızca tır gider.';
    if (a.yer.t === 'a' || a.yer.t === 'u' || a.teslim) return 'Bu araç şu an başka bir işte.';
    a.yer = { t: 'u', id }; yonlendirmeKur(s); return null;
  };
  G.kapiAracCek = function (s, aracId) { const a = s.arac.find(x => x.id === aracId); if (!a || a.yer.t !== 'u') return 'Araç kapıda değil.'; a.yer = { t: 'g' }; return null; };
  // Döviz kuru: her gün ±%2 rastgele yürür, 0.8–1.3 arasında kalır; uluslararası gelirler kurla çarpılır
  function kurGunSonu(s) { s.kur = clamp((s.kur || 1) * (1 + rnd(-0.02, 0.021)), 0.8, 1.3); }
  G.kapiSefer = function (s, id) { // tır başına günlük sefer sayısı ve maliyetleri
    const k = G.KAPI[id]; const t = G.ARAC.tir;
    const saat = 2 * k.km / t.hiz * (k.tur === 'deniz' ? 0.8 : 1) + k.bekle * G.etkinlikCarpan(s, 'gumruk');
    return { saat, gunluk: 24 / saat, yakit: 2 * k.km * t.yakitKm * (k.tur === 'deniz' ? 0.35 : 1), roro: k.tur === 'deniz' ? 2 * k.km * t.yakitKm * G.ULUSLARARASI.roroKm * 0.3 : 0 };
  };
  G.kapiTalep = (s, id) => Math.round(G.KAPI[id].talep * (0.6 + 0.8 * (((s.prestij && s.prestij.puan) || 0) / 1000)) * (1 + 0.1 * ((s.sube[G.KAPI[id].il] || {}).seviye || 0)));
  function disGunSonu(s) {
    kurGunSonu(s);
    for (const id in (s.dis || {})) {
      const k = G.KAPI[id]; const d = s.dis[id]; const ar = G.kapiAraclari(s, id); const sf = G.kapiSefer(s, id);
      const calisan = ar.filter(a => a.sofor && a.ariza <= 0);
      const kap = calisan.length * sf.gunluk * G.ARAC.tir.hatKap * 0.92;
      const paket = Math.min(kap, G.kapiTalep(s, id) * rnd(0.85, 1.1));
      const doluluk = kap ? paket / kap : 0;
      const gelir = paket * k.fiyat * (s.kur || 1) * G.holdingCarpan(s, 'dis');
      const gumruk = paket * G.ULUSLARARASI.gumrukPaket * G.holdingCarpan(s, 'gumruk');
      const yakit = calisan.length * sf.gunluk * (sf.yakit * (0.6 + 0.4 * doluluk) + sf.roro);
      if (gelir > 0) G.gelirEkle(s, 'dis', gelir);
      if (gumruk + yakit > 0) { G.giderEkle(s, 'gumruk', gumruk); G.giderEkle(s, 'yakit', yakit); }
      for (const a of calisan) { a.durum = Math.max(5, a.durum - 0.5 * sf.gunluk); a.km += Math.round(2 * k.km * sf.gunluk); }
      // gümrük olayı: arada bir seferler gecikir (bir aracın o günü yanar)
      if (calisan.length && R() < 0.06) { const a = sec(calisan); a.mola = rint(6, 18); a.molaNeden = 'Gümrükte bekleme'; }
      d.dunPaket = Math.round(paket); d.dunGelir = Math.round(gelir); d.dunGider = Math.round(gumruk + yakit); d.topGelir += Math.round(gelir); d.doluluk = doluluk;
      if (paket > 0) gorevIlerle(s, 'teslim', Math.round(paket));
    }
  }

  // ================== Holding ve iştirakler ==================
  // 81 ile ulaşan ya da 40. seviyeye gelen şirket holding olur; iştirak şirketleri pasif kâr ve kalıcı kolaylık sağlar (geç oyun para çukuru).
  G.HOLDING = { seviye: 40, subeSayi: 81, kurulus: 2e9 };
  G.ISTIRAK = {
    gumruk:    { ikon: '🛃', ad: 'Gümrük Müşavirliği A.Ş.', fiyat: 600e6,  gunluk: 1.2e6, etki: { gumruk: 0.7 }, aciklama: 'Gümrük masrafların %30 düşer.' },
    depoculuk: { ikon: '🏬', ad: 'Depoculuk ve Antrepo A.Ş.', fiyat: 900e6, gunluk: 1.8e6, etki: { depo: 1.2 }, aciklama: 'Tüm depo kapasiteleri %20 artar.' },
    teknoloji: { ikon: '📱', ad: 'Kargo Teknoloji A.Ş.', fiyat: 1.2e9,  gunluk: 2.2e6, etki: { talep: 1.03 }, aciklama: 'Uygulama ve takip sistemi: tüm talep %3 artar.' },
    hava:      { ikon: '🛫', ad: 'Hava Kargo A.Ş.',        fiyat: 1.6e9,  gunluk: 3.0e6, etki: { ucakYakit: 0.85 }, aciklama: 'Kargo uçaklarının yakıt gideri %15 düşer.' },
    dislojistik: { ikon: '🌍', ad: 'Uluslararası Lojistik A.Ş.', fiyat: 2e9, gunluk: 3.5e6, etki: { dis: 1.1 }, aciklama: 'Uluslararası sefer gelirlerin %10 artar.' }
  };
  G.holdingKosul = s => s.holding ? 'Zaten bir holdingsin.' : (G.subeSayisi(s) < G.HOLDING.subeSayi && s.seviye < G.HOLDING.seviye) ? `Holding kurmak için 81 ile ulaşmalı ya da ${G.HOLDING.seviye}. seviyeye gelmelisin.` : s.para < G.HOLDING.kurulus ? `Holding kuruluşu ${G.para(G.HOLDING.kurulus)} gerektirir.` : null;
  G.holdingKur = function (s, ad) {
    const k = G.holdingKosul(s); if (k) return k;
    G.giderEkle(s, 'yatirim', G.HOLDING.kurulus);
    s.holding = { ad: String(ad || (s.sirket + ' Holding')).slice(0, 32), kurulus: s.gun, istirak: {} };
    s.prestij.puan = Math.min(1000, (s.prestij.puan || 0) + 50); xpEkle(s, 50000);
    bildir(s, 'tamam', `🏛️ ${s.holding.ad} kuruldu! Artık iştirak şirketleri satın alabilirsin.`); return null;
  };
  G.istirakAl = function (s, id) {
    if (!s.holding) return 'Önce holding kur.'; const t = G.ISTIRAK[id]; if (!t) return 'İştirak bulunamadı.';
    if (s.holding.istirak[id]) return 'Bu şirket zaten holdingine ait.';
    if (s.para < t.fiyat) return `${G.para(t.fiyat)} gerekir.`;
    G.giderEkle(s, 'yatirim', t.fiyat); s.holding.istirak[id] = { alis: s.gun }; return null;
  };
  // İştirak etkileri (tur: gumruk, depo, talep, ucakYakit, dis)
  G.holdingCarpan = (s, tur) => { let c = 1; if (!s.holding) return c; for (const id in s.holding.istirak) { const e = G.ISTIRAK[id] && G.ISTIRAK[id].etki[tur]; if (e) c *= e; } return c; };
  function holdingGunSonu(s) { if (!s.holding) return; let g = 0; for (const id in s.holding.istirak) g += (G.ISTIRAK[id] || {}).gunluk || 0; if (g) G.gelirEkle(s, 'istirak', g); }

  // ================== Yöneticiler ve otomasyon ==================
  G.yonetici = (s, rol) => (s.yonetici && s.yonetici[rol]) || null;
  G.yonYildiz = (s, rol) => { const y = G.yonetici(s, rol); return y ? y.yildiz : 0; };
  G.politika = (s, k) => { const p = (s.ayar.politika || {})[k]; return G.POLITIKA[k].sec.some(x => x[0] === p) ? p : G.POLITIKA[k].sec[0][0]; };
  // Politika ancak ilgili yönetici varsa işler
  G.politikaEtkin = (s, k) => !!G.yonetici(s, G.POLITIKA[k].yon) && G.politika(s, k) !== G.POLITIKA[k].sec[0][0];
  G.yonMaas = (rol, yildiz) => Math.round(G.YONETICI[rol].maas * (0.6 + 0.2 * yildiz) / 100) * 100;
  G.yonIseAlimBedel = y => y.maas * 10;
  G.yonTazminat = y => y.maas * 15;
  function yonAdayYenile(s) {
    s.yonAday = {};
    for (const rol in G.YONETICI) {
      s.yonAday[rol] = [];
      for (let i = 0; i < 2; i++) {
        const r = R(); const yildiz = r < 0.3 ? 1 : r < 0.6 ? 2 : r < 0.82 ? 3 : r < 0.95 ? 4 : 5;
        s.yonAday[rol].push({ id: yeniId(s, 'aday'), ad: sec(G.ISIM) + ' ' + sec(G.SOYAD), yildiz, maas: Math.round(G.yonMaas(rol, yildiz) * rnd(0.95, 1.08) / 100) * 100 });
      }
    }
    s.yonAdayGun = s.gun;
  }
  G.yonAdayYenile = yonAdayYenile;
  G.yonIseAl = function (s, rol, id) {
    const t = G.YONETICI[rol]; if (!t) return 'Böyle bir görev yok.';
    if (s.seviye < t.seviye) return `${t.ad} ${t.seviye}. seviyede işe alınabilir.`;
    if (G.yonetici(s, rol)) return `Zaten bir ${t.ad.toLowerCase()} var. Önce onu işten çıkar.`;
    const k = ((s.yonAday || {})[rol] || []).find(x => x.id === id); if (!k) return 'Aday bulunamadı.';
    const bedel = G.yonIseAlimBedel(k); if (s.para < bedel) return `İşe alım için ${G.para(bedel)} gerekir.`;
    G.giderEkle(s, 'yonetici', bedel);
    s.yonetici = s.yonetici || {}; s.yonetici[rol] = { ad: k.ad, yildiz: k.yildiz, maas: k.maas, basGun: s.gun };
    s.yonAday[rol] = s.yonAday[rol].filter(x => x.id !== id);
    return null;
  };
  G.yonKov = function (s, rol) {
    const y = G.yonetici(s, rol); if (!y) return 'Bu görevde kimse yok.';
    G.giderEkle(s, 'yonetici', G.yonTazminat(y)); delete s.yonetici[rol]; return null;
  };
  G.politikaAyarla = function (s, k, v) {
    if (!G.POLITIKA[k] || !G.POLITIKA[k].sec.some(x => x[0] === v)) return 'Geçersiz seçim.';
    s.ayar.politika = s.ayar.politika || {}; s.ayar.politika[k] = v; return null;
  };
  // Otomasyon profilleri (Patron Kartı): tüm politikaları tek dokunuşla değiştirmek için 3 kayıt yeri. Yalnızca kolaylık sağlar.
  G.PROFIL_SAYI = 3;
  G.profilKaydet = function (s, i, ad) {
    if (!G.patronAktif(s)) return 'Otomasyon profilleri Patron Kartı ile kullanılır.';
    if (!(i >= 0 && i < G.PROFIL_SAYI)) return 'Geçersiz yer.';
    s.otoProfil = s.otoProfil || [];
    const p = {}; for (const k in G.POLITIKA) p[k] = G.politika(s, k);
    s.otoProfil[i] = { ad: String(ad || `Profil ${i + 1}`).slice(0, 24), politika: p }; return null;
  };
  G.profilUygula = function (s, i) {
    if (!G.patronAktif(s)) return 'Otomasyon profilleri Patron Kartı ile kullanılır.';
    const p = (s.otoProfil || [])[i]; if (!p) return 'Bu yerde kayıtlı profil yok.';
    for (const k in p.politika) G.politikaAyarla(s, k, p.politika[k]); return null;
  };
  // Kriz kararı: politikaya göre seçenek seçer. Yıldız düştükçe yanlış seçim ihtimali artar.
  G.krizSecim = function (s, b) {
    const sc = b.secenek.map((x, i) => ({ i, m: x.maliyet || 0 }));
    const ucuz = sc.slice().sort((a, b) => a.m - b.m)[0];
    const onlem = sc.filter(x => x.m <= s.para).sort((a, b) => b.m - a.m)[0] || ucuz;
    const pol = G.politika(s, 'kriz');
    const net = s.gecmis.slice(-3).reduce((t, k) => t + k.net, 0) / Math.max(1, Math.min(3, s.gecmis.length));
    let hedef = pol === 'tasarruf' ? ucuz : pol === 'guvenli' ? onlem : (onlem.m <= Math.max(20000, net * 0.5) ? onlem : ucuz);
    const isabet = 0.5 + 0.1 * G.yonYildiz(s, 'operasyon');
    if (sc.length > 1 && R() > isabet) { const diger = sc.filter(x => x.i !== hedef.i && x.m <= s.para); if (diger.length) hedef = sec(diger); }
    return hedef.i;
  };
  function krizOto(s) {
    const b = s.bekleyenOlay; if (!b || !G.politikaEtkin(s, 'kriz')) return;
    const i = G.krizSecim(s, b); const ad = b.secenek[i].ad; const baslik = b.baslik;
    const r = G.olaySec(s, i);
    if (r && !r.hata) { s.ist.otoKarar = (s.ist.otoKarar || 0) + 1; bildir(s, 'bilgi', `🧭 ${baslik}: operasyon müdürün "${ad}" kararını verdi. ${r.sonuc}`); }
  }
  G.krizOto = krizOto;
  function yoneticiGunSonu(s) {
    const y = s.yonetici || {};
    let maas = 0; for (const r in y) maas += y[r].maas; if (maas) G.giderEkle(s, 'yonetici', maas);
    if (!s.yonAday || s.gun - (s.yonAdayGun || 0) >= 7) yonAdayYenile(s);
    // Filo müdürü: arızalı araçları servise yollar, şoförsüz araçlara şoför bulur
    if (y.filo) {
      if (s.arac.some(a => !a.sofor && !a.teslim) && s.para > 0) G.topluIseAl(s);
    }
    // Operasyon müdürü: spot yükler
    if (G.politikaEtkin(s, 'spot')) { const hep = G.politika(s, 'spot') === 'hepsi'; for (const x of (s.spot || []).slice()) if (hep || x.fiyat >= 220) G.spotKabul(s, x.id); }
    // Satış müdürü: teklifler ve ihaleler
    if (G.politikaEtkin(s, 'anlasma')) {
      const secici = G.politika(s, 'anlasma') === 'secici';
      for (const t of s.teklif.slice()) { if (secici && t.paket > 0.4 * gunlukTalep(s, t.il)) continue; G.teklifKabul(s, t.id); }
    }
    if (G.politikaEtkin(s, 'ihale')) { const o = G.politika(s, 'ihale') === 'agresif' ? 0.9 : 1; for (const x of (s.ihale || [])) if (!x.teklif) G.ihaleTeklif(s, x.id, Math.round(x.referans * o)); }
    // İK müdürü: memnuniyeti çok düşenlere %5 zam (günde en fazla 5 kişi)
    if (y.ik) { let n = 0; for (const p of s.per) { if (n >= 5) break; if (p.mem < 35) { G.zamYap(s, p.id, 0.05); n++; } } }
    // Finans müdürü: kredi erken kapama
    if (G.politikaEtkin(s, 'kredi')) for (const k of s.kredi.slice()) { const top = s.kredi.reduce((t, x) => t + x.kalan, 0); if (s.para > 3 * top) G.krediKapat(s, k.id); }
  }

  // ================== Kurumsal yatırımlar ==================
  G.yatirimKademe = (s, id) => (s.yatirim && s.yatirim[id]) || 0;
  // tur için tüm yatırımların birleşik çarpanı (anlasma: toplanan ek sayı)
  function yatirimCarpan(s, tur) {
    let c = tur === 'anlasma' ? 0 : 1;
    for (const id in G.YATIRIM) {
      const e = G.YATIRIM[id].etki[tur]; const k = G.yatirimKademe(s, id); if (e === undefined || !k) continue;
      if (tur === 'anlasma') c += e * k; else c *= Math.pow(e, k);
    }
    return c;
  }
  G.yatirimCarpan = yatirimCarpan;
  G.yatirimSonraki = function (s, id) {
    const y = G.YATIRIM[id]; const k = G.yatirimKademe(s, id);
    if (!y || k >= y.fiyat.length) return null;
    return { kademe: k + 1, fiyat: y.fiyat[k], saat: y.saat[k] };
  };
  G.yatirimBaslat = function (s, id) {
    const y = G.YATIRIM[id]; if (!y) return 'Yatırım bulunamadı.';
    if (s.seviye < y.seviye) return `${y.ad} için ${y.seviye}. seviye gerekir.`;
    if (s.insaat) return `Şu an ${G.YATIRIM[s.insaat.id].ad} inşaatı sürüyor. Aynı anda tek inşaat yapılabilir.`;
    const n = G.yatirimSonraki(s, id); if (!n) return 'Bu yatırım en üst kademede.';
    if (s.para < n.fiyat) return `Yeterli para yok (${G.para(n.fiyat)} gerekir).`;
    G.giderEkle(s, 'yatirim', n.fiyat);
    s.insaat = { id, kademe: n.kademe, bitis: G.simdi() + n.saat * 3600e3, sure: n.saat * 3600e3 };
    return null;
  };
  function insaatKontrol(s) {
    if (!s.insaat || s.insaat.bitis > G.simdi()) return false;
    const x = s.insaat; s.insaat = null;
    s.yatirim = s.yatirim || {}; s.yatirim[x.id] = Math.max(G.yatirimKademe(s, x.id), x.kademe);
    xpEkle(s, 500 * x.kademe); s.ist.yatirim = (s.ist.yatirim || 0) + 1;
    bildir(s, 'tamam', `${G.YATIRIM[x.id].ikon} ${G.YATIRIM[x.id].ad} ${x.kademe}. kademe tamamlandı ve devreye girdi.`);
    return true;
  }
  G.kampanyaFiyat = s => Math.round((G.KAMPANYA.taban + G.KAMPANYA.subeBasi * G.subeSayisi(s)) / 1e4) * 1e4;
  G.kampanyaAktif = s => (s.etki || []).find(e => e.kampanya);
  G.kampanyaBaslat = function (s) {
    if (s.seviye < G.KAMPANYA.seviye) return `Reklam kampanyası ${G.KAMPANYA.seviye}. seviyede açılır.`;
    if (G.kampanyaAktif(s)) return 'Zaten süren bir kampanya var.';
    const f = G.kampanyaFiyat(s); if (s.para < f) return `Yeterli para yok (${G.para(f)} gerekir).`;
    G.giderEkle(s, 'yatirim', f);
    s.etki.push({ tur: 'talep', carpan: G.KAMPANYA.carpan, bitis: s.gun + G.KAMPANYA.gun, ad: 'Ulusal reklam kampanyası', kampanya: true });
    return null;
  };

  // ================== Araç tahsisli anlaşmalar ==================
  // Firma belirli sayıda aracı belirli süre kiralar: günlük sabit ücret (yakıt müşteriden), maaş ve aşınma senden.
  // Tahsisli araçlar ağda çalışmaz; erken iptalde cayma bedeli ödenir.
  G.tahsisUcret = tip => Math.round(G.ARAC[tip].fiyat * 0.019 / 100) * 100;
  function tahsisUret(s) {
    s.tahsis = s.tahsis || [];
    if (s.seviye < 3 || s.tahsis.filter(x => !x.aktif).length >= 2 || R() > 0.35) return;
    const tipler = Object.keys(G.ARAC).filter(k => G.ARAC[k].seviye <= s.seviye && k !== 'ucak' && k !== 'moto');
    const tip = sec(tipler); const adet = rint(2, 5); const sure = sec([14, 21, 30, 30, 45]);
    const gunluk = Math.round(G.tahsisUcret(tip) * rnd(0.9, 1.25) / 100) * 100;
    const gerek = R() < 0.2 ? 'sogutucu' : null;
    s.tahsis.push({ id: yeniId(s, 'tahsis'), firma: sec(G.FIRMA), tip, adet, sure, gunluk, gerek, bonus: Math.round(gunluk * adet * sure * 0.1 / 1000) * 1000, cayma: gunluk * adet * 5, son: s.gun + 3, aktif: false, kalan: sure, eksikGun: 0 });
  }
  G.tahsisUret = tahsisUret;
  // Teklife uygun araçlar: tipi tutan, teslim edilmiş, tahsisli olmayan (gerekiyorsa donanımlı)
  G.tahsisUygun = (s, x) => s.arac.filter(a => a.tip === x.tip && a.yer.t !== 'a' && a.yer.t !== 'u' && !a.teslim && (!x.gerek || (a.don && a.don[x.gerek])));
  G.tahsisKabul = function (s, id, aracIdler) {
    const x = (s.tahsis || []).find(z => z.id === id); if (!x || x.aktif) return 'Teklif bulunamadı.';
    const uygun = G.tahsisUygun(s, x);
    const secili = (aracIdler && aracIdler.length ? aracIdler.map(i => uygun.find(a => a.id === i)).filter(Boolean) : uygun.slice().sort((a, b) => (a.yer.t === 'g' ? 0 : 1) - (b.yer.t === 'g' ? 0 : 1))).slice(0, x.adet);
    if (secili.length < x.adet) return `${x.adet} adet uygun ${G.ARAC[x.tip].ad.toLowerCase()} gerekiyor${x.gerek ? ' (' + G.DONANIM[x.gerek].ad.toLowerCase() + ' takılı)' : ''}; ${secili.length} tane var.`;
    secili.forEach(a => { a.yer = { t: 'a', id: x.id }; });
    x.aktif = true; x.kalan = x.sure; delete x.son;
    yonlendirmeKur(s); return null;
  };
  G.tahsisReddet = (s, id) => { s.tahsis = (s.tahsis || []).filter(z => z.id !== id || z.aktif); };
  function tahsisBitir(s, x, iptal) {
    G.tahsisliAraclar(s, x.id).forEach(a => { a.yer = { t: 'g' }; });
    s.tahsis = s.tahsis.filter(z => z !== x); yonlendirmeKur(s);
    if (iptal) { G.giderEkle(s, 'ceza', x.cayma); s.itibar = clamp(s.itibar - 3, 5, 100); }
  }
  G.tahsisIptal = function (s, id) { const x = (s.tahsis || []).find(z => z.id === id && z.aktif); if (!x) return 'Anlaşma yok.'; tahsisBitir(s, x, true); bildir(s, 'uyari', `${x.firma} anlaşması iptal edildi, ${G.para(x.cayma)} cayma bedeli ödendi.`); return null; };
  function tahsisGunSonu(s) {
    s.tahsis = (s.tahsis || []).filter(x => x.aktif || x.son >= s.gun);
    for (const x of s.tahsis.slice()) {
      if (!x.aktif) continue;
      const ar = G.tahsisliAraclar(s, x.id);
      const calisan = ar.filter(a => a.sofor && a.ariza <= 0 && (!x.gerek || (a.don && a.don[x.gerek])));
      G.gelirEkle(s, 'tahsis', x.gunluk * calisan.length);
      if (calisan.length < x.adet) { x.eksikGun++; G.giderEkle(s, 'ceza', Math.round(x.gunluk * (x.adet - calisan.length) * 0.5)); bildir(s, 'uyari', `${x.firma}: tahsisli araçlardan ${x.adet - calisan.length} tanesi bugün çalışmadı (şoförsüz ya da arızalı); ceza kesildi.`); }
      ar.forEach(a => { a.durum = Math.max(5, a.durum - 0.35); a.km += 350; });
      x.kalan--;
      if (x.kalan <= 0) {
        const basarili = x.eksikGun <= Math.max(1, x.sure * 0.1);
        if (basarili) { G.gelirEkle(s, 'tahsis', x.bonus); s.ist.anlasmaBasari = (s.ist.anlasmaBasari || 0) + 1; s.itibar = clamp(s.itibar + 2, 5, 100); }
        bildir(s, 'tamam', `${x.firma} araç kiralama anlaşması bitti${basarili ? `, ${G.para(x.bonus)} prim alındı` : ''}. Araçlar garaja döndü.`);
        tahsisBitir(s, x, false);
      }
    }
    tahsisUret(s);
  }

  // ================== İhaleler ==================
  // Büyük, çok şehirli sözleşmeler. Oyuncu paket fiyatı önerir; kazanan fiyat, prestij ve kapasiteye göre belirlenir.
  // Rakipler de katılır. Kazanılırsa her şehir için bir kurumsal anlaşma açılır (anlaşma sınırına sayılmaz).
  G.IHALE_PRESTIJ = 200;
  function ihaleUret(s) {
    s.ihale = s.ihale || [];
    if (((s.prestij && s.prestij.puan) || 0) < G.IHALE_PRESTIJ || s.ihale.length >= 2 || G.subeSayisi(s) < 3 || R() > 0.25) return;
    const f = sec(G.IHALE_FIRMA); const kt = G.KARGO_TUR[f.tur];
    // Şehirlerin en az yarısı oyuncunun açık şubelerinden seçilir (ihale ona davet edilmiş olur)
    const hedef = rint(2, 4); const benim = G.aktifSubeler(s).sort(() => R() - 0.5);
    const iller = benim.slice(0, Math.ceil(hedef / 2));
    const diger = G.ILLER.filter(i => !iller.includes(i.id)).sort((a, b) => b.pop * R() - a.pop * R());
    for (const i of diger) { if (iller.length >= hedef) break; iller.push(i.id); }
    const paket = Math.round(iller.reduce((t, il) => t + 900 * popOlcek(il), 0) * rnd(0.25, 0.45) / 10) * 10;
    const referans = Math.round(280 * kt.fiyat * rnd(0.95, 1.1));
    // Rakip teklifleri baştan belirlenir (oyuncu göremez); fiyat stratejiye göre
    const rakipler = (s.rakip || []).filter(r => !r.iflas && iller.some(il => r.sube[il])).map(r => ({ id: r.id, fiyat: Math.round(referans * r.fiyat * rnd(0.95, 1.1)), puan: r.marka / 100, kap: iller.filter(il => r.sube[il]).length / iller.length }));
    s.ihale.push({ id: yeniId(s, 'ihale'), firma: f.ad, sektor: f.sektor, tur: f.tur, iller, paket, referans, sure: sec([30, 45, 60]), sla: 0.9, son: s.gun + 3, teklif: null, rakipler, minPrestij: kt.prestij });
  }
  G.ihaleUret = ihaleUret;
  // Puan: fiyat (%55), prestij/marka (%25), şehir kapsamı (%20)
  G.ihalePuan = function (s, x, fiyat) {
    const fp = clamp(1.4 - fiyat / x.referans, 0, 1);
    const pp = ((s.prestij && s.prestij.puan) || 0) / 1000;
    const kap = x.iller.filter(il => s.sube[il] && !s.sube[il].kurulum).length / x.iller.length;
    return 0.55 * fp + 0.25 * pp + 0.2 * kap;
  };
  G.ihaleRakipPuan = (x, r) => 0.55 * clamp(1.4 - r.fiyat / x.referans, 0, 1) + 0.25 * r.puan * 0.75 + 0.2 * (r.kap != null ? r.kap : 0.8);
  // Kazanma ihtimali tahmini (rakip fiyatlarını bilmeden, beklenen değerlerle)
  G.ihaleSans = function (s, x, fiyat) {
    // Rakip teklifleri piyasa fiyatı × strateji × (0.95–1.10) aralığında düzgün dağılır; her rakip için
    // bu aralığın kaçta kaçında oyuncunun önde olduğu hesaplanır (oyuncu rakibin gerçek teklifini görmez).
    const ben = G.ihalePuan(s, x, fiyat); let p = 1;
    for (const r of x.rakipler) {
      const rf = ((s.rakip || []).find(z => z.id === r.id) || {}).fiyat || 1; let k = 0;
      for (let i = 0; i <= 20; i++) if (ben > G.ihaleRakipPuan(x, { fiyat: x.referans * rf * (0.95 + 0.15 * i / 20), puan: r.puan, kap: r.kap })) k++;
      p *= k / 21;
    }
    return clamp(p, 0.01, 0.99);
  };
  G.ihaleTeklif = function (s, id, fiyat) {
    const x = (s.ihale || []).find(z => z.id === id); if (!x) return 'İhale bulunamadı.';
    if (((s.prestij && s.prestij.puan) || 0) < x.minPrestij) return `Bu ihale için en az ${x.minPrestij} prestij gerekir.`;
    const kt = G.KARGO_TUR[x.tur];
    if (kt.gerek) { const eksik = x.iller.filter(il => s.sube[il] && !G.subedekiAraclar(s, il).some(a => a.don && a.don[kt.gerek])); if (eksik.length) return `${kt.ad} için şu şubelerde ${G.DONANIM[kt.gerek].ad.toLowerCase()}lu araç gerekiyor: ${eksik.map(il => G.IL[il].name).join(', ')}.`; }
    if (!(fiyat > 0)) return 'Geçersiz fiyat.';
    x.teklif = Math.round(fiyat); return null;
  };
  function ihaleGunSonu(s) {
    s.ihale = s.ihale || [];
    for (const x of s.ihale.slice()) {
      if (x.son > s.gun) continue;
      s.ihale = s.ihale.filter(z => z !== x);
      if (!x.teklif) continue;
      const ben = G.ihalePuan(s, x, x.teklif);
      const enIyi = x.rakipler.map(r => ({ r, p: G.ihaleRakipPuan(x, r) })).sort((a, b) => b.p - a.p)[0];
      if (!enIyi || ben > enIyi.p) {
        const benim = x.iller.filter(il => s.sube[il]); const pw = benim.reduce((t, i) => t + popOlcek(i), 0) || 1;
        for (const il of benim) {
          s.anlasma.push({ id: yeniId(s, 'teklif'), firma: x.firma, il, paket: Math.round(x.paket * popOlcek(il) / pw / 10) * 10, fiyat: x.teklif, sure: x.sure, sla: x.sla, tur: x.tur, ihale: x.id, ceza: Math.round(x.paket * x.teklif * 0.15 / benim.length / 100) * 100, bonus: Math.round(x.paket * x.teklif * x.sure * 0.05 / benim.length / 1000) * 1000, kalan: x.sure, gT: 0, gG: 0, topT: 0, topG: 0 });
        }
        s.ist.ihale = (s.ist.ihale || 0) + 1;
        bildir(s, 'tamam', `🏆 ${x.firma} ihalesini kazandın! ${x.sure} günlük sözleşme başladı.${benim.length < x.iller.length ? ' Şuben olmayan şehirler sözleşmeye dahil edilmedi.' : ''}`);
      } else {
        const r = (s.rakip || []).find(z => z.id === enIyi.r.id); if (r) { r.marka = clamp(r.marka + 1.5, 10, 95); r.kasa += x.paket * enIyi.r.fiyat * 0.01 * x.sure; }
        bildir(s, 'bilgi', `${x.firma} ihalesini ${r ? r.ad : 'bir rakip'} kazandı (paket başı ${G.para(enIyi.r.fiyat)} teklif etti).`);
      }
    }
    ihaleUret(s);
  }

  function personelGunSonu(s) {
    const ayrilan = [];
    for (const p of s.per) {
      p.kidem++;
      const r = G.ROL[p.rol]; const ort = (r.maasMin + r.maasMax) / 2;
      const ik = G.yonYildiz(s, 'ik');
      const hedef = clamp(65 + (p.maas / ort - 1) * 150 + Math.min(10, p.kidem / 10) + 2 * ik, 10, 100);
      const hiz = p.ozellik === 'sadik' ? 0.08 : 0.15;
      p.mem = clamp(p.mem + (hedef - p.mem) * hiz + rnd(-2, 2), 0, 100);
      if (p.mem < 20 && R() < (p.ozellik === 'sadik' ? 0.05 : 0.15) * (1 - 0.12 * ik)) ayrilan.push(p);
    }
    for (const p of ayrilan) {
      if (p.arac) { const a = s.arac.find(x => x.id === p.arac); if (a) a.sofor = null; }
      s.per = s.per.filter(x => x !== p);
      bildir(s, 'uyari', `${p.ad} memnun olmadığı için istifa etti.`);
    }
  }

  function anlasmaGunSonu(s) {
    for (const an of s.anlasma) {
      an.kalan--;
      if (an.gT > 20) {
        const oran = 1 - an.gG / an.gT;
        if (oran < an.sla) { G.giderEkle(s, 'ceza', an.ceza); bildir(s, 'uyari', `${an.firma}: dün zamanında teslim %${Math.round(oran * 100)} kaldı, ${G.para(an.ceza)} ceza kesildi.`); }
      }
      an.gT = 0; an.gG = 0;
      const kt = G.KARGO_TUR[an.tur];
      if (kt && kt.gerek && !G.subedekiAraclar(s, an.il).some(a => a.don && a.don[kt.gerek])) { G.giderEkle(s, 'ceza', an.ceza); bildir(s, 'uyari', `${an.firma}: ${G.IL[an.il].name} şubesinde ${G.DONANIM[kt.gerek].ad.toLowerCase()}lu araç kalmadı, ${G.para(an.ceza)} ceza kesildi.`); }
      if (an.kalan <= 0) {
        const oran = an.topT ? 1 - an.topG / an.topT : 1;
        if (oran >= an.sla) { s.ist.anlasmaBasari = (s.ist.anlasmaBasari || 0) + 1; G.gelirEkle(s, 'anlasma', an.bonus); s.itibar = clamp(s.itibar + 2, 5, 100); bildir(s, 'tamam', `${an.firma} anlaşması başarıyla bitti. Prim: ${G.para(an.bonus)}`); }
        else bildir(s, 'bilgi', `${an.firma} anlaşması bitti. Hedef tutmadığı için prim yok.`);
      }
    }
    s.anlasma = s.anlasma.filter(a => a.kalan > 0);
  }

  function teklifUret(s) {
    const iller = Object.keys(s.sube);
    const il = iller.sort((a, b) => G.IL[b].pop * R() - G.IL[a].pop * R())[0];
    const pr = (s.prestij && s.prestij.puan) || 0;
    // Prestijin bir kademe üstüne kadar türler teklif edilir (kilitli olan da görünür, hedef olsun diye)
    const turler = Object.keys(G.KARGO_TUR).filter(k => G.KARGO_TUR[k].prestij <= pr + 200);
    const tur = R() < 0.45 ? 'normal' : sec(turler);
    const kt = G.KARGO_TUR[tur];
    const paket = Math.round(gunlukTalep(s, il) * rnd(0.15, 0.5) * (1 + pr / 1000) / 10) * 10;
    const fiyat = Math.round(260 * rnd(0.85, 1.1) * kt.fiyat * (1 + 0.01 * G.yonYildiz(s, 'satis')));
    const sure = rint(7, 21);
    const sla = Math.round(rnd(0.85, 0.95) * 100) / 100;
    s.teklif.push({
      id: yeniId(s, 'teklif'), firma: sec(G.FIRMA), il, paket, fiyat, sure, sla, tur,
      ceza: Math.round(paket * fiyat * 0.3 / 100) * 100, bonus: Math.round(paket * fiyat * sure * 0.08 / 1000) * 1000, son: s.gun + 2
    });
  }
  G.teklifKabul = function (s, id) {
    const t = s.teklif.find(x => x.id === id); if (!t) return 'Teklif bulunamadı.';
    if (s.anlasma.filter(a => !a.ihale).length >= G.maxAnlasma(s)) return `Aynı anda en fazla ${G.maxAnlasma(s)} anlaşma yürütebilirsin.`;
    if (!s.sube[t.il]) return 'Bu şehirde şuben yok.';
    const kt = G.KARGO_TUR[t.tur] || G.KARGO_TUR.normal;
    if (((s.prestij && s.prestij.puan) || 0) < kt.prestij) return `${kt.ad} gönderiler için en az ${kt.prestij} prestij gerekir.`;
    if (kt.gerek && !G.subedekiAraclar(s, t.il).some(a => a.don && a.don[kt.gerek])) return `${kt.ad} için ${G.IL[t.il].name} şubesinde ${G.DONANIM[kt.gerek].ad.toLowerCase()} takılı bir araç olmalı.`;
    s.anlasma.push(Object.assign({}, t, { kalan: t.sure, gT: 0, gG: 0, topT: 0, topG: 0 }));
    s.teklif = s.teklif.filter(x => x.id !== id);
    s.ist.anlasma++;
    return null;
  };
  G.teklifReddet = (s, id) => { s.teklif = s.teklif.filter(x => x.id !== id); };

  // ---- Aday ve ikinci el ----
  function adayYenile(s) {
    s.aday = [];
    const roller = ['kurye', 'kurye', 'kurye', 'sofor', 'sofor', 'sofor'];
    if (s.seviye >= 14) roller.push('pilot');
    for (const r of roller) s.aday.push(Object.assign({ id: yeniId(s, 'aday') }, kisiUret(r)));
  }
  G.adayYenile = adayYenile;
  function ikinciElYenile(s) {
    s.ikinciEl = [];
    const tipler = G.ARAC_SIRA.filter(t => G.ARAC[t].seviye <= s.seviye && t !== 'ucak');
    const n = s.seviye >= 10 ? 10 : 6;
    for (let i = 0; i < n; i++) {
      const tip = sec(tipler); const yas = rint(120, 1500); const durum = rint(40, 90);
      const deger = G.ARAC[tip].fiyat * 0.85 * Math.pow(0.997, yas) * (0.5 + durum / 200);
      const kusur = R() < 0.15 ? sec(['motor', 'sasi', 'km']) : null; const dn = {};
      for (const k of Object.keys(G.DONANIM)) if ((!G.DONANIM[k].yerel || G.ARAC[tip].yerel) && R() < 0.15) dn[k] = true;
      s.ikinciEl.push({ id: yeniId(s, 'ilan'), tip, yas, durum, km: Math.round(yas * rnd(60, 160)), fiyat: Math.round(deger * rnd(0.72, 0.95) / 1000) * 1000, kusur, don: dn, sehir: sec(G.ILLER).name });
    }
  }
  G.ikinciElYenile = ikinciElYenile;

  // ---- Oyuncu eylemleri ----
  G.subeAc = function (s, il) {
    if (s.sube[il]) return 'Bu şehirde zaten şuben var.';
    if (G.subeSayisi(s) >= G.maxSube(s)) return `Seviye ${s.seviye}'de en fazla ${G.maxSube(s)} şube açabilirsin. Seviye atlayınca sınır artar.`;
    if (G.kurulumdakiler(s).length >= G.ruhsatSlot(s)) return `Aynı anda en fazla ${G.ruhsatSlot(s)} ruhsat başvurusu yürütülebilir. Biri bitince yenisini başlat.`;
    const m = G.subeAcmaMaliyet(s, il); if (s.para < m) return 'Kasada yeterli para yok.';
    const sure = G.ruhsatSure(s, il);
    G.giderEkle(s, 'yatirim', m); s.sube[il] = yeniSube(s, 1); s.sube[il].kurulum = G.simdi() + sure;
    yonlendirmeKur(s); xpEkle(s, 150); gorevIlerle(s, 'sube', 1); basarimKontrol(s);
    return null;
  };
  G.subeYukselt = function (s, il) {
    const b = s.sube[il]; if (!b) return 'Şube yok.'; if (b.seviye >= 5) return 'Şube en üst seviyede.';
    const m = G.subeYukseltMaliyet(s, il); if (s.para < m) return 'Kasada yeterli para yok.';
    G.giderEkle(s, 'yatirim', m); b.seviye++; xpEkle(s, 100 * b.seviye); gorevIlerle(s, 'sube', 1); basarimKontrol(s);
    return null;
  };
  G.merkezKur = function (s, il) {
    const b = s.sube[il]; if (!b) return 'Şube yok.'; if (s.seviye < 5) return 'Aktarma merkezi seviye 5\'te açılır.';
    if (b.merkez) return 'Burada zaten aktarma merkezi var.'; if (b.seviye < 3) return 'Önce şubeyi 3. seviyeye yükselt.';
    const m = G.merkezMaliyet(s, il); if (s.para < m) return 'Kasada yeterli para yok.';
    G.giderEkle(s, 'yatirim', m); b.merkez = true; xpEkle(s, 1000); basarimKontrol(s); return null;
  };
  G.reklamVer = function (s, il) {
    const b = s.sube[il]; if (!b) return 'Şube yok.';
    const m = G.reklamMaliyet(s, il); if (s.para < m) return 'Kasada yeterli para yok.';
    G.giderEkle(s, 'diger', m); b.reklamBitis = Math.max(b.reklamBitis, s.gun) + 7; return null;
  };
  G.hatKur = function (s, a, b) {
    if (s.seviye < 2) return 'Hatlar seviye 2\'de açılır.';
    if (a === b) return 'Aynı şehir seçilemez.';
    if (!s.sube[a] || !s.sube[b]) return 'Hattın iki ucunda da şube olmalı.';
    if (s.hat.some(h => (h.a === a && h.b === b) || (h.a === b && h.b === a))) return 'Bu iki şehir arasında zaten hat var.';
    const m = G.hatKurmaMaliyet(s, a, b); if (s.para < m) return 'Kasada yeterli para yok.';
    G.giderEkle(s, 'yatirim', m);
    const h = { id: yeniId(s, 'hat'), a, b, km: Math.round(G.km(a, b)), qAB: [], qBA: [], yolda: [], rota: 'dengeli' };
    s.hat.push(h); yonlendirmeKur(s); gorevIlerle(s, 'hat', 1); basarimKontrol(s); return h;
  };
  G.hatKapat = function (s, id) {
    const h = s.hat.find(x => x.id === id); if (!h) return;
    for (const a of G.hattakiAraclar(s, id)) a.yer = { t: 'g' }; // garajda boşta bekler
    // kuyruktakiler taşerona
    const kalan = qToplam(h.qAB) + qToplam(h.qBA) + h.yolda.reduce((t, x) => t + x.n, 0);
    const deger = [...h.qAB, ...h.qBA, ...h.yolda].reduce((t, x) => t + x.v, 0);
    if (kalan) G.gelirEkle(s, 'partner', deger * TASERON_PAY);
    s.hat = s.hat.filter(x => x.id !== id); yonlendirmeKur(s);
  };

  G.aracAl = function (s, tip, yer, adet, soforlu) {
    adet = adet || 1;
    const t = G.ARAC[tip]; if (!t) return 'Geçersiz araç.';
    if (t.seviye > s.seviye) return `${t.ad} seviye ${t.seviye}'de açılır.`;
    if (yer.t === 's') {
      if (!t.yerel) return `${t.ad} şehir içi dağıtımda kullanılamaz, bir hatta görevlendirilmeli.`;
      const b = s.sube[yer.il]; if (!b) return 'Şube yok.';
      const bos = G.subeAracSiniri(b) - G.subedekiAraclar(s, yer.il).length;
      if (bos <= 0) return 'Şubede boş park yeri yok. Şubeyi yükselt.';
      adet = Math.min(adet, bos);
    } else {
      if (!t.hat) return `${t.ad} hatlarda kullanılamaz.`;
      const h = s.hat.find(x => x.id === yer.id); if (!h) return 'Hat yok.';
      if (t.merkez && !(s.sube[h.a].merkez && s.sube[h.b].merkez)) return 'Kargo uçağı için hattın iki ucunda da aktarma merkezi olmalı.';
    }
    const soforMaas = soforlu ? G.ROL[t.rol].maasMin * 1.1 : 0;
    const birim = t.fiyat; const toplam = birim * adet;
    if (s.para < birim) return 'Kasada yeterli para yok.';
    if (s.para < toplam) adet = Math.floor(s.para / birim);
    for (let i = 0; i < adet; i++) {
      G.giderEkle(s, 'yatirim', birim);
      const a = aracEkle(s, tip, Object.assign({}, yer), { teslim: G.simdi() + (G.TESLIM_DK[tip] || 15) * 60e3 });
      if (soforlu) { const p = perEkle(s, kisiUret(t.rol, 0.5)); p.maas = Math.round(Math.max(p.maas, soforMaas) / 10) * 10; ata(s, p, a); }
      else { const bos = s.per.find(p => !p.arac && p.rol === t.rol); if (bos) ata(s, bos, a); }
    }
    xpEkle(s, 20 * adet); gorevIlerle(s, 'arac', adet); basarimKontrol(s);
    return { adet };
  };
  G.ikinciElAl = function (s, id, yer) {
    const ilan = s.ikinciEl.find(x => x.id === id); if (!ilan) return 'İlan kalmamış.';
    const t = G.ARAC[ilan.tip];
    if (yer.t === 's') {
      if (!t.yerel) return `${t.ad} şehir içinde kullanılamaz.`;
      const b = s.sube[yer.il]; if (!b) return 'Şube yok.'; if (G.subedekiAraclar(s, yer.il).length >= G.subeAracSiniri(b)) return 'Şubede boş park yeri yok.';
    } else if (!t.hat) return `${t.ad} hatlarda kullanılamaz.`;
    if (s.para < ilan.fiyat) return 'Kasada yeterli para yok.';
    G.giderEkle(s, 'yatirim', ilan.fiyat);
    const k = ilan.kusur === true ? 'sasi' : ilan.kusur;
    const a = aracEkle(s, ilan.tip, Object.assign({}, yer), { yas: ilan.yas + (k === 'km' ? 200 : 0), durum: k === 'sasi' ? Math.max(15, ilan.durum - 25) : ilan.durum, km: ilan.km * (k === 'km' ? 2 : 1), ikinciEl: true, zayif: k === 'motor', don: Object.assign({}, ilan.don || {}) });
    const bos = s.per.find(p => !p.arac && p.rol === t.rol); if (bos) ata(s, bos, a);
    s.ikinciEl = s.ikinciEl.filter(x => x.id !== id);
    gorevIlerle(s, 'arac', 1); basarimKontrol(s);
    return { arac: a, kusur: k || null, biliniyor: !!ilan.eksp };
  };
  G.aracSat = function (s, id) {
    const a = s.arac.find(x => x.id === id); if (!a || a.yer.t === 'a' || a.yer.t === 'u') return 0;
    const deger = Math.round(G.aracDeger(a));
    if (a.sofor) { const p = s.per.find(x => x.id === a.sofor); if (p) p.arac = null; }
    s.arac = s.arac.filter(x => x !== a); G.gelirEkle(s, 'diger', deger);
    return deger;
  };
  G.aracTasi = function (s, id, yer) {
    const a = s.arac.find(x => x.id === id); if (!a) return 'Araç yok.';
    if (a.yer.t === 'a') return 'Bu araç bir anlaşmaya tahsisli. Önce anlaşmayı bitir ya da iptal et.';
    if (a.yer.t === 'u') return 'Bu tır uluslararası seferde. Önce kapıdan geri çek.';
    const t = G.ARAC[a.tip];
    if (yer.t === 'g') { a.yer = { t: 'g' }; return null; }
    if (yer.t === 's') {
      if (!t.yerel) return `${t.ad} şehir içinde kullanılamaz.`;
      if (G.subedekiAraclar(s, yer.il).filter(x => x.id !== id).length >= G.subeAracSiniri(s.sube[yer.il])) return 'Şubede boş park yeri yok.';
    } else {
      if (!t.hat) return `${t.ad} hatlarda kullanılamaz.`;
      const h = s.hat.find(x => x.id === yer.id);
      if (t.merkez && !(s.sube[h.a].merkez && s.sube[h.b].merkez)) return 'Kargo uçağı için iki uçta da aktarma merkezi olmalı.';
    }
    a.yer = Object.assign({}, yer); return null;
  };
  G.bakimYap = function (s, id, bedava) {
    const a = s.arac.find(x => x.id === id); if (!a) return 'Araç yok.';
    const m = bedava ? 0 : G.bakimMaliyet(a, s) + (a.ariza > 0 ? Math.round(G.ARAC[a.tip].fiyat * 0.02 * yatirimCarpan(s, 'bakim')) : 0);
    if (s.para < m) return 'Kasada yeterli para yok.';
    G.giderEkle(s, 'bakim', m); a.durum = 100; a.ariza = 0; gorevIlerle(s, 'bakim', 1); return null;
  };
  G.topluBakim = function (s, esik, bedava) {
    let toplam = 0, n = 0;
    for (const a of s.arac) {
      if (a.durum >= esik && a.ariza <= 0) continue;
      const m = bedava ? 0 : G.bakimMaliyet(a, s) + (a.ariza > 0 ? Math.round(G.ARAC[a.tip].fiyat * 0.02 * yatirimCarpan(s, 'bakim')) : 0);
      if (s.para < m) break;
      G.giderEkle(s, 'bakim', m); a.durum = 100; a.ariza = 0; toplam += m; n++;
    }
    if (n) gorevIlerle(s, 'bakim', n);
    return { n, toplam };
  };
  G.yenile = function (s, id) { // eski aracı satıp aynı tipte sıfırını al
    const a = s.arac.find(x => x.id === id); if (!a) return 'Araç yok.';
    const deger = Math.round(G.aracDeger(a)); const fiyat = G.ARAC[a.tip].fiyat;
    if (s.para + deger < fiyat) return 'Kasada yeterli para yok.';
    G.gelirEkle(s, 'diger', deger); G.giderEkle(s, 'yatirim', fiyat);
    a.yas = 0; a.durum = 100; a.km = 0; a.ariza = 0; a.ikinciEl = false; return null;
  };

  G.iseAl = function (s, adayId) {
    const k = s.aday.find(x => x.id === adayId); if (!k) return 'Aday kalmamış.';
    const p = perEkle(s, Object.assign({}, k)); delete p.id; p.id = yeniId(s, 'per');
    s.aday = s.aday.filter(x => x.id !== adayId);
    const t = s.arac.find(a => !a.sofor && G.ARAC[a.tip].rol === p.rol); if (t) ata(s, p, t);
    gorevIlerle(s, 'personel', 1); basarimKontrol(s); return p;
  };
  G.topluIseAl = function (s) { // şoförsüz her araca uygun bir kişi
    let n = 0;
    for (const a of s.arac) {
      if (a.sofor) continue;
      const rol = G.ARAC[a.tip].rol;
      let p = s.per.find(x => !x.arac && x.rol === rol);
      if (!p) { p = perEkle(s, kisiUret(rol, 0.45)); n++; }
      ata(s, p, a);
    }
    if (n) gorevIlerle(s, 'personel', n);
    basarimKontrol(s);
    return n;
  };
  G.kov = function (s, id) {
    const p = s.per.find(x => x.id === id); if (!p) return;
    if (p.arac) { const a = s.arac.find(x => x.id === p.arac); if (a) a.sofor = null; }
    G.giderEkle(s, 'maas', p.maas * 7); // tazminat
    s.per = s.per.filter(x => x !== p);
  };
  G.zamYap = function (s, id, oran) {
    const list = id ? s.per.filter(x => x.id === id) : s.per;
    for (const p of list) { p.maas = Math.round(p.maas * (1 + oran) / 10) * 10; p.mem = clamp(p.mem + oran * 120, 0, 100); }
  };
  G.bostakileriAta = function (s) {
    let n = 0;
    for (const a of s.arac) {
      if (a.sofor) continue;
      const p = s.per.find(x => !x.arac && x.rol === G.ARAC[a.tip].rol);
      if (p) { ata(s, p, a); n++; }
    }
    return n;
  };
  G.ustalariYerlestir = function (s) { // en hızlıları en çok iş olan şubelere
    const yerel = s.arac.filter(a => G.ARAC[a.tip].rol === 'kurye' && a.yer.t === 's');
    const yuk = il => qToplam(s.sube[il].dagQ) / Math.max(1, G.subeKapasite(s, il));
    yerel.sort((a, b) => yuk(b.yer.il) - yuk(a.yer.il));
    const kuryeler = s.per.filter(p => p.rol === 'kurye').sort((a, b) => b.hiz - a.hiz);
    kuryeler.forEach(p => { if (p.arac) { const a = s.arac.find(x => x.id === p.arac); if (a) a.sofor = null; p.arac = null; } });
    let i = 0;
    for (const a of yerel) { if (i >= kuryeler.length) break; ata(s, kuryeler[i++], a); }
    G.bostakileriAta(s);
  };

  // Kredi
  G.krediLimit = function (s) {
    const varlik = s.arac.reduce((t, a) => t + G.aracDeger(a), 0) + Object.keys(s.sube).reduce((t, il) => t + G.subeAcmaMaliyet(s, il) * 0.5 * s.sube[il].seviye, 0);
    const borc = s.kredi.reduce((t, k) => t + k.kalan, 0);
    return Math.max(0, Math.round((varlik * 0.5 - borc) / 1000) * 1000);
  };
  G.KREDI_VADE = [{ gun: 15, faiz: 0.0018 }, { gun: 30, faiz: 0.0025 }, { gun: 60, faiz: 0.0032 }, { gun: 90, faiz: 0.0040 }];
  G.krediNotu = function (s) { // 300-1000 arası
    const k = s.kredi.length;
    let n = 450 + s.itibar * 3 + Math.min(150, (s.ist.krediKapanan || 0) * 30) + Math.min(100, s.gun) - k * 40 - (s.para < 0 ? 200 : 0);
    return Math.round(clamp(n, 300, 1000));
  };
  G.krediFaiz = (s, gun) => { const v = G.KREDI_VADE.find(x => x.gun === gun) || G.KREDI_VADE[1]; return Math.round(v.faiz * (1.3 - (G.krediNotu(s) - 300) / 700 * 0.5) * (1 - 0.03 * G.yonYildiz(s, 'finans')) * 100000) / 100000; };
  G.krediPlan = function (tutar, gun, faizGun) { // gün gün kalan borç ve ödemeler
    let kalan = tutar; const taksit = Math.ceil(tutar / gun); const satir = []; let topFaiz = 0;
    for (let d = 1; d <= gun && kalan > 0; d++) { const f = kalan * faizGun; const t = Math.min(kalan, taksit); topFaiz += f; kalan -= t; satir.push({ d, odeme: t + f, faiz: f, kalan }); }
    return { taksit, topFaiz, toplam: tutar + topFaiz, satir };
  };
  G.krediCek = function (s, tutar, gun) {
    gun = gun || 30;
    const lim = G.krediLimit(s); if (tutar > lim) return 'Banka bu tutarı vermiyor: borç ve varlık oranın yetersiz.';
    if (tutar <= 0) return 'Geçersiz tutar.';
    const faizGun = G.krediFaiz(s, gun);
    s.kredi.push({ id: yeniId(s, 'kredi'), anapara: tutar, kalan: tutar, taksit: Math.ceil(tutar / gun), faizGun, gun, basGun: s.gun, odenenFaiz: 0 });
    G.gelirEkle(s, 'diger', tutar); return null;
  };
  G.krediKapat = function (s, id, tutar) {
    const k = s.kredi.find(x => x.id === id); if (!k) return 'Kredi yok.';
    tutar = Math.min(tutar || k.kalan, k.kalan, s.para); if (tutar <= 0) return 'Kasada para yok.';
    s.para -= tutar; k.kalan -= tutar; if (k.kalan <= 1) s.ist.krediKapanan = (s.ist.krediKapanan || 0) + 1; s.kredi = s.kredi.filter(x => x.kalan > 1); return null;
  };

  // ---- Görevler ----
  function gorevUret(s) {
    const dun = s.gecmis[s.gecmis.length - 1];
    const tes = dun ? dun.teslim : 250;
    const net = dun ? dun.net : 40000;
    const saatlik = Math.max(25000, s.netSaatlik || 0);
    const havuz = [
      { tip: 'teslim', hedef: Math.max(200, Math.round(tes * 1.05 / 50) * 50), ad: n => `Bugün ${G.sayi(n)} paket teslim et` },
      { tip: 'kar', hedef: Math.max(50000, Math.round(Math.abs(net) * 1.1 / 1000) * 1000), ad: n => `Günü en az ${G.para(n)} kârla kapat` },
      { tip: 'arac', hedef: 1, ad: () => 'Filona 1 araç ekle' },
      { tip: 'personel', hedef: 1, ad: () => '1 kişiyi işe al' },
      { tip: 'bakim', hedef: 2, ad: () => '2 araca bakım yaptır' },
      { tip: 'zamaninda', hedef: 1, ad: () => 'Günü %95 zamanında teslimle bitir' },
      { tip: 'bosdepo', hedef: 1, ad: () => 'Saat 21:00\'de hiç bekleyen paket bırakma' },
      { tip: 'sube', hedef: 1, ad: () => 'Bir şube aç ya da yükselt' }
    ];
    if (s.seviye >= 2) havuz.push({ tip: 'hat', hedef: 1, ad: () => 'Yeni bir hat kur' });
    const secilen = [];
    const kopya = havuz.slice();
    while (secilen.length < 3 && kopya.length) secilen.push(kopya.splice(Math.floor(R() * kopya.length), 1)[0]);
    s.gorev = {
      gun: s.gun,
      liste: secilen.map((g, i) => ({ id: i, tip: g.tip, hedef: g.hedef, ad: g.ad(g.hedef), ilerleme: 0, gem: rint(3, 8), para: Math.round(saatlik * rnd(0.5, 1) / 1000) * 1000, alindi: false }))
    };
  }
  function gorevIlerle(s, tip, n) {
    etkinlikIlerle(s, tip, n);
    if (!s.gorev) return;
    for (const g of s.gorev.liste) if (g.tip === tip && !g.alindi) g.ilerleme = Math.min(g.hedef, g.ilerleme + n);
  }
  G.gorevIlerle = gorevIlerle;
  G.gorevAl = function (s, id) {
    const g = s.gorev && s.gorev.liste.find(x => x.id === id);
    if (!g || g.alindi || g.ilerleme < g.hedef) return null;
    g.alindi = true; G.gemEkle(s, g.gem); G.gelirEkle(s, 'diger', g.para); return g;
  };

  function basarimKontrol(s) {
    for (const b of G.BASARIM) {
      if (s.basarim[b.id]) continue;
      try { if (b.kosul(s)) { s.basarim[b.id] = 'hazir'; bildir(s, 'basarim', `Başarım: ${b.ad}`); } } catch (e) { /* yoksay */ }
    }
  }
  G.basarimKontrol = basarimKontrol;
  G.basarimAl = function (s, id) {
    if (s.basarim[id] !== 'hazir') return null;
    const b = G.BASARIM.find(x => x.id === id); s.basarim[id] = 'alindi'; G.gemEkle(s, b.gem); return b;
  };

  // ---- Olaylar ----
  const OLAYLAR = [
    {
      id: 'indirim', baslik: 'İndirim çılgınlığı', metin: s => 'Büyük alışveriş sitelerinde indirim haftası başladı. Önümüzdeki 3 gün sipariş patlaması bekleniyor!',
      secenek: [
        { ad: 'Hazırız!', etki: s => { s.etki.push({ tur: 'talep', carpan: 1.6, bitis: s.gun + 3, ad: 'İndirim haftası' }); return 'Talep 3 gün boyunca %60 artacak. Kapasiteni kontrol et.'; } }
      ]
    },
    {
      id: 'kar', baslik: 'Kar yağışı', kosul: s => s.hat.length > 0, metin: (s, v) => `${G.BOLGE[v.bolge]} bölgesinde yoğun kar yağışı var. Yollar kaygan, hatlarda araçlar yavaş ilerleyecek.`,
      veri: s => ({ bolge: G.IL[sec(Object.keys(s.sube))].region }),
      secenek: [
        { ad: 'Kış lastiği ve zincir al', maliyet: s => Math.max(30000, s.arac.length * 4000), etki: (s, v) => { s.etki.push({ tur: 'hiz', bolge: v.bolge, carpan: 0.8, bitis: s.gun + 2, ad: 'Kar (önlemli)' }); return 'Araçlar önlemli; yavaşlama sınırlı kalacak.'; } },
        { ad: 'Bir şey yapma', etki: (s, v) => { s.etki.push({ tur: 'hiz', bolge: v.bolge, carpan: 0.5, bitis: s.gun + 2, ad: 'Kar' }); return 'Bölgede hat hızları 2 gün yarıya düştü.'; } }
      ]
    },
    {
      id: 'kayip', baslik: 'Kayıp paket şikâyeti', metin: s => 'Bir müşteri paketinin kaybolduğunu söylüyor ve sosyal medyada paylaşım yaptı. Paylaşım hızla yayılıyor.',
      secenek: [
        { ad: 'Özür dile ve tazmin et', maliyet: () => 15000, etki: s => { s.itibar = Math.min(100, s.itibar + 2); return 'Müşteri memnun kaldı, paylaşımı güncelledi. İtibar +2'; } },
        { ad: 'Görmezden gel', etki: s => { s.itibar = Math.max(5, s.itibar - 4); return 'Paylaşım büyüdü. İtibar -4'; } }
      ]
    },
    {
      id: 'rakip', baslik: 'Rakip fiyat kırdı', veri: s => ({ il: sec(Object.keys(s.sube)) }), metin: (s, v) => `Rakip bir kargo firması ${G.IL[v.il].name}'da fiyatlarını %20 düşürdü.`,
      secenek: [
        { ad: 'Kampanya yap', maliyet: (s, v) => G.reklamMaliyet(s, v.il), etki: (s, v) => { s.sube[v.il].reklamBitis = Math.max(s.sube[v.il].reklamBitis, s.gun) + 7; return 'Reklam kampanyası başladı, müşteriler bizde kalıyor.'; } },
        { ad: 'Kaliteyle rekabet et', etki: (s, v) => { s.etki.push({ tur: 'talep', il: v.il, carpan: 0.8, bitis: s.gun + 5, ad: 'Rakip kampanyası' }); return `${G.IL[v.il].name}'da talep 5 gün %20 düşük olacak.`; } }
      ]
    },
    {
      id: 'gazeteci', baslik: 'Gazeteci', metin: s => 'Yerel bir gazeteci şirketin hakkında haber hazırlıyor ve röportaj istiyor.',
      secenek: [
        { ad: 'Röportaj ver', etki: s => { if (s.itibar >= 60) { s.itibar = Math.min(100, s.itibar + 4); return 'Olumlu bir haber çıktı. İtibar +4'; } s.itibar = Math.max(5, s.itibar - 2); return 'Gecikmelerle ilgili sorular zor geçti. İtibar -2'; } },
        { ad: 'Reddet', etki: () => 'Haber çıkmadı.' }
      ]
    },
    {
      id: 'kaza', baslik: 'Küçük kaza', kosul: s => s.arac.length > 2, veri: s => ({ arac: sec(s.arac).id }), metin: (s, v) => { const a = s.arac.find(x => x.id === v.arac); return `${a ? a.plaka : 'Bir aracın'} park ederken hafif hasar aldı. Kimse yaralanmadı.`; },
      secenek: [
        { ad: 'Hemen tamir ettir', maliyet: (s, v) => { const a = s.arac.find(x => x.id === v.arac); return a ? Math.round(G.ARAC[a.tip].fiyat * 0.03) : 10000; }, etki: () => 'Araç aynı gün yola çıktı.' },
        { ad: 'Sonra bakarız', etki: (s, v) => { const a = s.arac.find(x => x.id === v.arac); if (a) a.durum = Math.max(10, a.durum - 35); return 'Aracın durumu %35 düştü.'; } }
      ]
    },
    {
      id: 'yakit', baslik: 'Akaryakıta zam', metin: s => 'Akaryakıt fiyatlarına zam geldi. Yakıt giderleri bir hafta yüksek seyredecek.',
      secenek: [{ ad: 'Anlaşıldı', etki: s => { s.etki.push({ tur: 'yakit', carpan: 1.15, bitis: s.gun + 7, ad: 'Akaryakıt zammı' }); return 'Yakıt giderleri 7 gün %15 yüksek.'; } }]
    },
    {
      id: 'bayram', baslik: 'Bayram yaklaşıyor', metin: s => 'Bayram öncesi hediye gönderileri artıyor. Personel bayram ikramiyesi bekliyor.',
      secenek: [
        { ad: 'İkramiye ver', maliyet: s => s.per.reduce((t, p) => t + p.maas * 3, 0), etki: s => { s.per.forEach(p => { p.mem = Math.min(100, p.mem + 20); }); s.etki.push({ tur: 'talep', carpan: 1.35, bitis: s.gun + 3, ad: 'Bayram' }); return 'Ekip çok mutlu! Talep 3 gün %35 yüksek.'; } },
        { ad: 'Bu sefer olmaz', etki: s => { s.per.forEach(p => { p.mem = Math.max(0, p.mem - 15); }); s.etki.push({ tur: 'talep', carpan: 1.35, bitis: s.gun + 3, ad: 'Bayram' }); return 'Talep arttı ama ekip küstü (memnuniyet -15).'; } }
      ]
    },
    {
      id: 'zam', baslik: 'Zam talebi', kosul: s => s.per.length >= 4, metin: s => 'Kuryeler ve şoförler toplu olarak %10 zam istiyor.',
      secenek: [
        { ad: 'Zam yap', etki: s => { G.zamYap(s, null, 0.1); return 'Herkese %10 zam yapıldı, memnuniyet yükseldi.'; } },
        { ad: '%5 teklif et', etki: s => { G.zamYap(s, null, 0.05); s.per.forEach(p => { p.mem = Math.max(0, p.mem - 5); }); return 'Orta yol bulundu.'; } },
        { ad: 'Reddet', etki: s => { s.per.forEach(p => { p.mem = Math.max(0, p.mem - 20); }); return 'Memnuniyet ciddi düştü. İstifalar olabilir.'; } }
      ]
    },
    {
      id: 'denetim', baslik: 'Belediye denetimi', metin: s => 'Zabıta şubenin önüne park eden araçlara ceza yazmak üzere.',
      secenek: [
        { ad: 'Cezayı öde', maliyet: () => 8500, etki: () => 'Ceza ödendi.' },
        { ad: 'Araçları hemen çek', etki: s => { s.etki.push({ tur: 'kapasite', carpan: 0.9, bitis: s.gun + 1, ad: 'Park sorunu' }); return 'Araçlar uzağa park ediyor, dağıtım 1 gün %10 yavaş.'; } }
      ]
    },
    {
      id: 'unlu', baslik: 'Ünlü müşteri', metin: s => 'Tanınmış bir sosyal medya fenomeni acil bir paket göndermek istiyor ve deneyimini paylaşacak.',
      secenek: [
        { ad: 'Özel kuryeyle hemen gönder', maliyet: () => 5000, etki: s => { s.itibar = Math.min(100, s.itibar + 3); s.etki.push({ tur: 'talep', carpan: 1.1, bitis: s.gun + 4, ad: 'Fenomen etkisi' }); return 'Paylaşım çok beğenildi! İtibar +3, talep 4 gün %10 yüksek.'; } },
        { ad: 'Normal sıraya al', etki: () => 'Paket sıradan teslim edildi.' }
      ]
    },
    {
      id: 'firsat', baslik: 'Uygun araç fırsatı', kosul: s => s.seviye >= 2, metin: s => 'Kapanan bir lojistik firması kamyonetlerini acil satıyor.',
      secenek: [
        { ad: 'İlanlara bak', etki: s => { G.ikinciElYenile(s); s.ikinciEl.forEach(x => { if (G.ARAC[x.tip].seviye <= s.seviye) x.fiyat = Math.round(x.fiyat * 0.8 / 1000) * 1000; }); return 'İkinci el pazarı yenilendi, fiyatlar %20 indirimli.'; } },
        { ad: 'İlgilenmiyorum', etki: () => 'Fırsat kaçtı.' }
      ]
    },
    {
      id: 'grev', baslik: 'Liman grevi', kosul: s => s.hat.length >= 2, metin: s => 'Limanlarda grev var; ithal ürün sevkiyatı yavaşladı, gönderiler azalacak.',
      secenek: [{ ad: 'Anlaşıldı', etki: s => { s.etki.push({ tur: 'talep', carpan: 0.85, bitis: s.gun + 2, ad: 'Liman grevi' }); return 'Talep 2 gün %15 düşük.'; } }]
    },
    {
      id: 'yatirimci', baslik: 'Melek yatırımcı', kosul: s => s.gun > 10, metin: s => 'Bir yatırımcı şirketine küçük bir sermaye koymak istiyor, karşılığında aylık rapor bekliyor.',
      secenek: [
        { ad: 'Kabul et', etki: s => { const m = Math.max(500000, Math.round((s.netSaatlik || 20000) * 12 / 1000) * 1000); G.gelirEkle(s, 'diger', m); return `${G.para(m)} sermaye kasaya girdi.`; } },
        { ad: 'Kendi yolumda giderim', etki: s => { s.itibar = Math.min(100, s.itibar + 1); return 'Bağımsızlığını korudun.'; } }
      ]
    },
    {
      id: 'egitim', baslik: 'Sürüş eğitimi', kosul: s => s.per.length >= 3, metin: s => 'Bir sürücü kursu, ekibine güvenli ve hızlı sürüş eğitimi önermek istiyor.',
      secenek: [
        { ad: 'Eğitimi al', maliyet: s => s.per.length * 3000, etki: s => { s.per.forEach(p => { p.hiz = Math.min(100, p.hiz + 3); p.dikkat = Math.min(100, p.dikkat + 3); }); return 'Tüm ekibin hız ve dikkat değerleri +3.'; } },
        { ad: 'Gerek yok', etki: () => 'Eğitim alınmadı.' }
      ]
    },
    {
      id: 'deprem', baslik: 'Yardım kampanyası', kosul: s => s.gun > 5, metin: s => 'Bir dernek, afet bölgesine yardım kolilerini ücretsiz taşıyacak gönüllü kargo firması arıyor.',
      secenek: [
        { ad: 'Ücretsiz taşı', maliyet: s => Math.round(Math.max(20000, (s.netSaatlik || 10000) * 4) / 1000) * 1000, etki: s => { s.itibar = Math.min(100, s.itibar + 6); return 'Herkes bu desteği konuşuyor. İtibar +6'; } },
        { ad: 'Şu an imkânımız yok', etki: () => 'Kampanyaya katılmadın.' }
      ]
    },
    {
      id: 'hirsiz', baslik: 'Depoda hırsızlık girişimi', metin: s => 'Gece bir şubenin deposuna girilmeye çalışıldı. Bir şey alınmadı ama güvenlik zayıf.',
      secenek: [
        { ad: 'Kamera ve alarm taktır', maliyet: s => 25000 + G.subeSayisi(s) * 5000, etki: s => { s.itibar = Math.min(100, s.itibar + 1); return 'Tüm şubelere güvenlik sistemi kuruldu.'; } },
        { ad: 'Risk alırım', etki: s => { if (R() < 0.4) { const m = 40000; G.giderEkle(s, 'diger', m); return `Bir hafta sonra depodan ${G.para(m)} değerinde koli çalındı.`; } return 'Şimdilik bir şey olmadı.'; } }
      ]
    },
    {
      id: 'mac', baslik: 'Derbi günü', veri: s => ({ il: sec(Object.keys(s.sube)) }), metin: (s, v) => `${G.IL[v.il].name}'da büyük maç var, şehir trafiği kilit olacak.`,
      secenek: [
        { ad: 'Motokuryelere öncelik ver', etki: (s, v) => { s.etki.push({ tur: 'kapasite', il: v.il, carpan: 0.85, bitis: s.gun + 1, ad: 'Derbi trafiği' }); return 'Dağıtım bugün biraz yavaş ama aksamadı.'; } },
        { ad: 'Dağıtımı yarına ertele', etki: (s, v) => { s.etki.push({ tur: 'kapasite', il: v.il, carpan: 0.5, bitis: s.gun + 1, ad: 'Derbi trafiği' }); return 'Bugün dağıtım yarıya indi.'; } }
      ]
    },
    {
      id: 'eticaret', baslik: 'Yeni e-ticaret ortağı', kosul: s => s.seviye >= 3, metin: s => 'Büyüyen bir e-ticaret sitesi seninle çalışmak istiyor. Anlaşmalar sekmesine bir teklif düştü.',
      secenek: [{ ad: 'Teklife bak', etki: s => { teklifUret(s); return 'Yeni kurumsal teklif Ağ › Anlaşmalar bölümünde.'; } }]
    },
    {
      id: 'vergi', baslik: 'Vergi incelemesi', kosul: s => s.gun > 15, metin: s => 'Maliye rutin vergi incelemesi başlattı. Bir mali müşavir tutarsan süreç kolaylaşır.',
      secenek: [
        { ad: 'Mali müşavir tut', maliyet: () => 20000, etki: () => 'İnceleme sorunsuz kapandı.' },
        { ad: 'Kendim hallederim', etki: s => { if (R() < 0.5) { const m = Math.round(Math.max(30000, (s.netSaatlik || 10000) * 6) / 1000) * 1000; G.giderEkle(s, 'ceza', m); return `Evraklarda eksik çıktı, ${G.para(m)} ceza.`; } return 'İnceleme sorunsuz kapandı.'; } }
      ]
    },
    {
      id: 'elektrik', baslik: 'Elektrik kesintisi', veri: s => ({ il: sec(Object.keys(s.sube)) }), metin: (s, v) => `${G.IL[v.il].name} şubesinde elektrik kesildi, ayrıştırma bandı durdu.`,
      secenek: [
        { ad: 'Jeneratör kirala', maliyet: () => 12000, etki: () => 'Jeneratörle çalışma sürdü.' },
        { ad: 'Elle ayrıştırın', etki: (s, v) => { s.etki.push({ tur: 'kapasite', il: v.il, carpan: 0.7, bitis: s.gun + 1, ad: 'Elektrik kesintisi' }); return 'Bugün dağıtım %30 yavaş.'; } }
      ]
    }
  ];
  G.OLAYLAR = OLAYLAR;
  function olayUret(s) {
    const uygun = OLAYLAR.filter(o => (!o.kosul || o.kosul(s)) && (s.olayGecmis[o.id] || -99) < s.gun - 6);
    if (!uygun.length) return;
    const o = sec(uygun);
    const v = o.veri ? o.veri(s) : {};
    s.olayGecmis[o.id] = s.gun;
    s.bekleyenOlay = { id: o.id, v, baslik: o.baslik, metin: o.metin(s, v), secenek: o.secenek.map(x => ({ ad: x.ad, maliyet: x.maliyet ? Math.round(x.maliyet(s, v)) : 0 })) };
  }
  G.olayUret = olayUret;
  G.olaySec = function (s, i) {
    const b = s.bekleyenOlay; if (!b) return null;
    const o = OLAYLAR.find(x => x.id === b.id); const sc = o.secenek[i];
    const m = b.secenek[i].maliyet;
    if (m && s.para < m) return { hata: 'Kasada yeterli para yok.' };
    if (m) G.giderEkle(s, 'diger', m);
    s.bekleyenOlay = null;
    return { sonuc: sc.etki(s, b.v) };
  };

  // ---- Özet bilgiler ----
  G.bekleyenToplam = s => Object.values(s.sube).reduce((t, b) => t + qToplam(b.dagQ), 0);
  G.subeBekleyen = (s, il) => qToplam(s.sube[il].dagQ);
  G.hatBekleyen = h => ({ ab: qToplam(h.qAB), ba: qToplam(h.qBA), yolda: h.yolda.reduce((t, x) => t + x.n, 0) });
  G.servet = s => s.para + s.arac.reduce((t, a) => t + G.aracDeger(a), 0) + Object.keys(s.sube).reduce((t, il) => t + G.subeAcmaMaliyet(s, il) * 0.5 * s.sube[il].seviye, 0) - s.kredi.reduce((t, k) => t + k.kalan, 0);
  G.taseronPayi = function (s) { // şehirler arası paketlerin ne kadarı taşeronda
    let top = 0, p = 0;
    for (const il in s.sube) { const d = gunlukTalep(s, il); top += d; p += d * (s._dag && s._dag[il] ? s._dag[il].pW : 1); }
    return top ? p / top : 1;
  };

  // ---- Biçimlendirme ----
  const nf = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 });
  G.sayi = x => nf.format(Math.round(x));
  G.para = function (x) {
    const n = Math.abs(x), isaret = x < 0 ? '-' : '';
    if (n >= 1e9) return isaret + (n / 1e9).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' Mr ₺';
    if (n >= 1e7) return isaret + (n / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' Mn ₺';
    return isaret + nf.format(Math.round(n)) + ' ₺';
  };
  G.paraTam = x => nf.format(Math.round(x)) + ' ₺';

  // ================== Kayıt doğrulama ve sürüm göçü ==================
  G.KAYIT_SURUMU = 11;
  // Yüklenen veya yazılacak kaydın temel alanları sağlam mı? Bozuksa sebebini döndürür.
  G.kayitHatasi = function (s) {
    if (!s || typeof s !== 'object') return 'nesne değil';
    if (!s.sube || typeof s.sube !== 'object' || !Object.keys(s.sube).length) return 'şube yok';
    if (!s.merkezIl || !s.sube[s.merkezIl]) return 'merkez yok';
    if (!Array.isArray(s.arac) || !Array.isArray(s.per) || !Array.isArray(s.hat)) return 'liste eksik';
    if (!(typeof s.para === 'number' && Number.isFinite(s.para))) return 'para bozuk';
    if (!(typeof s.gem === 'number' && Number.isFinite(s.gem) && s.gem >= 0)) return 'elmas bozuk';
    if (!(Number.isFinite(s.xp) && Number.isInteger(s.seviye) && s.seviye >= 1)) return 'seviye bozuk';
    if (!(Number.isInteger(s.gun) && s.gun >= 1)) return 'gün bozuk';
    if (s.arac.some(a => !a || !a.yer || !G.ARAC[a.tip])) return 'araç bozuk';
    return null;
  };
  // İşlem kayıtlarını sınırla: en yeni N tanesi kalır.
  function sinirla(o, n) {
    const k = Object.keys(o); if (k.length <= n) return o;
    const z = x => (o[x] && typeof o[x] === 'object' ? o[x].z : o[x]) || 0;
    k.sort((a, b) => z(b) - z(a)).slice(n).forEach(x => { delete o[x]; });
    return o;
  }
  G.islemSinirla = s => { sinirla(s.market.islenen, 300); sinirla(s.market.iade, 300); };

  // Sürümden sürüme sıralı göç adımları. Her adım bir önceki sürümün kaydını bir sonrakine taşır.
  const GOC = {
    2: function (s) {
      const m = s.market || {};
      // İlk alım bonusu artık paket başına değil hesap başına tek seferlik.
      m.ilkBonus = !!(m.ilkAlim && Object.keys(m.ilkAlim).length);
      delete m.ilkAlim;
      const isl = {}; Object.keys(m.islenen || {}).forEach(id => { isl[id] = { z: 0 }; }); m.islenen = isl;
      m.iade = m.iade || {};
      s.market = m;
      s.logo = s.logo || { secili: 'kutu', sahip: { kutu: true } };
      if (m.baslangic) s.logo.sahip.kurucu = true;
      s.tema = s.tema || { secili: 'gece', sahip: { gece: true } };
      s.zaman = { enIleri: Math.max(Date.now(), s.sonAktif || 0), geriSayi: 0 };
    },
    3: function (s) {
      // Kasko şirket genelinden araç başına geçti; eski ayar açıksa tüm araçlar kaskolu
      const acik = !!(s.ayar && s.ayar.kasko);
      (s.arac || []).forEach(a => { a.kasko = acik; a.don = a.don || {}; });
      s.ayar = Object.assign({}, s.ayar, { kaskoPaket: 'standart', yukSigorta: 'yok', rotaKar: true });
      (s.hat || []).forEach(h => { h.rota = h.rota || 'dengeli'; });
      (s.ikinciEl || []).forEach(x => { if (x.kusur === true) x.kusur = 'sasi'; else if (!x.kusur) x.kusur = null; x.don = x.don || {}; });
    },
    4: function (s) {
      // Depo kapasitesi: mevcut şubeler, şube seviyesine uygun depo seviyesiyle başlar (oyuncu cezalandırılmaz)
      Object.keys(s.sube || {}).forEach(il => { const b = s.sube[il]; b.depo = b.depo || Math.min(5, b.seviye || 1); });
      s.spot = s.spot || [];
    },
    5: function (s) { if (!s.rakip) rakipKur(s); },
    6: function (s) { s.prestij = s.prestij || { puan: 0 }; s.prestij.puan = G.prestijHedef(s); (s.anlasma || []).forEach(a => { a.tur = a.tur || 'normal'; }); (s.teklif || []).forEach(a => { a.tur = a.tur || 'normal'; }); },
    7: function (s) { s.tahsis = s.tahsis || []; s.ihale = s.ihale || []; },
    8: function (s) { s.yatirim = s.yatirim || {}; s.insaat = s.insaat || null; },
    9: function (s) { s.yonetici = s.yonetici || {}; s.otoProfil = s.otoProfil || []; s.ayar.politika = s.ayar.politika || {}; },
    10: function (s) { s.bina = s.bina || { secili: 'standart', sahip: { standart: true } }; s.etkinlik = s.etkinlik || null; s.sezon = s.sezon || null; },
    11: function (s) { s.dis = s.dis || {}; s.kur = s.kur || 1; s.holding = s.holding || null; }
  };

  // Kayıt sürümü yükseltme / eksik alan tamamlama
  G.kayitDuzelt = function (s) {
    const v = Number.isInteger(s.v) ? s.v : 1;
    for (let i = v + 1; i <= G.KAYIT_SURUMU; i++) if (GOC[i]) GOC[i](s);
    if (v < G.KAYIT_SURUMU) s.v = G.KAYIT_SURUMU;
    s.ayar = Object.assign({ taseron: true, fiyat: 'normal', otoBakim: false, ses: true, titresim: true, bildirim: false, kasko: false, kaskoPaket: 'standart', yukSigorta: 'yok', rotaKar: true }, s.ayar || {});
    s.market = Object.assign({ reklamsiz: false, baslangic: false, patronBitis: 0, ilkBonus: false, islenen: {}, iade: {} }, s.market || {});
    s.odul = Object.assign({ girisTarih: '', girisSira: 0, girisSeri: 0, girisToplam: 0, kalkan: 0, carkTarih: '', carkReklamTarih: '' }, s.odul || {});
    for (const k of ['girisSira', 'girisSeri', 'girisToplam']) if (!(s.odul[k] >= 0)) s.odul[k] = 0; s.odul.kalkan = Math.max(0, Math.min(1, Math.floor(+s.odul.kalkan || 0)));
    s.reklam = Object.assign({ tarih: '', sayi: 0, sonGecis: 0 }, s.reklam || {});
    s.kaplama = s.kaplama || { secili: 'standart', sahip: { standart: true } };
    s.logo = s.logo || { secili: 'kutu', sahip: { kutu: true } };
    s.tema = s.tema || { secili: 'gece', sahip: { gece: true } };
    if (!G.LOGO[s.logo.secili]) s.logo.secili = 'kutu';
    if (!G.TEMA[s.tema.secili]) s.tema.secili = 'gece';
    s.bina = (s.bina && s.bina.sahip) ? s.bina : { secili: 'standart', sahip: { standart: true } }; s.bina.sahip.standart = true; if (!G.BINA[s.bina.secili]) s.bina.secili = 'standart';
    if (s.kaplama && !G.KAPLAMA[s.kaplama.secili]) s.kaplama.secili = 'standart';
    if (s.etkinlik && (typeof s.etkinlik !== 'object' || !Number.isFinite(s.etkinlik.hafta) || !(s.etkinlik.puan >= 0))) s.etkinlik = null;
    s.dis = (s.dis && typeof s.dis === 'object') ? s.dis : {}; for (const k in s.dis) if (!G.KAPI[k] || !s.dis[k] || typeof s.dis[k] !== 'object') delete s.dis[k];
    if (!(s.kur >= 0.8 && s.kur <= 1.3)) s.kur = 1;
    if (s.holding && (typeof s.holding !== 'object' || typeof s.holding.istirak !== 'object')) s.holding = null;
    if (s.holding) for (const k in s.holding.istirak) if (!G.ISTIRAK[k]) delete s.holding.istirak[k];
    if (s.sezon && (typeof s.sezon !== 'object' || !Number.isFinite(s.sezon.no) || !(s.sezon.puan >= 0))) s.sezon = null; if (s.sezon) s.sezon.alinan = s.sezon.alinan || {};
    if (s.etkinlik) { s.etkinlik.alinan = s.etkinlik.alinan || {}; s.etkinlik.gunPuan = Math.max(0, +s.etkinlik.gunPuan || 0); s.etkinlik.gorevSay = Math.max(0, +s.etkinlik.gorevSay || 0); if (!G.ETKINLIK.some(x => x.id === s.etkinlik.id)) s.etkinlik = null; }
    s.zaman = Object.assign({ enIleri: Date.now(), geriSayi: 0 }, s.zaman || {});
    if (!Number.isFinite(s.zaman.enIleri)) s.zaman.enIleri = Date.now();
    s.gem = Math.max(0, Math.floor(s.gem));
    s.boost = s.boost || { bitis: 0 };
    s.prestij = s.prestij || { puan: 0 }; s.tahsis = s.tahsis || []; s.ihale = s.ihale || [];
    // Yatırım kademeleri: tam sayı ve tavan içinde; bozuk inşaat kaydı silinir
    s.yatirim = (s.yatirim && typeof s.yatirim === 'object') ? s.yatirim : {};
    for (const k in s.yatirim) { if (!G.YATIRIM[k]) delete s.yatirim[k]; else s.yatirim[k] = clamp(Math.floor(+s.yatirim[k] || 0), 0, G.YATIRIM[k].fiyat.length); }
    if (s.insaat && (!G.YATIRIM[s.insaat.id] || !Number.isFinite(s.insaat.bitis) || !(s.insaat.kademe >= 1) || s.insaat.kademe > G.YATIRIM[s.insaat.id].fiyat.length)) s.insaat = null;
    if (s.insaat === undefined) s.insaat = null;
    // Yöneticiler: bilinen görev, 1–5 yıldız, geçerli maaş
    s.yonetici = (s.yonetici && typeof s.yonetici === 'object') ? s.yonetici : {};
    for (const r in s.yonetici) { const y = s.yonetici[r]; if (!G.YONETICI[r] || !y || !(y.yildiz >= 1 && y.yildiz <= 5) || !(y.maas > 0) || !Number.isFinite(y.maas)) delete s.yonetici[r]; else y.yildiz = Math.round(y.yildiz); }
    if (s.yonAday && typeof s.yonAday !== 'object') s.yonAday = null;
    s.otoProfil = Array.isArray(s.otoProfil) ? s.otoProfil.slice(0, G.PROFIL_SAYI).map(p => p && p.politika ? p : null) : [];
    s.ayar.politika = (s.ayar.politika && typeof s.ayar.politika === 'object') ? s.ayar.politika : {};
    for (const k in s.ayar.politika) if (!G.POLITIKA[k] || !G.POLITIKA[k].sec.some(x => x[0] === s.ayar.politika[k])) delete s.ayar.politika[k];
    s.spot = s.spot || []; Object.keys(s.sube).forEach(il => { s.sube[il].depo = s.sube[il].depo || 1; }); if (s.gunluk && s.gunluk.gelir) s.gunluk.gelir.spot = s.gunluk.gelir.spot || 0;
    s.bildirim = s.bildirim || []; s.etki = s.etki || []; s.kredi = s.kredi || []; s.yolLog = s.yolLog || [];
    s.hat.forEach(h => { h.yolda = h.yolda || []; h.qAB = h.qAB || []; h.qBA = h.qBA || []; });
    s.arac.forEach(a => { if ((a.yer.t === 's' && (!G.ARAC[a.tip].yerel || !s.sube[a.yer.il])) || (a.yer.t === 'h' && !s.hat.some(h => h.id === a.yer.id)) || (a.yer.t === 'a' && !(s.tahsis || []).some(x => x.id === a.yer.id && x.aktif)) || (a.yer.t === 'u' && !(s.dis && s.dis[a.yer.id]))) a.yer = { t: 'g' }; });
    if (!s.gunluk) gunlukSifirla(s);
    G.islemSinirla(s);
    yonlendirmeKur(s);
    return s;
  };
})(window);
