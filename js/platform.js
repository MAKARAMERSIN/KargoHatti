/* Kargo Hattı - telefon özellikleri: kayıt, reklam, satın alma, titreşim, ses, bildirim */
(function (G) {
  'use strict';
  const CAP = G.Capacitor;
  const NATIVE = !!(CAP && CAP.isNativePlatform && CAP.isNativePlatform());
  const PLAT = CAP && CAP.getPlatform ? CAP.getPlatform() : 'web';
  const TEST = /[?&]test=1/.test(location.search);
  G.NATIVE = NATIVE; G.PLAT = PLAT; G.TEST_MODU = TEST;

  // Capacitor eklentilerine doğrudan köprü
  const _pl = {};
  const P = n => {
    if (!NATIVE || !CAP.nativePromise) return null;
    return _pl[n] || (_pl[n] = new Proxy({}, {
      get: (_, m) => m === 'then' ? undefined : m === 'addListener' ? (ev, cb) => CAP.addListener(n, ev, cb) : (o) => CAP.nativePromise(n, String(m), o || {})
    }));
  };
  G.P = P;
  // Android geri tuşu: önce açık pencereyi/sayfayı kapatır, haritadaysa uygulamayı arka plana alır
  if (NATIVE && PLAT === 'android') {
    try { P('App').addListener('backButton', () => { if (!(G.UI_geri && G.UI_geri())) P('App').minimizeApp(); }); } catch (e) { /* eklenti yoksa yoksay */ }
  }

  // ---------------- Kayıt ----------------
  // Ana kayıt + son sağlam kaydın yedeği. Yazmadan önce doğrulanır; bozuk durum asla yazılmaz.
  // Okurken: ana kayıt → yedek. İkisi de bozuksa ham metin ayrı bir anahtara saklanır, üzerine yazılmaz.
  const ANAHTAR = 'kargohatti_kayit_v1', YEDEK = 'kargohatti_yedek_v1', BOZUK = 'kargohatti_bozuk';
  const YEDEK_ARALIK = 60e3;
  const yuvarla = (k, v) => (k && k[0] === '_') ? undefined : (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 100) / 100 : v);
  async function oku(anahtar) {
    const sonuc = [];
    try { const pr = P('Preferences'); if (pr) { const r = await pr.get({ key: anahtar }); if (r && r.value) sonuc.push(r.value); } } catch (e) { /* yoksay */ }
    try { const m = localStorage.getItem(anahtar); if (m) sonuc.push(m); } catch (e) { /* yoksay */ }
    return sonuc;
  }
  async function yaz(anahtar, metin) {
    let tamam = false;
    try { localStorage.setItem(anahtar, metin); tamam = true; } catch (e) { /* kota */ }
    try { const pr = P('Preferences'); if (pr) { await pr.set({ key: anahtar, value: metin }); tamam = true; } } catch (e) { /* yoksay */ }
    return tamam;
  }
  function cozumle(metin) {
    let s; try { s = JSON.parse(metin); } catch (e) { return null; }
    return G.kayitHatasi(s) ? null : s;
  }
  let sonIyiMetin = null, sonYedekZaman = 0, yaziyor = Promise.resolve();
  G.Depo = {
    durum: 'yok', // 'ana' | 'yedek' | 'yok' | 'bozuk'
    async yukle() {
      for (const [anahtar, ad] of [[ANAHTAR, 'ana'], [YEDEK, 'yedek']]) {
        for (const metin of await oku(anahtar)) {
          const s = cozumle(metin);
          if (s) { G.Depo.durum = ad; sonIyiMetin = metin; return s; }
        }
      }
      const ham = (await oku(ANAHTAR))[0] || (await oku(YEDEK))[0];
      if (ham) { await yaz(BOZUK + '_' + Date.now(), ham); G.Depo.durum = 'bozuk'; } else G.Depo.durum = 'yok';
      return null;
    },
    // Kaydı yazar. Doğrulamadan geçmeyen durum yazılmaz; true/false döner. Yazmalar sıraya alınır.
    kaydet(s) {
      const is = yaziyor.then(async () => {
        const hata = G.kayitHatasi(s);
        if (hata) { console.warn('Kayıt reddedildi:', hata); G.Depo.sonHata = hata; return false; }
        const metin = JSON.stringify(s, yuvarla);
        if (sonIyiMetin && Date.now() - sonYedekZaman > YEDEK_ARALIK) { await yaz(YEDEK, sonIyiMetin); sonYedekZaman = Date.now(); }
        const tamam = await yaz(ANAHTAR, metin);
        if (tamam) { sonIyiMetin = metin; if (!sonYedekZaman) { await yaz(YEDEK, metin); sonYedekZaman = Date.now(); } }
        return tamam;
      });
      yaziyor = is.catch(() => false);
      return is;
    },
    async sil() {
      for (const k of [ANAHTAR, YEDEK]) {
        try { localStorage.removeItem(k); } catch (e) { /* yoksay */ }
        try { const pr = P('Preferences'); if (pr) await pr.remove({ key: k }); } catch (e) { /* yoksay */ }
      }
      sonIyiMetin = null; sonYedekZaman = 0;
    },
    disaAktar: s => btoa(unescape(encodeURIComponent(JSON.stringify(s, yuvarla))))
  };

  // ---------------- Titreşim ve ses ----------------
  G.Titresim = function (tur) {
    if (G.S && G.S.ayar && !G.S.ayar.titresim) return;
    const h = P('Haptics');
    try {
      if (h) { if (tur === 'basari') h.notification({ type: 'SUCCESS' }); else if (tur === 'uyari') h.notification({ type: 'WARNING' }); else h.impact({ style: tur === 'agir' ? 'HEAVY' : 'LIGHT' }); }
      else if (navigator.vibrate) navigator.vibrate(tur === 'basari' ? [10, 40, 10] : 8);
    } catch (e) { /* yoksay */ }
  };
  let ac = null;
  G.Ses = function (tur) {
    if (G.S && G.S.ayar && !G.S.ayar.ses) return;
    try {
      ac = ac || new (G.AudioContext || G.webkitAudioContext)();
      const notalar = { tik: [[880, 0.04]], para: [[988, 0.07], [1319, 0.12]], seviye: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.25]], hata: [[220, 0.15]], cark: [[660, 0.03]] }[tur] || [[660, 0.05]];
      let t = ac.currentTime;
      for (const [f, d] of notalar) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + 0.02); t += d * 0.9;
      }
    } catch (e) { /* yoksay */ }
  };

  // ---------------- Reklamlar (AdMob) ----------------
  // Gerçek kimlikler AdMob hesabı açılınca reklam-ayar.js içinde doldurulur. Boşken Google'ın test kimlikleri kullanılır.
  const AYAR = G.REKLAM_AYAR || {};
  const TEST_KIM = { odullu: 'ca-app-pub-3940256099942544/1712485313', gecis: 'ca-app-pub-3940256099942544/4411468910' };
  const kimlik = tur => (AYAR[tur] && !TEST ? AYAR[tur] : TEST_KIM[tur]);
  const testMi = () => !(AYAR.odullu && AYAR.gecis) || TEST;
  let reklamHazir = false, odulluYuklu = false, gecisYuklu = false, izinler = { kisisel: false };
  G.Reklam = {
    async baslat() {
      const am = P('AdMob');
      if (!am) { reklamHazir = !NATIVE; return; }
      try {
        // 1) Avrupa için izin (UMP)
        let ci = await am.requestConsentInfo({});
        if (ci && ci.isConsentFormAvailable && ci.status === 'REQUIRED') ci = await am.showConsentForm();
        G.Reklam.gizlilikSecenegi = ci && ci.privacyOptionsRequirementStatus === 'REQUIRED';
        // 2) iOS izleme izni (ATT)
        if (PLAT === 'ios') {
          const st = await am.trackingAuthorizationStatus();
          if (st && st.status === 'notDetermined') await am.requestTrackingAuthorization();
          const st2 = await am.trackingAuthorizationStatus();
          izinler.kisisel = st2 && st2.status === 'authorized';
        }
        await am.initialize({ initializeForTesting: testMi() });
        reklamHazir = true;
        am.addListener('onRewardedVideoAdFailedToLoad', () => { odulluYuklu = false; });
        am.addListener('onInterstitialAdFailedToLoad', () => { gecisYuklu = false; });
        G.Reklam.onYukle();
      } catch (e) { console.warn('Reklam başlatılamadı', e); reklamHazir = false; }
    },
    async onYukle() {
      const am = P('AdMob'); if (!am || !reklamHazir) return;
      const ortak = { isTesting: testMi(), npa: !izinler.kisisel };
      if (!odulluYuklu) { try { await am.prepareRewardVideoAd(Object.assign({ adId: kimlik('odullu') }, ortak)); odulluYuklu = true; } catch (e) { odulluYuklu = false; } }
      if (!gecisYuklu && !G.Reklam.reklamsiz()) { try { await am.prepareInterstitial(Object.assign({ adId: kimlik('gecis') }, ortak)); gecisYuklu = true; } catch (e) { gecisYuklu = false; } }
    },
    reklamsiz: () => !!(G.S && (G.S.market.reklamsiz || G.patronAktif(G.S))),
    // Ödüllü reklam: kullanıcı izleyip ödülü hak ederse true döner
    async odullu() {
      if (!NATIVE) {
        if (!TEST) return { hata: 'Reklamlar yalnızca uygulamada izlenebilir.' };
        await G.UI_testReklam('Ödüllü test reklamı'); return { tamam: true };
      }
      const am = P('AdMob');
      if (!am || !reklamHazir) return { hata: 'Reklam şu an hazır değil. Biraz sonra tekrar dene.' };
      if (!odulluYuklu) { await G.Reklam.onYukle(); if (!odulluYuklu) return { hata: 'Şu an gösterilecek reklam yok. Biraz sonra tekrar dene.' }; }
      return new Promise(cozum => {
        let odul = false, bitti = false;
        const son = () => { if (bitti) return; bitti = true; odulluYuklu = false; setTimeout(() => G.Reklam.onYukle(), 500); cozum(odul ? { tamam: true } : { hata: 'Ödül için reklamı sonuna kadar izlemelisin.' }); };
        am.addListener('onRewardedVideoAdReward', () => { odul = true; });
        am.addListener('onRewardedVideoAdDismissed', () => setTimeout(son, 300));
        am.addListener('onRewardedVideoAdFailedToShow', () => son());
        am.showRewardVideoAd().then(r => { if (r) odul = true; }).catch(() => son());
      });
    },
    async gecis() {
      if (G.Reklam.reklamsiz()) return false;
      if (!NATIVE) { if (TEST) await G.UI_testReklam('Geçiş test reklamı'); return TEST; }
      const am = P('AdMob'); if (!am || !reklamHazir || !gecisYuklu) { G.Reklam.onYukle(); return false; }
      try { await am.showInterstitial(); gecisYuklu = false; setTimeout(() => G.Reklam.onYukle(), 1000); return true; } catch (e) { gecisYuklu = false; return false; }
    },
    async gizlilikFormu() {
      const am = P('AdMob'); if (!am) return 'Bu ayar yalnızca uygulamada kullanılabilir.';
      try { await am.showPrivacyOptionsForm(); return null; } catch (e) { return 'Gizlilik seçenekleri şu an açılamadı.'; }
    }
  };

  // ---------------- Satın almalar (StoreKit 2) ----------------
  // Kurallar:
  //  1) Eklenti işlemleri kendiliğinden kapatmaz (capacitor.config: autoFinishTransactions=false).
  //  2) Hak verilir → kayıt diske yazılır → ancak ondan sonra işlem kapatılır (finishTransaction).
  //     Arada uygulama kapanırsa işlem açık kalır, sonraki açılışta yeniden işlenir; işlem kimliği
  //     kaydedildiği için ikinci kez elmas verilmez.
  //  3) Doğrulanamayan (unverified) işlemlere hak verilmez ve kapatılmaz.
  //  4) İade (revocationDate) gelirse hak geri alınır; elmas bakiyesi sıfırın altına inmez.
  //  5) Geri yükleme tüketilebilir ürünleri (elmas) yeniden vermez; yalnızca kalıcı ürün ve aktif abonelik.
  const urunler = {}; // id -> {fiyat, baslik}
  const tx = t => String(t.transactionId || t.purchaseToken || t.orderId || '');
  function urunAnahtari(id) { return Object.keys(G.URUN).find(k => G.URUN[k].id === id); }
  const bildir = (sessiz, tur, m) => { if (!sessiz && G.UI_bildir) G.UI_bildir(tur, m); };

  // Bu cihazdaki StoreKit geçmişinde (uygulama silinip kurulsa da durur) başka bir elmas alımı var mı?
  // iOS 18+ ve Info.plist SKIncludeConsumableInAppPurchaseHistory=true ile tüketilebilir geçmiş de gelir.
  async function oncekiElmasAlimiVar(haricId) {
    const np = P('NativePurchases'); if (!np) return null;
    try {
      const r = await np.getPurchases({});
      return (r.purchases || []).some(p => { const k = urunAnahtari(p.productIdentifier); return k && G.URUN[k].tip === 'tuketim' && tx(p) !== haricId; });
    } catch (e) { return null; }
  }

  function geriAl(s, k, u, t, sessiz) {
    const id = tx(t); if (!id || s.market.iade[id]) return false;
    s.market.iade[id] = { z: Date.now() };
    if (u.tip === 'tuketim') {
      const kayit = s.market.islenen[id]; const verilen = (kayit && kayit.gem) || u.gem;
      const d = G.gemDus(s, verilen);
      bildir(sessiz, 'uyari', `İade edilen satın alma nedeniyle ${G.sayi(d)} elmas geri alındı.`);
    } else if (k === 'reklamsiz') {
      s.market.reklamsiz = false; bildir(sessiz, 'uyari', 'Reklamsız satın alımı iade edildiği için kaldırıldı.');
    } else if (k === 'baslangic') {
      const bp = G.BASLANGIC_PAKET;
      s.market.baslangic = false;
      delete s.kaplama.sahip[bp.kaplama]; if (s.kaplama.secili === bp.kaplama) s.kaplama.secili = 'standart';
      delete s.logo.sahip[bp.logo]; if (s.logo.secili === bp.logo) s.logo.secili = 'kutu';
      const kayit = s.market.islenen[id];
      if (kayit && kayit.gem) G.gemDus(s, kayit.gem);
      bildir(sessiz, 'uyari', 'Başlangıç Paketi iade edildiği için paketin içeriği kaldırıldı.');
    } else if (u.tip === 'abonelik') {
      s.market.patronBitis = Math.min(s.market.patronBitis, Date.now());
      bildir(sessiz, 'uyari', 'Patron Kartı iade edildiği için sona erdi.');
    }
    G.islemSinirla(s);
    return true;
  }

  // Tek bir StoreKit işlemini işler. Hak verildiyse ya da zaten işlenmişse true döner (kapatılabilir).
  // kaynak: 'satin' (yeni satın alma), 'acik' (açık kalmış işlem), 'guncelleme' (StoreKit bildirimi), 'hak' (geri yükleme/doğrulama)
  async function islemIsle(t, kaynak, sessiz) {
    const s = G.S; if (!s || !t || !t.productIdentifier) return false;
    if (t.verificationError) return false;
    const k = urunAnahtari(t.productIdentifier); if (!k) return false;
    const u = G.URUN[k]; const id = tx(t); if (!id) return false;
    if (t.revocationDate) { geriAl(s, k, u, t, sessiz); return (await G.Depo.kaydet(s)) !== false; }
    const yeni = !s.market.islenen[id];
    if (u.tip === 'tuketim') {
      if (!yeni) return true;
      let gem = u.gem, bonus = false;
      if (!s.market.ilkBonus) {
        const once = await oncekiElmasAlimiVar(id);
        bonus = once !== true; // geçmiş okunamazsa oyuncu lehine karar verilir
        s.market.ilkBonus = true;
      }
      if (bonus) gem *= 2;
      const eklenen = G.gemEkle(s, gem);
      s.market.islenen[id] = { z: Date.now(), gem: eklenen };
      bildir(sessiz, 'basari', `${G.sayi(eklenen)} elmas eklendi${bonus ? ' (ilk alım 2 kat!)' : ''}`);
    } else if (k === 'reklamsiz') {
      if (!s.market.reklamsiz) { s.market.reklamsiz = true; bildir(sessiz, 'basari', 'Reklamlar kaldırıldı. Teşekkürler!'); }
      if (yeni) s.market.islenen[id] = { z: Date.now() };
    } else if (k === 'baslangic') {
      const bp = G.BASLANGIC_PAKET;
      if (!s.market.baslangic) {
        s.market.baslangic = true;
        s.kaplama.sahip[bp.kaplama] = true; s.logo.sahip[bp.logo] = true;
        // Elmas ve sermaye yalnızca gerçek satın almada verilir; geri yüklemede yalnızca kozmetikler döner.
        if (yeni && kaynak !== 'hak') {
          const eklenen = G.gemEkle(s, bp.gem); G.gelirEkle(s, 'diger', bp.para);
          s.market.islenen[id] = { z: Date.now(), gem: eklenen };
          bildir(sessiz, 'basari', `Başlangıç Paketi teslim edildi: ${bp.gem} elmas, ${G.para(bp.para)}, Lacivert Gece kaplaması ve Kurucu logosu.`);
        } else {
          if (yeni) s.market.islenen[id] = { z: Date.now() };
          bildir(sessiz, 'basari', 'Başlangıç Paketi kozmetikleri geri yüklendi.');
        }
      } else if (yeni) s.market.islenen[id] = { z: Date.now() };
    } else if (u.tip === 'abonelik') {
      const bitis = t.expirationDate ? Date.parse(t.expirationDate) : NaN;
      if (Number.isFinite(bitis)) {
        const once = G.patronAktif(s);
        // Doğrulama (hak) sonucu kesin değerdir; diğer kaynaklarda eski bir işlem süreyi kısaltamaz.
        s.market.patronBitis = kaynak === 'hak' ? bitis : Math.max(s.market.patronBitis, bitis);
        if (bitis > Date.now()) {
          s.kaplama.sahip.patron = true;
          if (!once) bildir(sessiz, 'basari', `Patron Kartı aktif! Her gün ${G.PATRON_GUNLUK_GEM} elmas, 12 saat çevrimdışı kazanç, ayrıntılı raporlar ve reklamsız oyun.`);
        }
      }
      if (yeni) s.market.islenen[id] = { z: Date.now() };
    }
    G.islemSinirla(s);
    return (await G.Depo.kaydet(s)) !== false;
  }

  async function kapat(t) {
    const np = P('NativePurchases'); if (!np) return;
    try { await np.finishTransaction({ transactionId: tx(t) }); } catch (e) { /* bir sonraki açılışta tekrar denenir */ }
  }
  // Aynı anda birden fazla işlem gelirse sırayla işlenir (çift elmas riskine karşı).
  let sira = Promise.resolve();
  function sirala(fn) { const p = sira.then(fn, fn); sira = p.catch(() => {}); return p; }
  async function isleVeKapat(t, kaynak, sessiz) {
    return sirala(async () => { const ok = await islemIsle(t, kaynak, sessiz); if (ok && kaynak !== 'hak') await kapat(t); return ok; });
  }

  G.Satin = {
    hazir: false,
    fiyat: k => (urunler[G.URUN[k].id] || {}).fiyat || null,
    async baslat() {
      const np = P('NativePurchases'); if (!np) { G.Satin.hazir = !NATIVE && TEST; return; }
      try {
        try { await np.configure({ autoFinishTransactions: false }); } catch (e) { /* eski sürüm */ }
        const tuk = Object.values(G.URUN).filter(u => u.tip !== 'abonelik').map(u => u.id);
        const r1 = await np.getProducts({ productIdentifiers: tuk, productType: 'inapp' });
        (r1.products || []).forEach(p => { urunler[p.identifier] = { fiyat: p.priceString, baslik: p.title }; });
        const r2 = await np.getProducts({ productIdentifiers: [G.URUN.patron.id], productType: 'subs' });
        (r2.products || []).forEach(p => { urunler[p.identifier] = { fiyat: p.priceString, baslik: p.title }; });
        np.addListener('transactionUpdated', t => { isleVeKapat(t, 'guncelleme', false); });
        G.Satin.hazir = true;
        await G.Satin.acikIslemler();
        await G.Satin.iadeleriTara();
        await G.Satin.haklariYenile(true);
        if (!G.S.market.ilkBonus) { if (await oncekiElmasAlimiVar('') === true) { G.S.market.ilkBonus = true; G.kaydetHemen && G.kaydetHemen(); } }
      } catch (e) { console.warn('Mağaza açılamadı', e); }
    },
    // Uygulama kapalıyken tamamlanmış ama kapatılamamış işlemler (ödeme alındı, hak verilemedi)
    async acikIslemler() {
      const np = P('NativePurchases'); if (!np) return;
      try { const r = await np.getUnfinishedTransactions({}); for (const t of (r.transactions || r.purchases || [])) await isleVeKapat(t, 'acik', false); } catch (e) { /* yoksay */ }
    },
    // Uygulama kapalıyken yapılan iadeler
    async iadeleriTara() {
      const np = P('NativePurchases'); if (!np || !G.S) return;
      try {
        const r = await np.getPurchases({});
        for (const t of (r.purchases || [])) if (t.revocationDate && !G.S.market.iade[tx(t)]) await isleVeKapat(t, 'hak', false);
      } catch (e) { /* yoksay */ }
    },
    // Geçerli haklar (kalıcı ürünler + aktif abonelik) StoreKit'ten okunur. Abonelik durumu her zaman buradan gelir.
    async haklariYenile(sessiz) {
      const np = P('NativePurchases'); if (!np || !G.S) return false;
      let r; try { r = await np.getPurchases({ onlyCurrentEntitlements: true }); } catch (e) { return false; }
      let patron = null;
      for (const t of (r.purchases || [])) {
        const k = urunAnahtari(t.productIdentifier); if (!k || t.revocationDate) continue;
        if (k === 'patron') { const b = Date.parse(t.expirationDate); if (!patron || b > Date.parse(patron.expirationDate)) patron = t; }
        else if (G.URUN[k].tip === 'kalici') await isleVeKapat(t, 'hak', sessiz);
      }
      const s = G.S;
      if (patron) await isleVeKapat(patron, 'hak', sessiz);
      else if (s.market.patronBitis > Date.now()) { s.market.patronBitis = Date.now(); await G.Depo.kaydet(s); }
      return true;
    },
    async al(k) {
      const u = G.URUN[k];
      if (!NATIVE) {
        if (!TEST) return { hata: 'Satın alma yalnızca App Store uygulamasında yapılabilir.' };
        await isleVeKapat({ productIdentifier: u.id, transactionId: 'test-' + Date.now() + '-' + Math.random().toString(36).slice(2), expirationDate: new Date(Date.now() + 30 * 864e5).toISOString() }, 'satin', false);
        return { tamam: true };
      }
      const np = P('NativePurchases'); if (!np || !G.Satin.hazir) return { hata: 'Mağazaya bağlanılamadı. İnternet bağlantını kontrol et.' };
      try {
        const t = await np.purchaseProduct({ productIdentifier: u.id, productType: u.tip === 'abonelik' ? 'subs' : 'inapp', quantity: 1, autoAcknowledgePurchases: false });
        const ok = await isleVeKapat(t, 'satin', false);
        return ok ? { tamam: true } : { hata: 'Ödeme alındı ama kaydedilemedi. Uygulamayı yeniden açınca otomatik eklenecek.' };
      } catch (e) {
        const m = String(e && (e.message || e.code || e));
        if (/cancel/i.test(m)) return { iptal: true };
        if (/pending/i.test(m)) return { hata: 'Satın alma onay bekliyor. Onaylanınca otomatik eklenecek.' };
        return { hata: 'Satın alma tamamlanamadı. Tekrar dene.' };
      }
    },
    async geriYukle() {
      const np = P('NativePurchases');
      if (!np) return TEST ? null : 'Bu işlem yalnızca uygulamada yapılabilir.';
      try { await np.restorePurchases(); } catch (e) { return 'App Store\'a bağlanılamadı. İnternet bağlantını kontrol edip tekrar dene.'; }
      await G.Satin.acikIslemler();
      const ok = await G.Satin.haklariYenile(false);
      return ok ? null : 'Satın alımlar okunamadı. Tekrar dene.';
    },
    async abonelikYonet() { const np = P('NativePurchases'); if (np) { try { await np.manageSubscriptions(); } catch (e) { G.ac('https://apps.apple.com/account/subscriptions'); } } else G.ac('https://apps.apple.com/account/subscriptions'); },
    async kodKullan() { const np = P('NativePurchases'); if (np) { try { await np.presentOfferCodeRedeemSheet(); } catch (e) { /* yoksay */ } } },
    // Testler için iç fonksiyonlar
    _islemIsle: islemIsle, _isleVeKapat: isleVeKapat
  };

  // ---------------- Bildirimler ----------------
  G.Bildirim = {
    async izinIste() {
      const ln = P('LocalNotifications'); if (!ln) return false;
      try { const r = await ln.requestPermissions(); return r && r.display === 'granted'; } catch (e) { return false; }
    },
    async planla(s) {
      const ln = P('LocalNotifications'); if (!ln || !s.ayar.bildirim) return;
      try {
        await ln.cancel({ notifications: [{ id: 1 }, { id: 2 }] });
        const liste = [];
        const tavanSaat = G.patronAktif(s) ? 12 : 8;
        if (s.netSaatlik > 0) liste.push({ id: 1, title: 'Kasan doldu 📦', body: 'Şoförlerin çalışmaya devam etti. Kazancını toplamak için uğra!', schedule: { at: new Date(Date.now() + tavanSaat * 3600e3) } });
        const yarin = new Date(); yarin.setDate(yarin.getDate() + 1); yarin.setHours(10, 0, 0, 0);
        liste.push({ id: 2, title: 'Şans çarkın hazır 🎡', body: 'Günlük ücretsiz çevirme hakkın seni bekliyor.', schedule: { at: yarin } });
        await ln.schedule({ notifications: liste });
      } catch (e) { /* yoksay */ }
    },
    async iptal() { const ln = P('LocalNotifications'); if (ln) { try { await ln.cancel({ notifications: [{ id: 1 }, { id: 2 }] }); } catch (e) { /* yoksay */ } } }
  };

  // ---------------- Diğer ----------------
  G.ac = function (url) {
    const br = P('Browser');
    if (br) br.open({ url }); else window.open(url, '_blank', 'noopener');
  };
  G.UygulamaOlaylari = function (onPause, onResume) {
    const app = P('App');
    if (app) { app.addListener('pause', onPause); app.addListener('resume', onResume); }
    document.addEventListener('visibilitychange', () => { if (document.hidden) onPause(); else onResume(); });
  };
  G.DurumCubugu = function () {
    const sb = P('StatusBar'); if (sb) { try { sb.setStyle({ style: 'DARK' }); } catch (e) { /* yoksay */ } }
    const sp = P('SplashScreen'); if (sp) { try { sp.hide(); } catch (e) { /* yoksay */ } }
  };
})(window);
