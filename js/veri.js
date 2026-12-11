/* Kargo Hattı - sabit oyun verileri */
(function (G) {
  'use strict';

  // Oyun saati: 1x hızda 1 oyun saati = 15 saniye (1 gün = 6 dakika)
  G.SAAT_MS = 15000;
  G.HIZLAR = [0, 1, 2, 5];
  G.MESAI_BAS = 8;
  G.MESAI_BIT = 21; // dağıtım 08:00-21:00 arası
  G.KM_BIRIM = 1.65 * 1.2; // harita birimi -> karayolu km
  G.BASLANGIC_PARA = 1500000;

  // Araç tipleri
  // kap: günlük şehir içi dağıtım kapasitesi (paket), hatKap: sefer başına paket
  G.ARAC = {
    moto: { ad: 'Motokurye', ikon: '🛵', fiyat: 95000, kap: 110, yakitGun: 450, rol: 'kurye', seviye: 1, asinma: 1.1, yerel: true },
    panelvan: { ad: 'Panelvan', ikon: '🚐', fiyat: 620000, kap: 320, yakitGun: 1600, rol: 'kurye', seviye: 1, asinma: 0.8, yerel: true },
    kamyonet: { ad: 'Kamyonet', ikon: '🛻', fiyat: 1450000, kap: 480, yakitGun: 2400, hatKap: 600, hiz: 80, yakitKm: 9, rol: 'sofor', seviye: 2, asinma: 0.7, yerel: true, hat: true },
    epanel: { ad: 'Elektrikli Panelvan', ikon: '🔋', fiyat: 1150000, kap: 380, yakitGun: 450, rol: 'kurye', seviye: 6, asinma: 0.5, yerel: true },
    kamyon: { ad: 'Kamyon', ikon: '🚚', fiyat: 3900000, hatKap: 1800, hiz: 72, yakitKm: 15, rol: 'sofor', seviye: 4, asinma: 0.6, hat: true },
    tir: { ad: 'Tır', ikon: '🚛', fiyat: 8200000, hatKap: 4200, hiz: 68, yakitKm: 21, rol: 'sofor', seviye: 7, asinma: 0.55, hat: true },
    ucak: { ad: 'Kargo Uçağı', ikon: '✈️', fiyat: 380000000, hatKap: 30000, hiz: 650, yakitKm: 260, rol: 'pilot', seviye: 14, asinma: 0.3, hat: true, merkez: true }
  };
  G.ARAC_SIRA = ['moto', 'panelvan', 'kamyonet', 'epanel', 'kamyon', 'tir', 'ucak'];

  G.ROL = {
    kurye: { ad: 'Kurye', maasMin: 1300, maasMax: 2000 },
    sofor: { ad: 'Şoför', maasMin: 2200, maasMax: 3300 },
    pilot: { ad: 'Pilot', maasMin: 18000, maasMax: 26000 }
  };

  G.SUBE_ARAC_SINIRI = [0, 4, 8, 14, 22, 32];
  G.SUBE_YUKSELT_KAT = [0, 0, 1, 2.2, 4.5, 9];

  G.SEVIYE_ACAR = {
    2: 'Kamyonet ve şehirler arası hatlar',
    3: 'Kurumsal anlaşmalar, filo yöneticisi, fiyat politikası',
    4: 'Kamyon',
    5: 'Aktarma merkezi',
    6: 'Elektrikli panelvan',
    7: 'Tır',
    10: 'İkinci el pazarında daha fazla ilan',
    14: 'Kargo uçağı'
  };

  G.ISIM = ['Ahmet', 'Mehmet', 'Mustafa', 'Ali', 'Hüseyin', 'Hasan', 'İbrahim', 'İsmail', 'Osman', 'Yusuf', 'Murat', 'Ömer', 'Ramazan', 'Halil', 'Süleyman', 'Abdullah', 'Mahmut', 'Recep', 'Salih', 'Kemal', 'Emre', 'Burak', 'Serkan', 'Volkan', 'Kadir', 'Erkan', 'Onur', 'Cem', 'Barış', 'Tolga', 'Fatma', 'Ayşe', 'Emine', 'Hatice', 'Zeynep', 'Elif', 'Merve', 'Esra', 'Büşra', 'Derya', 'Seda', 'Gamze', 'Tuğba', 'Özlem', 'Sibel', 'Ebru', 'Hakan', 'Sinan', 'Uğur', 'Furkan', 'Enes', 'Berkay', 'Oğuz', 'Deniz', 'Cansu', 'Gizem', 'Kübra', 'Yasin', 'Taner', 'Levent'];
  G.SOYAD = ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Yıldız', 'Yıldırım', 'Öztürk', 'Aydın', 'Özdemir', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Çetin', 'Kara', 'Koç', 'Kurt', 'Özkan', 'Şimşek', 'Polat', 'Erdoğan', 'Korkmaz', 'Karaca', 'Güneş', 'Tekin', 'Aksoy', 'Bulut', 'Keskin', 'Ünal', 'Kaplan', 'Bozkurt', 'Uçar', 'Sarı', 'Akın', 'Turan', 'Eren', 'Avcı', 'Ateş', 'Duman'];
  G.OZELLIK = [
    { id: 'hizli', ad: 'Seri', aciklama: '+%10 hız' },
    { id: 'dikkatli', ad: 'Titiz', aciklama: 'Hassas pakette daha az hasar' },
    { id: 'tutumlu', ad: 'Tutumlu', aciklama: '-%10 yakıt' },
    { id: 'guleryuz', ad: 'Güler yüzlü', aciklama: 'İtibara küçük katkı' },
    { id: 'sadik', ad: 'Sadık', aciklama: 'Memnuniyeti yavaş düşer' },
    { id: 'tamirci', ad: 'Elinden iş gelir', aciklama: 'Araç daha yavaş yıpranır' }
  ];

  G.FIRMA = ['Trendsepet', 'HızlıAl', 'Pazaryeri34', 'KitapKurdu', 'Moda Dolabı', 'Teknoport', 'Ev&Bahçe', 'Bebek Dünyası', 'SporMarket', 'Kozmetik Kutusu', 'Petshop Anadolu', 'Eczane Lojistik', 'Yöresel Lezzetler', 'Oto Parça Merkezi', 'Ofis Tedarik', 'Oyuncakçı Dede'];

  G.KAPLAMA = {
    standart: { ad: 'Kargo Turuncusu', renk: '#ff7a1a', fiyat: 0 },
    lacivert: { ad: 'Lacivert Gece', renk: '#3d5afe', fiyat: -1, ozel: 'Başlangıç paketiyle gelir' },
    yesil: { ad: 'Çevreci Yeşil', renk: '#22c55e', fiyat: 60 },
    kirmizi: { ad: 'Ateş Kırmızısı', renk: '#ef4444', fiyat: 80 },
    mor: { ad: 'Gece Moru', renk: '#a855f7', fiyat: 100 },
    altin: { ad: 'Altın Seri', renk: '#f5c542', fiyat: 150 },
    patron: { ad: 'Patron Siyahı', renk: '#e5e7eb', fiyat: -1, ozel: 'Patron Kartı sahiplerine özel' },
    // çift renkli kaplamalar: ikinci renk şerit ve kasa bandında görünür
    okyanus: { ad: 'Okyanus', renk: '#0e7490', ikinci: '#67e8f9', fiyat: 110 },
    karbon: { ad: 'Karbon', renk: '#2b2f36', ikinci: '#ff7a1a', fiyat: 120 },
    lav: { ad: 'Lav', renk: '#7f1d1d', ikinci: '#f97316', fiyat: 130 },
    ayyildiz: { ad: 'Ay Yıldız', renk: '#e30a17', ikinci: '#ffffff', fiyat: 150 },
    gece: { ad: 'Gece Yıldızı', renk: '#1e1b4b', ikinci: '#facc15', fiyat: -1, ozel: 'Haftalık etkinlik ödülü' },
    sadakat: { ad: 'Sadakat Mavisi', renk: '#1d4ed8', ikinci: '#93c5fd', fiyat: -1, ozel: '28 günlük giriş serisi ödülü' },
    kis: { ad: 'Kış Seferi', renk: '#cbd5e1', ikinci: '#0ea5e9', fiyat: -1, ozel: 'Kış Sezonu ödülü' },
    bahar: { ad: 'Lale Bahçesi', renk: '#be185d', ikinci: '#86efac', fiyat: -1, ozel: 'Bahar Sezonu ödülü' },
    yaz: { ad: 'Ege Mavisi', renk: '#0284c7', ikinci: '#fde68a', fiyat: -1, ozel: 'Yaz Sezonu ödülü' },
    sonbahar: { ad: 'Kızıl Yaprak', renk: '#9a3412', ikinci: '#fbbf24', fiyat: -1, ozel: 'Sonbahar Sezonu ödülü' }
  };
  // Şube binası stilleri (3D harita ve şube sahnesinde): yalnızca görünüm
  G.BINA = {
    standart: { ad: 'Kargo Turuncusu', cephe: '#d7dde8', cati: '#59637a', serit: '#ff7a1a', fiyat: 0 },
    cam: { ad: 'Cam Cephe', cephe: '#9fb6cf', cati: '#334155', serit: '#38bdf8', fiyat: 90 },
    ahsap: { ad: 'Ahşap Depo', cephe: '#d6b48a', cati: '#5b3a1e', serit: '#b45309', fiyat: 90 },
    endustri: { ad: 'Endüstriyel', cephe: '#6b7280', cati: '#1f2937', serit: '#facc15', fiyat: 110 },
    neon: { ad: 'Neon Gece', cephe: '#1e293b', cati: '#0f172a', serit: '#22d3ee', fiyat: 140 },
    kristal: { ad: 'Kar Kristali', cephe: '#e2e8f0', cati: '#94a3b8', serit: '#7dd3fc', fiyat: -1, ozel: 'Kış Sezonu ödülü' },
    sera: { ad: 'Yeşil Çatı', cephe: '#e7efe3', cati: '#3f6212', serit: '#84cc16', fiyat: -1, ozel: 'Bahar Sezonu ödülü' },
    sahil: { ad: 'Sahil Deposu', cephe: '#f5f5f4', cati: '#0369a1', serit: '#38bdf8', fiyat: -1, ozel: 'Yaz Sezonu ödülü' },
    hasat: { ad: 'Hasat Ambarı', cephe: '#a8673a', cati: '#422006', serit: '#f59e0b', fiyat: -1, ozel: 'Sonbahar Sezonu ödülü' },
    altin: { ad: 'Altın Kule', cephe: '#f8fafc', cati: '#a16207', serit: '#f5c542', fiyat: -1, patron: true, ozel: 'Patron Kartı aktifken kullanılır' }
  };

  // Şans çarkı: olasılıklar ekranda gösterilir. Toplam 100.
  G.CARK = [
    { id: 'para1', ad: 'Para (30 dk kazanç)', olas: 30, renk: '#f59e0b' },
    { id: 'gem5', ad: '5 elmas', olas: 20, renk: '#38bdf8' },
    { id: 'bakim', ad: 'Ücretsiz filo bakımı', olas: 12, renk: '#22c55e' },
    { id: 'para2', ad: 'Büyük para (2 saat kazanç)', olas: 15, renk: '#fb923c' },
    { id: 'gem15', ad: '15 elmas', olas: 10, renk: '#0ea5e9' },
    { id: 'boost', ad: '15 dk 2 kat gelir', olas: 8, renk: '#a855f7' },
    { id: 'gem50', ad: '50 elmas', olas: 4, renk: '#2563eb' },
    { id: 'kaplama', ad: 'Nadir kaplama', olas: 1, renk: '#eab308' }
  ];

  G.GIRIS_ODUL = [
    { gem: 3, para: 0.5 }, { gem: 5, para: 0.5 }, { gem: 5, para: 1 }, { gem: 8, para: 1 },
    { gem: 10, para: 1.5 }, { gem: 12, para: 2 }, { gem: 30, para: 3 }
  ]; // para: saatlik kazanç katı (en az 25.000 ₺)

  // Mağaza ürünleri (fiyatlar App Store'dan okunur)
  G.URUN = {
    gem_s: { id: 'kh.gems.80', tip: 'tuketim', gem: 80, ad: 'Avuç dolusu elmas' },
    gem_m: { id: 'kh.gems.500', tip: 'tuketim', gem: 500, ad: 'Kese dolusu elmas', etiket: 'Popüler' },
    gem_l: { id: 'kh.gems.1200', tip: 'tuketim', gem: 1200, ad: 'Sandık dolusu elmas' },
    gem_xl: { id: 'kh.gems.3000', tip: 'tuketim', gem: 3000, ad: 'Kasa dolusu elmas', etiket: 'En avantajlı' },
    gem_xxl: { id: 'kh.gems.8000', tip: 'tuketim', gem: 8000, ad: 'Depo dolusu elmas' },
    reklamsiz: { id: 'kh.noads', tip: 'kalici', ad: 'Reklamsız' },
    baslangic: { id: 'kh.starter', tip: 'kalici', ad: 'Başlangıç Paketi' },
    patron: { id: 'kh.patron.monthly', tip: 'abonelik', ad: 'Patron Kartı (aylık)' }
  };

  // Elmasla alınanlar
  // Elmasla alınabilenler: kozmetik ve sınırlı hızlandırmalar. Doğrudan oyun parası veya gelir çarpanı satılmaz.
  G.ELMAS_MARKET = [
    { id: 'bakim', ad: 'Tüm filoya bakım', aciklama: 'Bütün araçlar anında %100 duruma gelir.', gem: 15, gunluk: 1 },
    { id: 'tamir', ad: 'Acil tamir ekibi', aciklama: 'Tamirdeki ve moladaki tüm araçlar hemen işe döner.', gem: 10, gunluk: 2 },
    { id: 'aday', ad: 'Yeni aday listesi', aciklama: 'İş başvurusu listesini hemen yeniler.', gem: 3, gunluk: 5 },
    { id: 'ilan', ad: 'Yeni ikinci el ilanları', aciklama: 'İkinci el pazarını hemen yeniler.', gem: 3, gunluk: 5 }
  ];
  // Şirket logoları (üst çubukta görünür). fiyat: elmas; -1: satılmaz, özel yolla gelir.
  G.LOGO = {
    kutu: { ad: 'Koli', simge: '📦', fiyat: 0 },
    kamyon: { ad: 'Kamyon', simge: '🚚', fiyat: 40 },
    yildiz: { ad: 'Yıldız', simge: '⭐', fiyat: 60 },
    roket: { ad: 'Roket', simge: '🚀', fiyat: 80 },
    simsek: { ad: 'Şimşek', simge: '⚡', fiyat: 80 },
    tac: { ad: 'Taç', simge: '👑', fiyat: 150 },
    kurucu: { ad: 'Kurucu', simge: '🏅', fiyat: -1, ozel: 'Başlangıç Paketiyle gelir' },
    patron: { ad: 'Patron', simge: '🎩', fiyat: -1, patron: true, ozel: 'Patron Kartı aktifken kullanılır' }
  };
  // Harita temaları: yalnızca görünüm, oyun etkisi yok.
  G.TEMA = {
    gece: { ad: 'Gece Mavisi', renk: '#1d2b48', fiyat: 0 },
    gunduz: { ad: 'Gündüz', renk: '#3b5b7a', fiyat: 80 },
    bozkir: { ad: 'Bozkır', renk: '#5a4a30', fiyat: 80 },
    orman: { ad: 'Orman', renk: '#1f4a35', fiyat: 100 },
    patron: { ad: 'Altın Gece', renk: '#3a3220', fiyat: -1, patron: true, ozel: 'Patron Kartı aktifken kullanılır' }
  };
  G.PATRON_GUNLUK_GEM = 15;
  // Rota politikası (hat başına). hiz: sefer hızı, risk: kaza/ceza/arıza olay olasılığı, yakit: yakıt tüketimi
  G.ROTA = {
    guvenli: { ad: 'Güvenli', ikon: '🛡️', hiz: 0.88, risk: 0.5, yakit: 1.08, aciklama: 'Daha uzun ama bakımlı yollar. Kaza, ceza ve arıza riski yarıya iner; seferler %12 yavaşlar.' },
    dengeli: { ad: 'Dengeli', ikon: '⚖️', hiz: 1, risk: 1, yakit: 1, aciklama: 'Süre ve risk arasında denge.' },
    hizli: { ad: 'Hızlı', ikon: '⚡', hiz: 1.12, risk: 1.6, yakit: 1.04, aciklama: 'En kısa yol. Seferler %12 hızlanır ama kaza, radar ve lastik riski %60 artar.' }
  };
  // Araç donanımları. oran: araç fiyatına oranla tek seferlik bedel (en az 'min' TL)
  G.DONANIM = {
    nav: { ad: 'Navigasyon', ikon: '🧭', oran: 0.015, min: 6000, aciklama: 'Yol çalışması ve trafik gecikmeleri yarıya iner, şehirlerarası seferler %5 hızlanır.' },
    sinir: { ad: 'Hız sınırlayıcı', ikon: '🚦', oran: 0.01, min: 4000, aciklama: 'Radar cezası neredeyse sıfırlanır, kaza riski %25 azalır. Araç %3 yavaşlar.' },
    kis: { ad: 'Kış lastiği', ikon: '❄️', oran: 0.012, min: 5000, aciklama: 'Karda mahsur kalma %70, lastik patlaması %30 azalır.' },
    kit: { ad: 'Yakıt tasarruf kiti', ikon: '⛽', oran: 0.02, min: 8000, aciklama: 'Yakıt gideri %10 düşer.' },
    kam: { ad: 'Araç kamerası', ikon: '📹', oran: 0.006, min: 3000, aciklama: 'Mazot ve kargo hırsızlığı büyük ölçüde azalır; kazada onarım masrafının %20\'si karşı taraftan alınır.' },
    sogutucu: { ad: 'Soğutucu', ikon: '🧊', oran: 0.035, min: 22000, aciklama: 'Soğuk zincir anlaşmaları için gerekir: anlaşmanın şubesinde en az bir soğutuculu araç olmalı.' },
    raf: { ad: 'Raf sistemi', ikon: '🗄️', oran: 0.02, min: 6000, yerel: true, aciklama: 'Şehir içi dağıtım kapasitesi %10 artar.' }
  };
  G.donanimFiyat = (tip, k) => Math.round(Math.max(G.DONANIM[k].min, G.ARAC[tip].fiyat * G.DONANIM[k].oran) / 100) * 100;
  // Kasko paketleri (araç başına). prim: araç fiyatının günlük oranı; kapsam: onarım masrafının ödenen payı
  G.KASKO = {
    temel: { ad: 'Temel', prim: 0.00025, kapsam: 0.6, muafiyet: 5000, aciklama: 'Ucuz prim, onarımın %60\'ı; her hasarda ilk 5.000 ₺ senden.' },
    standart: { ad: 'Standart', prim: 0.0004, kapsam: 0.8, muafiyet: 0, aciklama: 'Onarımın %80\'i, muafiyet yok.' },
    tam: { ad: 'Tam', prim: 0.0006, kapsam: 0.95, muafiyet: 0, aciklama: 'Onarımın %95\'i, muafiyet yok.' }
  };
  G.TRAFIK_SIGORTA = 0.0003; // zorunlu trafik sigortası + vergi, her araçta
  // Yük sigortası: prim teslimat gelirinin oranı; kapsam: tazminatın ödenen payı
  G.YUK_SIGORTA = {
    yok: { ad: 'Sigortasız', oran: 0, aciklama: 'Hasar ve kayıp tazminatlarının hepsini sen ödersin.' },
    hassas: { ad: 'Hassas gönderiler', oran: 0.003, aciklama: 'Kırılabilir ve hassas gönderilerin hasar tazminatının %90\'ı karşılanır. Kaza ve hırsızlık kapsam dışı.' },
    tum: { ad: 'Tüm gönderiler', oran: 0.007, aciklama: 'Hasar, kazada yük kaybı ve kargo hırsızlığı tazminatlarının %90\'ı karşılanır.' }
  };
  // Depo: şubede bekleyebilecek paket sınırı (seviye 1-5); ayırım bandı +%40
  G.DEPO_KAP = [0, 3000, 7000, 15000, 30000, 55000];
  G.DEPO_KAT = [0, 0, 1, 2.5, 5, 10];
  G.AYIRIM = { taban: 1200000, kap: 1.4, minDepo: 2 };
  // Rakip şirketler (oyuncuyla aynı ekonomik kurallar: gelirleri pazar paylarından, giderleri şubelerinden)
  G.RAKIP_TANIM = [
    { id: 'yildirim', ad: 'Yıldırım Kargo', renk: '#ef4444', strateji: 'ucuz', fiyat: 0.88, kalite: 52, marka: 62, kasa: 60e6,
      bas: { istanbul: 3, ankara: 2, izmir: 2, bursa: 1, antalya: 1, adana: 1, konya: 1, gaziantep: 1 }, aciklama: 'Ucuz fiyatla her yerde. Hızla büyür ama hizmet kalitesi düşük.' },
    { id: 'anadolu', ad: 'Anadolu Ekspres', renk: '#22c55e', strateji: 'bolgesel', bolge: ['ic-anadolu', 'karadeniz'], fiyat: 1.0, kalite: 66, marka: 55, kasa: 40e6,
      bas: { ankara: 2, kayseri: 2, konya: 1, samsun: 2, trabzon: 1, sivas: 1, eskisehir: 1 }, aciklama: 'İç Anadolu ve Karadeniz\'de güçlü bölgesel firma.' },
    { id: 'prestij', ad: 'Prestij Lojistik', renk: '#a78bfa', strateji: 'kalite', fiyat: 1.14, kalite: 82, marka: 70, kasa: 80e6,
      bas: { istanbul: 3, ankara: 2, izmir: 2, antalya: 1, bursa: 1, kocaeli: 1 }, aciklama: 'Pahalı ama güvenilir. Büyük şehirlerde kurumsal müşterileri hedefler.' }
  ];
  // Kargo türleri (kurumsal anlaşmalarla gelir). fiyat: paket ücreti çarpanı, hassas: hasar riskli pay, sure: teslim hedefi (saat)
  G.KARGO_TUR = {
    normal: { ad: 'Normal', ikon: '📦', fiyat: 1, hassas: 0.15, sure: 30, prestij: 0, aciklama: 'Standart gönderiler.' },
    kirilabilir: { ad: 'Kırılabilir', ikon: '🥂', fiyat: 1.25, hassas: 0.6, sure: 30, prestij: 0, aciklama: 'Hasar riski yüksek: dikkatli kuryeler ve yük sigortası önemli.' },
    acil: { ad: 'Acil', ikon: '⚡', fiyat: 1.4, hassas: 0.1, sure: 14, prestij: 200, aciklama: 'Teslim süresi yarı yarıya kısa. Dağıtım kapasitesi bol olmalı.' },
    soguk: { ad: 'Soğuk zincir', ikon: '❄️', fiyat: 1.5, hassas: 0.15, sure: 24, prestij: 200, gerek: 'sogutucu', aciklama: 'Şubede en az bir soğutuculu araç gerekir; yoksa her gün ceza kesilir.' },
    degerli: { ad: 'Değerli', ikon: '💎', fiyat: 1.8, hassas: 0.35, sure: 30, prestij: 600, aciklama: 'Elektronik, mücevher. Yüksek ücret, yüksek hasar tazminatı; prestij ister.' }
  };
  // Prestij kademeleri (puan 0-1000)
  G.PRESTIJ_KADEME = [{ min: 0, ad: 'Yerel' }, { min: 200, ad: 'Bölgesel' }, { min: 400, ad: 'Ulusal' }, { min: 600, ad: 'Kurumsal' }, { min: 800, ad: 'Sektör lideri' }];
  // İhaleye çıkan büyük müşteriler (sektör, kargo türü)
  G.IHALE_FIRMA = [
    { ad: 'Market Zinciri', sektor: 'Perakende', tur: 'normal' }, { ad: 'Hızlı Sepet e-Ticaret', sektor: 'E-ticaret', tur: 'acil' },
    { ad: 'Teknosa-Elektronik', sektor: 'Elektronik', tur: 'degerli' }, { ad: 'Medilog İlaç', sektor: 'İlaç ve sağlık', tur: 'soguk' },
    { ad: 'Oto Yedek Parça A.Ş.', sektor: 'Otomotiv', tur: 'normal' }, { ad: 'Cam ve Seramik Sanayi', sektor: 'Sanayi', tur: 'kirilabilir' }
  ];
  // Kurumsal yatırımlar: şirket genelinde kalıcı, kademeli iyileştirmeler. İnşaat gerçek zamanlıdır, aynı anda tek inşaat yürür.
  // etki: her kademede uygulanan çarpan (ör. yakit 0.95 → kademe 2'de 0.95² ≈ %9,75 indirim)
  G.YATIRIM = {
    atolye:   { ikon: '🔧', ad: 'Merkezi Bakım Atölyesi', seviye: 6,  fiyat: [5e6, 18e6, 50e6],  saat: [2, 6, 12],  etki: { bakim: 0.88 }, aciklama: 'Bakım ve onarım masrafları her kademede %12 düşer.' },
    akademi:  { ikon: '🎓', ad: 'Şoför Akademisi',        seviye: 8,  fiyat: [8e6, 25e6, 70e6],  saat: [3, 8, 16],  etki: { risk: 0.88 },  aciklama: 'Kaza, arıza, ceza ve hırsızlık olasılığı her kademede %12 düşer.' },
    yazilim:  { ikon: '💻', ad: 'Takip Yazılımı ve Çağrı Merkezi', seviye: 9, fiyat: [10e6, 30e6, 90e6], saat: [3, 8, 16], etki: { talep: 1.04 }, aciklama: 'Müşteri memnuniyeti artar; tüm şehirlerde gönderi talebi her kademede %4 yükselir.' },
    merkez:   { ikon: '🏢', ad: 'Genel Müdürlük Binası',  seviye: 10, fiyat: [20e6, 60e6, 150e6, 350e6], saat: [4, 10, 18, 30], etki: { yonetim: 0.88, anlasma: 1 }, aciklama: 'Genel yönetim gideri her kademede %12 düşer, aynı anda yürütebileceğin anlaşma sayısı 1 artar.' },
    yakit:    { ikon: '⛽', ad: 'Akaryakıt İstasyonu Ağı', seviye: 12, fiyat: [15e6, 45e6, 120e6], saat: [4, 10, 18], etki: { yakit: 0.95 }, aciklama: 'Tüm araçların yakıt gideri her kademede %5 düşer.' },
    ges:      { ikon: '☀️', ad: 'Çatı Güneş Enerjisi (GES)', seviye: 15, fiyat: [25e6, 70e6, 180e6], saat: [6, 12, 24], etki: { kira: 0.92 }, aciklama: 'Şube elektrik ve kira giderleri her kademede %8 düşer.' }
  };
  // Ulusal reklam kampanyası: tekrar alınabilen, süreli talep artışı (şube sayısıyla pahalanır)
  G.KAMPANYA = { seviye: 7, gun: 14, carpan: 1.08, taban: 1.5e6, subeBasi: 3.5e5 };
  // Yöneticiler: belirli işleri senin yerine yapan üst düzey çalışanlar. Maaş günlüktür; yıldız (1–5) başarıyı ve maaşı belirler.
  G.YONETICI = {
    filo:      { ikon: '🧰', ad: 'Filo Müdürü',        seviye: 4, maas: 9000,  gorev: 'Arızalanan araçları beklemeden servise gönderir, şoförsüz kalan araçlara şoför bulur. Bakım masrafını yıldız başına %2 düşürür.' },
    operasyon: { ikon: '🧭', ad: 'Operasyon Müdürü',   seviye: 5, maas: 14000, gorev: 'Kriz anlarında senin politikana göre karar verir, kârlı spot yükleri kabul eder.' },
    satis:     { ikon: '🤝', ad: 'Satış Müdürü',       seviye: 6, maas: 18000, gorev: 'Uygun kurumsal anlaşma tekliflerini kabul eder ve ihalelere teklif verir. Yeni tekliflerde fiyatı yıldız başına %1 artırır.' },
    ik:        { ikon: '🧑‍💼', ad: 'İnsan Kaynakları Müdürü', seviye: 7, maas: 11000, gorev: 'Çalışan memnuniyetini korur, istifaları azaltır; memnuniyeti çok düşen çalışana küçük zam yapar.' },
    finans:    { ikon: '📊', ad: 'Finans Müdürü',      seviye: 9, maas: 20000, gorev: 'Kasada fazla para birikince kredileri erken kapatır. Yeni kredilerde faizi yıldız başına %3 düşürür.' }
  };
  // Yöneticilerin uyacağı politikalar (ilk değer varsayılan)
  G.POLITIKA = {
    kriz:    { ad: 'Kriz kararları', yon: 'operasyon', sec: [['sor', 'Bana sor'], ['tasarruf', 'Tasarruflu'], ['dengeli', 'Dengeli'], ['guvenli', 'Güvenli']], aciklama: { sor: 'Kararları sen verirsin.', tasarruf: 'Hep en ucuz seçenek seçilir.', dengeli: 'Önlem, maliyeti günlük kazancının yarısını geçmiyorsa alınır.', guvenli: 'Para yettikçe hep önlem alınır.' } },
    spot:    { ad: 'Spot yükler', yon: 'operasyon', sec: [['kapali', 'Kapalı'], ['karli', 'Kârlı olanlar'], ['hepsi', 'Hepsi']], aciklama: { kapali: 'Spot yükleri sen seçersin.', karli: 'Paket başı 220 ₺ ve üstü ödeyenler alınır.', hepsi: 'Kapasite yettikçe hepsi alınır.' } },
    anlasma: { ad: 'Kurumsal teklifler', yon: 'satis', sec: [['kapali', 'Kapalı'], ['secici', 'Seçici'], ['hepsi', 'Hepsi']], aciklama: { kapali: 'Teklifleri sen değerlendirirsin.', secici: 'Yalnızca şartları karşılanan ve hedefi şubenin günlük gönderisinin %40\'ını geçmeyenler.', hepsi: 'Şartları karşılanan her teklif.' } },
    ihale:   { ad: 'İhaleler', yon: 'satis', sec: [['kapali', 'Kapalı'], ['temkinli', 'Temkinli'], ['agresif', 'Agresif']], aciklama: { kapali: 'İhalelere sen teklif verirsin.', temkinli: 'Piyasa fiyatından teklif verilir.', agresif: 'Piyasanın %10 altında teklif verilir.' } },
    kredi:   { ad: 'Kredi kapama', yon: 'finans', sec: [['kapali', 'Kapalı'], ['acik', 'Açık']], aciklama: { kapali: 'Kredileri sen kapatırsın.', acik: 'Kasa kalan borcun 3 katını geçince kredi erken kapatılır.' } }
  };
  // Haftalık etkinlikler: her gerçek hafta (Pazartesi–Pazar) sırayla biri açılır. etki: hafta boyunca geçerli çarpan.
  // gorev: o haftanın özel işi (gorevIlerle türü); her biri gorevPuan kazandırır (haftalık tavanla)
  G.ETKINLIK = [
    { id: 'karacuma', ikon: '🛍️', ad: 'Kara Cuma Yoğunluğu', aciklama: 'E-ticaret patladı: tüm şehirlerde gönderi talebi %20 fazla.', etki: { talep: 1.2 }, gorev: 'zamaninda', gorevAd: 'Zamanında teslim edilen her 500 paket', gorevBirim: 500, gorevPuan: 6 },
    { id: 'bakim', ikon: '🔧', ad: 'Filo Bakım Haftası', aciklama: 'Servislerde kampanya: bakım ve onarım %30 ucuz.', etki: { bakim: 0.7 }, gorev: 'bakim', gorevAd: 'Yapılan her bakım', gorevBirim: 1, gorevPuan: 8 },
    { id: 'buyume', ikon: '🏗️', ad: 'Büyüme Haftası', aciklama: 'Belediyeler hızlandı: ruhsat süreleri %25 kısa.', etki: { ruhsat: 0.75 }, gorev: 'sube', gorevAd: 'Açılan ya da yükseltilen her şube', gorevBirim: 1, gorevPuan: 25 },
    { id: 'bayram', ikon: '🎁', ad: 'Bayram Kargoları', aciklama: 'Hediye gönderileri arttı: talep %10 fazla.', etki: { talep: 1.1 }, gorev: 'teslim', gorevAd: 'Teslim edilen her 1.000 paket', gorevBirim: 1000, gorevPuan: 6 },
    { id: 'kis', ikon: '❄️', ad: 'Kış Seferi', aciklama: 'Yollar karlı: hatlarda araçlar %8 yavaş. Hat seferlerini aksatmayan kazanır.', etki: { hiz: 0.92 }, gorev: 'hat', gorevAd: 'Kurulan her hat ya da hatta görevlendirilen her araç', gorevBirim: 1, gorevPuan: 15 },
    { id: 'personel', ikon: '🤝', ad: 'İstihdam Haftası', aciklama: 'İşe alım teşviki: çalışan maaşları %10 daha düşük.', etki: { maas: 0.9 }, gorev: 'personel', gorevAd: 'İşe alınan her çalışan', gorevBirim: 1, gorevPuan: 4 }
  ];
  // Etkinlik puan kademeleri ve ödülleri. Altın ödülünün ilk kazanılışında satılmayan "Gece Yıldızı" kaplaması verilir.
  G.ETKINLIK_KADEME = [
    { id: 'bronz', ad: 'Bronz', ikon: '🥉', puan: 150, gem: 15 },
    { id: 'gumus', ad: 'Gümüş', ikon: '🥈', puan: 450, gem: 35 },
    { id: 'altin', ad: 'Altın', ikon: '🥇', puan: 900, gem: 60, kozmetik: ['kaplama', 'gece'] }
  ];
  G.ETKINLIK_GUN_TAVAN = 200;
  // Sezonlar: 4 haftada bir değişir. Ödül yolu ücretsizdir; puan etkinlik puanlarından ve günlük girişten gelir.
  G.SEZON = [
    { id: 'kis', ikon: '❄️', ad: 'Kış Sezonu', kaplama: 'kis', bina: 'kristal' },
    { id: 'bahar', ikon: '🌷', ad: 'Bahar Sezonu', kaplama: 'bahar', bina: 'sera' },
    { id: 'yaz', ikon: '☀️', ad: 'Yaz Sezonu', kaplama: 'yaz', bina: 'sahil' },
    { id: 'sonbahar', ikon: '🍂', ad: 'Sonbahar Sezonu', kaplama: 'sonbahar', bina: 'hasat' }
  ];
  G.SEZON_HAFTA = 4;
  // 20 kademe, her 150 puanda bir. 10. kademe sezon kaplaması, 20. kademe sezon binası; diğerleri elmas.
  G.SEZON_KADEME = Array.from({ length: 20 }, (_, i) => ({ puan: (i + 1) * 150, gem: i === 9 || i === 19 ? 0 : [5, 5, 8, 5, 10, 5, 8, 5, 12][i % 9] + (i >= 10 ? 4 : 0), kozmetik: i === 9 ? 'kaplama' : i === 19 ? 'bina' : null })); // bir gerçek günde kazanılabilecek en fazla puan
  // Uluslararası kapılar: sınır kapıları (kara) ve limanlar (deniz, Ro-Ro gemisiyle tır taşıma).
  // km: tek yön ortalama sefer uzaklığı; bekle: gümrük ve gemi bekleme (saat); fiyat: paket başı (₺, kur 1.0'da); talep: günlük paket (taban)
  G.KAPI = {
    kapikule:  { ad: 'Kapıkule Sınır Kapısı', il: 'edirne',   tur: 'kara',  hedef: 'Avrupa Birliği', bayrak: '🇪🇺', km: 1400, bekle: 10, fiyat: 900, talep: 4500, acilis: 60e6 },
    sarp:      { ad: 'Sarp Sınır Kapısı',     il: 'artvin',   tur: 'kara',  hedef: 'Kafkasya',       bayrak: '🏔️', km: 700,  bekle: 8,  fiyat: 650, talep: 2000, acilis: 30e6 },
    gurbulak:  { ad: 'Gürbulak Sınır Kapısı', il: 'agri',     tur: 'kara',  hedef: 'İran',           bayrak: '🌄', km: 1100, bekle: 14, fiyat: 700, talep: 2500, acilis: 35e6 },
    habur:     { ad: 'Habur Sınır Kapısı',    il: 'sirnak',   tur: 'kara',  hedef: 'Irak',           bayrak: '🏜️', km: 600,  bekle: 16, fiyat: 620, talep: 3000, acilis: 30e6 },
    ambarli:   { ad: 'Ambarlı Limanı',        il: 'istanbul', tur: 'deniz', hedef: 'Karadeniz ülkeleri', bayrak: '⚓', km: 900, bekle: 20, fiyat: 760, talep: 4000, acilis: 80e6 },
    alsancak:  { ad: 'Alsancak Limanı',       il: 'izmir',    tur: 'deniz', hedef: 'Akdeniz Avrupası', bayrak: '⚓', km: 1300, bekle: 22, fiyat: 880, talep: 3500, acilis: 70e6 },
    mersin:    { ad: 'Mersin Limanı',         il: 'mersin',   tur: 'deniz', hedef: 'Orta Doğu ve Kuzey Afrika', bayrak: '⚓', km: 1000, bekle: 20, fiyat: 720, talep: 4000, acilis: 70e6 }
  };
  G.ULUSLARARASI = { seviye: 26, subeSeviye: 3, gumrukPaket: 35, roroKm: 1.8 }; // gümrük: paket başı; Ro-Ro: km başı tır başına gemi ücreti (₺ × tır yakıt/km)
  G.EKSPERTIZ = { oran: 0.015, min: 3000, indirim: 0.15 };
  G.KUSUR = { motor: 'Motor sorunlu: arıza riski iki katı', sasi: 'Şasi hasarlı: gerçek durum %25 daha kötü', km: 'Kilometresi düşürülmüş: araç sanıldığından yaşlı' };
  // Gerçek zamanlı süreler (uygulama kapalıyken de işler). Sıfır araç teslimatı, dakika.
  G.TESLIM_DK = { moto: 5, panelvan: 15, kamyonet: 20, epanel: 20, kamyon: 40, tir: 60, ucak: 240 };
  // Hızlandırma: reklamla −30 dk (günde 5), elmasla kalan her 10 dk için 1 elmas (günde 10 kez)
  G.HIZLANDIR = { gemDk: 10, gunlukGem: 10, reklamDk: 30, gunlukReklam: 5 };
  // Başlangıç Paketi: ağırlıklı kozmetik, küçük sermaye desteği. Yalnızca oyunun ilk döneminde gösterilir.
  G.BASLANGIC_PAKET = { gem: 250, para: 250000, kaplama: 'lacivert', logo: 'kurucu', gosterGun: 14, gosterSeviye: 6 };

  G.BOLGE = {
    marmara: 'Marmara', ege: 'Ege', akdeniz: 'Akdeniz', 'ic-anadolu': 'İç Anadolu',
    karadeniz: 'Karadeniz', 'dogu-anadolu': 'Doğu Anadolu', 'guneydogu-anadolu': 'Güneydoğu Anadolu'
  };

  G.BASARIM = [
    { id: 'p1k', ad: 'İlk bin paket', kosul: s => s.ist.teslim >= 1000, gem: 10 },
    { id: 'p10k', ad: '10 bin paket', kosul: s => s.ist.teslim >= 10000, gem: 20 },
    { id: 'p100k', ad: '100 bin paket', kosul: s => s.ist.teslim >= 100000, gem: 40 },
    { id: 'p1m', ad: 'Milyonluk ağ', kosul: s => s.ist.teslim >= 1000000, gem: 80 },
    { id: 'p10m', ad: '10 milyon paket', kosul: s => s.ist.teslim >= 10000000, gem: 150 },
    { id: 's2', ad: 'İkinci şube', kosul: s => Object.keys(s.sube).length >= 2, gem: 10 },
    { id: 's5', ad: '5 şehir', kosul: s => Object.keys(s.sube).length >= 5, gem: 20 },
    { id: 's15', ad: '15 şehir', kosul: s => Object.keys(s.sube).length >= 15, gem: 40 },
    { id: 's40', ad: 'Yarım Türkiye', kosul: s => Object.keys(s.sube).length >= 40, gem: 80 },
    { id: 's81', ad: '81 il, tek hat', kosul: s => Object.keys(s.sube).length >= 81, gem: 300 },
    { id: 'bolge7', ad: '7 bölgenin hepsinde', kosul: s => new Set(Object.keys(s.sube).map(i => G.IL[i].region)).size >= 7, gem: 50 },
    { id: 'hat1', ad: 'İlk hat', kosul: s => s.hat.length >= 1, gem: 10 },
    { id: 'hat10', ad: '10 hat', kosul: s => s.hat.length >= 10, gem: 30 },
    { id: 'hat30', ad: 'Örümcek ağı', kosul: s => s.hat.length >= 30, gem: 60 },
    { id: 'a10', ad: '10 araçlık filo', kosul: s => s.arac.length >= 10, gem: 10 },
    { id: 'a50', ad: '50 araçlık filo', kosul: s => s.arac.length >= 50, gem: 30 },
    { id: 'a200', ad: '200 araçlık filo', kosul: s => s.arac.length >= 200, gem: 80 },
    { id: 'tir', ad: 'İlk tır', kosul: s => s.arac.some(a => a.tip === 'tir'), gem: 20 },
    { id: 'ucak', ad: 'Gökyüzü de bizim', kosul: s => s.arac.some(a => a.tip === 'ucak'), gem: 100 },
    { id: 'merkez', ad: 'İlk aktarma merkezi', kosul: s => Object.values(s.sube).some(b => b.merkez), gem: 25 },
    { id: 'sube5', ad: 'Dev şube', kosul: s => Object.values(s.sube).some(b => b.seviye >= 5), gem: 30 },
    { id: 'kurumsal', ad: 'İlk kurumsal müşteri', kosul: s => s.ist.anlasma >= 1, gem: 15 },
    { id: 'itibar90', ad: 'Güvenilir marka', kosul: s => s.itibar >= 90, gem: 40 },
    { id: 'm10', ad: '10 milyon kasada', kosul: s => s.para >= 10e6, gem: 15 },
    { id: 'm100', ad: '100 milyon kasada', kosul: s => s.para >= 100e6, gem: 40 },
    { id: 'm1b', ad: 'Milyarder', kosul: s => s.para >= 1e9, gem: 100 },
    { id: 'p50', ad: '50 kişilik ekip', kosul: s => s.per.length >= 50, gem: 25 },
    { id: 'gun30', ad: '30. gün', kosul: s => s.gun >= 30, gem: 15 },
    { id: 'gun100', ad: '100. gün', kosul: s => s.gun >= 100, gem: 40 },
    { id: 'gun365', ad: 'Bir yıl doldu', kosul: s => s.gun >= 365, gem: 100 }
  ];

  G.IL = {};
  (G.ILLER || []).forEach(i => { G.IL[i.id] = i; });
})(window);
