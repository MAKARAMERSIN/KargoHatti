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

  // ---------------- Kayıt ----------------
  const ANAHTAR = 'kargohatti_kayit_v1';
  const yuvarla = (k, v) => (k && k[0] === '_') ? undefined : (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 100) / 100 : v);
  G.Depo = {
    async yukle() {
      let metin = null;
      try { const pr = P('Preferences'); if (pr) { const r = await pr.get({ key: ANAHTAR }); metin = r && r.value; } } catch (e) { /* yoksay */ }
      if (!metin) { try { metin = localStorage.getItem(ANAHTAR); } catch (e) { /* yoksay */ } }
      if (!metin) return null;
      try { return JSON.parse(metin); } catch (e) { return null; }
    },
    async kaydet(s) {
      const metin = JSON.stringify(s, yuvarla);
      try { localStorage.setItem(ANAHTAR, metin); } catch (e) { /* kota */ }
      try { const pr = P('Preferences'); if (pr) await pr.set({ key: ANAHTAR, value: metin }); } catch (e) { /* yoksay */ }
    },
    async sil() {
      try { localStorage.removeItem(ANAHTAR); } catch (e) { /* yoksay */ }
      try { const pr = P('Preferences'); if (pr) await pr.remove({ key: ANAHTAR }); } catch (e) { /* yoksay */ }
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
  const urunler = {}; // id -> {fiyat, baslik}
  const tx = t => String(t.transactionId || t.purchaseToken || t.orderId || '');
  function urunAnahtari(id) { return Object.keys(G.URUN).find(k => G.URUN[k].id === id); }
  function hakVer(t, sessiz) {
    const s = G.S; if (!s) return;
    const k = urunAnahtari(t.productIdentifier); if (!k) return;
    const u = G.URUN[k];
    const id = tx(t);
    if (u.tip === 'tuketim') {
      if (!id || s.market.islenen[id]) return;
      s.market.islenen[id] = 1;
      let gem = u.gem; const ilk = !s.market.ilkAlim[k];
      if (ilk) { gem *= 2; s.market.ilkAlim[k] = 1; }
      s.gem += gem;
      if (!sessiz) G.UI_bildir('basari', `${G.sayi(gem)} elmas eklendi${ilk ? ' (ilk alım 2 kat!)' : ''}`);
    } else if (u.tip === 'kalici') {
      if (k === 'reklamsiz' && !s.market.reklamsiz) { s.market.reklamsiz = true; if (!sessiz) G.UI_bildir('basari', 'Reklamlar kaldırıldı. Teşekkürler!'); }
      if (k === 'baslangic' && !s.market.baslangic) {
        s.market.baslangic = true;
        s.gem += 300; G.gelirEkle(s, 'diger', 2000000);
        s.kaplama.sahip.lacivert = true;
        const yer = { t: 's', il: s.merkezIl }; const b = s.sube[s.merkezIl];
        if (b && G.subedekiAraclar(s, s.merkezIl).length >= G.subeAracSiniri(b)) b.seviye = Math.min(5, b.seviye + 1);
        const a = { id: (s.sayac.arac = (s.sayac.arac || 0) + 1), tip: 'kamyonet', plaka: String(G.IL[s.merkezIl].plate).padStart(2, '0') + ' KH ' + (100 + Math.floor(Math.random() * 900)), yer, sofor: null, durum: 100, km: 0, yas: 0, ariza: 0, kaplama: 'lacivert' };
        s.arac.push(a); G.topluIseAl(s);
        if (!sessiz) G.UI_bildir('basari', 'Başlangıç paketi teslim edildi: 300 elmas, 2 Mn ₺, kamyonet ve Lacivert Gece kaplaması.');
      }
    } else if (u.tip === 'abonelik') {
      const bitis = t.expirationDate ? Date.parse(t.expirationDate) : Date.now() + 31 * 864e5;
      if (bitis > s.market.patronBitis) s.market.patronBitis = bitis;
      s.kaplama.sahip.patron = true;
      if (!sessiz) G.UI_bildir('basari', 'Patron Kartı aktif! Her gün 30 elmas, %10 fazla gelir ve 12 saat çevrimdışı kazanç.');
    }
    G.kaydetHemen && G.kaydetHemen();
  }
  G.Satin = {
    hazir: false,
    fiyat: k => (urunler[G.URUN[k].id] || {}).fiyat || null,
    async baslat() {
      const np = P('NativePurchases'); if (!np) { G.Satin.hazir = !NATIVE && TEST; return; }
      try {
        const tuk = Object.values(G.URUN).filter(u => u.tip !== 'abonelik').map(u => u.id);
        const r1 = await np.getProducts({ productIdentifiers: tuk, productType: 'inapp' });
        (r1.products || []).forEach(p => { urunler[p.identifier] = { fiyat: p.priceString, baslik: p.title }; });
        const r2 = await np.getProducts({ productIdentifiers: [G.URUN.patron.id], productType: 'subs' });
        (r2.products || []).forEach(p => { urunler[p.identifier] = { fiyat: p.priceString, baslik: p.title }; });
        np.addListener('transactionUpdated', t => { hakVer(t, false); try { np.finishTransaction && np.finishTransaction({ transactionId: tx(t) }); } catch (e) { /* yoksay */ } });
        G.Satin.hazir = true;
        await G.Satin.haklariYenile(true);
      } catch (e) { console.warn('Mağaza açılamadı', e); }
    },
    async haklariYenile(sessiz) {
      const np = P('NativePurchases'); if (!np || !G.S) return;
      try {
        const r = await np.getPurchases({ onlyCurrentEntitlements: true });
        let patron = false;
        for (const t of (r.purchases || [])) {
          const k = urunAnahtari(t.productIdentifier);
          if (k === 'patron') { if (t.isActive !== false) { patron = true; hakVer(t, sessiz); } }
          else if (k && G.URUN[k].tip === 'kalici') hakVer(t, sessiz);
        }
        if (!patron && G.S.market.patronBitis > Date.now() + 864e5 * 40) G.S.market.patronBitis = Date.now();
      } catch (e) { /* yoksay */ }
    },
    async al(k) {
      const u = G.URUN[k];
      if (!NATIVE) {
        if (!TEST) return { hata: 'Satın alma yalnızca App Store uygulamasında yapılabilir.' };
        hakVer({ productIdentifier: u.id, transactionId: 'test-' + Date.now(), expirationDate: new Date(Date.now() + 30 * 864e5).toISOString() }, false);
        return { tamam: true };
      }
      const np = P('NativePurchases'); if (!np || !G.Satin.hazir) return { hata: 'Mağazaya bağlanılamadı. İnternet bağlantını kontrol et.' };
      try {
        const t = await np.purchaseProduct({ productIdentifier: u.id, productType: u.tip === 'abonelik' ? 'subs' : 'inapp', quantity: 1 });
        hakVer(t, false);
        try { np.finishTransaction && await np.finishTransaction({ transactionId: tx(t) }); } catch (e) { /* yoksay */ }
        return { tamam: true };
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
      try { await np.restorePurchases(); await G.Satin.haklariYenile(false); return null; } catch (e) { return 'Geri yükleme yapılamadı. Tekrar dene.'; }
    },
    async abonelikYonet() { const np = P('NativePurchases'); if (np) { try { await np.manageSubscriptions(); } catch (e) { G.ac('https://apps.apple.com/account/subscriptions'); } } else G.ac('https://apps.apple.com/account/subscriptions'); },
    async kodKullan() { const np = P('NativePurchases'); if (np) { try { await np.presentOfferCodeRedeemSheet(); } catch (e) { /* yoksay */ } } }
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
