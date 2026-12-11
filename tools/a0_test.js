// A0 testleri: kayıt altyapısı, para/elmas koruması, saat koruması ve satın alma güvenliği.
// StoreKit, sahte bir NativePurchases eklentisiyle taklit edilir (gerçek App Store değildir).
// Kullanım: node tools/a0_test.js
const fs = require('fs'), path = require('path');
global.window = global;
// Sabit tohumlu rastgele sayı üreteci: olasılık testleri her makinede aynı sonucu verir
let _tohum = 5; Math.random = () => { _tohum = (_tohum + 0x6D2B79F5) | 0; let x = Math.imul(_tohum ^ (_tohum >>> 15), 1 | _tohum); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
global.location = { search: '' };
global.document = { addEventListener() {}, hidden: false };

// ---- Sahte depolama ----
const ls = new Map(); let lsBozuk = false;
global.localStorage = {
  getItem: k => (ls.has(k) ? ls.get(k) : null),
  setItem: (k, v) => { if (lsBozuk) throw new Error('kota'); ls.set(k, String(v)); },
  removeItem: k => ls.delete(k)
};

// ---- Sahte Capacitor + StoreKit ----
const M = { prefs: new Map(), prefsBozuk: false, unfinished: [], all: [], ent: [], olay: [], dinleyici: {}, siradaki: null, restoreHata: false, gecmisHata: false };
global.Capacitor = {
  isNativePlatform: () => true, getPlatform: () => 'ios',
  addListener: (p, ev, cb) => { M.dinleyici[p + ':' + ev] = cb; return { remove() {} }; },
  nativePromise: async (p, m, o) => {
    if (p === 'Preferences') {
      if (m === 'get') return { value: M.prefs.has(o.key) ? M.prefs.get(o.key) : null };
      if (m === 'set') { if (M.prefsBozuk) throw new Error('disk'); M.prefs.set(o.key, o.value); if (o.key === 'kargohatti_kayit_v1') M.olay.push('kayit'); return {}; }
      if (m === 'remove') { M.prefs.delete(o.key); return {}; }
    }
    if (p === 'NativePurchases') {
      if (m === 'configure') { M.autoFinish = o.autoFinishTransactions; return {}; }
      if (m === 'getProducts') return { products: [] };
      if (m === 'getUnfinishedTransactions') return { transactions: M.unfinished.map(t => Object.assign({ needsFinish: true }, t)) };
      if (m === 'getPurchases') { if (M.gecmisHata && !o.onlyCurrentEntitlements) throw new Error('gecmis'); if (M.entHata && o.onlyCurrentEntitlements) throw new Error('ent'); return { purchases: o.onlyCurrentEntitlements ? M.ent.slice() : M.all.slice() }; }
      if (m === 'finishTransaction') { M.olay.push('kapat:' + o.transactionId); M.unfinished = M.unfinished.filter(t => t.transactionId !== o.transactionId); return {}; }
      if (m === 'restorePurchases') { if (M.restoreHata) throw new Error('ag'); return {}; }
      if (m === 'purchaseProduct') {
        const t = M.siradaki || { transactionId: 'tx' + Math.random().toString(36).slice(2), productIdentifier: o.productIdentifier };
        M.siradaki = null; M.all.push(t); M.unfinished.push(t); return Object.assign({ needsFinish: true }, t);
      }
    }
    return {};
  }
};

for (const f of ['iller', 'veri', 'sim', 'platform']) eval(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'));
const G = global;
const bildirimler = []; G.UI_bildir = (tur, m) => bildirimler.push(tur + ': ' + m);

let gecen = 0, kalan = 0; const hatalar = [];
function test(ad, kosul, detay) { if (kosul) gecen++; else { kalan++; hatalar.push(ad + (detay !== undefined ? ' → ' + JSON.stringify(detay) : '')); } }
const U = G.URUN;
const yeni = () => { const s = G.yeniOyun('ankara', 'Test'); G.S = s; return s; };
const sifirla = () => { ls.clear(); M.prefs.clear(); M.unfinished = []; M.all = []; M.ent = []; M.olay = []; M.prefsBozuk = false; lsBozuk = false; M.gecmisHata = false; bildirimler.length = 0; };

(async () => {
  // ================= 1. Para ve elmas koruması =================
  {
    const s = yeni(); const p0 = s.para, g0 = s.gem; G.paraHata = 0;
    test('NaN gelir reddedilir', G.gelirEkle(s, 'diger', NaN) === false && s.para === p0);
    test('Sonsuz gider reddedilir', G.giderEkle(s, 'diger', Infinity) === false && s.para === p0);
    test('Metin tutar reddedilir', G.gelirEkle(s, 'diger', '100') === false && s.para === p0);
    test('Reddedilen işlemler sayılır', G.paraHata === 3, G.paraHata);
    test('Ondalık elmas eklenmez', G.gemEkle(s, 2.5) === 0 && s.gem === g0);
    test('Negatif elmas eklenmez', G.gemEkle(s, -5) === 0 && s.gem === g0);
    test('Yetersiz bakiyede harcama olmaz', G.gemHarca(s, g0 + 1) === false && s.gem === g0);
    test('Normal harcama', G.gemHarca(s, 5) === true && s.gem === g0 - 5);
    s.gem = 10; test('İade düşümü sıfırın altına inmez', G.gemDus(s, 50) === 10 && s.gem === 0);
    s.gem = 9999990; G.gemEkle(s, 100); test('Elmas tavanı', s.gem === 9999999, s.gem);
    test('Patron gelir çarpanı yok', (s.market.patronBitis = Date.now() + 1e9, G.gelirCarpan(s) === 1));
    G.paraHata = 0;
  }

  // ================= 2. Kayıt doğrulama ve göç =================
  {
    const s = yeni();
    test('Yeni oyun geçerli', G.kayitHatasi(s) === null, G.kayitHatasi(s));
    test('Yeni oyun güncel sürümde', s.v === G.KAYIT_SURUMU);
    const b = JSON.parse(JSON.stringify(s)); b.para = null; test('Bozuk para yakalanır', G.kayitHatasi(b) === 'para bozuk');
    const c = JSON.parse(JSON.stringify(s)); delete c.sube[c.merkezIl]; test('Merkez kaybı yakalanır', !!G.kayitHatasi(c));
    const d = JSON.parse(JSON.stringify(s)); d.gem = -3; test('Negatif elmas yakalanır', G.kayitHatasi(d) === 'elmas bozuk');
    // Sürüm 1 kaydı (bu güncellemeden önceki biçim)
    const v1 = JSON.parse(JSON.stringify(s));
    v1.v = 1; v1.market = { reklamsiz: false, baslangic: true, patronBitis: 0, ilkAlim: { gem_s: 1, gem_m: 1 }, islenen: { 'eski1': 1, 'eski2': 1 } };
    delete v1.logo; delete v1.tema; delete v1.zaman;
    const g = G.kayitDuzelt(v1);
    test('Göç: güncel sürüme taşındı', g.v === G.KAYIT_SURUMU);
    test('Göç: paket başı bonus → hesap başı (kullanılmış)', g.market.ilkBonus === true && !('ilkAlim' in g.market));
    test('Göç: işlenen işlemler korunur', !!g.market.islenen.eski1 && !!g.market.islenen.eski2);
    test('Göç: başlangıç paketi sahibine Kurucu logosu', g.logo.sahip.kurucu === true);
    test('Göç: tema ve zaman alanları', g.tema.secili === 'gece' && Number.isFinite(g.zaman.enIleri));
    test('Göç sonrası geçerli', G.kayitHatasi(g) === null, G.kayitHatasi(g));
    // Sürüm 3: şirket geneli kasko → araç başına
    const v2k = JSON.parse(JSON.stringify(s)); v2k.v = 2; v2k.ayar.kasko = true; v2k.arac.forEach(a => { delete a.kasko; delete a.don; }); v2k.hat = [{ id: 1, a: v2k.merkezIl, b: v2k.merkezIl, km: 1, qAB: [], qBA: [], yolda: [] }]; v2k.ikinciEl.forEach((x, i) => { x.kusur = i === 0 ? true : false; delete x.don; });
    G.kayitDuzelt(v2k);
    test('Göç v3: eski kasko açıksa tüm araçlar kaskolu', v2k.arac.every(a => a.kasko === true && a.don));
    test('Göç v3: paket ve yük sigortası varsayılanı', v2k.ayar.kaskoPaket === 'standart' && v2k.ayar.yukSigorta === 'yok');
    test('Göç v3: hatlara dengeli rota', v2k.hat[0].rota === 'dengeli');
    test('Göç v3: eski kusur bayrağı türe çevrildi', v2k.ikinciEl[0].kusur === 'sasi' && v2k.ikinciEl[1].kusur === null);
    const v2y = JSON.parse(JSON.stringify(s)); v2y.v = 2; v2y.ayar.kasko = false; G.kayitDuzelt(v2y);
    test('Göç v3: eski kasko kapalıysa araçlar kaskosuz', v2y.arac.every(a => a.kasko === false));
    const v1b = JSON.parse(JSON.stringify(s)); v1b.v = 1; v1b.market = { ilkAlim: {}, islenen: {} };
    test('Göç: hiç alım yapmamış oyuncuda bonus açık', G.kayitDuzelt(v1b).market.ilkBonus === false);
    const isl = {}; for (let i = 0; i < 450; i++) isl['t' + i] = { z: i };
    const v2 = JSON.parse(JSON.stringify(s)); v2.market.islenen = isl; G.kayitDuzelt(v2);
    test('İşlem geçmişi 300 ile sınırlı, en yeniler kalır', Object.keys(v2.market.islenen).length === 300 && !!v2.market.islenen.t449 && !v2.market.islenen.t0);
  }

  // ================= 3. Kayıt deposu: yedek ve kurtarma =================
  {
    sifirla(); const s = yeni(); s.para = 111;
    test('Kayıt yazılır', await G.Depo.kaydet(s) === true);
    let y = await G.Depo.yukle(); test('Ana kayıttan açılır', G.Depo.durum === 'ana' && y.para === 111);
    test('İlk kayıtta yedek de oluşur', !!M.prefs.get('kargohatti_yedek_v1'));
    s.para = NaN; test('Bozuk durum yazılmaz', await G.Depo.kaydet(s) === false);
    y = await G.Depo.yukle(); test('Bozuk yazma eski kaydı ezmez', y.para === 111);
    // Ana kayıt yarım yazılmış (bozuk JSON) → yedekten açılır
    const yarim = M.prefs.get('kargohatti_kayit_v1').slice(0, 500);
    M.prefs.set('kargohatti_kayit_v1', yarim); ls.set('kargohatti_kayit_v1', yarim);
    y = await G.Depo.yukle(); test('Bozuk ana kayıtta yedekten kurtarma', G.Depo.durum === 'yedek' && y && y.para === 111, G.Depo.durum);
    // İkisi de bozuk → bozuk kopya saklanır, null döner
    for (const k of ['kargohatti_kayit_v1', 'kargohatti_yedek_v1']) { M.prefs.set(k, '{bozuk'); ls.set(k, '{bozuk'); }
    y = await G.Depo.yukle();
    test('İkisi de bozuksa bozuk kopya saklanır', y === null && G.Depo.durum === 'bozuk' && [...M.prefs.keys()].some(k => k.startsWith('kargohatti_bozuk_')));
    // Disk yazılamıyorsa kaydet false döner
    sifirla(); const s2 = yeni(); M.prefsBozuk = true; lsBozuk = true;
    test('Disk hatasında kaydet false döner', await G.Depo.kaydet(s2) === false);
    sifirla();
  }

  // ================= 4. Saat koruması =================
  {
    const s = yeni(); const t0 = Date.now();
    s.zaman.enIleri = t0;
    test('Normal ilerleyen saat güvenilir', G.saatKontrol(s, t0 + 3600e3).guvenilir === true);
    test('5 dk geri tolerans içinde', G.saatKontrol(s, t0 + 3600e3 - 5 * 60e3).guvenilir === true);
    const z = G.saatKontrol(s, t0); test('1 saat geri alınan saat güvenilmez', z.guvenilir === false && z.geri >= 3600e3 - 1);
    s.zaman.enIleri = t0 + 30 * 864e5; G.saatKontrol(s, t0);
    test('Kilit en fazla 48 saat', s.zaman.enIleri <= t0 + 48 * 3600e3 + 1, (s.zaman.enIleri - t0) / 3600e3);
    test('48 saat sonra yeniden güvenilir', G.saatKontrol(s, t0 + 48 * 3600e3 + 1).guvenilir === true);
  }

  // ================= 5. Satın alma =================
  const kur = async () => { sifirla(); const s = yeni(); await G.Depo.kaydet(s); await G.Satin.baslat(); M.olay.length = 0; return s; };
  {
    const s = await kur(); const g0 = s.gem;
    test('Eklenti otomatik kapatmayı kapatır', M.autoFinish === false);
    let r = await G.Satin.al('gem_s');
    test('İlk elmas alımı 2 kat', s.gem === g0 + 160, s.gem - g0);
    const kayitSira = M.olay.indexOf('kayit'), kapatSira = M.olay.findIndex(o => o.startsWith('kapat:'));
    test('Önce kayıt, sonra işlem kapatma', kayitSira >= 0 && kapatSira > kayitSira, M.olay);
    test('Satın alma başarılı', r.tamam === true);
    await G.Satin.al('gem_m');
    test('İkinci alımda bonus yok (başka paket olsa da)', s.gem === g0 + 160 + 500, s.gem - g0);
    // Aynı işlem StoreKit bildirimiyle tekrar gelirse
    const son = M.all[M.all.length - 1]; const gOnce = s.gem;
    await G.Satin._isleVeKapat(Object.assign({}, son), 'guncelleme', true);
    await M.dinleyici['NativePurchases:transactionUpdated'](Object.assign({}, son)); await new Promise(r => setTimeout(r, 20));
    test('Aynı işlem iki kez elmas vermez', s.gem === gOnce, s.gem - gOnce);
    // Eşzamanlı aynı işlem
    const t = { transactionId: 'eszaman1', productIdentifier: U.gem_l.id }; const g1 = s.gem;
    await Promise.all([G.Satin._isleVeKapat(t, 'guncelleme', true), G.Satin._isleVeKapat(Object.assign({}, t), 'acik', true)]);
    test('Eşzamanlı aynı işlem tek kez işlenir', s.gem === g1 + 1200, s.gem - g1);
    // Doğrulanamayan işlem
    const g2 = s.gem; M.olay.length = 0;
    await G.Satin._isleVeKapat({ transactionId: 'sahte1', productIdentifier: U.gem_xxl.id, verificationError: 'imza' }, 'guncelleme', true);
    test('Doğrulanamayan işleme elmas verilmez ve kapatılmaz', s.gem === g2 && !M.olay.includes('kapat:sahte1'));
    // Bilinmeyen ürün
    await G.Satin._isleVeKapat({ transactionId: 'bilinmez', productIdentifier: 'kh.yok' }, 'guncelleme', true);
    test('Bilinmeyen ürün kapatılmaz', !M.olay.includes('kapat:bilinmez'));
  }
  {
    // Uygulama hak verip kaydedemeden kapanırsa: işlem açık kalır, sonraki açılışta verilir
    const s = await kur(); const g0 = s.gem;
    M.prefsBozuk = true; lsBozuk = true;
    const r = await G.Satin.al('gem_s');
    test('Kayıt yazılamazsa işlem kapatılmaz', !M.olay.some(o => o.startsWith('kapat:')) && M.unfinished.length === 1);
    test('Kullanıcıya bilgi verilir', !!r.hata, r);
    // Yeniden açılış simülasyonu: diskteki eski kayıt (elmassız) yüklenir
    M.prefsBozuk = false; lsBozuk = false;
    const eski = await G.Depo.yukle(); G.S = G.kayitDuzelt(eski);
    test('Diskteki kayıtta elmas yok', G.S.gem === g0);
    await G.Satin.acikIslemler();
    test('Açık işlem yeniden açılışta verilir', G.S.gem === g0 + 160, G.S.gem - g0);
    test('Sonra işlem kapatılır', M.unfinished.length === 0);
    await G.Satin.acikIslemler();
    test('Tekrar açılışta ikinci kez verilmez', G.S.gem === g0 + 160);
  }
  {
    // Uygulama silinip yeniden kurulursa: StoreKit geçmişinde elmas alımı var → bonus yok
    const s = await kur(); await G.Satin.al('gem_s');
    const gecmis = M.all.slice();
    sifirla(); M.all = gecmis; const s2 = yeni(); await G.Depo.kaydet(s2);
    await G.Satin.baslat();
    test('Yeniden kurulumda bonus kullanılmış sayılır', s2.market.ilkBonus === true);
    const g0 = s2.gem; await G.Satin.al('gem_s');
    test('Yeniden kurulumda 2 kat verilmez', s2.gem === g0 + 80, s2.gem - g0);
    test('Geri yükleme elmas vermez', (await G.Satin.geriYukle(), s2.gem === g0 + 80));
    // Geçmiş okunamazsa (eski iOS / hata) oyuncu lehine karar
    sifirla(); const s3 = yeni(); await G.Depo.kaydet(s3); await G.Satin.baslat(); M.gecmisHata = true;
    const g3 = s3.gem; await G.Satin.al('gem_s');
    test('Geçmiş okunamazsa bonus verilir', s3.gem === g3 + 160);
    M.gecmisHata = false;
  }
  {
    // İadeler
    const s = await kur(); await G.Satin.al('gem_m'); // 1000 elmas (bonus)
    const tx = M.all[0]; const gonce = s.gem;
    s.gem = 300; // oyuncu bir kısmını harcamış
    await M.dinleyici['NativePurchases:transactionUpdated'](Object.assign({}, tx, { revocationDate: new Date().toISOString() })); await new Promise(r => setTimeout(r, 20));
    test('Elmas iadesinde bakiye sıfırlanır, negatife düşmez', s.gem === 0, s.gem);
    test('İade bir kez işlenir', (await G.Satin._isleVeKapat(Object.assign({}, tx, { revocationDate: 'x' }), 'hak', true), s.gem === 0 && Object.keys(s.market.iade).length === 1));
    void gonce;
    await G.Satin.al('reklamsiz'); test('Reklamsız verildi', s.market.reklamsiz === true);
    const rt = M.all[M.all.length - 1];
    // Uygulama kapalıyken iade: açılışta taranır
    M.all[M.all.length - 1] = Object.assign({}, rt, { revocationDate: new Date().toISOString() });
    await G.Satin.iadeleriTara();
    test('Kapalıyken yapılan Reklamsız iadesi açılışta geri alınır', s.market.reklamsiz === false);
    await G.Satin.al('baslangic');
    test('Başlangıç Paketi: kozmetik + sınırlı içerik', s.market.baslangic && s.kaplama.sahip.lacivert && s.logo.sahip.kurucu);
    const bt = M.all[M.all.length - 1];
    await G.Satin._isleVeKapat(Object.assign({}, bt, { revocationDate: 'x' }), 'guncelleme', true);
    test('Başlangıç Paketi iadesinde kozmetikler kalkar', !s.market.baslangic && !s.kaplama.sahip.lacivert && !s.logo.sahip.kurucu);
  }
  {
    // Başlangıç Paketi içeriği ve geri yükleme
    const s = await kur(); const p0 = s.para, g0 = s.gem, a0 = s.arac.length;
    await G.Satin.al('baslangic');
    test('Paket: 250 elmas, 250 bin ₺, araç yok', s.gem === g0 + 250 && s.para === p0 + 250000 && s.arac.length === a0, { gem: s.gem - g0, para: s.para - p0, arac: s.arac.length - a0 });
    const bt = M.all[M.all.length - 1];
    // Oyun sıfırlanıp geri yüklenirse: yalnız kozmetik
    const gecmis = M.all.slice(); sifirla(); M.all = gecmis; M.ent = [bt];
    const s2 = yeni(); await G.Depo.kaydet(s2); const g2 = s2.gem, p2 = s2.para;
    await G.Satin.baslat(); await G.Satin.geriYukle();
    test('Geri yüklemede paket kozmetikleri döner', s2.market.baslangic && s2.kaplama.sahip.lacivert && s2.logo.sahip.kurucu);
    test('Geri yüklemede elmas ve sermaye tekrar verilmez', s2.gem === g2 && s2.para === p2, { gem: s2.gem - g2, para: s2.para - p2 });
  }
  {
    // Patron Kartı: StoreKit doğrulaması
    const s = await kur(); const bitis = Date.now() + 20 * 864e5;
    M.siradaki = { transactionId: 'abone1', productIdentifier: U.patron.id, expirationDate: new Date(bitis).toISOString() };
    await G.Satin.al('patron');
    test('Abonelik aktif', G.patronAktif(s) && s.kaplama.sahip.patron === true);
    test('Patron gelir çarpanı vermez', G.gelirCarpan(s) === 1);
    // StoreKit'te geçerli hak var → süre aynen alınır
    M.ent = [{ transactionId: 'abone1', productIdentifier: U.patron.id, expirationDate: new Date(bitis).toISOString() }];
    await G.Satin.haklariYenile(true); test('Doğrulamada süre StoreKit\'ten gelir', Math.abs(s.market.patronBitis - bitis) < 1000);
    // Kayıt elle değiştirilip süre uzatılmış olsa bile StoreKit'te hak yoksa biter
    s.market.patronBitis = Date.now() + 365 * 864e5; M.ent = [];
    await G.Satin.haklariYenile(true);
    test('StoreKit\'te hak yoksa abonelik biter (kayıt değiştirilse bile)', !G.patronAktif(s));
    test('Abonelik bitince Patron Siyahı kalır', s.kaplama.sahip.patron === true);
    s.logo.secili = 'patron'; s.tema.secili = 'patron';
    test('Abonelik bitince Patron logosu/teması varsayılana döner', G.etkinLogo(s) === 'kutu' && G.etkinTema(s) === 'gece');
    s.market.patronBitis = Date.now() + 864e5; test('Abonelik aktifken Patron logosu kullanılır', G.etkinLogo(s) === 'patron'); s.market.patronBitis = 0;
    // Yenileme: yeni işlem süreyi uzatır, eski işlem kısaltmaz
    s.market.patronBitis = bitis;
    await G.Satin._isleVeKapat({ transactionId: 'abone2', productIdentifier: U.patron.id, expirationDate: new Date(bitis + 30 * 864e5).toISOString() }, 'guncelleme', true);
    test('Yenileme süreyi uzatır', Math.abs(s.market.patronBitis - (bitis + 30 * 864e5)) < 1000);
    await G.Satin._isleVeKapat({ transactionId: 'abone0', productIdentifier: U.patron.id, expirationDate: new Date(bitis - 30 * 864e5).toISOString() }, 'acik', true);
    test('Geç gelen eski işlem süreyi kısaltmaz', Math.abs(s.market.patronBitis - (bitis + 30 * 864e5)) < 1000);
    // Abonelik iadesi
    await G.Satin._isleVeKapat({ transactionId: 'abone2', productIdentifier: U.patron.id, revocationDate: 'x' }, 'guncelleme', true);
    test('Abonelik iadesinde hemen biter', !G.patronAktif(s));
    // Doğrulama okunamazsa (çevrimdışı) mevcut durum korunur
    s.market.patronBitis = bitis; M.entHata = true;
    test('Doğrulama okunamazsa false döner', await G.Satin.haklariYenile(true) === false);
    test('Okunamayan doğrulama aboneliği bitirmez', Math.abs(s.market.patronBitis - bitis) < 1000);
    M.entHata = false;
  }
  {
    // Geri yükleme ağ hatası
    const s = await kur(); void s; M.restoreHata = true;
    test('Geri yükleme hatası kullanıcıya bildirilir', typeof (await G.Satin.geriYukle()) === 'string');
    M.restoreHata = false;
  }
  {
    // Reklamsız geri yükleme yeniden kurulumda
    const s = await kur(); await G.Satin.al('reklamsiz'); const rt = M.all[M.all.length - 1];
    const gecmis = M.all.slice(); sifirla(); M.all = gecmis; M.ent = [rt];
    const s2 = yeni(); await G.Depo.kaydet(s2); await G.Satin.baslat();
    test('Yeniden kurulumda Reklamsız açılışta kendiliğinden döner', s2.market.reklamsiz === true);
    void s;
  }

  console.log(`\nA0 testleri: ${gecen} geçti, ${kalan} kaldı`);
  if (hatalar.length) { console.log('Kalanlar:'); hatalar.forEach(h => console.log(' ✗ ' + h)); process.exit(1); }
})().catch(e => { console.error('Test çöktü:', e); process.exit(1); });
