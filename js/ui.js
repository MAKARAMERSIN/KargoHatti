/* Kargo Hattı - arayüz */
(function (G) {
  'use strict';
  const SITE = 'https://makaramersin.github.io/KargoHatti';
  const DESTEK = 'mailto:mehmetalpturkkaramersin@outlook.com.tr?subject=Kargo%20Hatt%C4%B1%20destek';
  const SURUM = '1.0';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const P = G.para, N = G.sayi;
  const bugunTarih = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  // Günlük ödül hakkı: yeni bir takvim günü olmalı ve cihaz saati geri alınmamış olmalı.
  const gunlukHak = son => G.saatGuvenilir(S) && (!son || bugunTarih() > son);
  const ilAd = il => G.IL[il] ? G.IL[il].name : il;
  const yerAd = (s, y) => y.t === 'u' ? ((G.KAPI[y.id] || {}).ad || 'Yurt dışı') + ' seferinde' : y.t === 'a' ? (() => { const x = (s.tahsis || []).find(z => z.id === y.id); return (x ? x.firma : 'Firma') + ' kiralamasında'; })() : y.t === 'g' ? 'Garajda (boşta)' : y.t === 's' ? ilAd(y.il) + ' şubesi' : (() => { const h = s.hat.find(x => x.id === y.id); return h ? ilAd(h.a) + ' ⇄ ' + ilAd(h.b) + ' hattı' : 'Hat'; })();
  const sure = ms => { const d = Math.max(0, Math.round(ms / 1000)); const sa = Math.floor(d / 3600), dk = Math.floor(d % 3600 / 60), sn = d % 60; return sa ? `${sa} sa ${dk} dk` : `${dk}:${String(sn).padStart(2, '0')}`; };
  const yuzde = x => '%' + Math.round(x * 100);

  let S = null;
  const UI = { sekme: 'harita', filo: 'arac', ag: 'sube', filtre: 'tum', limit: 50, sheet: null, modalAcik: false, secIl: null, vb: null, dokunma: 0, sonYenile: 0, sonKayit: 0, sonUst: 0, kayitBekliyor: false, gorevSekme: 'gunluk', ilAra: '' };

  // ================== Başlangıç ==================
  async function basla() {
    G.DurumCubugu();
    let k = null;
    try { k = await G.Depo.yukle(); } catch (e) { k = null; }
    if (k && k.sube && Object.keys(k.sube).length) {
      S = G.kayitDuzelt(k); G.S = S;
      anaKur();
      if (G.Depo.durum === 'yedek') setTimeout(() => modal(`<div class="buyuk">🛟</div><h2>Kayıt kurtarıldı</h2><p>Son kayıt okunamadı, bir önceki sağlam kayıt açıldı. Son birkaç dakikalık ilerleme eksik olabilir.</p><button class="btn tam" data-a="modalKapat">Tamam</button>`), 300);
      else setTimeout(() => cevrimdisiKontrol(), 400);
      if (S.tut.adim >= 1) servisleriBaslat();
    } else {
      baslangicEkrani();
      if (G.Depo.durum === 'bozuk') setTimeout(() => modal(`<div class="buyuk">⚠️</div><h2>Kayıt okunamadı</h2><p>Önceki kaydın ve yedeği açılamadı. Bozuk kopya cihazda ayrıca saklandı; silinmedi. Destek için bize yazabilirsin.</p><div class="btnler"><a class="btn ikincil" href="${DESTEK}">Destek</a><button class="btn" data-a="modalKapat">Tamam</button></div>`), 300);
    }
    G.UygulamaOlaylari(duraklat, devam); G.UI_devam = devam;
    document.addEventListener('click', tikla);
    document.addEventListener('pointermove', grafikImlec, { passive: true }); document.addEventListener('pointerdown', grafikImlec, { passive: true });
    document.addEventListener('pointerdown', () => { UI.dokunma = performance.now(); }, true);
    document.addEventListener('scroll', () => { UI.dokunma = performance.now(); }, true);
    document.addEventListener('change', degisti);
    document.addEventListener('input', yazildi);
    $('#perde').addEventListener('click', () => { if (UI.sheet && performance.now() - (UI.sheetAcilis || 0) > 450) sheetKapat(); });
    requestAnimationFrame(dongu);
  }

  let servislerBasladi = false;
  async function servisleriBaslat() {
    if (servislerBasladi) return; servislerBasladi = true;
    try { await G.Satin.baslat(); } catch (e) { /* yoksay */ }
    try { await G.Reklam.baslat(); } catch (e) { /* yoksay */ }
  }

  function baslangicEkrani() {
    const iller = G.ILLER.slice().sort((a, b) => a.name.localeCompare(b.name, 'tr'));
    UI.basIl = UI.basIl || null;
    $('#app').innerHTML = `<div class="baslangic">
      <div class="logo"><div class="k">📦</div><div><h1>Kargo Hattı</h1><p>Kendi kargo şirketini kur, Türkiye'yi bağla.</p></div></div>
      <div class="kart">
        <b>Şirketinin adı</b>
        <input id="sirketAd" maxlength="24" value="${esc(UI.basAd || 'Kargo Hattı')}" style="margin-top:8px">
      </div>
      <div class="kart" style="flex:1;display:flex;flex-direction:column;min-height:0">
        <b>Merkez şehrini seç</b>
        <div class="kucuk">İlk şuben burada açılır. Büyük şehirde talep çok ama rekabet ve masraf da yüksek. Her şehirden başlanabilir.</div>
        <input id="ilAraBas" placeholder="Şehir ara…" style="margin-top:8px" value="${esc(UI.ilAra)}">
        <div class="ilsec" id="ilListeBas">${ilListeHTML(iller)}</div>
        <button class="btn tam ${UI.basIl ? '' : 'kapali'}" data-a="oyunBaslat">${UI.basIl ? esc(ilAd(UI.basIl)) + ' ile başla' : 'Bir şehir seç'}</button>
      </div>
      <p class="kucuk" style="text-align:center">Devam ederek <a href="#" data-a="link" data-x="kosullar">Kullanım Koşulları</a>'nı ve <a href="#" data-a="link" data-x="gizlilik">Gizlilik Politikası</a>'nı kabul etmiş olursun.</p>
    </div>`;
  }
  function ilListeHTML(iller) {
    const q = UI.ilAra.toLocaleLowerCase('tr');
    return iller.filter(i => !q || i.name.toLocaleLowerCase('tr').includes(q)).map(i =>
      `<button data-a="basIl" data-x="${i.id}" class="${UI.basIl === i.id ? 'on' : ''}"><span>${String(i.plate).padStart(2, '0')} · ${esc(i.name)}</span><span class="kucuk">${(i.pop / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} Mn kişi</span></button>`).join('');
  }

  // ================== Ana iskelet ==================
  function anaKur() {
    $('#app').innerHTML = `
      <div class="ust">
        <div class="satir">
          <button class="logo-rozet" data-a="git" data-x="market" data-v="logo" aria-label="Şirket logosu"></button>
          <span class="chip para" data-a="git" data-x="finans">💰 <span data-v="para"></span></span>
          <span class="chip gem" data-a="git" data-x="market">💎 <span data-v="gem"></span></span>
          <div class="sv" data-a="seviyeBilgi"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" fill="none" stroke="#273857" stroke-width="4"/><circle id="svHalka" cx="18" cy="18" r="15" fill="none" stroke="#ff7a1a" stroke-width="4" stroke-linecap="round" stroke-dasharray="94.2" stroke-dashoffset="94.2" transform="rotate(-90 18 18)"/></svg><b data-v="seviye"></b></div>
          <div class="bosluk"></div>
          <button class="ikonbtn" data-a="gorevler">🎯<span class="rozet gizli" data-v="gorevRozet"></span></button>
          <button class="ikonbtn" data-a="ayarlar">⚙️</button>
        </div>
        <div class="satir" style="margin-top:6px">
          <span class="saat" data-v="saat"></span>
          <div class="hizlar" id="hizlar">${G.HIZLAR.map(h => `<button data-a="hiz" data-x="${h}">${h === 0 ? "❚❚" : h + "x"}</button>`).join('')}</div>
          <div class="bosluk"></div>
          <span class="pill boost gizli" data-v="boost"></span>
          <button class="pill karar gizli" data-a="olayAc" data-v="karar">⚠ Karar</button>
        </div>
      </div>
      <main id="main"></main>
      <nav class="alt">
        ${[['harita', '🗺️', 'Harita'], ['filo', '🚚', 'Filo'], ['ag', '🔗', 'Ağ'], ['finans', '📊', 'Finans'], ['market', '💎', 'Market']].map(([k, i, a]) => `<button data-a="git" data-x="${k}" id="nav-${k}"><span class="i">${i}</span>${a}<span class="rozet gizli" data-v="nav-${k}"></span></button>`).join('')}
      </nav>`;
    S.ayar.hiz = S.ayar.hiz == null ? 1 : S.ayar.hiz;
    git(UI.sekme);
    ustGuncelle();
    if (S.tut.adim === 0) setTimeout(hosgeldin, 300);
  }

  function git(sekme, alt) {
    if (sekme === 'filo' && alt) UI.filo = alt;
    if (sekme === 'ag' && alt) UI.ag = alt;
    if (UI.sekme !== sekme) UI.limit = 50;
    UI.sekme = sekme;
    document.querySelectorAll('nav.alt button').forEach(b => b.classList.toggle('on', b.id === 'nav-' + sekme));
    const m = $('#main');
    if (sekme === 'harita' && haritaDisi()) { m.innerHTML = `<div class="ekran" id="ekran"></div>`; ekranYenile(true); }
    else if (sekme === 'harita') { m.innerHTML = haritaHTML(); haritaKur(); }
    else { m.innerHTML = `<div class="ekran" id="ekran"></div>`; ekranYenile(true); }
  }

  function ekranYenile(zorla) {
    if (!S) return;
    if (UI.sekme === 'harita' && !haritaDisi()) { haritaGuncelle(); haritaAltGuncelle(); return; }
    const e = $('#ekran'); if (!e) return;
    if (!zorla && performance.now() - UI.dokunma < 1200) return;
    const st = e.scrollTop;
    if (!zorla && document.activeElement && document.activeElement.tagName === 'SELECT') return;
    const f = { harita: UI.haritaMod === 'yonetim' ? yonetimHTML : operasyonHTML, filo: filoHTML, ag: agHTML, finans: finansHTML, market: marketHTML }[UI.sekme];
    const html = f(); if (!zorla && html === UI.sonEkranHtml) return; UI.sonEkranHtml = html;
    e.innerHTML = html;
    e.scrollTop = st;
    if (window.G3D && !UI.sheet) G3D.bagla(e);
  }

  // ================== Döngü ==================
  let onceki = performance.now();
  function dongu(t) {
    const dt = Math.min(1000, t - onceki); onceki = t;
    if (S && !document.hidden) {
      const hiz = S.ayar.hiz || 0;
      if (hiz > 0 && !UI.modalAcik) G.ilerle(S, dt / G.SAAT_MS * hiz);
      S.oyunSuresi += dt / 1000;
      bildirimleriIsle();
      if (t - UI.sonUst > 400) { UI.sonUst = t; if (G.zamanlayiciKontrol(S)) { UI.haritaImza = ''; kaydet(); } ustGuncelle(); }
      if (t - UI.sonYenile > 2000 && t - UI.dokunma > 1500) { UI.sonYenile = t; ekranYenile(false); if (UI.sheet && UI.sheet.canli) sheetYenile(true); }
      if (t - UI.sonKayit > 10000) { UI.sonKayit = t; kaydet(); }
      if (UI.sekme === 'harita' && !haritaDisi()) haritaAnimasyon(t);
    }
    requestAnimationFrame(dongu);
  }
  function kaydet() { if (!S) return Promise.resolve(false); S.sonAktif = Date.now(); G.saatKontrol(S); return G.Depo.kaydet(S); }
  G.kaydetHemen = kaydet;
  function duraklat() { if (!S) return; kaydet(); G.Bildirim.planla(S); }
  let sonHakKontrol = 0;
  function devam() {
    if (!S) return; onceki = performance.now(); G.Bildirim.iptal(); cevrimdisiKontrol();
    // Abonelik durumunu StoreKit'ten tazele (en fazla 10 dakikada bir)
    if (servislerBasladi && Date.now() - sonHakKontrol > 10 * 60e3) { sonHakKontrol = Date.now(); G.Satin.haklariYenile(true).then(() => ekranYenile(true)); }
  }

  // Logo, Patron rozeti ve harita teması (Patron'a özel olanlar abonelik bitince varsayılana döner)
  function uygulaGorunum() {
    if (!S) return;
    const l = document.querySelector('[data-v="logo"]'); const simge = G.LOGO[G.etkinLogo(S)].simge;
    if (l) { if (l.textContent !== simge) l.textContent = simge; l.classList.toggle('patron', G.patronAktif(S)); }
    const tm = G.etkinTema(S); if (document.body.dataset.tema !== tm) document.body.dataset.tema = tm;
  }
  // Kasa sayısı eski değerden yenisine kısa sürede akarak değişir; artışta yeşil, düşüşte kırmızı yanıp söner
  function paraAkis(hedef) {
    const els = document.querySelectorAll('[data-v="para"]'); if (!els.length) return;
    const A = UI.paraAkis || (UI.paraAkis = { g: hedef, h: hedef, t0: 0, bas: hedef });
    if (hedef !== A.h) {
      const fark = hedef - A.g;
      A.bas = A.g; A.h = hedef; A.t0 = performance.now();
      if (Math.abs(fark) > Math.max(1000, Math.abs(A.g) * 0.002)) els.forEach(e => { e.classList.remove('artis', 'azalis'); void e.offsetWidth; e.classList.add(fark > 0 ? 'artis' : 'azalis'); clearTimeout(e._pt); e._pt = setTimeout(() => e.classList.remove('artis', 'azalis'), 700); });
      if (!A.dongu) { A.dongu = true; const adim = () => { const u = Math.min(1, (performance.now() - A.t0) / 600); const k = 1 - Math.pow(1 - u, 3); A.g = A.bas + (A.h - A.bas) * k; const v = P(Math.round(A.g)); els.forEach(e => { if (e.textContent !== v) e.textContent = v; }); if (u < 1) requestAnimationFrame(adim); else A.dongu = false; }; requestAnimationFrame(adim); }
    } else if (!A.dongu) { const v = P(hedef); els.forEach(e => { if (e.textContent !== v) e.textContent = v; }); }
  }
  function ustGuncelle() {
    if (!S) return;
    uygulaGorunum();
    const set = (k, v) => document.querySelectorAll(`[data-v="${k}"]`).forEach(e => { if (e.textContent !== v) e.textContent = v; });
    paraAkis(S.para); set('gem', N(S.gem)); set('seviye', String(S.seviye));
    const onc = S.seviye > 1 ? G.xpGerek(S.seviye - 1) : 0, son = G.xpGerek(S.seviye);
    const oran = Math.max(0, Math.min(1, (S.xp - onc) / (son - onc)));
    const h = $('#svHalka'); if (h) h.setAttribute('stroke-dashoffset', String(94.2 * (1 - oran)));
    set('saat', `${S.gun}. gün · ${String(S.saat).padStart(2, '0')}:00`);
    document.querySelectorAll('#hizlar button').forEach(b => b.classList.toggle('on', +b.dataset.x === S.ayar.hiz));
    const k = document.querySelector('[data-v="karar"]'); if (k) k.classList.toggle('gizli', !S.bekleyenOlay);
    const b = document.querySelector('[data-v="boost"]');
    if (b) { const kal = S.boost.bitis - Date.now(); b.classList.toggle('gizli', kal <= 0); if (kal > 0) b.textContent = '2x gelir ' + sure(kal); }
    const gr = gorevRozet(); const r = document.querySelector('[data-v="gorevRozet"]');
    if (r) { r.classList.toggle('gizli', !gr); r.textContent = gr; }
    const tek = S.teklif.length; const rn = document.querySelector('[data-v="nav-ag"]'); if (rn) { rn.classList.toggle('gizli', !tek); rn.textContent = tek; }
    const sf = S.arac.filter(a => !a.sofor || a.ariza > 0).length; const rf = document.querySelector('[data-v="nav-filo"]'); if (rf) { rf.classList.toggle('gizli', !sf); rf.textContent = sf; }
    const mk = marketRozet(); const rm = document.querySelector('[data-v="nav-market"]'); if (rm) { rm.classList.toggle('gizli', !mk); rm.textContent = mk; }
  }
  function gorevRozet() {
    let n = 0;
    if (S.gorev) n += S.gorev.liste.filter(g => !g.alindi && g.ilerleme >= g.hedef).length;
    n += Object.values(S.basarim).filter(v => v === 'hazir').length;
    if (gunlukHak(S.odul.girisTarih)) n++;
    if (gunlukHak(S.odul.carkTarih)) n++;
    const e = G.etkinlik(S); n += G.ETKINLIK_KADEME.filter(k => e.puan >= k.puan && !e.alinan[k.id]).length;
    if (G.sezon) { const z = G.sezon(S); n += G.SEZON_KADEME.filter((k, i) => z.puan >= k.puan && !z.alinan[i]).length; }
    return n;
  }
  function marketRozet() { return (G.patronAktif(S) && gunlukHak(S.odul.patronTarih)) ? 1 : 0; }

  // ================== Bildirimler ==================
  function bildirimleriIsle() {
    while (S.bildirim.length) {
      const b = S.bildirim.shift();
      if (b.tur === 'seviye') { G.Ses('seviye'); G.Titresim('basari'); seviyeModal(b.veri.seviye); }
      else if (b.tur === 'gunsonu') gunSonuBildir(b.veri);
      else if (b.tur === 'basarim') { toast('🏆 ' + b.metin + ' — Görevler\'den ödülünü al', 'basari'); G.Ses('para'); }
      else toast(b.metin, b.tur === 'uyari' ? 'uyari' : b.tur === 'tamam' ? 'basari' : '');
    }
  }
  function toast(metin, tur) {
    const t = document.createElement('div'); t.className = 'tst ' + (tur || ''); t.textContent = metin;
    const k = $('#toast'); k.appendChild(t); while (k.children.length > 2) k.firstChild.remove();
    setTimeout(() => t.remove(), 3800);
  }
  G.UI_bildir = (tur, metin) => { toast(metin, tur === 'basari' ? 'basari' : tur); if (tur === 'basari') { G.Ses('para'); G.Titresim('basari'); } };

  function gunSonuBildir(k) {
    const t = document.createElement('div'); t.className = 'tst ' + (k.net >= 0 ? 'basari' : 'uyari');
    t.innerHTML = `📅 ${k.gun}. gün bitti · net <b class="${k.net >= 0 ? 'ok' : 'bad'}">${P(k.net)}</b> · ${N(k.teslim)} teslim${k.kacan > 0 ? ` · <span class="warn">${N(k.kacan)} kaçan</span>` : ''}`;
    const tk = $('#toast'); tk.appendChild(t); while (tk.children.length > 2) tk.firstChild.remove(); setTimeout(() => t.remove(), 4200);
    if (k.net > 0) G.Ses('para');
    if (S.tut.adim === 1 && k.gun >= 2) S.tut.adim = 2;
    // Doğal bir ara: gün sonunda, koşullar uygunsa geçiş reklamı
    const r = S.reklam;
    if (!G.Reklam.reklamsiz() && S.tut.adim >= 2 && S.oyunSuresi > 15 * 60 && Date.now() - r.sonGecis > 4 * 60 * 1000 && k.gun % 2 === 0 && !UI.sheet && !UI.modalAcik) {
      r.sonGecis = Date.now();
      setTimeout(() => { if (!UI.sheet && !UI.modalAcik) G.Reklam.gecis(); }, 1500);
    }
  }

  // ================== Sheet / Modal ==================
  function sheetAc(fn, opt) {
    UI.sheet = { fn, canli: !!(opt && opt.canli) }; UI.sheetAcilis = performance.now();
    sheetYenile();
    $('#perde').classList.add('on'); $('#sheet').classList.add('on');
  }
  function sheetYenile(otomatik) {
    if (!UI.sheet) return;
    const r = UI.sheet.fn(); const ic = $('#sheet .ic'); const st = ic.scrollTop;
    const bas = `<h2>${r.baslik}</h2><button class="ikonbtn" data-a="sheetKapat">✕</button>`;
    if (otomatik && UI.sheet.sonBas === bas && UI.sheet.sonHtml === r.html) return; // değişiklik yoksa dokunma
    UI.sheet.sonBas = bas; UI.sheet.sonHtml = r.html;
    $('#sheet .bas').innerHTML = bas;
    ic.innerHTML = r.html; ic.scrollTop = st;
    if (window.G3D) G3D.bagla($('#sheet'));
  }
  function sheetKapat() { UI.sheet = null; UI.sonEkranHtml = ''; $('#perde').classList.remove('on'); $('#sheet').classList.remove('on'); ekranYenile(true); }
  function modal(html) { UI.modalAcilis = performance.now(); UI.modalAcik = true; $('#modal .kutu').innerHTML = html; $('#modal').classList.add('on'); }
  function modalKapat() { UI.modalAcik = false; $('#modal').classList.remove('on'); }
  let onayCoz = null;
  function onay(metin, evet, tehlike) {
    return new Promise(r => { onayCoz = r; modal(`<p style="font-size:16px;margin:8px 0 16px">${metin}</p><div class="btnler"><button class="btn ikincil" data-a="onay" data-x="0">Vazgeç</button><button class="btn ${tehlike ? 'tehlike' : ''}" data-a="onay" data-x="1">${evet || 'Evet'}</button></div>`); });
  }
  G.UI_geri = () => { if (UI.modalAcik) { modalKapat(); return true; } if (UI.sheet) { sheetKapat(); return true; } if (UI.sekme !== 'harita') { git('harita'); return true; } return false; };
  G.UI_testReklam = metin => new Promise(r => { const d = document.createElement('div'); d.className = 'testreklam'; d.innerHTML = `<div>📺<br>${esc(metin)}<br><small>(tarayıcı test modu)</small></div>`; document.body.appendChild(d); setTimeout(() => { d.remove(); r(); }, 1500); });

  function hata(m) { if (m) { toast(m, 'hata'); G.Ses('hata'); G.Titresim('uyari'); return true; } return false; }

  // ================== Harita ==================
  function haritaHTML() {
    return `<div id="harita"></div>
      <div class="harita-mod"><div class="seg" style="margin:0;position:static;box-shadow:none"><button class="on" data-a="haritaMod" data-x="harita">🗺️ Harita</button><button data-a="haritaMod" data-x="op">📡 Operasyon</button><button data-a="haritaMod" data-x="yonetim">🏛️ Yönetim</button></div></div>
      <div class="zoom"><button class="ikonbtn" data-a="zoom" data-x="0.7">＋</button><button class="ikonbtn" data-a="zoom" data-x="1.4">－</button><button class="ikonbtn" data-a="zoom" data-x="merkez">◎</button></div>
      <div class="harita-alt" id="haritaAlt"></div>`;
  }
  // 3D harita: WebGL varsa ve oyuncu 2D seçmediyse kullanılır
  const harita3d = () => !!(window.H3D && H3D.destek() && H3D.tercih() !== '2d');
  function haritaKur() {
    const h = $('#harita'); if (!h) return;
    if (harita3d()) {
      h.innerHTML = '';
      const ilk = !UI.h3dKuruldu;
      if (H3D.kur(h, { durum: () => S, ilTik: il => { G.Ses('tik'); H3D.merkezle(il); ilAc(il); }, dokunma: () => { UI.dokunma = performance.now(); }, dustu: () => { UI.h3dKuruldu = false; if (UI.sekme === 'harita' && !haritaDisi()) git('harita'); } })) {
        if (ilk) { H3D.anindaMerkezle(S.merkezIl, 620); UI.h3dKuruldu = true; }
        UI.haritaImza = ''; haritaGuncelle(); haritaAltGuncelle(); return;
      }
    }
    if (window.H3D && H3D.tercih() !== '2d' && !H3D.destek() && !UI.h3dUyari) { UI.h3dUyari = true; setTimeout(() => toast('3D harita bu pencerede açılamadı, 2D harita gösteriliyor. Nedeni Ayarlar → Harita görünümü\'nde.', 'bilgi'), 600); }
    const W = h.clientWidth || 390, H = h.clientHeight || 600;
    if (!UI.vb) { const il = G.IL[S.merkezIl]; const w = 520; UI.vb = { x: il.cx - w / 2, y: il.cy - w * H / W / 2, w, h: w * H / W }; }
    else UI.vb.h = UI.vb.w * H / W;
    const yollar = G.ILLER.map(i => `<path class="il" id="il-${i.id}" data-il="${i.id}" d="${i.path}"/>`).join('');
    h.innerHTML = `<svg id="hsvg" viewBox="${vbStr()}" preserveAspectRatio="xMidYMid meet"><g>${yollar}</g><g id="hHat"></g><g id="hArac"></g><g id="hSube"></g><g id="hEtiket"></g></svg>`;
    haritaEtkilesim(h);
    UI.haritaImza = '';
    haritaGuncelle(); haritaAltGuncelle();
  }
  const vbStr = () => `${UI.vb.x.toFixed(1)} ${UI.vb.y.toFixed(1)} ${UI.vb.w.toFixed(1)} ${UI.vb.h.toFixed(1)}`;
  function vbUygula() {
    const v = UI.vb; v.w = Math.max(110, Math.min(1100, v.w));
    const h = $('#harita'); if (h) v.h = v.w * h.clientHeight / h.clientWidth;
    v.x = Math.max(-100, Math.min(1050 - v.w * 0.3, v.x)); v.y = Math.max(50, Math.min(620 - v.h * 0.3, v.y));
    const sv = $('#hsvg'); if (sv) sv.setAttribute('viewBox', vbStr());
    etiketBoyut();
  }
  function etiketBoyut() { const fs = Math.max(4, UI.vb.w / 44); document.querySelectorAll('.ilad').forEach(e => { e.style.fontSize = fs + 'px'; e.style.strokeWidth = fs / 3.5 + 'px'; }); }
  function haritaEtkilesim(h) {
    const ptr = new Map(); let bas = null, hareket = false, pinch = null;
    const svgNokta = (cx, cy) => { const r = h.getBoundingClientRect(); return { x: UI.vb.x + (cx - r.left) / r.width * UI.vb.w, y: UI.vb.y + (cy - r.top) / r.height * UI.vb.h }; };
    h.addEventListener('pointerdown', e => { try { h.setPointerCapture(e.pointerId); } catch (er) { /* yoksay */ } ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); UI.dokunma = performance.now(); if (ptr.size === 1) { bas = { x: e.clientX, y: e.clientY, vx: UI.vb.x, vy: UI.vb.y, t: performance.now(), hedef: e.target }; hareket = false; } else if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), w: UI.vb.w, m: svgNokta((a.x + b.x) / 2, (a.y + b.y) / 2) }; } });
    h.addEventListener('pointermove', e => {
      if (!ptr.has(e.pointerId)) return; ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const r = h.getBoundingClientRect();
      if (ptr.size === 2 && pinch) {
        const [a, b] = [...ptr.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
        const yeniW = Math.max(110, Math.min(1100, pinch.w * pinch.d / Math.max(10, d)));
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        UI.vb.w = yeniW; UI.vb.h = yeniW * r.height / r.width;
        UI.vb.x = pinch.m.x - (mx - r.left) / r.width * UI.vb.w; UI.vb.y = pinch.m.y - (my - r.top) / r.height * UI.vb.h;
        hareket = true; vbUygula();
      } else if (ptr.size === 1 && bas) {
        const dx = e.clientX - bas.x, dy = e.clientY - bas.y;
        if (Math.hypot(dx, dy) > 6) hareket = true;
        if (hareket) { UI.vb.x = bas.vx - dx / r.width * UI.vb.w; UI.vb.y = bas.vy - dy / r.height * UI.vb.h; vbUygula(); }
      }
    });
    const bitir = e => {
      ptr.delete(e.pointerId);
      if (ptr.size < 2) pinch = null;
      if (ptr.size === 0 && bas) {
        if (!hareket && performance.now() - bas.t < 500) {
          const p = svgNokta(e.clientX, e.clientY);
          let il = null; const el = document.elementFromPoint(e.clientX, e.clientY);
          if (el && el.dataset && el.dataset.il) il = el.dataset.il;
          if (!il) { let en = 1e9; for (const i of G.ILLER) { const d = Math.hypot(i.cx - p.x, i.cy - p.y); if (d < en) { en = d; il = i.id; } } const r = h.getBoundingClientRect(); if (en > 55 * UI.vb.w / r.width) il = null; }
          if (il) { G.Ses('tik'); ilAc(il); }
        }
        bas = null;
      }
    };
    h.addEventListener('pointerup', bitir); h.addEventListener('pointercancel', bitir);
    h.addEventListener('wheel', e => { e.preventDefault(); const r = h.getBoundingClientRect(); const m = svgNokta(e.clientX, e.clientY); const k = e.deltaY > 0 ? 1.15 : 0.87; UI.vb.w *= k; UI.vb.h = UI.vb.w * r.height / r.width; UI.vb.x = m.x - (e.clientX - r.left) / r.width * UI.vb.w; UI.vb.y = m.y - (e.clientY - r.top) / r.height * UI.vb.h; vbUygula(); }, { passive: false });
  }
  function hatYol(h) {
    const a = G.IL[h.a], b = G.IL[h.b];
    const mx = (a.cx + b.cx) / 2, my = (a.cy + b.cy) / 2, dx = b.cx - a.cx, dy = b.cy - a.cy;
    const k = 0.18; return { a, b, cx: mx - dy * k, cy: my + dx * k };
  }
  function haritaGuncelle() {
    if (harita3d() && UI.h3dKuruldu) { if (UI.sekme === 'harita' && !haritaDisi()) H3D.guncelle(S, UI.secIl); return; }
    if (!$('#hsvg')) return;
    const subeler = Object.keys(S.sube);
    const imza = subeler.map(i => i + S.sube[i].seviye + (S.sube[i].merkez ? 'm' : '')).join(',') + '|' + S.hat.map(h => h.id + ':' + G.hattakiAraclar(S, h.id).length).join(',') + '|' + UI.secIl + '|' + G.maxSube(S);
    if (imza === UI.haritaImza) return;
    UI.haritaImza = imza;
    const acilabilir = G.subeSayisi(S) < G.maxSube(S);
    for (const i of G.ILLER) {
      const el = document.getElementById('il-' + i.id); if (!el) continue;
      const b = S.sube[i.id];
      el.setAttribute('class', 'il' + (b ? ' sube' + (b.merkez ? ' merkez' : '') + (b.kurulum ? ' kurulum' : '') : acilabilir ? ' acik' : ' kilit') + (UI.secIl === i.id ? ' sec' : ''));
    }
    $('#hHat').innerHTML = S.hat.map(h => { const y = hatYol(h); const bos = !G.hattakiAraclar(S, h.id).length; return `<path class="hatcizgi${bos ? ' bos' : ''}" d="M${y.a.cx} ${y.a.cy} Q${y.cx} ${y.cy} ${y.b.cx} ${y.b.cy}"/>`; }).join('');
    $('#hSube').innerHTML = subeler.map(il => { const i = G.IL[il]; const b = S.sube[il]; const r = 3 + b.seviye * 0.9; return `<g class="subeimg">${b.merkez ? `<circle cx="${i.cx}" cy="${i.cy}" r="${r + 3}" fill="none" stroke="#ffd2a8" stroke-width="1.2"/>` : ''}<circle cx="${i.cx}" cy="${i.cy}" r="${r}" fill="#ff7a1a" stroke="#fff" stroke-width="1"/></g>`; }).join('');
    $('#hEtiket').innerHTML = G.ILLER.map(i => S.sube[i.id] ? `<text class="ilad" x="${i.cx}" y="${i.cy - 6 - S.sube[i.id].seviye}">${esc(i.name)}</text>` : `<text class="ilad" x="${i.cx}" y="${i.cy + 3}" style="opacity:.55;font-weight:500">${esc(i.name)}</text>`).join('');
    etiketBoyut();
  }
  function haritaAnimasyon(t) {
    const g = $('#hArac'); if (!g) return; // 3D haritada animasyonu harita3d.js kendisi çizer
    let html = '';
    const renk = k => (G.KAPLAMA[k] || G.KAPLAMA.standart).renk;
    if (!UI.anim || t - UI.anim.t > 1000) { // araç grupları saniyede bir hesaplanır
      const hg = {}, sg = {};
      for (const a of S.arac) { if (!a.sofor || a.ariza > 0) continue; if (a.yer.t === 'h') (hg[a.yer.id] = hg[a.yer.id] || []).push(a); else if (a.yer.t === 's') (sg[a.yer.il] = sg[a.yer.il] || []).push(a); }
      UI.anim = { t, hg, sg };
    }
    for (const h of S.hat) {
      const araclar = UI.anim.hg[h.id] || []; if (!araclar.length) continue;
      const y = hatYol(h); const n = Math.min(6, araclar.length);
      for (let i = 0; i < n; i++) {
        const sd = G.seferDurum(S, araclar[i]); if (!sd) continue;
        let u = sd.asama === 'yolda' ? (sd.nereden === h.a ? sd.ilerleme : 1 - sd.ilerleme) : (sd.yer === h.a ? 0 : 1);
        const x = (1 - u) * (1 - u) * y.a.cx + 2 * (1 - u) * u * y.cx + u * u * y.b.cx;
        const yy = (1 - u) * (1 - u) * y.a.cy + 2 * (1 - u) * u * y.cy + u * u * y.b.cy;
        html += `<circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="2.2" fill="${renk(araclar[i].kaplama)}" stroke="#0b1322" stroke-width=".8"/>`;
      }
    }
    // şehir içi araçlar şubenin etrafında döner
    for (const il in S.sube) {
      const i = G.IL[il]; const ar = (UI.anim.sg[il] || []).slice(0, 6);
      ar.forEach((a, k) => { const ang = t / (2600 + k * 300) + k * 1.7; const r = 6 + (k % 3) * 2.5; html += `<circle cx="${(i.cx + Math.cos(ang) * r).toFixed(1)}" cy="${(i.cy + Math.sin(ang) * r * 0.7).toFixed(1)}" r="1.2" fill="${renk(a.kaplama)}"/>`; });
    }
    g.innerHTML = html;
  }
  function haritaAltGuncelle() {
    const el = $('#haritaAlt'); if (!el) return;
    if (performance.now() - UI.dokunma < 300) return;
    const g = S.gunluk; const bek = G.bekleyenToplam(S);
    const ip = ipucuSec();
    el.innerHTML = `${ip ? `<div class="nuri"><div class="yuz">👷</div><div style="flex:1"><div class="ad">Nuri Şef</div><p>${ip.metin}</p><div class="btnler">${ip.b ? `<button class="btn" style="min-height:36px;padding:7px 12px" data-a="${ip.b[1]}" data-x="${ip.b[2] || ''}">${ip.b[0]}</button>` : ''}<button class="btn ikincil" style="min-height:36px;padding:7px 12px" data-a="ipucuKapat" data-x="${ip.id}">Tamam</button></div></div></div>` : ''}
      <div class="ozet">
        <div class="ist"><span class="kucuk">Bugün teslim</span><b>${N(g.teslim)}</b></div>
        <div class="ist"><span class="kucuk">Bekleyen</span><b class="${bek > 1 && bek > toplamKap() * 0.8 ? 'warn' : ''}">${N(bek)}</b></div>
        <div class="ist" data-a="git" data-x="finans"><span class="kucuk">Bugün net</span><b class="${bugunNet() >= 0 ? 'ok' : 'bad'}">${P(bugunNet())}</b></div>
      </div>`;
  }
  const toplamKap = () => Object.keys(S.sube).reduce((t, il) => t + G.subeKapasite(S, il), 0);
  const bugunNet = () => { const g = S.gunluk; return Object.values(g.gelir).reduce((a, b) => a + b, 0) - Object.entries(g.gider).reduce((a, [k, v]) => a + (k === 'yatirim' ? 0 : v), 0); };

  // ---- İl / şube detayı ----
  function ilAc(il) { UI.secIl = il; haritaGuncelle(); sheetAc(() => ilSheet(il), { canli: true }); }
  function depoKart(il) {
    const b = S.sube[il]; const dk = G.depoKap(S, il); const bek = G.subeBekleyen(S, il); const d = b.depo || 1;
    const ym = G.depoYukseltMaliyet(S, il), am = G.ayirimMaliyet(S, il); const oran = dk ? bek / dk : 0;
    return `<div class="kart"><div class="ksat"><div class="kik">🏭</div><div class="kb"><b>Depo · seviye ${d}${b.ayirim ? ' · ayırım bandı' : ''}</b><div class="kucuk">${N(bek)} / ${N(dk)} paket. Depo %70'i aşınca yeni sipariş kabulü düşer.</div></div></div>
      ${cubuk(Math.min(1, oran), oran > 0.7 ? 'var(--bad)' : oran > 0.5 ? 'var(--warn)' : 'var(--ok)')}
      <div class="btnler" style="margin-top:8px">
        <button class="btn ikincil ${d >= 5 || S.para < ym ? 'kapali' : ''}" data-a="depoYukselt" data-x="${il}">${d >= 5 ? 'Depo en üst seviyede' : `Depo ${d + 1}. seviye (${N(G.DEPO_KAP[d + 1] * (b.ayirim ? G.AYIRIM.kap : 1))}) · ${P(ym)}`}</button>
        ${b.ayirim ? '' : `<button class="btn ikincil ${d < G.AYIRIM.minDepo || S.para < am ? 'kapali' : ''}" data-a="ayirimKur" data-x="${il}">Ayırım bandı +%40 · ${P(am)}</button>`}
      </div>${!b.ayirim && d < G.AYIRIM.minDepo ? `<div class="kucuk" style="margin-top:4px">Ayırım bandı depo ${G.AYIRIM.minDepo}. seviyede kurulabilir.</div>` : ''}</div>`;
  }
  // ================== Pazar ve rakipler ==================
  function pazarKart(il, acik) {
    const rk = (S.rakip || []).filter(r => !r.iflas && r.sube[il]);
    if (!rk.length) return `<div class="kart kucuk">🏁 Bu ilde rakip kargo şirketi yok${acik ? '; pazar senin.' : '. Erken gelen pazarı alır.'}</div>`;
    const p = G.pazarPay(S, il);
    const satir = (ad, renk, v, ek) => `<div style="margin:6px 0"><div class="ksat kucuk"><span style="flex:1"><span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${renk};margin-right:6px"></span>${ad}${ek || ''}</span><b style="color:var(--ink)">${yuzde(v)}</b></div>${cubuk(v, renk)}</div>`;
    return `<div class="kart"><b>Pazar payı</b>
      ${acik ? satir('Sen', 'var(--acc)', p.oyuncu || 0) : ''}
      ${rk.map(r => satir(esc(r.ad), r.renk, p[r.id] || 0, ` · ${'●'.repeat(r.sube[il])}${G.rakipFiyat(S, r, il) < r.fiyat ? ' · <span class="warn">indirimde</span>' : ''}`)).join('')}
      <div class="kucuk" style="margin-top:4px">${acik ? `Pazar payın talebini belirler. Artırmak için: şubeyi yükselt, reklam ver, itibarını koru ya da fiyatı düşür.` : `Şube açarsan bu şirketlerle paylaşırsın; ilk günlerde payın düşük olur.`}</div></div>`;
  }
  // Türkiye geneli pazar payı: illerin nüfusuyla ağırlıklı
  function genelPay() {
    const top = { oyuncu: 0 }; let w = 0;
    for (const i of G.ILLER) { const p = G.pazarPay(S, i.id); const pw = i.pop; let toplam = 0; for (const k in p) { top[k] = (top[k] || 0) + p[k] * pw; toplam += p[k]; } w += toplam > 0 ? pw : 0; }
    for (const k in top) top[k] /= Math.max(1, w);
    return top;
  }
  const yildiz = n => '★'.repeat(n) + '☆'.repeat(5 - n);
  function yoneticiSheet() {
    if (!S.yonAday) G.yonAdayYenile(S);
    const pa = G.patronAktif(S);
    const polKart = rol => Object.keys(G.POLITIKA).filter(k => G.POLITIKA[k].yon === rol).map(k => {
      const P0 = G.POLITIKA[k]; const v = G.politika(S, k);
      return `<div style="margin-top:8px"><b class="kucuk">${P0.ad}</b><div class="cipler" style="margin-top:4px">${P0.sec.map(([id, ad]) => `<button class="cip ${v === id ? 'on' : ''}" data-a="politika" data-x="${k}|${id}">${ad}</button>`).join('')}</div><div class="kucuk">${P0.aciklama[v]}</div></div>`;
    }).join('');
    const kart = rol => {
      const t = G.YONETICI[rol]; const y = G.yonetici(S, rol);
      const ust = `<div class="ksat"><div class="kik">${t.ikon}</div><div class="kb"><b>${t.ad}</b><div class="kucuk">${t.gorev}</div></div></div>`;
      if (S.seviye < t.seviye) return `<div class="kart" style="opacity:.6">${ust}<div class="kucuk" style="margin-top:6px">🔒 ${t.seviye}. seviyede açılır.</div></div>`;
      if (y) return `<div class="kart">${ust}<div class="ksat" style="margin-top:8px"><div class="kb"><b>${esc(y.ad)}</b> <span class="accc">${yildiz(y.yildiz)}</span><div class="kucuk">${P(y.maas)}/gün · ${S.gun - y.basGun} gündür görevde</div></div><button class="btn ikincil" data-a="yonKov" data-x="${rol}">Çıkar</button></div>${polKart(rol)}</div>`;
      const ad = (S.yonAday[rol] || []);
      return `<div class="kart">${ust}<div class="kucuk" style="margin-top:6px">Adaylar (her hafta yenilenir):</div>${ad.map(k => `<div class="ksat" style="margin-top:6px"><div class="kb"><b>${esc(k.ad)}</b> <span class="accc">${yildiz(k.yildiz)}</span><div class="kucuk">${P(k.maas)}/gün · işe alım ${P(G.yonIseAlimBedel(k))}</div></div><button class="btn ${S.para < G.yonIseAlimBedel(k) ? 'kapali' : ''}" data-a="yonAl" data-x="${rol}|${k.id}">İşe al</button></div>`).join('') || '<div class="kucuk">Bu hafta aday kalmadı.</div>'}</div>`;
    };
    const profil = `<div class="kart"><div class="ksat"><div class="kik">🎩</div><div class="kb"><b>Otomasyon profilleri</b><div class="kucuk">${pa ? 'Şu anki politikaları kaydet, sonra tek dokunuşla geri yükle.' : 'Patron Kartı ile tüm politikaları 3 kayıtlı profil arasında tek dokunuşla değiştirebilirsin. Politikaları elle ayarlamak herkese açık.'}</div></div></div>
      ${pa ? [0, 1, 2].map(i => { const p = (S.otoProfil || [])[i]; return `<div class="ksat" style="margin-top:8px"><div class="kb"><b>${p ? esc(p.ad) : `Boş yer ${i + 1}`}</b></div><button class="btn ikincil" data-a="profilKaydet" data-x="${i}">Kaydet</button><button class="btn ${p ? '' : 'kapali'}" data-a="profilUygula" data-x="${i}" style="margin-left:6px">Uygula</button></div>`; }).join('') : ''}</div>`;
    return {
      baslik: '👔 Yöneticiler',
      html: `<p class="kucuk">Yöneticiler seçtiğin politikalara göre işleri senin yerine yapar; yaptıklarını bildirimlerde görürsün. Yıldız arttıkça daha isabetli çalışırlar ama maaşları yükselir. İşten çıkarmak ${15} günlük maaş tazminatı gerektirir.</p>
        ${profil}${Object.keys(G.YONETICI).map(kart).join('')}`
    };
  }
  // ================== Uluslararası ve holding sayfaları ==================
  function disSheet() {
    const sv = S.seviye >= G.ULUSLARARASI.seviye;
    const kart = id => {
      const k = G.KAPI[id]; const d = (S.dis || {})[id]; const kos = G.kapiKosul(S, id); const sf = G.kapiSefer(S, id);
      const ust = `<div class="ksat"><div class="kik">${k.tur === 'deniz' ? '⚓' : '🛃'}</div><div class="kb"><b>${esc(k.ad)}</b><div class="kucuk">${esc(G.IL[k.il].name)} → ${k.bayrak} ${esc(k.hedef)} · ${N(k.km)} km · gümrük ${k.bekle} sa${k.tur === 'deniz' ? ' · Ro-Ro gemisiyle' : ''}</div></div></div>`;
      if (!d) return `<div class="kart"${kos ? ' style="opacity:.65"' : ''}>${ust}<div class="kucuk" style="margin-top:6px">${kos ? '🔒 ' + esc(kos) : `Tır başına günde ${sf.gunluk.toFixed(2)} sefer · paket ${P(k.fiyat)} (kur ${(S.kur || 1).toFixed(2)})`}</div>${kos ? '' : `<button class="btn tam ${S.para < k.acilis ? 'kapali' : ''}" style="margin-top:8px" data-a="kapiAc" data-x="${id}">Gümrük ofisi aç · ${P(k.acilis)}</button>`}</div>`;
      const ar = G.kapiAraclari(S, id); const bos = S.arac.filter(a => a.tip === 'tir' && !a.teslim && (a.yer.t === 'g' || a.yer.t === 'h'));
      return `<div class="kart">${ust}<div class="izgara" style="margin-top:8px">
          <div class="ist"><span class="kucuk">Tır</span><b>${ar.length}</b></div><div class="ist"><span class="kucuk">Günlük talep</span><b>${N(G.kapiTalep(S, id))}</b></div>
          <div class="ist"><span class="kucuk">Dün taşınan</span><b>${N(d.dunPaket)}</b></div><div class="ist"><span class="kucuk">Dün net</span><b class="${d.dunGelir - d.dunGider >= 0 ? 'ok' : 'bad'}">${P(d.dunGelir - d.dunGider)}</b></div></div>
        ${d.doluluk != null ? `<div class="ksat kucuk" style="margin-top:8px"><span style="flex:1">Doluluk</span><b>${yuzde(d.doluluk)}</b></div>${cubuk(d.doluluk)}` : ''}
        <div class="btnler" style="margin-top:8px"><button class="btn ${bos.length ? '' : 'kapali'}" data-a="kapiTirVer" data-x="${id}">+ Tır gönder${bos.length ? ` (${bos.length} uygun)` : ''}</button>${ar.length ? `<button class="btn ikincil" data-a="kapiTirCek" data-x="${id}">− Bir tırı geri çek</button>` : ''}</div>
        <div class="kucuk" style="margin-top:6px">Garajdaki ya da hatlardaki tırlardan biri gönderilir. ${k.tur === 'deniz' ? 'Tırlar gemiyle taşınır: yakıt az, gemi ücreti var.' : ''} Talep prestij ve şube seviyesiyle artar.</div></div>`;
    };
    return { baslik: '🌍 Uluslararası taşımacılık', html: `<div class="kart"><div class="ksat"><b style="flex:1">Döviz kuru</b><b>${(S.kur || 1).toFixed(3)}</b></div><div class="kucuk">Uluslararası gelirler bu kurla çarpılır; kur her gün biraz oynar (0,80–1,30).${sv ? '' : ` Uluslararası seferler ${G.ULUSLARARASI.seviye}. seviyede açılır.`}</div></div>${Object.keys(G.KAPI).map(kart).join('')}` };
  }
  function holdingSheet() {
    const h = S.holding;
    if (!h) { const k = G.holdingKosul(S); return { baslik: '🏛️ Holding', html: `<div class="kart" style="text-align:center"><div style="font-size:44px">🏛️</div><b>Şirketini holdinge dönüştür</b><p class="kucuk">81 ile ulaşınca ya da ${G.HOLDING.seviye}. seviyede holding kurabilirsin. Holding; gümrük, depoculuk, teknoloji, hava kargo ve uluslararası lojistik iştirakleri satın alır. İştirakler her gün kâr getirir ve kalıcı avantaj sağlar.</p><div class="kucuk">Şube: ${G.subeSayisi(S)}/81 · seviye ${S.seviye}/${G.HOLDING.seviye}</div><button class="btn tam ${k ? 'kapali' : ''}" style="margin-top:10px" data-a="holdingKur">${k ? esc(k) : `Holding kur · ${P(G.HOLDING.kurulus)}`}</button></div>` }; }
    const gunluk = Object.keys(h.istirak).reduce((t, id) => t + G.ISTIRAK[id].gunluk, 0);
    return { baslik: `🏛️ ${esc(h.ad)}`, html: `<div class="izgara"><div class="ist"><span class="kucuk">İştirak</span><b>${Object.keys(h.istirak).length}/${Object.keys(G.ISTIRAK).length}</b></div><div class="ist"><span class="kucuk">İştirak kârı</span><b class="ok">${P(gunluk)}/gün</b></div></div>
      ${Object.entries(G.ISTIRAK).map(([id, t]) => { const var_ = h.istirak[id]; return `<div class="kart"><div class="ksat"><div class="kik">${t.ikon}</div><div class="kb"><b>${esc(t.ad)}</b><div class="kucuk">${esc(t.aciklama)} Günlük kâr ${P(t.gunluk)}.</div></div>${var_ ? '<span class="etiket ok">Holdingde</span>' : `<button class="btn ${S.para < t.fiyat ? 'kapali' : ''}" data-a="istirakAl" data-x="${id}">${kisaPara(t.fiyat)} ₺</button>`}</div></div>`; }).join('')}` };
  }
  function yatirimSheet() {
    const ins = S.insaat; const kamp = G.kampanyaAktif(S);
    const yuzdeEtki = (y, k) => Object.entries(y.etki).map(([tur, e]) => tur === 'anlasma' ? `+${e * k} anlaşma` : `${e < 1 ? '−' : '+'}${Math.round(Math.abs(1 - Math.pow(e, k)) * 1000) / 10}% ${({ bakim: 'bakım', risk: 'olay riski', talep: 'talep', yonetim: 'yönetim gideri', yakit: 'yakıt', kira: 'şube gideri' })[tur]}`).join(', ');
    const kart = id => {
      const y = G.YATIRIM[id]; const k = G.yatirimKademe(S, id); const n = G.yatirimSonraki(S, id); const max = y.fiyat.length;
      const kilit = S.seviye < y.seviye; const buInsaat = ins && ins.id === id;
      let alt;
      if (kilit) alt = `<div class="kucuk" style="margin-top:6px">🔒 ${y.seviye}. seviyede açılır.</div>`;
      else if (buInsaat) alt = hizlandirKart('insaat', 'x', `${ins.kademe}. kademe inşaatı`, 'İnşaat bitince etkisi hemen başlar. Süre uygulama kapalıyken de işler.');
      else if (!n) alt = `<div class="kucuk ok" style="margin-top:6px">✓ En üst kademe</div>`;
      else alt = `<div class="kucuk" style="margin-top:6px">${n.kademe}. kademede toplam etki: ${yuzdeEtki(y, n.kademe)} · ${n.saat} saat inşaat</div>
        <div class="btnler" style="margin-top:6px"><button class="btn ${ins || S.para < n.fiyat ? 'kapali' : ''}" data-a="yatirimYap" data-x="${id}">${k ? 'Yükselt' : 'Yatırım yap'} · ${P(n.fiyat)}</button></div>`;
      return `<div class="kart"${kilit ? ' style="opacity:.6"' : ''}><div class="ksat"><div class="kik">${y.ikon}</div><div class="kb"><b>${y.ad}</b><div class="kucuk">${y.aciklama}</div></div><span class="etiket ${k ? 'acc' : ''}">${k}/${max}</span></div>
        ${k ? `<div class="kucuk" style="margin-top:6px">Şu anki etki: <b>${yuzdeEtki(y, k)}</b></div>` : ''}${alt}</div>`;
    };
    const kf = G.kampanyaFiyat(S);
    const kampKart = `<div class="kart"><div class="ksat"><div class="kik">📺</div><div class="kb"><b>Ulusal reklam kampanyası</b><div class="kucuk">${G.KAMPANYA.gun} gün boyunca tüm şehirlerde talep %${Math.round((G.KAMPANYA.carpan - 1) * 100)} artar. Fiyat şube sayınla büyür.</div></div></div>
      ${S.seviye < G.KAMPANYA.seviye ? `<div class="kucuk" style="margin-top:6px">🔒 ${G.KAMPANYA.seviye}. seviyede açılır.</div>` : kamp ? `<div class="kucuk ok" style="margin-top:6px">Kampanya sürüyor · ${Math.max(1, kamp.bitis - S.gun)} gün kaldı</div>` : `<div class="btnler" style="margin-top:6px"><button class="btn ${S.para < kf ? 'kapali' : ''}" data-a="kampanya">Kampanya başlat · ${P(kf)}</button></div>`}</div>`;
    return {
      baslik: '🏗️ Kurumsal yatırımlar',
      html: `<p class="kucuk">Şirket genelinde kalıcı iyileştirmeler. Aynı anda tek inşaat yapılır; bitince etkisi tüm şubelerde başlar.</p>
        ${kampKart}${Object.keys(G.YATIRIM).map(kart).join('')}`
    };
  }
  function prestijSheet() {
    const b = G.prestijBilesen(S); const p = S.prestij.puan || 0; const ki = G.prestijKademe(S); const sonraki = G.PRESTIJ_KADEME[ki + 1];
    const hedef = G.prestijHedef(S);
    return {
      baslik: '🏆 Şirket prestiji',
      html: `<div class="kart" style="text-align:center"><div style="font-size:34px;font-weight:800">${p}</div><div><span class="etiket acc">${G.PRESTIJ_KADEME[ki].ad}</span></div>
          ${sonraki ? `<div style="margin-top:10px">${cubuk((p - G.PRESTIJ_KADEME[ki].min) / (sonraki.min - G.PRESTIJ_KADEME[ki].min))}</div><div class="kucuk" style="margin-top:4px">${sonraki.ad} kademesine ${sonraki.min - p} puan</div>` : '<div class="kucuk" style="margin-top:8px">En üst kademedesin.</div>'}
          <div class="kucuk" style="margin-top:6px">Bugünkü performansın ${hedef} puanı hak ediyor; prestij her gün bu değere doğru yavaşça kayar.</div></div>
        <div class="kart"><b>Prestiji oluşturanlar</b>${Object.values(b).map(x => `<div style="margin:7px 0"><div class="ksat kucuk"><span style="flex:1">${x.ad} <span style="opacity:.6">(%${Math.round(x.w * 100)})</span></span><b style="color:var(--ink)">${yuzde(x.v)}</b></div>${cubuk(x.v, x.v < 0.35 ? 'var(--warn)' : 'var(--ok)')}</div>`).join('')}</div>
        <div class="kart"><b>Prestij ne sağlar?</b><div class="liste" style="margin-top:6px">
          <div class="sat"><span>Pazar payında çekim gücü</span><b>+%${Math.round(20 * p / 1000)}</b></div>
          <div class="sat"><span>Kurumsal tekliflerin büyüklüğü</span><b>+%${Math.round(p / 10)}</b></div>
          ${Object.values(G.KARGO_TUR).filter(k => k.prestij > 0).map(k => `<div class="sat"><span>${k.ikon} ${k.ad} gönderiler</span><b class="${p >= k.prestij ? 'ok' : ''}">${p >= k.prestij ? 'Açık' : k.prestij + ' puanda'}</b></div>`).join('')}
        </div></div>`
    };
  }
  function devralmaKart(r) {
    const k = G.devralmaKosul(S, r); const d = G.rakipDeger(S, r);
    const gelen = Object.keys(r.sube).filter(il => !S.sube[il]).length; const yer = Math.max(0, G.maxSube(S) - G.subeSayisi(S));
    return `<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line)"><div class="ksat"><div class="kb"><b>🤝 Şirketi satın al</b><div class="kucuk">${k ? esc(k) : `Değer ${P(d)}${r.kasa < 0 ? ' (mali krizde, %35 indirimli)' : ''}. ${Math.min(gelen, yer)} şubesi ağına katılır${gelen > yer ? `, ${gelen - yer} tanesi şube sınırın yüzünden kapanır` : ''}; marka gücü prestijine eklenir.`}</div></div>
      ${k ? '' : `<button class="btn ${S.para < d ? 'kapali' : ''}" data-a="rakipAl" data-x="${r.id}">Satın al</button>`}</div></div>`;
  }
  function rakipSheet() {
    const gp = genelPay(); const rk = S.rakip || [];
    const sat = (ad, renk, v) => `<div style="margin:6px 0"><div class="ksat kucuk"><span style="flex:1"><span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${renk};margin-right:6px"></span>${ad}</span><b style="color:var(--ink)">${yuzde(v)}</b></div>${cubuk(v, renk)}</div>`;
    return {
      baslik: '📊 Pazar ve rakipler',
      html: `<div class="kart"><b>Türkiye geneli pazar payı</b><div class="kucuk">Rakiplerin ya da senin bulunduğu illerin nüfusuyla ağırlıklı.</div>
          ${sat(esc(S.sirket), 'var(--acc)', gp.oyuncu || 0)}${rk.filter(r => !r.iflas).map(r => sat(esc(r.ad), r.renk, gp[r.id] || 0)).join('')}</div>
        ${rk.map(r => { const iller = Object.keys(r.sube); const ortak = iller.filter(il => S.sube[il]).length; const trend = r.gecmis.length ? r.gecmis.slice(-7).reduce((a, b) => a + b, 0) / Math.min(7, r.gecmis.length) : 0; return `<div class="kart" style="border-left:4px solid ${r.renk}">
          <div class="ksat"><div class="kb"><b>${esc(r.ad)}</b> ${r.satinAlindi ? '<span class="etiket ok">Senin şirketin</span>' : r.iflas ? '<span class="etiket bad">İflas etti</span>' : r.kriz ? '<span class="etiket bad">Mali sıkıntıda</span>' : ''}<div class="kucuk">${esc((G.RAKIP_TANIM.find(d => d.id === r.id) || {}).aciklama || '')}</div></div></div>
          ${r.iflas ? '' : `<div class="izgara" style="margin-top:8px">
            <div class="ist"><span class="kucuk">İl sayısı</span><b>${iller.length}</b></div>
            <div class="ist"><span class="kucuk">Seninle ortak il</span><b>${ortak}</b></div>
            <div class="ist"><span class="kucuk">Marka değeri</span><b>${Math.round(r.marka)}</b></div>
            <div class="ist"><span class="kucuk">Fiyat seviyesi</span><b>${r.fiyat < 0.95 ? 'Ucuz' : r.fiyat > 1.05 ? 'Pahalı' : 'Orta'}</b></div>
            <div class="ist"><span class="kucuk">Hizmet kalitesi</span><b>${r.kalite}</b></div>
            <div class="ist"><span class="kucuk">Günlük kâr (tahmini)</span>${r.gecmis.length ? `<b class="${trend >= 0 ? 'ok' : 'bad'}">${P(trend)}</b>` : '<b>—</b>'}</div>
          </div>
          ${r.kampanya ? `<div class="kucuk warn" style="margin-top:6px">🏷️ ${G.BOLGE[r.kampanya.bolge]} bölgesinde %10 indirim kampanyası · ${r.kampanya.bitis - S.gun} gün kaldı</div>` : ''}${devralmaKart(r)}`}
        </div>`; }).join('')}
        <p class="kucuk">Rakipler senin gibi kazanır, harcar ve büyür; kâr edemezlerse şube kapatır, sonunda iflas edebilirler. Bir ilde güçlüysen sana karşı indirim kampanyası başlatabilirler.</p>`
    };
  }
  // 3D şube sahnesi: şubedeki araçlar ve bu şubeye bağlı hatların araçlarından en fazla 10 tanesi gösterilir
  function subeSahneYer(il) {
    const b = S.sube[il];
    const yerel = G.subedekiAraclar(S, il).filter(a => !a.teslim).slice(0, 6);
    const hat = S.arac.filter(a => a.yer.t === 'h' && !a.teslim && S.hat.some(h => h.id === a.yer.id && (h.a === il || h.b === il))).slice(0, 4);
    const ar = yerel.concat(hat).map(a => `${a.tip}:${kpRenk3(a.kaplama)}`).join(';');
    return `<div class="g3d g3d-sahne" style="height:230px;margin:-4px 0 10px" data-g3d="sube|${b.seviye},${b.merkez ? 1 : 0},${b.ayirim ? 1 : 0},${b.depo || 1},${b.kurulum ? 1 : 0},${G.etkinBina(S)}|${ar}"><span class="g3d-ipucu">↔ Şubeyi çevirmek için sürükle</span></div>`;
  }
  function ilSheet(il) {
    const i = G.IL[il]; const b = S.sube[il];
    if (!b) {
      const m = G.subeAcmaMaliyet(S, il);
      const doluluk = G.subeSayisi(S) >= G.maxSube(S); const slotDolu = G.kurulumdakiler(S).length >= G.ruhsatSlot(S);
      const en = Object.keys(S.sube).sort((x, y) => G.km(x, il) - G.km(y, il))[0];
      const talep = 900 * G.popOlcek(il) * (0.5 + S.itibar / 100);
      return {
        baslik: `${esc(i.name)} <span class="kucuk">${String(i.plate).padStart(2, '0')}</span>`,
        html: `<div class="izgara">
          <div class="ist"><span class="kucuk">Nüfus</span><b>${(i.pop / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} Mn</b></div>
          <div class="ist"><span class="kucuk">Tahmini talep</span><b>${N(talep)}/gün</b></div>
          <div class="ist"><span class="kucuk">Bölge</span><b>${G.BOLGE[i.region]}</b></div>
          <div class="ist"><span class="kucuk">En yakın şuben</span><b>${en ? N(G.km(en, il)) + ' km' : '-'}</b></div>
        </div>
        ${pazarKart(il, false)}
        <p class="kucuk">Şube açınca bu şehirdeki gönderileri sen toplarsın ve diğer şehirlerden gelen paketleri sen dağıtırsın. Hatla bağlarsan taşerona giden payı da kendin kazanırsın.</p>
        ${doluluk ? `<div class="kart"><b>Şube sınırı dolu</b><div class="kucuk">Seviye ${S.seviye}'de en fazla ${G.maxSube(S)} şube. Seviye atladıkça sınır 2 artar.</div></div>` : ''}
        <div class="kart liste"><div class="sat"><span>Ruhsat süresi</span><b>${sure(G.ruhsatSure(S, il))}</b></div><div class="sat"><span>Süren ruhsat başvuruları</span><b class="${slotDolu ? 'warn' : ''}">${G.kurulumdakiler(S).length} / ${G.ruhsatSlot(S)}</b></div></div>
        ${slotDolu ? `<p class="kucuk">Aynı anda en fazla ${G.ruhsatSlot(S)} ruhsat başvurusu yürür (15. ve 30. seviyede birer tane artar). Süren bir başvuru bitince yenisini başlatabilirsin.</p>` : '<p class="kucuk">Ruhsat süresi uygulama kapalıyken de işler. Bu sürede şubeye araç alabilirsin; ruhsat çıkınca hepsi işe başlar.</p>'}
        <button class="btn tam ${doluluk || slotDolu || S.para < m ? 'kapali' : ''}" data-a="subeAc" data-x="${il}">Ruhsata başvur ve şube aç · ${P(m)}</button>`
      };
    }
    const kap = G.subeKapasite(S, il), bek = G.subeBekleyen(S, il), talep = G.gunlukTalep(S, il);
    const ar = G.subedekiAraclar(S, il); const sinir = G.subeAracSiniri(b);
    const ym = G.subeYukseltMaliyet(S, il);
    const hatlar = S.hat.filter(h => h.a === il || h.b === il);
    const ihtiyac = Math.max(b.dunGelen || 0, b.gunGelen);
    return {
      baslik: `${esc(i.name)} şubesi <span class="etiket acc">Sv ${b.seviye}</span>${b.merkez ? '<span class="etiket ok">Aktarma merkezi</span>' : ''}`,
      html: `${g3dVar() ? subeSahneYer(il) : ''}${b.kurulum ? hizlandirKart('sube', il, 'Ruhsat bekleniyor', 'Ruhsat çıkınca şube açılır, gönderi almaya ve dağıtmaya başlar. Bu sürede araç alabilirsin.') : ''}<div class="izgara">
        <div class="ist"><span class="kucuk">Dağıtım kapasitesi</span><b>${N(kap)}/gün</b></div>
        <div class="ist"><span class="kucuk">Dağıtılacak (dün)</span><b class="${ihtiyac > kap ? 'warn' : ''}">${N(ihtiyac)}</b></div>
        <div class="ist"><span class="kucuk">Bekleyen paket</span><b class="${bek > kap * 0.6 ? 'warn' : ''}">${N(bek)}</b></div>
        <div class="ist"><span class="kucuk">Gönderi talebi</span><b>${N(talep)}/gün</b></div>
        <div class="ist"><span class="kucuk">Dün teslim</span><b>${N(b.dunT)}</b></div>
        <div class="ist"><span class="kucuk">Dün gecikme</span><b class="${b.dunT && b.dunG / b.dunT > 0.1 ? 'bad' : ''}">${b.dunT ? yuzde(b.dunG / b.dunT) : '-'}</b></div>
        <div class="ist"><span class="kucuk">Araç / park</span><b>${ar.length} / ${sinir}</b></div>
        <div class="ist"><span class="kucuk">Kira</span><b>${P(G.subeKira(S, il))}/gün</b></div>
      </div>
      ${depoKart(il)}
      ${b.kurulum ? '' : pazarKart(il, true)}
      ${!b.kurulum && G.kabulOrani(S, il) < 0.95 ? `<div class="kart" style="border-color:#7a4a0d"><b class="warn">${bek > G.depoKap(S, il) * 0.7 ? 'Depo doluyor' : 'Kapasite yetmiyor'}</b><div class="kucuk">Yeni siparişlerin ${yuzde(1 - G.kabulOrani(S, il))}'i kaçıyor. ${bek > G.depoKap(S, il) * 0.7 ? 'Depoyu büyüt ya da dağıtım için araç ekle.' : 'Araç ekle ya da şubeyi yükselt.'}</div></div>` : ''}
      ${b.reklamBitis > S.gun ? `<div class="kucuk ok" style="margin:6px 2px">📣 Reklam kampanyası ${b.reklamBitis - S.gun} gün daha sürecek (+%25 talep).</div>` : ''}
      <div class="btnler" style="margin-top:8px">
        <button class="btn" data-a="aracAlAc" data-x="s:${il}">＋ Araç al</button>
        <button class="btn ikincil ${b.seviye >= 5 || S.para < ym ? 'kapali' : ''}" data-a="subeYukselt" data-x="${il}">${b.seviye >= 5 ? 'En üst seviye' : `Yükselt · ${P(ym)}`}</button>
      </div>
      <div class="btnler" style="margin-top:8px">
        <button class="btn ikincil" data-a="reklamVer" data-x="${il}">📣 Reklam · ${P(G.reklamMaliyet(S, il))}</button>
        ${S.seviye >= 2 ? `<button class="btn ikincil" data-a="hatKurAc" data-x="${il}">🔗 Hat kur</button>` : ''}
      </div>
      ${S.seviye >= 5 && !b.merkez ? `<button class="btn ikincil tam" style="margin-top:8px" data-a="merkezKur" data-x="${il}">🏭 Aktarma merkezi kur · ${P(G.merkezMaliyet(S, il))}${b.seviye < 3 ? ' (Sv 3 gerekir)' : ''}</button>` : ''}
      <h3>Araçlar (${ar.length})</h3>
      ${ar.length ? ar.map(aracKart).join('') : '<p class="kucuk">Bu şubede araç yok.</p>'}
      ${hatlar.length ? `<h3>Hatlar</h3>${hatlar.map(hatKart).join('')}` : ''}`
    };
  }

  // ================== Gerçek zamanlı süreler ve hızlandırma ==================
  function hizHak() {
    const b = bugunTarih(); const h = S.odul.hiz || {};
    if (h.tarih !== b) S.odul.hiz = { tarih: b, gem: 0, reklam: 0 };
    return S.odul.hiz;
  }
  const hizGem = ms => Math.max(1, Math.ceil(ms / 60e3 / G.HIZLANDIR.gemDk));
  function hizlandirKart(tur, id, baslik, aciklama) {
    const kal = G.kalanSure(S, tur, id); if (!kal) return '';
    const h = hizHak(); const g = hizGem(kal);
    const reklamVar = h.reklam < G.HIZLANDIR.gunlukReklam, gemVar = h.gem < G.HIZLANDIR.gunlukGem;
    return `<div class="kart" style="border-color:#2b4a7a">
      <div class="ksat"><div class="kik">⏳</div><div class="kb"><b>${baslik}</b><div class="kucuk">${aciklama}</div></div><b class="accc" style="font-variant-numeric:tabular-nums">${sure(kal)}</b></div>
      <div class="btnler" style="margin-top:10px">
        <button class="btn reklam ${reklamVar ? '' : 'kapali'}" data-a="reklamOdul" data-x="hiz:${tur}:${id}">📺 −${G.HIZLANDIR.reklamDk} dk</button>
        <button class="btn gemb ${gemVar && S.gem >= g ? '' : 'kapali'}" data-a="hizlandir" data-x="${tur}:${id}">💎 ${g} · hemen</button>
      </div>
      <div class="kucuk" style="margin-top:6px">Süre uygulama kapalıyken de işler. Bugün reklamla ${h.reklam}/${G.HIZLANDIR.gunlukReklam}, elmasla ${h.gem}/${G.HIZLANDIR.gunlukGem} hızlandırma.</div>
    </div>`;
  }

  // ================== Filo ==================
  function filoHTML() {
    const sofsuz = S.arac.filter(a => !a.sofor).length;
    return `<div class="seg">
      <button class="${UI.filo === 'arac' ? 'on' : ''}" data-a="filoSek" data-x="arac">Araçlar (${S.arac.length})</button>
      <button class="${UI.filo === 'per' ? 'on' : ''}" data-a="filoSek" data-x="per">Personel (${S.per.length})</button>
      <button class="${UI.filo === 'pazar' ? 'on' : ''}" data-a="filoSek" data-x="pazar">İkinci el</button>
    </div>` + (UI.filo === 'arac' ? aracListe(sofsuz) : UI.filo === 'per' ? perListe(sofsuz) : pazarListe());
  }
  function aracListe(sofsuz) {
    const bakimGerek = S.arac.filter(a => a.durum < 60 || a.ariza > 0);
    const bakimTop = bakimGerek.reduce((t, a) => t + G.bakimMaliyet(a, S) + (a.ariza > 0 ? Math.round(G.ARAC[a.tip].fiyat * 0.02 * G.yatirimCarpan(S, 'bakim')) : 0), 0);
    let liste = S.arac;
    if (UI.filtre === 'bakim') liste = bakimGerek;
    else if (UI.filtre === 'sofsuz') liste = S.arac.filter(a => !a.sofor);
    else if (UI.filtre === 'hat') liste = S.arac.filter(a => a.yer.t === 'h');
    else if (UI.filtre === 'garaj') liste = G.garajdakiler(S);
    else if (UI.filtre.startsWith('s:')) liste = S.arac.filter(a => a.yer.t === 's' && a.yer.il === UI.filtre.slice(2));
    const subeler = Object.keys(S.sube);
    return `<div class="btnler" style="margin-bottom:10px">
        <button class="btn" data-a="aracAlAc">＋ Araç al</button>
        <button class="btn ikincil ${bakimGerek.length ? '' : 'kapali'}" data-a="topluBakim">🔧 Toplu bakım${bakimGerek.length ? ` (${bakimGerek.length}) · ${P(bakimTop)}` : ''}</button>
      </div>
      ${sofsuz ? `<div class="kart" style="border-color:#7a4a0d"><div class="ksat"><div class="kb"><b class="warn">${sofsuz} araç şoförsüz bekliyor</b><div class="kucuk">Şoförü olmayan araç çalışmaz.</div></div><button class="btn" data-a="topluIseAl">İşe al</button></div></div>` : ''}
      <div class="cipler">
        ${[['tum', 'Tümü'], ['bakim', `Bakım (${bakimGerek.length})`], ['sofsuz', `Şoförsüz (${sofsuz})`], ['hat', 'Hatlarda']].concat(G.garajdakiler(S).length ? [['garaj', `Garajda (${G.garajdakiler(S).length})`]] : []).map(([k, a]) => `<button class="cip ${UI.filtre === k ? 'on' : ''}" data-a="filtre" data-x="${k}">${a}</button>`).join('')}
        ${subeler.length > 1 ? subeler.map(il => `<button class="cip ${UI.filtre === 's:' + il ? 'on' : ''}" data-a="filtre" data-x="s:${il}">${esc(ilAd(il))}</button>`).join('') : ''}
      </div>
      ${liste.slice(0, UI.limit).map(aracKart).join('') || '<p class="kucuk">Bu filtrede araç yok.</p>'}
      ${liste.length > UI.limit ? `<button class="btn ikincil tam" data-a="dahaFazla">Daha fazla göster (${liste.length - UI.limit})</button>` : ''}`;
  }
  function aracKart(a) {
    const t = G.ARAC[a.tip]; const p = a.sofor && S.per.find(x => x.id === a.sofor);
    const renk = a.durum > 60 ? 'var(--ok)' : a.durum > 35 ? 'var(--warn)' : 'var(--bad)';
    return `<div class="kart tik" data-a="aracAc" data-x="${a.id}"><div class="ksat">
      <div class="kik" style="box-shadow:inset 0 -3px 0 ${(G.KAPLAMA[a.kaplama] || G.KAPLAMA.standart).renk}">${t.ikon}</div>
      <div class="kb"><b>${esc(a.plaka)} <span class="kucuk">${t.ad}</span></b>
        <div class="kucuk">${esc(yerAd(S, a.yer))} · ${p ? esc(p.ad) : '<span class="warn">Şoför yok</span>'}${a.kasko ? ' · 🛡️' : ''}${a.don && Object.keys(a.don).length ? ' · 🧰' + Object.keys(a.don).length : ''}</div>
        <div class="bar"><i style="width:${a.durum}%;background:${renk}"></i></div></div>
      <div class="sag">${a.teslim ? `<span class="etiket gem">🚚 ${sure(G.kalanSure(S, 'arac', a.id))}</span>` : a.ariza > 0 ? `<span class="etiket bad">Arızalı ${Math.ceil(a.ariza)} sa</span>` : `<span class="kucuk">%${Math.round(a.durum)}</span>`}</div>
    </div></div>`;
  }
  function donanimKart(a) {
    const t = G.ARAC[a.tip]; const pk = G.KASKO[S.ayar.kaskoPaket] || G.KASKO.standart;
    const liste = Object.keys(G.DONANIM).filter(k => !G.DONANIM[k].yerel || t.yerel);
    return `<div class="kart">
      <div class="anahtar" style="padding-top:0"><div><b>🛡️ Kasko (${pk.ad})</b><div class="kucuk">Onarımın %${Math.round(pk.kapsam * 100)}'ini öder${pk.muafiyet ? `, ilk ${P(pk.muafiyet)} senden` : ''}. Prim ${P(t.fiyat * pk.prim)}/gün. Cezaları karşılamaz.</div></div><button class="tog ${a.kasko ? 'on' : ''}" data-a="kaskoArac" data-x="${a.id}"></button></div>
      <b style="display:block;margin-top:6px">🧰 Donanım</b>
      ${liste.map(k => { const d = G.DONANIM[k]; const var_ = a.don && a.don[k]; const f = G.donanimFiyat(a.tip, k); return `<div class="ksat" style="padding:8px 0;border-top:1px solid var(--line)"><span style="font-size:20px">${d.ikon}</span><div class="kb"><b style="font-size:13.5px">${d.ad}</b><div class="kucuk">${d.aciklama}</div></div>${var_ ? '<span class="etiket ok">Takılı</span>' : `<button class="btn ${S.para < f ? 'kapali' : ''}" style="min-height:34px;padding:6px 10px" data-a="donanimTak" data-x="${a.id}:${k}">${P(f)}</button>`}</div>`; }).join('')}
    </div>`;
  }
  // 3D araç önizlemesi (destek yoksa boş döner, eski SVG kullanılır)
  const g3dVar = () => !!(window.G3D && G3D.destek());
  const g3dYer = (tip, renk, don, ek) => `<div class="g3d" data-g3d="${tip}|${renk}|${Object.keys(don || {}).filter(k => don[k]).join(',')}"${ek ? ` style="${ek}"` : ''}><span class="g3d-ipucu">↔ Çevirmek için sürükle</span></div>`;
  function aracSheet(id) {
    const a = S.arac.find(x => x.id === id); if (!a) { sheetKapat(); return { baslik: '', html: '' }; }
    const t = G.ARAC[a.tip]; const p = a.sofor && S.per.find(x => x.id === a.sofor);
    const bm = G.bakimMaliyet(a, S) + (a.ariza > 0 ? Math.round(t.fiyat * 0.02 * G.yatirimCarpan(S, 'bakim')) : 0);
    const deger = Math.round(G.aracDeger(a));
    const uygunYer = [];
    if (t.yerel) Object.keys(S.sube).forEach(il => uygunYer.push({ v: 's:' + il, ad: ilAd(il) + ' şubesi' }));
    if (t.hat) S.hat.forEach(h => uygunYer.push({ v: 'h:' + h.id, ad: ilAd(h.a) + ' ⇄ ' + ilAd(h.b) }));
    uygunYer.push({ v: 'g:0', ad: 'Garaja çek (çalışmaz, park yeri tutmaz)' });
    const simdiki = a.yer.t === 'g' ? 'g:0' : a.yer.t === 's' ? 's:' + a.yer.il : 'h:' + a.yer.id;
    const bosPer = S.per.filter(x => !x.arac && x.rol === t.rol);
    const reklamBakim = !a.ariza && a.durum < 90;
    return {
      baslik: `${t.ikon} ${esc(a.plaka)}`,
      html: `${a.teslim ? hizlandirKart('arac', a.id, 'Bayiden teslimat bekleniyor', 'Sıfır araçlar bayiden yola çıkar; gelince otomatik işe başlar. İkinci el araçlar anında teslim edilir.') : ''}${g3dVar() ? `<div class="kart" style="padding:0;overflow:hidden;background:linear-gradient(160deg,#1e2c4a,#121d33)">${g3dYer(a.tip, kpRenk3(a.kaplama), a.don)}<div style="padding:10px 14px">${aracSimdi(a)}</div></div>` : `<div class="kart" style="display:flex;align-items:center;gap:12px;background:linear-gradient(160deg,#1e2c4a,#121d33)">${aracSVG(a.tip, kpRenk(a.kaplama), 'aracbuyuk')}<div class="kb">${aracSimdi(a)}</div></div>`}
      ${donanimKart(a)}
      <div class="izgara">
        <div class="ist"><span class="kucuk">Tip</span><b>${t.ad}</b></div>
        <div class="ist"><span class="kucuk">Durum</span><b class="${a.durum < 40 ? 'bad' : ''}">%${Math.round(a.durum)}${a.ariza > 0 ? ' · arızalı' : ''}</b></div>
        <div class="ist"><span class="kucuk">Yaş / km</span><b>${Math.floor(a.yas)} gün · ${N(a.km)}</b></div>
        <div class="ist"><span class="kucuk">Piyasa değeri</span><b>${P(deger)}</b></div>
        <div class="ist"><span class="kucuk">${t.yerel ? 'Günlük dağıtım' : 'Sefer kapasitesi'}</span><b>${N(t.yerel ? t.kap : t.hatKap)} paket</b></div>
        <div class="ist"><span class="kucuk">Yakıt</span><b>${t.yerel ? P(t.yakitGun) + '/gün' : P(t.yakitKm) + '/km'}</b></div>
      </div>
      <h3>Konum</h3>
      <select data-c="aracYer" data-x="${a.id}">${uygunYer.map(y => `<option value="${y.v}" ${y.v === simdiki ? 'selected' : ''}>${esc(y.ad)}</option>`).join('')}</select>
      <h3>Şoför</h3>
      ${p ? `<div class="kart"><div class="ksat"><div class="kb"><b>${esc(p.ad)}</b><div class="kucuk">${G.ROL[p.rol].ad} · hız ${p.hiz} · dikkat ${p.dikkat} · memnuniyet %${Math.round(p.mem)}</div></div></div></div>` : `<div class="kucuk warn" style="margin-bottom:6px">Bu araç şoförsüz, çalışmıyor.</div>`}
      ${bosPer.length ? `<select data-c="soforAta" data-x="${a.id}"><option value="">Boştaki ${G.ROL[t.rol].ad.toLowerCase()}lerden ata…</option>${bosPer.map(x => `<option value="${x.id}">${esc(x.ad)} (hız ${x.hiz})</option>`).join('')}</select>` : !p ? `<button class="btn tam" data-a="topluIseAl">${G.ROL[t.rol].ad} işe al</button>` : ''}
      <h3>Bakım</h3>
      <div class="btnler">
        <button class="btn ${a.durum >= 99 && !a.ariza ? 'kapali' : ''}" data-a="bakim" data-x="${a.id}">🔧 ${a.ariza ? 'Tamir et' : 'Bakım'} · ${P(bm)}</button>
        ${reklamBakim ? `<button class="btn reklam" data-a="reklamOdul" data-x="bakim:${a.id}">📺 Reklamla ücretsiz</button>` : ''}
      </div>
      <h3>Kaplama</h3>
      <div class="cipler">${Object.keys(S.kaplama.sahip).map(k => `<button class="cip ${a.kaplama === k ? 'on' : ''}" data-a="kaplamaAta" data-x="${a.id}:${k}"><span style="color:${G.KAPLAMA[k].renk}">●</span> ${G.KAPLAMA[k].ad}</button>`).join('')}</div>
      <h3>Olay geçmişi</h3>
      ${olayAkisi(S.yolLog.filter(o => o.arac === a.id).slice(0, 8))}
      <h3>Alım-satım</h3>
      <div class="btnler">
        <button class="btn ikincil" data-a="yenile" data-x="${a.id}">♻️ Sıfırıyla değiştir · ${P(Math.max(0, t.fiyat - deger))}</button>
        <button class="btn tehlike" data-a="aracSat" data-x="${a.id}">Sat · ${P(deger)}</button>
      </div>`
    };
  }
  function aracSimdi(a) {
    if (a.yer.t === 'u') return `<b>🌍 Uluslararası seferde</b><div class="kucuk">${esc(yerAd(S, a.yer))}. Yurt içi ağda çalışmaz.</div>`;
    if (a.yer.t === 'a') return `<b>Kiralamada</b><div class="kucuk">${esc(yerAd(S, a.yer))}. Firma adına çalışıyor; ağında kullanılamaz.</div>`;
    if (a.yer.t === 'g') return '<b>Garajda</b><div class="kucuk">Çalışmıyor. Bir şubeye ya da hatta taşı.</div>';
    if (!a.sofor) return '<b class="warn">Şoför bekliyor</b><div class="kucuk">Şoför atanana kadar çalışmaz.</div>';
    if (a.ariza > 0) return `<b class="bad">Tamirde</b><div class="kucuk">${Math.ceil(a.ariza)} saat sonra yola çıkar.</div>`;
    if (a.mola > 0) return `<b class="warn">⚠ ${esc(a.molaNeden || 'Mola')}</b><div class="kucuk">${Math.ceil(a.mola)} saat bekleyecek.</div>`;
    const sd = G.seferDurum(S, a);
    if (sd) return `<b>${esc(sd.metin)}</b><div class="kucuk">${N(sd.yuk)} paket · ${sd.asama === 'yolda' ? 'varış ' + saatYaz(sd.kalanSa) : 'yükleme sürüyor'}</div>${cubuk(sd.ilerleme, 'var(--acc)')}`;
    const mesai = S.saat >= G.MESAI_BAS && S.saat < G.MESAI_BIT;
    return `<b>${mesai ? 'Şehir içinde dağıtımda' : 'Mesai dışı, şubede'}</b><div class="kucuk">${esc(yerAd(S, a.yer))} · mesai 08:00–21:00</div>`;
  }
  function aracAlSheet(yerOn) {
    UI.alim = UI.alim || { tip: 'panelvan', adet: 1, soforlu: true, yer: null };
    const al = UI.alim; if (yerOn) al.yer = yerOn;
    const t = G.ARAC[al.tip];
    const yerler = [];
    if (t.yerel) Object.keys(S.sube).forEach(il => { const b = S.sube[il]; const bos = G.subeAracSiniri(b) - G.subedekiAraclar(S, il).length; yerler.push({ v: 's:' + il, ad: `${ilAd(il)} şubesi (${bos} boş park)`, bos }); });
    if (t.hat) S.hat.forEach(h => yerler.push({ v: 'h:' + h.id, ad: `${ilAd(h.a)} ⇄ ${ilAd(h.b)} hattı`, bos: 99 }));
    if (!yerler.some(y => y.v === al.yer)) al.yer = (yerler.find(y => y.bos > 0) || yerler[0] || {}).v || null;
    const top = t.fiyat * al.adet;
    const kilit = t.seviye > S.seviye;
    const renk = kpRenk(S.kaplama.secili);
    const tipKart = k => { const x = G.ARAC[k]; const kl = x.seviye > S.seviye; return `<button class="kart tik" style="margin:0;padding:8px;text-align:center;flex:0 0 108px;${al.tip === k ? 'border-color:var(--acc);background:#2a1c10' : ''}${kl ? ';opacity:.5' : ''}" data-a="alimTip" data-x="${k}">${aracSVG(k, kl ? '#4b5563' : renk, 'aracres')}<b style="font-size:12.5px;display:block">${x.ad}</b><div class="kucuk">${kl ? '🔒 Sv ' + x.seviye : kisaPara(x.fiyat) + ' ₺'}</div></button>`; };
    // özellikler (kategorisinde en iyiye göre)
    const yerelTipler = G.ARAC_SIRA.filter(k => G.ARAC[k].yerel), hatTipler = G.ARAC_SIRA.filter(k => G.ARAC[k].hat);
    const mxKap = Math.max(...yerelTipler.map(k => G.ARAC[k].kap)), mxHk = Math.max(...hatTipler.filter(k => k !== 'ucak').map(k => G.ARAC[k].hatKap));
    const dayan = 1 - (t.asinma - 0.3) / 0.9;
    const ozel = [
      t.yerel ? ozellikCubuk('Şehir içi dağıtım', t.kap / mxKap, N(t.kap) + ' paket/gün') : '',
      t.hat ? ozellikCubuk('Sefer kapasitesi', Math.min(1, t.hatKap / mxHk), N(t.hatKap) + ' paket') : '',
      t.hat ? ozellikCubuk('Hız', Math.min(1, t.hiz / 100), t.hiz + ' km/sa') : '',
      ozellikCubuk('Yakıt tasarrufu', t.yerel && !t.hat ? 1 - t.yakitGun / 2600 : 1 - (t.yakitKm || 9) / 30, t.yerel && !t.hat ? P(t.yakitGun) + '/gün' : P(t.yakitKm) + '/km'),
      ozellikCubuk('Dayanıklılık', dayan, ['Düşük', 'Orta', 'İyi', 'Çok iyi'][Math.min(3, Math.floor(dayan * 4))])
    ].join('');
    const th = aracTahmin(al.tip, yerCoz(al.yer));
    const p = G.ROL[t.rol]; const maas = al.soforlu ? p.maasMin * 1.1 : 0;
    return {
      baslik: 'Araç al',
      html: `<div class="cipler" style="gap:8px;padding-bottom:8px">${G.ARAC_SIRA.map(tipKart).join('')}</div>
        <div class="kart" style="background:linear-gradient(160deg,#1e2c4a,#121d33)">
          ${g3dVar() ? g3dYer(al.tip, kpRenk3(S.kaplama.secili), null, 'margin:-6px -6px 8px') : ''}<div style="display:flex;align-items:center;gap:12px">${g3dVar() ? '' : aracSVG(al.tip, renk, 'aracbuyuk')}<div class="kb"><b style="font-size:18px;white-space:normal">${t.ikon} ${t.ad}</b><div class="kucuk">${t.yerel && t.hat ? 'Şehir içi ya da hatlarda' : t.yerel ? 'Şehir içi dağıtım' : 'Şehirler arası hatlar'} · ${G.ROL[t.rol].ad} gerekir</div><div style="font-size:20px;font-weight:800;margin-top:4px">${P(t.fiyat)}</div></div></div>
          ${ozel}
          ${t.merkez ? '<p class="kucuk">Kargo uçağı yalnızca iki ucunda aktarma merkezi olan hatlarda uçar.</p>' : ''}
        </div>
        ${kilit ? `<div class="kart warn">🔒 ${t.ad} seviye ${t.seviye}'de açılır. Şu an seviye ${S.seviye}.</div>` : `
        <h3>Nereye?</h3>
        ${yerler.length ? `<select data-c="alimYer">${yerler.map(y => `<option value="${y.v}" ${y.v === al.yer ? 'selected' : ''}>${esc(y.ad)}</option>`).join('')}</select>` : `<p class="kucuk warn">${t.hat && !t.yerel ? 'Bu araç bir hatta çalışır. Önce Ağ › Hatlar bölümünden hat kur.' : 'Uygun yer yok.'}</p>`}
        ${th ? `<div class="kart" style="margin-top:10px"><b>Tahmini katkı <span class="kucuk">(araç başına)</span></b>
          <div class="ksat" style="margin:8px 0 2px"><span class="kucuk" style="flex:1">Şu anki kapasite → ihtiyaç</span><b style="font-size:13px">${N(th.kap)} → ${N(th.ihtiyac)}/gün</b></div>
          ${cubuk(th.ihtiyac ? Math.min(1, th.kap / th.ihtiyac) : 1, th.kap >= th.ihtiyac ? 'var(--ok)' : 'var(--warn)')}
          <div class="liste" style="margin-top:6px"><div class="sat"><span>Ek kapasite</span><b>+${N(th.ek)}/gün</b></div><div class="sat"><span>Tahmini gelir</span><b class="ok">+${P(th.gelir)}/gün</b></div><div class="sat"><span>Yakıt, maaş, sigorta</span><b class="bad">-${P(th.gider)}/gün</b></div><div class="sat"><span>Tahmini net</span><b class="${th.kar > 0 ? 'ok' : 'bad'}">${P(th.kar)}/gün</b></div><div class="sat"><span>Kendini ödeme süresi</span><b>${th.geri ? Math.ceil(th.geri) + ' oyun günü' : 'Kâr etmez'}</b></div></div>
          <div class="kucuk" style="margin-top:6px">💡 ${th.not}</div></div>` : ''}
        <h3>Adet</h3>
        <div class="cipler">${[1, 2, 5, 10, 20].map(n => `<button class="cip ${al.adet === n ? 'on' : ''}" data-a="alimAdet" data-x="${n}">${n}</button>`).join('')}</div>
        <div class="anahtar"><div><b>Şoförleriyle birlikte al</b><div class="kucuk">Her araca hemen bir ${G.ROL[t.rol].ad.toLowerCase()} işe alınır.</div></div><button class="tog ${al.soforlu ? 'on' : ''}" data-a="alimSofor"></button></div>
        <div class="kart liste" style="margin-top:8px"><div class="sat"><span>${al.adet} × ${t.ad}</span><b>${P(top)}</b></div>${al.soforlu ? `<div class="sat"><span>Şoför maaşları</span><b>${P(maas * al.adet)}/gün</b></div>` : ''}<div class="sat"><span>Sigorta${S.ayar.kasko ? ' + kasko' : ''}</span><b>${P(t.fiyat * (G.TRAFIK_SIGORTA + (S.ayar.kasko ? G.KASKO[S.ayar.kaskoPaket || 'standart'].prim : 0)) * al.adet)}/gün</b></div><div class="sat"><span>Bayiden teslimat</span><b>${G.TESLIM_DK[al.tip]} dk</b></div><div class="sat"><span>Alım sonrası kasa</span><b class="${S.para - top < 0 ? 'bad' : ''}">${P(S.para - Math.min(top, Math.floor(S.para / t.fiyat) * t.fiyat))}</b></div></div>
        <button class="btn tam ${!al.yer || S.para < t.fiyat ? 'kapali' : ''}" style="margin-top:10px" data-a="aracAl">${al.adet} × ${t.ad} al · ${P(top)}</button>
        ${S.para < top && S.para >= t.fiyat ? `<p class="kucuk">Kasa ${Math.floor(S.para / t.fiyat)} adede yetiyor; o kadar alınır.</p>` : ''}`}`
    };
  }

  function perListe(sofsuz) {
    const mutsuz = S.per.filter(p => p.mem < 35).length;
    const maasTop = S.per.reduce((t, p) => t + p.maas, 0);
    return `<div class="btnler" style="margin-bottom:10px">
        <button class="btn" data-a="adaylar">👥 Adaylar (${S.aday.length})</button>
        <button class="btn ikincil ${sofsuz ? '' : 'kapali'}" data-a="topluIseAl">Şoförsüzlere işe al${sofsuz ? ` (${sofsuz})` : ''}</button>
      </div>
      <div class="btnler" style="margin-bottom:10px">
        <button class="btn ikincil" data-a="ustalar">⭐ Ustaları yerleştir</button>
        <button class="btn ikincil" data-a="zamHerkes">Herkese %5 zam</button>
      </div>
      <div class="kart"><div class="izgara"><div class="ist"><span class="kucuk">Günlük maaş toplamı</span><b>${P(maasTop)}</b></div><div class="ist"><span class="kucuk">Mutsuz çalışan</span><b class="${mutsuz ? 'warn' : ''}">${mutsuz}</b></div></div></div>
      ${S.per.slice().sort((a, b) => a.mem - b.mem).slice(0, UI.limit).map(perKart).join('') || '<p class="kucuk">Henüz çalışan yok.</p>'}
      ${S.per.length > UI.limit ? `<button class="btn ikincil tam" data-a="dahaFazla">Daha fazla göster</button>` : ''}`;
  }
  function perKart(p) {
    const a = p.arac && S.arac.find(x => x.id === p.arac);
    const oz = p.ozellik && G.OZELLIK.find(o => o.id === p.ozellik);
    const renk = p.mem > 60 ? 'var(--ok)' : p.mem > 35 ? 'var(--warn)' : 'var(--bad)';
    return `<div class="kart tik" data-a="perAc" data-x="${p.id}"><div class="ksat">
      <div class="kik">${p.rol === 'pilot' ? '👨‍✈️' : p.rol === 'sofor' ? '🧑‍🔧' : '🧑'}</div>
      <div class="kb"><b>${esc(p.ad)} ${oz ? `<span class="etiket ok">${oz.ad}</span>` : ''}</b>
        <div class="kucuk">${G.ROL[p.rol].ad} · hız ${p.hiz} · dikkat ${p.dikkat} · ${a ? esc(a.plaka) : '<span class="warn">boşta</span>'}</div>
        <div class="bar"><i style="width:${p.mem}%;background:${renk}"></i></div></div>
      <div class="sag"><b>${P(p.maas)}</b><div class="kucuk">/gün</div></div>
    </div></div>`;
  }
  function perSheet(id) {
    const p = S.per.find(x => x.id === id); if (!p) { sheetKapat(); return { baslik: '', html: '' }; }
    const oz = p.ozellik && G.OZELLIK.find(o => o.id === p.ozellik);
    const uygun = S.arac.filter(a => G.ARAC[a.tip].rol === p.rol && a.id !== p.arac);
    return {
      baslik: esc(p.ad),
      html: `<div class="izgara">
        <div class="ist"><span class="kucuk">Görev</span><b>${G.ROL[p.rol].ad}</b></div>
        <div class="ist"><span class="kucuk">Maaş</span><b>${P(p.maas)}/gün</b></div>
        <div class="ist"><span class="kucuk">Hız</span><b>${p.hiz}</b></div>
        <div class="ist"><span class="kucuk">Dikkat</span><b>${p.dikkat}</b></div>
        <div class="ist"><span class="kucuk">Memnuniyet</span><b class="${p.mem < 35 ? 'bad' : ''}">%${Math.round(p.mem)}</b></div>
        <div class="ist"><span class="kucuk">Kıdem</span><b>${p.kidem} gün</b></div>
      </div>
      ${oz ? `<p class="kucuk">Özellik: <b>${oz.ad}</b> — ${oz.aciklama}</p>` : ''}
      <h3>Araç</h3>
      <select data-c="perAta" data-x="${p.id}"><option value="">${p.arac ? 'Şu an: ' + esc((S.arac.find(a => a.id === p.arac) || {}).plaka || '') : 'Boşta — bir araca ata…'}</option>${uygun.map(a => `<option value="${a.id}">${esc(a.plaka)} · ${G.ARAC[a.tip].ad} · ${esc(yerAd(S, a.yer))}${a.sofor ? ' (dolu)' : ''}</option>`).join('')}</select>
      <div class="btnler" style="margin-top:12px">
        <button class="btn" data-a="zam" data-x="${p.id}">%10 zam yap</button>
        <button class="btn tehlike" data-a="kov" data-x="${p.id}">İşten çıkar</button>
      </div>
      <p class="kucuk">İşten çıkarmada 7 günlük maaş tazminat ödenir.</p>`
    };
  }
  function adaySheet() {
    return {
      baslik: 'İş başvuruları',
      html: `<p class="kucuk">Liste her gün yenilenir. Şoförsüz araç varsa işe alınan kişi hemen oraya atanır.</p>
        ${S.aday.map(k => { const oz = k.ozellik && G.OZELLIK.find(o => o.id === k.ozellik); return `<div class="kart"><div class="ksat"><div class="kik">${k.rol === 'pilot' ? '👨‍✈️' : k.rol === 'sofor' ? '🧑‍🔧' : '🧑'}</div><div class="kb"><b>${esc(k.ad)} ${oz ? `<span class="etiket ok">${oz.ad}</span>` : ''}</b><div class="kucuk">${G.ROL[k.rol].ad} · hız ${k.hiz} · dikkat ${k.dikkat}</div><div class="kucuk">${P(k.maas)}/gün</div></div><button class="btn" data-a="iseAl" data-x="${k.id}">İşe al</button></div></div>`; }).join('') || '<p class="kucuk">Bugünlük aday kalmadı.</p>'}
        <div class="btnler"><button class="btn gemb" data-a="gemHarca" data-x="aday">💎 3 · Yeni liste</button><button class="btn reklam" data-a="reklamOdul" data-x="aday">📺 Reklamla yenile</button></div>`
    };
  }
  function pazarListe() {
    return `<p class="kucuk" style="margin:0 2px 10px">İkinci el araçlar ucuzdur ama yıpranmıştır; bazılarında gizli kusur çıkabilir. İlanlar her gün yenilenir.</p>
      ${S.ikinciEl.map(x => { const t = G.ARAC[x.tip]; return `<div class="kart"><div class="ksat"><div class="kik">${t.ikon}</div><div class="kb"><b>${t.ad}</b>${x.eksp ? (x.kusur ? ' <span class="etiket bad">Kusurlu</span>' : ' <span class="etiket ok">Ekspertizli</span>') : ''}${x.don && Object.keys(x.don).length ? ' <span class="kucuk">' + Object.keys(x.don).map(k => G.DONANIM[k].ikon).join('') + '</span>' : ''}<div class="kucuk">${esc(x.sehir)} · ${Math.round(x.yas / 365 * 10) / 10} yaş · ${N(x.km)} km · durum %${x.durum}</div><div class="kucuk">Sıfırı ${P(t.fiyat)} · <span class="ok">%${Math.round((1 - x.fiyat / t.fiyat) * 100)} ucuz</span></div></div><div class="sag"><b>${P(x.fiyat)}</b><br><button class="btn" style="min-height:34px;padding:6px 12px;margin-top:4px" data-a="ilanAl" data-x="${x.id}">Al</button></div></div></div>`; }).join('') || '<p class="kucuk">İlan yok.</p>'}
      <div class="btnler"><button class="btn gemb" data-a="gemHarca" data-x="ilan">💎 3 · Yeni ilanlar</button><button class="btn reklam" data-a="reklamOdul" data-x="ilan">📺 Reklamla yenile</button></div>`;
  }
  function ilanAlSheet(id) {
    const x = S.ikinciEl.find(i => i.id === id); if (!x) { sheetKapat(); return { baslik: '', html: '' }; }
    const t = G.ARAC[x.tip]; const yerler = [];
    if (t.yerel) Object.keys(S.sube).forEach(il => yerler.push({ v: 's:' + il, ad: ilAd(il) + ' şubesi' }));
    if (t.hat) S.hat.forEach(h => yerler.push({ v: 'h:' + h.id, ad: ilAd(h.a) + ' ⇄ ' + ilAd(h.b) }));
    UI.ilanYer = yerler.some(y => y.v === UI.ilanYer) ? UI.ilanYer : (yerler[0] || {}).v;
    return {
      baslik: `${t.ikon} İkinci el ${t.ad}`,
      html: `<p>${x.eskiFiyat ? `<s class="kucuk">${P(x.eskiFiyat)}</s> ` : ''}${P(x.fiyat)} · satıcıya göre durum %${x.durum} · ${N(x.km)} km</p>
        ${x.don && Object.keys(x.don).length ? `<div class="kucuk" style="margin-bottom:8px">Donanım: ${Object.keys(x.don).map(k => G.DONANIM[k].ikon + ' ' + G.DONANIM[k].ad).join(', ')}</div>` : ''}
        ${x.eksp ? `<div class="kart" style="border-color:${x.kusur ? '#7a4a0d' : '#1f5a3a'}"><b>🔍 Ekspertiz raporu</b><div class="kucuk" style="margin-top:4px">${x.kusur ? `<span class="warn">${G.KUSUR[x.kusur]}.</span> Satıcı bu yüzden %${Math.round(G.EKSPERTIZ.indirim * 100)} indirim yaptı.` : '<span class="ok">Gizli kusur yok, araç ilandaki gibi.</span>'}</div></div>`
          : `<div class="kart"><div class="ksat"><div class="kik">🔍</div><div class="kb"><b>Ekspertiz yaptır</b><div class="kucuk">İkinci el araçların yaklaşık %15'inde gizli kusur çıkar: motor, şasi ya da düşürülmüş kilometre. Ekspertiz bunu gösterir; kusur çıkarsa satıcı %${Math.round(G.EKSPERTIZ.indirim * 100)} indirim yapar.</div></div><button class="btn ${S.para < G.ekspertizUcret(x) ? 'kapali' : ''}" style="min-height:36px;padding:6px 10px" data-a="ekspertiz" data-x="${x.id}">${P(G.ekspertizUcret(x))}</button></div></div>`}
        ${yerler.length ? `<select data-c="ilanYer">${yerler.map(y => `<option value="${y.v}" ${y.v === UI.ilanYer ? 'selected' : ''}>${esc(y.ad)}</option>`).join('')}</select>` : '<p class="kucuk warn">Bu araç için uygun yer yok (hat gerekir).</p>'}
        <button class="btn tam ${!yerler.length || S.para < x.fiyat ? 'kapali' : ''}" style="margin-top:12px" data-a="ilanAlOnay" data-x="${x.id}">Satın al · ${P(x.fiyat)}</button>`
    };
  }

  // ================== Ağ ==================
  function agHTML() {
    return `<div class="seg">
      <button class="${UI.ag === 'sube' ? 'on' : ''}" data-a="agSek" data-x="sube">Şubeler (${G.subeSayisi(S)})</button>
      <button class="${UI.ag === 'hat' ? 'on' : ''}" data-a="agSek" data-x="hat">Hatlar (${S.hat.length})</button>
      <button class="${UI.ag === 'anlasma' ? 'on' : ''}" data-a="agSek" data-x="anlasma">Anlaşmalar${S.teklif.length ? `<span class="rozet">${S.teklif.length}</span>` : ''}</button>
      <button class="${UI.ag === 'spot' ? 'on' : ''}" data-a="agSek" data-x="spot">Spot${(S.spot || []).length ? `<span class="rozet">${S.spot.length}</span>` : ''}</button>
    </div>` + (UI.ag === 'sube' ? subeListe() : UI.ag === 'hat' ? hatListe() : UI.ag === 'spot' ? spotListe() : anlasmaListe());
  }
  function subeListe() {
    const ts = G.taseronPayi(S);
    const sub = Object.keys(S.sube).sort((a, b) => (G.subeBekleyen(S, b) / Math.max(1, G.subeKapasite(S, b))) - (G.subeBekleyen(S, a) / Math.max(1, G.subeKapasite(S, a))));
    return `<div class="btnler" style="margin-bottom:10px"><button class="btn ikincil" data-a="prestijAc">🏆 Prestij ${S.prestij.puan || 0} · ${G.PRESTIJ_KADEME[G.prestijKademe(S)].ad}</button><button class="btn ikincil" data-a="rakipAc">📊 Pazar · ${yuzde(genelPay().oyuncu || 0)}</button></div><div class="btnler" style="margin:-4px 0 10px"><button class="btn ikincil" data-a="yatirimAc">🏗️ Yatırımlar${S.insaat ? ' · ⏳ ' + sure(G.kalanSure(S, 'insaat')) : ''}</button><button class="btn ikincil" data-a="yoneticiAc">👔 Yöneticiler · ${Object.keys(S.yonetici || {}).length}/${Object.keys(G.YONETICI).length}</button></div>${S.seviye >= G.ULUSLARARASI.seviye - 4 || S.holding ? `<div class="btnler" style="margin:-4px 0 10px"><button class="btn ikincil" data-a="disAc">🌍 Uluslararası · ${Object.keys(S.dis || {}).length}/${Object.keys(G.KAPI).length}</button><button class="btn ikincil" data-a="holdingAc">🏛️ ${S.holding ? 'Holding' : 'Holding kur'}</button></div>` : ''}<div class="kart"><div class="izgara">
        <div class="ist"><span class="kucuk">Şube</span><b>${G.subeSayisi(S)} / ${G.maxSube(S)}</b></div>
        <div class="ist"><span class="kucuk">İtibar</span><b class="${S.itibar >= 70 ? 'ok' : S.itibar < 40 ? 'bad' : ''}">${Math.round(S.itibar)}/100</b></div>
        <div class="ist"><span class="kucuk">Taşerondaki pay</span><b class="${ts > 0.7 ? 'warn' : ''}">${yuzde(ts)}</b></div>
        <div class="ist"><span class="kucuk">Toplam bekleyen</span><b>${N(G.bekleyenToplam(S))}</b></div>
      </div><p class="kucuk" style="margin:8px 0 0">Şehirler arası paketlerden hat ağın ulaşmayanları taşerona gider ve sana fiyatın yalnızca %30'u kalır.</p></div>
      <button class="btn tam ${G.subeSayisi(S) >= G.maxSube(S) ? 'kapali' : ''}" style="margin-bottom:10px" data-a="yeniSube">＋ Yeni şube aç${G.subeSayisi(S) >= G.maxSube(S) ? ' (sınır dolu)' : ''}</button>
      ${sub.map(il => { const b = S.sube[il]; const kap = G.subeKapasite(S, il); const bek = G.subeBekleyen(S, il); const oran = kap ? Math.min(1, (b.dunGelen || b.gunGelen) / kap) : 1; return `<div class="kart tik" data-a="ilAc" data-x="${il}"><div class="ksat"><div class="kik">${b.merkez ? '🏭' : '🏬'}</div><div class="kb"><b>${esc(ilAd(il))} <span class="etiket acc">Sv ${b.seviye}</span></b><div class="kucuk">${G.subedekiAraclar(S, il).length}/${G.subeAracSiniri(b)} araç · kapasite ${N(kap)}/gün · bekleyen <span class="${bek > kap * 0.6 ? 'warn' : ''}">${N(bek)}</span></div><div class="bar"><i style="width:${oran * 100}%;background:${oran > 0.95 ? 'var(--bad)' : oran > 0.75 ? 'var(--warn)' : 'var(--ok)'}"></i></div></div></div></div>`; }).join('')}`;
  }
  function yeniSubeSheet() {
    const q = (UI.subeAra || '').toLocaleLowerCase('tr');
    const merkez = Object.keys(S.sube);
    const aday = G.ILLER.filter(i => !S.sube[i.id] && (!q || i.name.toLocaleLowerCase('tr').includes(q)))
      .map(i => { const en = merkez.reduce((m, x) => Math.min(m, G.km(x, i.id)), 1e9); return { i, en, puan: i.pop / (en + 250), m: G.subeAcmaMaliyet(S, i.id) }; })
      .sort((a, b) => b.puan - a.puan);
    return {
      baslik: 'Yeni şube',
      html: `<input data-i="subeAra" placeholder="Şehir ara…" value="${esc(UI.subeAra || '')}">
        <p class="kucuk">Önerilenler: kalabalık ve şubelerine yakın şehirler başta.</p>
        ${aday.slice(0, 40).map(x => `<div class="kart"><div class="ksat"><div class="kb"><b>${esc(x.i.name)}</b><div class="kucuk">${(x.i.pop / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} Mn kişi · en yakın şubeye ${N(x.en)} km</div></div><button class="btn ${S.para < x.m ? 'kapali' : ''}" style="min-height:36px;padding:7px 12px" data-a="subeAc" data-x="${x.i.id}">${P(x.m)}</button></div></div>`).join('')}`
    };
  }
  function hatKart(h) {
    const bi = G.hatBilgi(S, h); const q = G.hatBekleyen(h);
    return `<div class="kart tik" data-a="hatAc" data-x="${h.id}"><div class="ksat"><div class="kik">🛣️</div><div class="kb"><b>${esc(ilAd(h.a))} ⇄ ${esc(ilAd(h.b))}</b><div class="kucuk">${N(h.km)} km · ${bi.arac} araç · ${N(bi.gunlukKap)} paket/gün · sefer ${bi.sure} sa</div><div class="kucuk">Sırada ${N(q.ab + q.ba)} · yolda ${N(q.yolda)}</div></div>${bi.arac ? '' : '<span class="etiket bad">Araç yok</span>'}</div></div>`;
  }
  function hatListe() {
    if (S.seviye < 2) return `<div class="kart"><b>🔒 Hatlar seviye 2'de açılır</b><p class="kucuk">Hatlar iki şubeni bağlar. Böylece şehirler arası paketleri taşerona vermeden kendin taşırsın ve kazancın tamamı senin olur.</p></div>`;
    return `<button class="btn tam ${G.subeSayisi(S) < 2 ? 'kapali' : ''}" style="margin-bottom:10px" data-a="hatKurAc">＋ Yeni hat${G.subeSayisi(S) < 2 ? ' (en az 2 şube gerekir)' : ''}</button>
      <p class="kucuk">Paketler hat ağında en kısa yoldan, gerekirse aktarmayla gider. Bir hatta kuyruk birikirse taşıma kapasitesini artır.</p>
      ${S.hat.map(hatKart).join('') || '<p class="kucuk">Henüz hat yok.</p>'}`;
  }
  function hatKurSheet(a) {
    const subeler = Object.keys(S.sube);
    UI.hatA = a || UI.hatA || subeler[0];
    return {
      baslik: 'Yeni hat',
      html: `<h3>Başlangıç</h3><select data-c="hatA">${subeler.map(x => `<option value="${x}" ${x === UI.hatA ? 'selected' : ''}>${esc(ilAd(x))}</option>`).join('')}</select>
        <h3>Varış</h3>
        ${subeler.filter(x => x !== UI.hatA).sort((x, y) => G.km(UI.hatA, x) - G.km(UI.hatA, y)).map(x => { const var_ = S.hat.some(h => (h.a === UI.hatA && h.b === x) || (h.b === UI.hatA && h.a === x)); const m = G.hatKurmaMaliyet(S, UI.hatA, x); return `<div class="kart"><div class="ksat"><div class="kb"><b>${esc(ilAd(x))}</b><div class="kucuk">${N(G.km(UI.hatA, x))} km${var_ ? ' · zaten bağlı' : ''}</div></div><button class="btn ${var_ || S.para < m ? 'kapali' : ''}" style="min-height:36px;padding:7px 12px" data-a="hatKur" data-x="${x}">${P(m)}</button></div></div>`; }).join('') || '<p class="kucuk">Hat kurmak için başka bir şube aç.</p>'}`
    };
  }
  function hatDolulukKart(h) {
    const dl = G.hatDoluluk(h); if (!dl) return '<div class="kart kucuk">Gidiş ve dönüş doluluğu ilk gün sonunda görünür.</div>';
    const ar = G.hattakiAraclar(S, h.id); const d = h.dun;
    const gider = ar.reduce((t, a) => { const x = G.ARAC[a.tip]; const p = a.sofor && S.per.find(z => z.id === a.sofor); return t + x.yakitKm * G.aracHatHiz(S, a, h) * 24 * 0.6 + (p ? p.maas : 0); }, 0);
    const tasinan = d.ab + d.ba; const birim = tasinan ? gider / tasinan : 0;
    const satir = (ad, v) => `<div style="margin:6px 0"><div class="ksat kucuk"><span style="flex:1">${ad}</span><b style="color:var(--ink)">${yuzde(v)}</b></div>${cubuk(v, v < 0.35 ? 'var(--warn)' : 'var(--ok)')}</div>`;
    return `<div class="kart"><b>Doluluk (dün)</b>
      ${satir(`${esc(ilAd(h.a))} → ${esc(ilAd(h.b))}`, dl.ab)}${satir(`${esc(ilAd(h.b))} → ${esc(ilAd(h.a))}`, dl.ba)}
      <div class="kucuk">Taşınan ${N(tasinan)} paket · paket başına yaklaşık yol maliyeti ${P(birim)}${Math.min(dl.ab, dl.ba) < 0.35 && Math.max(dl.ab, dl.ba) > 0.5 ? ' · <span class="warn">Bir yön boş dönüyor; spot yük teklifleri bu hatta gelebilir.</span>' : ''}</div></div>`;
  }
  function rotaPolitikaKart(h) {
    const etkin = G.etkinRota(S, h); const secili = G.ROTA[h.rota] ? h.rota : 'dengeli';
    return `<div class="kart"><b>Rota politikası</b>
      <div class="seg" style="margin:8px 0 6px;position:static;box-shadow:none">${Object.keys(G.ROTA).map(k => `<button class="${secili === k ? 'on' : ''}" data-a="rotaSec" data-x="${h.id}:${k}">${G.ROTA[k].ikon} ${G.ROTA[k].ad}</button>`).join('')}</div>
      <div class="kucuk">${G.ROTA[secili].aciklama}</div>
      ${etkin !== secili ? `<div class="kucuk warn" style="margin-top:6px">❄️ Hatta kar var: otomatik kural gereği şu an <b>${G.ROTA[etkin].ad}</b> rotada gidiliyor.</div>` : ''}
    </div>`;
  }
  function hatSheet(id) {
    const h = S.hat.find(x => x.id === id); if (!h) { sheetKapat(); return { baslik: '', html: '' }; }
    const bi = G.hatBilgi(S, h); const q = G.hatBekleyen(h); const ar = G.hattakiAraclar(S, h.id);
    const tasinabilir = S.arac.filter(a => G.ARAC[a.tip].hat && !(a.yer.t === 'h' && a.yer.id === h.id));
    return {
      baslik: `${esc(ilAd(h.a))} ⇄ ${esc(ilAd(h.b))}`,
      html: `<div class="izgara">
        <div class="ist"><span class="kucuk">Mesafe</span><b>${N(h.km)} km</b></div>
        <div class="ist"><span class="kucuk">Sefer süresi</span><b>${bi.sure} saat</b></div>
        <div class="ist"><span class="kucuk">Kapasite</span><b>${N(bi.gunlukKap)}/gün</b></div>
        <div class="ist"><span class="kucuk">Yolda</span><b>${N(q.yolda)}</b></div>
        <div class="ist"><span class="kucuk">${esc(ilAd(h.a))} → sırada</span><b class="${q.ab > bi.gunlukKap * 0.5 ? 'warn' : ''}">${N(q.ab)}</b></div>
        <div class="ist"><span class="kucuk">${esc(ilAd(h.b))} → sırada</span><b class="${q.ba > bi.gunlukKap * 0.5 ? 'warn' : ''}">${N(q.ba)}</b></div>
      </div>
      ${(S.sube[h.a].merkez || S.sube[h.b].merkez) ? '<p class="kucuk ok">Aktarma merkezi sayesinde bu hattın kapasitesi %35 fazla.</p>' : ''}
      ${hatDolulukKart(h)}
      ${rotaPolitikaKart(h)}
      <div class="btnler" style="margin-top:10px"><button class="btn" data-a="aracAlAc" data-x="h:${h.id}">＋ Bu hatta araç al</button></div>
      ${tasinabilir.length ? `<select data-c="hattaTasi" data-x="${h.id}" style="margin-top:8px"><option value="">Mevcut bir aracı bu hatta taşı…</option>${tasinabilir.map(a => `<option value="${a.id}">${esc(a.plaka)} · ${G.ARAC[a.tip].ad} · ${esc(yerAd(S, a.yer))}</option>`).join('')}</select>` : ''}
      <h3>Hattaki araçlar (${ar.length})</h3>
      ${ar.map(aracKart).join('') || '<p class="kucuk warn">Bu hatta araç yok; paketler taşınamıyor ve taşerona gidiyor.</p>'}
      <button class="btn tehlike tam" style="margin-top:12px" data-a="hatKapat" data-x="${h.id}">Hattı kapat</button>`
    };
  }
  function spotListe() {
    const l = S.spot || [];
    return `<p class="kucuk" style="margin:0 2px 10px">Bir yönü boş giden hatlarına başka firmalar dönüş yükü teklif eder. Teklifler ertesi gün biter. Kabul etmek zorunda değilsin: dolu bir hatta ek yük kuyruğu uzatır.</p>
      ${l.map(x => { const h = S.hat.find(z => z.id === x.hat); if (!h) return ''; const [a, b] = x.yon === 'ab' ? [h.a, h.b] : [h.b, h.a]; const q = G.hatBekleyen(h)[x.yon]; const kap = G.hatBilgi(S, h).gunlukKap; return `<div class="kart"><div class="ksat"><div class="kik">📦</div><div class="kb"><b>${esc(x.firma)}</b><div class="kucuk">${esc(ilAd(a))} → ${esc(ilAd(b))} · ${N(x.n)} paket · ${P(x.fiyat)}/paket</div><div class="kucuk">Bu yönde sırada ${N(q)} paket · hattın günlük kapasitesi ${N(kap)}</div></div><b class="ok">${P(x.n * x.fiyat)}</b></div>
        <div class="btnler" style="margin-top:8px"><button class="btn ikincil" data-a="spotRed" data-x="${x.id}">Geç</button><button class="btn" data-a="spotKabul" data-x="${x.id}">Kabul et</button></div></div>`; }).join('') || `<div class="kart kucuk">${S.seviye < 2 ? 'Spot yük borsası hatlarla birlikte seviye 2\'de açılır.' : 'Şu an teklif yok. Bir yönü boş dönen hat olduğunda teklifler gün sonunda gelir.'}</div>`}`;
  }
  function anlasmaListe() {
    if (S.seviye < 3) return `<div class="kart"><b>🔒 Kurumsal anlaşmalar seviye 3'te açılır</b><p class="kucuk">E-ticaret firmaları sana her gün garanti gönderi verir. Zamanında teslim hedefini tutturursan prim alırsın.</p></div>`;
    return `${ihaleBolum()}${tahsisBolum()}<p class="kucuk">Aynı anda en fazla ${G.maxAnlasma(S)} anlaşma yürütebilirsin (ihale sözleşmeleri bu sınıra sayılmaz). Hedefin altında kalırsan günlük ceza kesilir.</p>
      <h3>Aktif (${S.anlasma.length})</h3>
      ${S.anlasma.map(a => { const oran = a.topT ? 1 - a.topG / a.topT : 1; return `<div class="kart"><div class="ksat"><div class="kik">${(G.KARGO_TUR[a.tur] || G.KARGO_TUR.normal).ikon}</div><div class="kb"><b>${esc(a.firma)}</b>${a.ihale ? ' <span class="etiket acc">🏆 İhale</span>' : ''}<div class="kucuk">${esc(ilAd(a.il))} · ${N(a.paket)} paket/gün · ${P(a.fiyat)}/paket</div><div class="kucuk">Zamanında: <span class="${oran >= a.sla ? 'ok' : 'bad'}">${yuzde(oran)}</span> (hedef ${yuzde(a.sla)}) · ${a.kalan} gün kaldı</div></div></div></div>`; }).join('') || '<p class="kucuk">Aktif anlaşma yok.</p>'}
      <h3>Teklifler (${S.teklif.length})</h3>
      ${S.teklif.map(t => { const kt = G.KARGO_TUR[t.tur] || G.KARGO_TUR.normal; const kilit = (S.prestij.puan || 0) < kt.prestij; const eksik = kt.gerek && !G.subedekiAraclar(S, t.il).some(a => a.don && a.don[kt.gerek]); return `<div class="kart"><b>${esc(t.firma)}</b> <span class="etiket">${esc(ilAd(t.il))}</span> <span class="etiket ${t.tur && t.tur !== 'normal' ? 'acc' : ''}">${kt.ikon} ${kt.ad}</span>${t.tur && t.tur !== 'normal' ? `<div class="kucuk" style="margin-top:4px">${kt.aciklama}</div>` : ''}${kilit ? `<div class="kucuk warn" style="margin-top:4px">🔒 ${kt.prestij} prestij gerekir (şu an ${S.prestij.puan}).</div>` : eksik ? `<div class="kucuk warn" style="margin-top:4px">🧊 ${esc(ilAd(t.il))} şubesindeki bir araca ${G.DONANIM[kt.gerek].ad.toLowerCase()} takmalısın.</div>` : ''}
        <div class="liste" style="margin-top:6px"><div class="sat"><span>Günlük gönderi</span><b>${N(t.paket)}</b></div><div class="sat"><span>Paket başı</span><b>${P(t.fiyat)}</b></div><div class="sat"><span>Süre</span><b>${t.sure} gün</b></div><div class="sat"><span>Zamanında teslim hedefi</span><b>${yuzde(t.sla)}</b></div><div class="sat"><span>Hedef tutmazsa günlük ceza</span><b class="bad">${P(t.ceza)}</b></div><div class="sat"><span>Bitişte prim</span><b class="ok">${P(t.bonus)}</b></div></div>
        <div class="btnler" style="margin-top:8px"><button class="btn ikincil" data-a="teklifRed" data-x="${t.id}">Reddet</button><button class="btn" data-a="teklifKabul" data-x="${t.id}">Kabul et</button></div>
        <div class="kucuk" style="margin-top:4px">Teklif ${t.son - S.gun + 1} gün geçerli.</div></div>`; }).join('') || '<p class="kucuk">Şu an teklif yok. Yeni teklifler gün sonlarında gelir.</p>'}`;
  }

  // ================== İhaleler ==================
  const IHALE_ADIM = [-15, -8, 0, 8, 15];
  function ihaleBolum() {
    const pr = (S.prestij && S.prestij.puan) || 0;
    if (pr < G.IHALE_PRESTIJ) return `<div class="kart"><b>🔒 İhaleler ${G.IHALE_PRESTIJ} prestijde açılır</b><p class="kucuk">Büyük firmalar birkaç şehri kapsayan uzun sözleşmeleri ihaleye çıkarır. Şu an prestijin ${Math.round(pr)}.</p></div>`;
    const l = S.ihale || [];
    UI.ihaleAdim = UI.ihaleAdim || {};
    return `<h3>🏆 İhaleler (${l.length})</h3>` + (l.map(x => {
      const kt = G.KARGO_TUR[x.tur] || G.KARGO_TUR.normal;
      const adim = x.teklif ? null : (UI.ihaleAdim[x.id] != null ? UI.ihaleAdim[x.id] : 0);
      const fiyat = x.teklif || Math.round(x.referans * (1 + adim / 100));
      const sans = G.ihaleSans(S, x, fiyat);
      const kapsam = x.iller.map(il => `${!S.sube[il] ? '✗' : S.sube[il].kurulum ? '⏳' : '✓'} ${esc(ilAd(il))}`).join(' · ');
      return `<div class="kart"><b>${esc(x.firma)}</b> <span class="etiket">${esc(x.sektor)}</span> <span class="etiket ${x.tur !== 'normal' ? 'acc' : ''}">${kt.ikon} ${kt.ad}</span>
        <div class="kucuk" style="margin-top:4px">${kapsam}</div><div class="kucuk">✓ şuben var · ⏳ şube açılıyor · ✗ şuben yok (o şehrin gönderileri sözleşmeye girmez, puanını düşürür)</div>
        <div class="liste" style="margin-top:6px"><div class="sat"><span>Toplam günlük gönderi</span><b>${N(x.paket)}</b></div><div class="sat"><span>Süre</span><b>${x.sure} gün</b></div><div class="sat"><span>Piyasa paket fiyatı</span><b>${P(x.referans)}</b></div><div class="sat"><span>Katılan rakip</span><b>${x.rakipler.length}</b></div></div>
        ${x.teklif ? `<div class="kucuk" style="margin-top:6px">Teklifin: <b>${P(x.teklif)}</b>/paket · Tahmini kazanma şansı <b>${yuzde(sans)}</b>. Sonuç ${x.son - S.gun + 1} gün sonra açıklanır.</div>`
        : `<div class="kucuk" style="margin-top:8px">Paket başı teklifin: <b>${P(fiyat)}</b> · Tahmini kazanma şansı <b class="${sans >= 0.5 ? 'ok' : sans >= 0.25 ? 'warn' : 'bad'}">${yuzde(sans)}</b></div>
          <div style="margin-top:6px;display:grid;grid-template-columns:repeat(5,1fr);gap:6px">${IHALE_ADIM.map(a => `<button class="btn ${a === adim ? '' : 'ikincil'}" style="padding:8px 0;min-width:0;font-size:14px" data-a="ihaleAdim" data-x="${x.id}|${a}">${a > 0 ? '+' : ''}${a}%</button>`).join('')}</div>
          <div class="btnler" style="margin-top:6px"><button class="btn" data-a="ihaleTeklif" data-x="${x.id}|${fiyat}">Teklif ver</button></div>
          <div class="kucuk" style="margin-top:4px">Düşük fiyat şansı artırır ama kârı azaltır. Prestij ve şehir kapsamı da puanı etkiler. Son başvuru ${x.son - S.gun + 1} gün.</div>`}</div>`;
    }).join('') || '<p class="kucuk">Açık ihale yok. Yeni ihaleler birkaç günde bir çıkar.</p>');
  }
  // ================== Araç kiralama (tahsisli) ==================
  function tahsisBolum() {
    if (S.seviye < 3) return '';
    const l = S.tahsis || [];
    const aktif = l.filter(x => x.aktif), teklif = l.filter(x => !x.aktif);
    const kart = x => {
      const ad = G.ARAC[x.tip].ad;
      if (x.aktif) {
        const ar = G.tahsisliAraclar(S, x.id);
        return `<div class="kart"><b>${esc(x.firma)}</b> <span class="etiket">🚚 Kiralama</span><div class="kucuk">${x.adet} × ${esc(ad)} · ${P(x.gunluk)}/araç/gün · ${x.kalan} gün kaldı</div>
          <div class="kucuk">Araçlar: ${ar.map(a => esc(a.ad || ad)).join(', ')}${x.eksikGun ? ` · <span class="bad">${x.eksikGun} gün eksik çalıştı</span>` : ''}</div>
          <div class="btnler" style="margin-top:6px"><button class="btn ikincil" data-a="tahsisIptal" data-x="${x.id}">Erken bitir (${P(x.cayma)} cayma)</button></div></div>`;
      }
      const uygun = G.tahsisUygun(S, x).length;
      return `<div class="kart"><b>${esc(x.firma)}</b> <span class="etiket">🚚 Araç kiralama</span>${x.gerek ? ` <span class="etiket acc">${G.DONANIM[x.gerek].ad} gerekli</span>` : ''}
        <div class="liste" style="margin-top:6px"><div class="sat"><span>İstenen</span><b>${x.adet} × ${esc(ad)}</b></div><div class="sat"><span>Araç başı günlük</span><b>${P(x.gunluk)}</b></div><div class="sat"><span>Süre</span><b>${x.sure} gün</b></div><div class="sat"><span>Toplam (prim hariç)</span><b>${P(x.gunluk * x.adet * x.sure)}</b></div><div class="sat"><span>Sorunsuz biterse prim</span><b class="ok">${P(x.bonus)}</b></div><div class="sat"><span>Erken bitirme cezası</span><b class="bad">${P(x.cayma)}</b></div></div>
        <div class="kucuk" style="margin-top:4px">Yakıt firmadan, şoför maaşı ve aşınma senden. Araçlar bu sürede ağında çalışmaz. Uygun aracın: <b class="${uygun >= x.adet ? 'ok' : 'bad'}">${uygun}/${x.adet}</b> (önce garajdakiler seçilir).</div>
        <div class="btnler" style="margin-top:8px"><button class="btn ikincil" data-a="tahsisRed" data-x="${x.id}">Reddet</button><button class="btn" data-a="tahsisKabul" data-x="${x.id}" ${uygun >= x.adet ? '' : 'disabled'}>Kabul et</button></div>
        <div class="kucuk" style="margin-top:4px">Teklif ${x.son - S.gun + 1} gün geçerli.</div></div>`;
    };
    if (!l.length) return '';
    return `<h3>🚚 Araç kiralama (${l.length})</h3>${aktif.map(kart).join('')}${teklif.map(kart).join('')}`;
  }

  // ================== Finans ==================
  function sigortaSheet() {
    const pk = S.ayar.kaskoPaket || 'standart'; const ys = S.ayar.yukSigorta || 'yok';
    const kaskolu = S.arac.filter(a => a.kasko).length;
    const prim = S.arac.reduce((t, a) => t + (a.kasko ? G.ARAC[a.tip].fiyat * G.KASKO[pk].prim : 0), 0);
    const son = S.yolLog.slice(0, 80); const kaskoOdedi = son.reduce((t, o) => t + (o.kasko || 0), 0), yukOdedi = son.reduce((t, o) => t + (o.yukSig || 0), 0);
    const dun = S.gecmis[S.gecmis.length - 1]; const dunGelir = dun ? (dun.detay.gelir.teslim + dun.detay.gelir.anlasma + (dun.detay.gelir.partner || 0)) : 0;
    const donSay = k => S.arac.filter(a => a.don && a.don[k]).length;
    const uygun = k => S.arac.filter(a => (!G.DONANIM[k].yerel || G.ARAC[a.tip].yerel) && !(a.don && a.don[k]));
    return {
      baslik: '🛡️ Sigorta ve donanım',
      html: `<h3 style="margin-top:0">Kasko paketi</h3>
        <div class="kart">${Object.keys(G.KASKO).map(k => { const x = G.KASKO[k]; return `<div class="anahtar" data-a="kaskoPaket" data-x="${k}"><div><b>${x.ad}${pk === k ? ' <span class="etiket ok">Seçili</span>' : ''}</b><div class="kucuk">${x.aciklama} Prim: araç fiyatının günlük %${(x.prim * 100).toFixed(3).replace('.', ',')}'i.</div></div><span>${pk === k ? '●' : '○'}</span></div>`; }).join('')}
          <div class="kucuk" style="padding:8px 2px">Kaskolu araç: ${kaskolu}/${S.arac.length} · toplam prim ${P(prim)}/gün · son olaylarda kaskonun ödediği ${P(kaskoOdedi)}</div>
          <div class="btnler"><button class="btn ikincil" data-a="kaskoToplu" data-x="1">Tümüne kasko</button><button class="btn ikincil" data-a="kaskoToplu" data-x="0">Tümünden kaldır</button></div>
          <div class="anahtar"><div><b>Yeni araçlara otomatik kasko</b><div class="kucuk">Satın alınan her araç kaskolu gelir.</div></div><button class="tog ${S.ayar.kasko ? 'on' : ''}" data-a="ayar" data-x="kasko"></button></div>
        </div>
        <h3>Yük sigortası</h3>
        <div class="kart">${Object.keys(G.YUK_SIGORTA).map(k => { const x = G.YUK_SIGORTA[k]; return `<div class="anahtar" data-a="yukSigorta" data-x="${k}"><div><b>${x.ad}${ys === k ? ' <span class="etiket ok">Seçili</span>' : ''}</b><div class="kucuk">${x.aciklama}${x.oran ? ` Prim: teslimat gelirinin %${(x.oran * 100).toFixed(1).replace('.', ',')}'i (dün ${P(dunGelir * x.oran)}).` : ''}</div></div><span>${ys === k ? '●' : '○'}</span></div>`; }).join('')}
          <div class="kucuk" style="padding:8px 2px">Son olaylarda yük sigortasının ödediği ${P(yukOdedi)} · dünkü tazminat ${P(dun ? dun.detay.gider.tazminat : 0)}</div>
        </div>
        <h3>Filo donanımı</h3>
        <p class="kucuk">Bir donanımı uygun ve eksik olan bütün araçlara tek seferde tak.</p>
        ${Object.keys(G.DONANIM).map(k => { const d = G.DONANIM[k]; const u = uygun(k); const top = u.reduce((t, a) => t + G.donanimFiyat(a.tip, k), 0); return `<div class="kart"><div class="ksat"><span style="font-size:22px">${d.ikon}</span><div class="kb"><b>${d.ad}</b> <span class="kucuk">${donSay(k)} araçta</span><div class="kucuk">${d.aciklama}</div></div>${u.length ? `<button class="btn ${S.para < top ? 'kapali' : ''}" style="min-height:36px;padding:6px 10px" data-a="donanimToplu" data-x="${k}">${u.length} araç · ${P(top)}</button>` : '<span class="etiket ok">Hepsinde</span>'}</div></div>`; }).join('')}
        <h3>Hat rotaları</h3>
        <div class="anahtar kart"><div><b>Karda otomatik güvenli rota</b><div class="kucuk">Uçlarından birinde kar olan hat, kar bitene kadar güvenli rotaya geçer.</div></div><button class="tog ${S.ayar.rotaKar !== false ? 'on' : ''}" data-a="ayar" data-x="rotaKar"></button></div>
        <div class="btnler">${Object.keys(G.ROTA).map(k => `<button class="btn ikincil" data-a="rotaToplu" data-x="${k}">Tüm hatlar: ${G.ROTA[k].ad}</button>`).join('')}</div>`
    };
  }
  function finansHTML() {
    const g = S.gunluk; const gelir = Object.values(g.gelir).reduce((a, b) => a + b, 0);
    const gider = Object.entries(g.gider).reduce((a, [k, v]) => a + (k === 'yatirim' ? 0 : v), 0);
    const dun = S.gecmis[S.gecmis.length - 1];
    const ad = { teslim: 'Teslimat', partner: 'Taşeron payı', anlasma: 'Kurumsal', spot: 'Spot yük', tahsis: 'Araç kiralama', dis: 'Uluslararası', istirak: 'İştirakler', gumruk: 'Gümrük', diger: 'Diğer', maas: 'Maaşlar', yakit: 'Yakıt', kira: 'Şube kiraları', bakim: 'Bakım', sigorta: 'Sigorta ve vergi', faiz: 'Kredi faizi', ceza: 'Cezalar', tazminat: 'Hasar tazminatı', yonetim: 'Genel yönetim', yonetici: 'Yönetici maaşları', yatirim: 'Yatırım', diger2: 'Diğer' };
    const lim = G.krediLimit(S); const borc = S.kredi.reduce((t, k) => t + k.kalan, 0);
    return `<h2>Finans</h2>
      <div class="kart"><div class="izgara">
        <div class="ist"><span class="kucuk">Kasa</span><b class="${S.para < 0 ? 'bad' : ''}">${P(S.para)}</b></div>
        <div class="ist"><span class="kucuk">Net servet</span><b>${P(G.servet(S))}</b></div>
        <div class="ist"><span class="kucuk">Dün net</span><b class="${dun && dun.net < 0 ? 'bad' : 'ok'}">${dun ? P(dun.net) : '-'}</b></div>
        <div class="ist"><span class="kucuk">Kredi borcu</span><b class="${borc ? 'bad' : ''}">${P(borc)}</b></div>
      </div></div>
      <h3>Bugün (${S.gun}. gün)</h3>
      <div class="kart liste">
        ${Object.entries(g.gelir).filter(([, v]) => v > 0.5).map(([k, v]) => `<div class="sat"><span>${ad[k] || k}</span><b class="ok">+${P(v)}</b></div>`).join('')}
        ${Object.entries(g.gider).filter(([k, v]) => v > 0.5 && k !== 'yatirim').map(([k, v]) => `<div class="sat"><span>${k === 'diger' ? 'Diğer' : ad[k] || k}</span><b class="bad">-${P(v)}</b></div>`).join('')}
        <div class="sat"><b>İşletme kârı</b><b class="${gelir - gider >= 0 ? 'ok' : 'bad'}">${P(gelir - gider)}</b></div>
        ${g.gider.yatirim ? `<div class="sat"><span class="kucuk">Yatırımlar (araç, şube, hat)</span><span class="kucuk">-${P(g.gider.yatirim)}</span></div>` : ''}
      </div>
      ${G.yonetimOran(S) > 0 ? `<p class="kucuk">Genel yönetim gideri: şirket büyüdükçe merkez ofis, muhasebe ve koordinasyon masrafı artar. Şu anki oran: teslimat gelirinin ${yuzde(G.yonetimOran(S))} kadarı (her yeni şube +%0,4, en fazla %35).</p>` : ''}
      <h3>Grafikler</h3>
      ${finansGrafikleri()}
      ${dun ? `<div class="kart liste"><div class="sat"><span>Dün teslim</span><b>${N(dun.teslim)}</b></div><div class="sat"><span>Dün gecikme</span><b>${dun.teslim ? yuzde(dun.gec / dun.teslim) : '-'}</b></div><div class="sat"><span>Taşerona giden</span><b>${N(dun.partner)}</b></div><div class="sat"><span>Kapasite yetmediği için kaçan</span><b class="${dun.kacan ? 'warn' : ''}">${N(dun.kacan || 0)}</b></div></div>` : ''}
      <h3>Kredi</h3>
      <div class="kart">
        <div class="ksat"><div class="kb"><b>Kredi notu ${G.krediNotu(S)}</b><div class="kucuk">Limit ${P(lim)} · 30 gün vadede günlük %${(G.krediFaiz(S, 30) * 100).toFixed(2)} faiz</div></div><button class="btn ${lim < 1000 ? 'kapali' : ''}" data-a="krediAc">Başvur</button></div>
        ${S.kredi.map(k => { const oran = 1 - k.kalan / k.anapara; const gecen = S.gun - (k.basGun || S.gun); return `<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line)"><div class="ksat"><div class="kb"><b>${P(k.anapara)} · ${k.gun} gün</b><div class="kucuk">Kalan ${P(k.kalan)} · günlük taksit ${P(k.taksit)} + faiz · ${Math.max(0, k.gun - gecen)} gün kaldı</div></div></div>${cubuk(oran, 'var(--ok)')}<div class="kucuk" style="margin:4px 0 8px">%${Math.round(oran * 100)} ödendi · şimdiye kadar faiz ${P(k.odenenFaiz || 0)}</div><div class="btnler"><button class="btn ikincil" style="min-height:36px" data-a="krediKismi" data-x="${k.id}">%25 öde · ${P(k.kalan * 0.25)}</button><button class="btn ikincil" style="min-height:36px" data-a="krediKapat" data-x="${k.id}">Tamamını kapat</button></div></div>`; }).join('')}
      </div>
      <h3>İşletme ayarları</h3>
      <div class="kart">
        <div class="anahtar"><div><b>Kapasite yetmezse taşerona ver</b><div class="kucuk">Hat kuyruğu dolunca paketler kaybolmaz, taşeron taşır (sana %30 kalır).</div></div><button class="tog ${S.ayar.taseron ? 'on' : ''}" data-a="ayar" data-x="taseron"></button></div>
        <div class="anahtar" data-a="sigortaAc"><div><b>🛡️ Sigorta ve donanım</b><div class="kucuk">Kasko ${S.arac.filter(a => a.kasko).length}/${S.arac.length} araçta · yük sigortası: ${G.YUK_SIGORTA[S.ayar.yukSigorta || 'yok'].ad}</div></div><span>›</span></div>
        <div class="anahtar"><div><b>Filo yöneticisi: otomatik bakım</b><div class="kucuk">${S.seviye >= 3 ? 'Durumu %50\'nin altına düşen araçlara kendiliğinden bakım yapılır. Ek ücret yok.' : '🔒 Seviye 3\'te açılır.'}</div></div><button class="tog ${S.ayar.otoBakim ? 'on' : ''} ${S.seviye < 3 ? 'kapali' : ''}" data-a="ayar" data-x="otoBakim"></button></div>
        <div style="padding:10px 2px"><b>Fiyat politikası</b><div class="kucuk">${S.seviye >= 3 ? 'Ucuz: fiyat -%15, talep +%15. Premium: fiyat +%20, talep -%15.' : '🔒 Seviye 3\'te açılır.'}</div>
          <div class="cipler" style="margin-top:8px">${[['ucuz', 'Ucuz'], ['normal', 'Normal'], ['premium', 'Premium']].map(([k, a]) => `<button class="cip ${S.ayar.fiyat === k ? 'on' : ''} ${S.seviye < 3 ? 'kapali' : ''}" data-a="fiyat" data-x="${k}">${a}</button>`).join('')}</div></div>
      </div>
      ${S.etki.length ? `<h3>Geçici etkiler</h3><div class="kart liste">${S.etki.map(e => `<div class="sat"><span>${esc(e.ad || e.tur)}${e.il ? ' · ' + esc(ilAd(e.il)) : e.bolge ? ' · ' + G.BOLGE[e.bolge] : ''}</span><b>${e.bitis - S.gun} gün</b></div>`).join('')}</div>` : ''}`;
  }
  function grafikHTML() {
    const g = S.gecmis.slice(-14);
    if (!g.length) return '<p class="kucuk">İlk gün bitince burada günlük gelir ve gider grafiği görünecek.</p>';
    const mx = Math.max(1, ...g.map(x => Math.max(x.gelir, x.gider)));
    const w = 320, h = 140, bw = w / g.length;
    let bar = '';
    g.forEach((x, i) => {
      const hg = x.gelir / mx * (h - 22), hd = x.gider / mx * (h - 22);
      bar += `<rect x="${i * bw + 2}" y="${h - 16 - hg}" width="${bw / 2 - 2}" height="${hg}" rx="2" fill="#22c55e"/><rect x="${i * bw + bw / 2}" y="${h - 16 - hd}" width="${bw / 2 - 2}" height="${hd}" rx="2" fill="#ef4444"/><text x="${i * bw + bw / 2}" y="${h - 3}" font-size="9" fill="#8b99b7" text-anchor="middle">${x.gun}</text>`;
    });
    return `<svg class="grafik" viewBox="0 0 ${w} ${h}">${bar}</svg><div class="kucuk"><span class="ok">■</span> Gelir <span class="bad">■</span> Gider (yatırımlar hariç)</div>`;
  }

  // ================== Çizimler ve grafik yardımcıları ==================
  function aracSVG(tip, renk, cls) {
    renk = renk || '#ff7a1a';
    const tek = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#111827" stroke="#4b5563" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${r * 0.4}" fill="#9ca3af"/>`;
    const cam = '#9ccfe8';
    const c = {
      moto: `<rect x="62" y="16" width="26" height="20" rx="3" fill="${renk}"/><text x="75" y="30" font-size="9" text-anchor="middle" fill="#fff" font-weight="700">📦</text><path d="M28 44 L44 30 L66 30 L78 38 L92 44" stroke="#374151" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M44 30 L40 20 L48 18" stroke="#374151" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="52" cy="14" r="6" fill="#e5e7eb"/>${tek(28, 44, 9)}${tek(92, 44, 9)}`,
      panelvan: `<path d="M10 42 V18 Q10 12 16 12 H78 L98 24 Q106 26 106 34 V42 Z" fill="${renk}"/><path d="M80 16 L94 25 H80 Z" fill="${cam}"/><rect x="18" y="20" width="46" height="3" rx="1.5" fill="#ffffff55"/>${tek(30, 44, 8)}${tek(88, 44, 8)}`,
      epanel: `<path d="M10 42 V18 Q10 12 16 12 H78 L98 24 Q106 26 106 34 V42 Z" fill="${renk}"/><path d="M80 16 L94 25 H80 Z" fill="${cam}"/><path d="M44 16 L36 30 H44 L40 40 L52 24 H44 L48 16 Z" fill="#fef08a"/>${tek(30, 44, 8)}${tek(88, 44, 8)}`,
      kamyonet: `<path d="M8 40 V26 H64 V40 Z" fill="${renk}" opacity=".85"/><path d="M64 40 V16 Q64 12 68 12 H86 L102 26 Q108 28 108 34 V40 Z" fill="${renk}"/><path d="M86 16 L98 26 H86 Z" fill="${cam}"/><rect x="14" y="20" width="18" height="8" fill="#d6a46a"/><rect x="34" y="18" width="20" height="10" fill="#c48d55"/>${tek(28, 44, 8)}${tek(90, 44, 8)}`,
      kamyon: `<rect x="6" y="8" width="72" height="32" rx="2" fill="${renk}"/><rect x="12" y="14" width="60" height="4" fill="#ffffff44"/><path d="M80 40 V18 Q80 14 84 14 H98 L110 26 V40 Z" fill="#e5e7eb"/><path d="M98 18 L106 26 H98 Z" fill="${cam}"/>${tek(22, 44, 8)}${tek(44, 44, 8)}${tek(96, 44, 8)}`,
      tir: `<rect x="2" y="10" width="84" height="28" rx="2" fill="${renk}"/><rect x="8" y="15" width="72" height="3" fill="#ffffff44"/><path d="M90 40 V16 Q90 12 94 12 H106 L116 22 V40 Z" fill="#e5e7eb"/><path d="M104 15 L112 22 H104 Z" fill="${cam}"/><rect x="84" y="34" width="8" height="4" fill="#374151"/>${tek(14, 44, 7)}${tek(30, 44, 7)}${tek(74, 44, 7)}${tek(100, 44, 7)}`,
      ucak: `<path d="M8 30 Q8 24 16 24 H92 Q112 24 116 30 Q112 36 92 36 H16 Q8 36 8 30 Z" fill="#e5e7eb"/><path d="M50 30 L70 6 H80 L68 30 Z" fill="${renk}"/><path d="M50 30 L70 52 H80 L68 30 Z" fill="${renk}" opacity=".8"/><path d="M12 26 L6 10 H14 L24 25 Z" fill="${renk}"/><circle cx="104" cy="29" r="3" fill="${cam}"/><rect x="30" y="27" width="40" height="3" rx="1.5" fill="#94a3b8"/>`
    }[tip] || '';
    return `<svg class="${cls || ''}" viewBox="0 0 120 56" aria-hidden="true">${c}</svg>`;
  }
  const kpRenk = k => (G.KAPLAMA[k] || G.KAPLAMA.standart).renk;
  const kpRenk3 = k => { const x = G.KAPLAMA[k] || G.KAPLAMA.standart; return x.renk + (x.ikinci ? '/' + x.ikinci : ''); }; // 3D: ana/ikinci renk
  const saatYaz = sa => { const top = S.saat + sa; const g = Math.floor(top / 24); const h = Math.floor(top % 24), dk = Math.round((top % 1) * 60 / 10) * 10 % 60; return `${g ? (g === 1 ? 'yarın ' : g + ' gün sonra ') : ''}${String(h).padStart(2, '0')}:${String(dk).padStart(2, '0')}`; };
  const kisaPara = x => { const n = Math.abs(x), i = x < 0 ? '-' : ''; if (n >= 1e9) return i + (n / 1e9).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' Mr'; if (n >= 1e6) return i + (n / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' Mn'; if (n >= 1e3) return i + Math.round(n / 1e3) + ' bin'; return i + Math.round(n); };
  // Çizgi grafiği: seriler [{ad, renk, d:[...]}], etiketler: x ekseni
  // ================== Çizelgeler ==================
  // Renkler: doğrulanmış kategorik paletin koyu tema basamakları (mavi, turuncu, su yeşili). Tek seride marka turuncusu.
  const GR = { mavi: '#338ced', turuncu: '#e76624', su: '#00a888', izgara: '#22314f', eksen: '#8b99b7', yazi: '#e9eef8' };
  let grafikNo = 0;
  // seriler: [{ad, renk, d:[...], alan}], etiket: x ekseni etiketleri, opt: {h, birim:'para'|'sayi'}
  function cizgiGrafik(seriler, etiket, opt) {
    opt = opt || {}; const W = 340, H = opt.h || 170, sl = 44, sr = 10, ust = 14, alt = 22;
    const tum = seriler.flatMap(x => x.d); if (!tum.length) return '';
    let mn = Math.min(0, ...tum), mx = Math.max(...tum); if (mx === mn) mx = mn + 1;
    const pay = (mx - mn) * 0.1; mx += pay; if (mn < 0) mn -= pay;
    const n = etiket.length; const X = i => sl + (n === 1 ? (W - sl - sr) / 2 : i * (W - sl - sr) / (n - 1)); const Y = v => ust + (mx - v) / (mx - mn) * (H - ust - alt);
    const bic = opt.birim === 'sayi' ? (v => N(v)) : kisaPara;
    const id = 'gr' + (++grafikNo);
    let g = '<defs>' + seriler.map((s, k) => `<linearGradient id="${id}a${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.renk}" stop-opacity=".32"/><stop offset="1" stop-color="${s.renk}" stop-opacity="0"/></linearGradient>`).join('') + '</defs>';
    for (let k = 0; k <= 3; k++) { const v = mn + (mx - mn) * k / 3; const y = Y(v).toFixed(1); g += `<line x1="${sl}" x2="${W - sr}" y1="${y}" y2="${y}" stroke="${GR.izgara}" stroke-width="1"/><text x="${sl - 6}" y="${(+y + 3).toFixed(1)}" font-size="9" fill="${GR.eksen}" text-anchor="end">${bic(v)}</text>`; }
    if (mn < 0) g += `<line x1="${sl}" x2="${W - sr}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" stroke="${GR.eksen}" stroke-width="1" stroke-dasharray="3 3"/>`;
    const adim = Math.max(1, Math.ceil(n / 7));
    etiket.forEach((e, i) => { if ((i % adim === 0 && n - 1 - i >= Math.ceil(adim * 0.6)) || i === n - 1) g += `<text x="${X(i).toFixed(1)}" y="${H - 6}" font-size="9" fill="${GR.eksen}" text-anchor="middle">${e}. g</text>`; });
    seriler.forEach((s, k) => {
      const pts = s.d.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`);
      if (s.alan) g += `<path d="M${X(0).toFixed(1)},${Y(Math.max(mn, 0)).toFixed(1)} L${pts.join(' L')} L${X(s.d.length - 1).toFixed(1)},${Y(Math.max(mn, 0)).toFixed(1)} Z" fill="url(#${id}a${k})"/>`;
      g += `<polyline points="${pts.join(' ')}" fill="none" stroke="${s.renk}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      const son = s.d.length - 1; g += `<circle cx="${X(son).toFixed(1)}" cy="${Y(s.d[son]).toFixed(1)}" r="4" fill="${s.renk}" stroke="var(--card)" stroke-width="2"/>`;
    });
    // imleç katmanı: dokunulan günün dikey çizgisi ve noktaları
    g += `<g class="imlec" style="display:none"><line y1="${ust}" y2="${H - alt}" stroke="${GR.eksen}" stroke-width="1"/>${seriler.map(s => `<circle r="4.5" fill="${s.renk}" stroke="var(--card)" stroke-width="2"/>`).join('')}</g>`;
    const veri = encodeURIComponent(JSON.stringify({ e: etiket, s: seriler.map(s => ({ a: s.ad, r: s.renk, d: s.d })), mn, mx, W, H, sl, sr, ust, alt, b: opt.birim || 'para' }));
    const lejant = seriler.length > 1 ? `<div class="lejant">${seriler.map(x => `<span><i style="background:${x.renk}"></i>${esc(x.ad)}</span>`).join('')}</div>` : '';
    return `${lejant}<div class="grafik-kap" data-gr="${veri}"><svg class="grafik" viewBox="0 0 ${W} ${H}" style="height:auto">${g}</svg><div class="gr-ipucu"></div></div>`;
  }
  // Dokunma/üzerine gelme: en yakın günü bulur, değerleri ipucunda gösterir
  function grafikImlec(e) {
    const kap = e.target.closest && e.target.closest('.grafik-kap'); if (!kap) { if (UI.grSon) { grafikGizle(UI.grSon); UI.grSon = null; } return; }
    if (UI.grSon && UI.grSon !== kap) grafikGizle(UI.grSon); UI.grSon = kap;
    let v; try { v = JSON.parse(decodeURIComponent(kap.dataset.gr)); } catch (er) { return; }
    const svg = kap.querySelector('svg'); const r = svg.getBoundingClientRect(); const olc = r.width / v.W;
    const x = (e.clientX - r.left) / olc; const n = v.e.length;
    const i = Math.max(0, Math.min(n - 1, Math.round((x - v.sl) / ((v.W - v.sl - v.sr) / Math.max(1, n - 1)))));
    const X = v.sl + (n === 1 ? (v.W - v.sl - v.sr) / 2 : i * (v.W - v.sl - v.sr) / (n - 1)); const Y = d => v.ust + (v.mx - d) / (v.mx - v.mn) * (v.H - v.ust - v.alt);
    const im = svg.querySelector('.imlec'); im.style.display = ''; const ln = im.querySelector('line'); ln.setAttribute('x1', X); ln.setAttribute('x2', X);
    im.querySelectorAll('circle').forEach((c, k) => { c.setAttribute('cx', X); c.setAttribute('cy', Y(v.s[k].d[i])); });
    const bic = v.b === 'sayi' ? (d => N(d)) : P;
    const ip = kap.querySelector('.gr-ipucu');
    ip.innerHTML = `<b>${v.e[i]}. gün</b>${v.s.map(s => `<div><i style="background:${s.r}"></i>${esc(s.a)} <b>${bic(s.d[i])}</b></div>`).join('')}`;
    ip.style.display = 'block';
    const sol = X * olc; const gen = ip.offsetWidth; ip.style.left = Math.max(0, Math.min(r.width - gen, sol - gen / 2)) + 'px';
  }
  function grafikGizle(kap) { const im = kap.querySelector('.imlec'); if (im) im.style.display = 'none'; const ip = kap.querySelector('.gr-ipucu'); if (ip) ip.style.display = 'none'; }
  // Pay dağılımı: sıralı yatay çubuklar (tek renk; değer ve yüzde yazıyla)
  function dagilim(parcalar, renk, birim) {
    const l = parcalar.filter(p => p.v > 0.5).sort((a, b) => b.v - a.v); const top = l.reduce((t, p) => t + p.v, 0) || 1; const mx = l.length ? l[0].v : 1;
    if (!l.length) return '<p class="kucuk">Veri yok.</p>';
    return l.map(p => `<div class="dg-sat"><div class="ksat"><span class="kucuk" style="flex:1">${esc(p.ad)}</span><b class="kucuk">${birim === 'sayi' ? N(p.v) : P(p.v)} · ${yuzde(p.v / top)}</b></div><div class="dg-cubuk"><i style="width:${Math.max(1.5, p.v / mx * 100).toFixed(1)}%;background:${renk}"></i></div></div>`).join('');
  }
  function halka(parcalar) { return dagilim(parcalar, GR.mavi); } // eski çağrılar için
  const cubuk = (oran, renk) => `<div class="bar" style="height:8px"><i style="width:${Math.max(0, Math.min(100, oran * 100)).toFixed(1)}%;background:${renk || 'var(--acc)'}"></i></div>`;

  // ================== Operasyon (canlı takip) ==================
  // ================== Yönetim paneli: şirketin genel durumu tek ekranda ==================
  const haritaDisi = () => UI.haritaMod === 'op' || UI.haritaMod === 'yonetim';
  const segHTML = mod => `<div class="seg" style="top:-8px"><button class="${mod === 'harita' ? 'on' : ''}" data-a="haritaMod" data-x="harita">🗺️ Harita</button><button class="${mod === 'op' ? 'on' : ''}" data-a="haritaMod" data-x="op">📡 Operasyon</button><button class="${mod === 'yonetim' ? 'on' : ''}" data-a="haritaMod" data-x="yonetim">🏛️ Yönetim</button></div>`;
  // Son n günün gelir/gider kalemlerini toplar
  function kalemTop(n) {
    const son = S.gecmis.slice(-n); const gl = {}, gd = {};
    for (const k of son) { const d = k.detay || {}; for (const x in (d.gelir || {})) gl[x] = (gl[x] || 0) + d.gelir[x]; for (const x in (d.gider || {})) if (x !== 'yatirim') gd[x] = (gd[x] || 0) + d.gider[x]; }
    return { gl, gd, gun: son.length };
  }
  // Kural tabanlı öneriler: önem sırasıyla; her biri bir eyleme götürür
  function oneriler() {
    const o = [];
    const y = S.yonetici || {};
    const borc = S.kredi.reduce((t, k) => t + k.kalan, 0);
    if (S.bekleyenOlay) o.push({ sev: 3, ikon: '⚠️', m: `Kararını bekleyen durum: <strong>${esc(S.bekleyenOlay.baslik)}</strong>`, a: 'olayAc', x: '', b: 'Karar ver' });
    if (S.para < 0) o.push({ sev: 3, ikon: '🔴', m: 'Kasa eksiye düştü. Giderleri kıs ya da kısa vadeli kredi al.', a: 'git', x: 'finans', b: 'Finans' });
    const riskli = S.anlasma.filter(a => a.topT > 50 && 1 - a.topG / a.topT < a.sla);
    if (riskli.length) o.push({ sev: 3, ikon: '📉', m: `<strong>${riskli.length} anlaşma</strong> zamanında teslim hedefinin altında; ceza ve prim kaybı riski.`, a: 'git', x: 'ag:anlasma', b: 'Anlaşmalar' });
    const sofsuz = S.arac.filter(a => !a.sofor && !a.teslim).length;
    if (sofsuz && !y.filo) o.push({ sev: 2, ikon: '🧑', m: `<strong>${sofsuz} araç</strong> şoförsüz. ${S.seviye >= G.YONETICI.filo.seviye ? 'Filo müdürü bunu kendiliğinden çözer.' : ''}`, a: 'topluIseAl', x: '', b: 'Şoför bul' });
    if (borc > 0 && S.para > 3 * borc && !G.politikaEtkin(S, 'kredi')) o.push({ sev: 2, ikon: '💳', m: `Kasan kalan borcun 3 katından fazla; kredileri kapatıp faizden kurtulabilirsin.`, a: 'git', x: 'finans', b: 'Finans' });
    const bos = G.maxAnlasma(S) - S.anlasma.filter(a => !a.ihale).length;
    if (bos > 0 && S.teklif.length && S.seviye >= 3) o.push({ sev: 1, ikon: '🤝', m: `<strong>${bos}</strong> boş anlaşma yerin ve <strong>${S.teklif.length}</strong> bekleyen teklif var.`, a: 'git', x: 'ag:anlasma', b: 'Teklifler' });
    const acikIhale = (S.ihale || []).filter(x => !x.teklif).length;
    if (acikIhale && !G.politikaEtkin(S, 'ihale')) o.push({ sev: 1, ikon: '🏆', m: `<strong>${acikIhale} ihale</strong> teklifini bekliyor.`, a: 'git', x: 'ag:anlasma', b: 'İhaleler' });
    const kiralik = (S.tahsis || []).filter(x => !x.aktif).length;
    if (kiralik) o.push({ sev: 1, ikon: '🚚', m: `<strong>${kiralik}</strong> araç kiralama teklifi var.`, a: 'git', x: 'ag:anlasma', b: 'Bak' });
    if (!S.insaat) { const ac = Object.keys(G.YATIRIM).filter(id => S.seviye >= G.YATIRIM[id].seviye && G.yatirimSonraki(S, id)).map(id => ({ id, f: G.yatirimSonraki(S, id).fiyat })).sort((a, b) => a.f - b.f)[0];
      if (ac && S.para > 2 * ac.f) o.push({ sev: 1, ikon: '🏗️', m: `${G.YATIRIM[ac.id].ad} için paran yetiyor (${P(ac.f)}).`, a: 'yatirimAc', x: '', b: 'Yatırımlar' }); }
    const bosYon = Object.keys(G.YONETICI).filter(r => !y[r] && S.seviye >= G.YONETICI[r].seviye);
    if (bosYon.length) o.push({ sev: 1, ikon: '👔', m: `${bosYon.map(r => G.YONETICI[r].ad).join(', ')} görevi boş.`, a: 'yoneticiAc', x: '', b: 'Yöneticiler' });
    if (S.seviye >= G.KAMPANYA.seviye && !G.kampanyaAktif(S) && S.para > 10 * G.kampanyaFiyat(S)) o.push({ sev: 0, ikon: '📺', m: 'Reklam kampanyasıyla talebi 14 gün %8 artırabilirsin.', a: 'yatirimAc', x: '', b: 'Kampanya' });
    return o.sort((a, b) => b.sev - a.sev);
  }
  function yonetimHTML() {
    const k7 = kalemTop(7), k14 = S.gecmis.slice(-14, -7);
    const net7 = S.gecmis.slice(-7).reduce((t, k) => t + k.net, 0) / Math.max(1, Math.min(7, S.gecmis.length));
    const netOnce = k14.length ? k14.reduce((t, k) => t + k.net, 0) / k14.length : null;
    const egilim = netOnce == null || Math.abs(netOnce) < 1 ? '' : `<span class="kucuk ${net7 >= netOnce ? 'ok' : 'bad'}">${net7 >= netOnce ? '▲' : '▼'} ${yuzde(Math.abs(net7 / netOnce - 1))}</span>`;
    const pr = S.prestij.puan || 0; const pay = genelPay();
    const sube = G.subeSayisi(S);
    const glTop = Object.values(k7.gl).reduce((t, v) => t + v, 0) || 1, gdTop = Object.values(k7.gd).reduce((t, v) => t + v, 0) || 1;
    const glAd = { teslim: 'Teslimat', partner: 'Taşeron payı', anlasma: 'Kurumsal', spot: 'Spot yük', tahsis: 'Araç kiralama', dis: 'Uluslararası', istirak: 'İştirakler', diger: 'Diğer' };
    const gdAd = { maas: 'Maaşlar', yakit: 'Yakıt', kira: 'Şube kiraları', bakim: 'Bakım', sigorta: 'Sigorta ve vergi', faiz: 'Kredi faizi', ceza: 'Cezalar', tazminat: 'Hasar tazminatı', yonetim: 'Genel yönetim', yonetici: 'Yöneticiler', gumruk: 'Gümrük', diger: 'Diğer' };
    const cubukSat = (ad, v, top, renk) => `<div style="margin-top:6px"><div class="ksat" style="gap:6px"><span class="kucuk" style="flex:1">${ad}</span><b class="kucuk">${P(v / Math.max(1, k7.gun))}/gün · ${yuzde(v / top)}</b></div><div style="height:6px;background:var(--line);border-radius:3px;overflow:hidden"><div style="height:100%;width:${Math.round(v / top * 100)}%;background:${renk}"></div></div></div>`;
    const gelirler = Object.entries(k7.gl).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const giderler = Object.entries(k7.gd).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const on = oneriler();
    const y = S.yonetici || {}; const yonMaas = Object.values(y).reduce((t, v) => t + v.maas, 0);
    const yatKademe = Object.keys(G.YATIRIM).reduce((t, id) => t + G.yatirimKademe(S, id), 0), yatMax = Object.values(G.YATIRIM).reduce((t, v) => t + v.fiyat.length, 0);
    const ihaleAnl = S.anlasma.filter(a => a.ihale).length;
    const sira = [{ ad: S.sirket || 'Şirketin', pay: pay.oyuncu || 0, ben: true }].concat((S.rakip || []).filter(r => !r.iflas).map(r => ({ ad: r.ad, pay: pay[r.id] || 0 }))).sort((a, b) => b.pay - a.pay);
    return `${segHTML('yonetim')}
      <div class="izgara">
        <div class="ist"><span class="kucuk">Şirket değeri</span><b>${P(G.servet(S))}</b></div>
        <div class="ist"><span class="kucuk">Günlük net (7 gün ort.)</span><b class="${net7 >= 0 ? 'ok' : 'bad'}">${P(net7)}</b>${egilim}</div>
        <div class="ist"><span class="kucuk">Prestij</span><b>${pr}</b><span class="kucuk">${G.PRESTIJ_KADEME[G.prestijKademe(S)].ad}</span></div>
        <div class="ist"><span class="kucuk">Pazar payı</span><b>${yuzde(pay.oyuncu || 0)}</b><span class="kucuk">${sira.findIndex(x => x.ben) + 1}. sırada</span></div>
      </div>
      <div class="kart" style="margin-top:8px"><div class="ksat"><b style="flex:1">81 il hedefi</b><b>${sube}/81</b></div><div style="margin-top:6px">${cubuk(sube / 81)}</div>
        <div class="kucuk" style="margin-top:6px">${S.arac.length} araç · ${S.per.length} çalışan · ${S.hat.length} hat · seviye ${S.seviye}</div></div>
      <h3>Yapılacaklar</h3>
      ${on.length ? `<div class="kart">${on.slice(0, 6).map(x => `<div class="ksat" style="padding:6px 0;border-bottom:1px solid var(--line)"><div class="kik" style="font-size:18px">${x.ikon}</div><div class="kb kucuk">${x.m}</div><button class="btn ikincil" style="padding:6px 10px;font-size:13px" data-a="${x.a}" data-x="${x.x}">${x.b}</button></div>`).join('')}</div>` : '<p class="kucuk">Şu an acil bir iş yok. Şirket yolunda. ✓</p>'}
      <h3>Son 7 gün</h3>
      <div class="kart">${k7.gun ? `<b class="kucuk">Gelir kaynakları</b>${gelirler.map(([k, v]) => cubukSat(glAd[k] || k, v, glTop, '#22c55e')).join('')}
        <div style="margin-top:12px"><b class="kucuk">En büyük giderler</b>${giderler.map(([k, v]) => cubukSat(gdAd[k] || k, v, gdTop, '#ef4444')).join('')}</div>` : '<p class="kucuk">İlk gün bitince burada gelir ve gider dağılımı görünür.</p>'}</div>
      <h3>Sözleşmeler</h3>
      <div class="kart liste">
        <div class="sat"><span>Kurumsal anlaşma</span><b>${S.anlasma.length - ihaleAnl}/${G.maxAnlasma(S)}</b></div>
        <div class="sat"><span>İhale sözleşmesi</span><b>${ihaleAnl}</b></div>
        <div class="sat"><span>Araç kiralama</span><b>${(S.tahsis || []).filter(x => x.aktif).length} aktif · ${S.arac.filter(a => a.yer.t === 'a').length} araç</b></div>
        <div class="sat"><span>Açık ihale</span><b>${(S.ihale || []).length}</b></div>
      </div>
      <h3>Yönetim</h3>
      <div class="kart liste">
        ${Object.keys(G.YONETICI).map(r => { const t = G.YONETICI[r]; const v = y[r]; return `<div class="sat"><span>${t.ikon} ${t.ad}</span><b class="${v ? '' : 'kucuk'}">${v ? `${esc(v.ad)} <span class="accc">${yildiz(v.yildiz)}</span>` : S.seviye < t.seviye ? `🔒 Sv ${t.seviye}` : 'Boş'}</b></div>`; }).join('')}
        <div class="sat"><span>Yönetici maaşları</span><b>${P(yonMaas)}/gün</b></div>
        <div class="sat"><span>Otomatik verilen karar</span><b>${N(S.ist.otoKarar || 0)}</b></div>
      </div>
      <div class="btnler" style="margin-top:6px"><button class="btn ikincil" data-a="yoneticiAc">👔 Yöneticiler</button><button class="btn ikincil" data-a="yatirimAc">🏗️ Yatırımlar ${yatKademe}/${yatMax}</button></div>
      ${S.insaat ? `<div class="kucuk" style="margin-top:6px">⏳ ${G.YATIRIM[S.insaat.id].ad} ${S.insaat.kademe}. kademe inşaatı · ${sure(G.kalanSure(S, 'insaat'))} kaldı</div>` : ''}
      ${G.kampanyaAktif(S) ? `<div class="kucuk" style="margin-top:4px">📺 Reklam kampanyası sürüyor · ${Math.max(1, G.kampanyaAktif(S).bitis - S.gun)} gün</div>` : ''}
      <h3>Pazar sıralaması</h3>
      <div class="kart liste">${sira.map((x, i) => `<div class="sat"><span>${i + 1}. ${x.ben ? '<b>' + esc(x.ad) + '</b>' : esc(x.ad)}</span><b>${yuzde(x.pay)}</b></div>`).join('')}</div>
      <div class="btnler" style="margin-top:6px"><button class="btn ikincil" data-a="rakipAc">📊 Rakipler</button><button class="btn ikincil" data-a="prestijAc">🏆 Prestij</button></div>`;
  }
  function operasyonHTML() {
    const hatAraclari = S.arac.filter(a => a.yer.t === 'h');
    const durumlar = hatAraclari.map(a => ({ a, sd: G.seferDurum(S, a) })).filter(x => x.sd);
    const yolda = durumlar.filter(x => x.sd.asama === 'yolda' && !x.sd.mola).length;
    const yukleme = durumlar.filter(x => x.sd.asama === 'yukleme' && !x.sd.mola).length;
    const sorunlu = S.arac.filter(a => a.ariza > 0 || a.mola > 0).length;
    const bosta = S.arac.filter(a => !a.sofor || a.yer.t === 'g').length;
    const g = S.gunluk;
    // Dikkat isteyenler
    const dikkat = [];
    for (const h of S.hat) { const bi = G.hatBilgi(S, h); const q = G.hatBekleyen(h); const yon = q.ab >= q.ba ? [h.a, h.b, q.ab] : [h.b, h.a, q.ba]; if (!bi.arac) { const var_ = G.hattakiAraclar(S, h.id).length; dikkat.push({ ikon: '🛣️', metin: var_ ? `<strong>${esc(ilAd(h.a))} ⇄ ${esc(ilAd(h.b))}</strong> hattının araçları molada ya da tamirde` : `<strong>${esc(ilAd(h.a))} ⇄ ${esc(ilAd(h.b))}</strong> hattında araç yok`, a: 'hatAc', x: h.id, sev: var_ ? 1 : 3 }); } else if (yon[2] > Math.max(80, bi.gunlukKap * 0.5)) dikkat.push({ ikon: '📦', metin: `<strong>${esc(ilAd(yon[0]))} → ${esc(ilAd(yon[1]))}</strong>: ${N(yon[2])} paket sırada (günlük kapasite ${N(bi.gunlukKap)})`, a: 'hatAc', x: h.id, sev: yon[2] > bi.gunlukKap ? 3 : 2 }); }
    const yetismeyen = Object.keys(S.sube).map(il => ({ il, k: G.kabulOrani(S, il) })).filter(x => x.k < 0.95).sort((a, b) => a.k - b.k);
    yetismeyen.slice(0, 3).forEach(({ il, k }) => dikkat.push({ ikon: '🏬', metin: `<strong>${esc(ilAd(il))}</strong>: dağıtım yetişmiyor, siparişlerin ${yuzde(1 - k)}'i kaçıyor`, a: 'ilAc', x: il, sev: k < 0.6 ? 3 : 2 }));
    if (yetismeyen.length > 3) dikkat.push({ ikon: '🏬', metin: `<strong>${yetismeyen.length - 3} şubede daha</strong> kapasite yetmiyor`, a: 'git', x: 'ag:sube', sev: 2 });
    const ariz = S.arac.filter(a => a.ariza > 0); if (ariz.length) dikkat.push({ ikon: '🔧', metin: `<strong>${ariz.length} araç</strong> tamirde`, a: 'git', x: 'filo', sev: 1 });
    const sofsuz = S.arac.filter(a => !a.sofor); if (sofsuz.length) dikkat.push({ ikon: '🧑', metin: `<strong>${sofsuz.length} araç</strong> şoförsüz bekliyor`, a: 'topluIseAl', x: '', sev: 2 });
    const garaj = G.garajdakiler(S); if (garaj.length) dikkat.push({ ikon: '🅿️', metin: `<strong>${garaj.length} araç</strong> garajda boşta`, a: 'garajGit', x: '', sev: 1 });
    dikkat.sort((x, y) => y.sev - x.sev);
    // Şehir içi yük
    const subeYuk = Object.keys(S.sube).map(il => { const kap = G.subeKapasite(S, il); const is = Math.max(S.sube[il].gunGelen, (S.sube[il].dunGelen || 0) * (S.saat / 24)); return { il, kap, bek: G.subeBekleyen(S, il), oran: kap ? G.subeBekleyen(S, il) / kap : 9 }; }).sort((a, b) => b.oran - a.oran);
    return `${segHTML('op')}
      <div class="izgara" style="grid-template-columns:repeat(4,1fr);gap:6px">
        <div class="ist" style="text-align:center"><span class="kucuk">Yolda</span><b>${yolda}</b></div>
        <div class="ist" style="text-align:center"><span class="kucuk">Yükleme</span><b>${yukleme}</b></div>
        <div class="ist" style="text-align:center"><span class="kucuk">Arıza/mola</span><b class="${sorunlu ? 'warn' : ''}">${sorunlu}</b></div>
        <div class="ist" style="text-align:center"><span class="kucuk">Boşta</span><b class="${bosta ? 'warn' : ''}">${bosta}</b></div>
      </div>
      <div class="izgara" style="margin-top:6px">
        <div class="ist"><span class="kucuk">Şubelerde bekleyen</span><b>${N(G.bekleyenToplam(S))}</b></div>
        <div class="ist"><span class="kucuk">Bugün yol olayı</span><b class="${g.olay ? 'warn' : ''}">${g.olay} · ${P(g.olayTutar)}</b></div>
      </div>
      <h3>Bekleyen işler</h3>
      ${dikkat.length ? dikkat.slice(0, 8).map(d => `<div class="kart tik" style="padding:10px" data-a="${d.a}" data-x="${d.x}"><div class="ksat"><span style="font-size:20px">${d.ikon}</span><div class="kb" style="font-size:13.5px">${d.metin}</div><span class="${d.sev === 3 ? 'bad' : d.sev === 2 ? 'warn' : 'kucuk'}">${d.sev === 3 ? '●' : d.sev === 2 ? '●' : '›'}</span></div></div>`).join('') : '<div class="kart"><span class="ok">✓ Her şey yolunda.</span> <span class="kucuk">Bekleyen kritik iş yok.</span></div>'}
      <h3>Rota panosu</h3>
      ${S.hat.length ? S.hat.slice(0, UI.opLimit || 6).map(h => rotaKart(h, durumlar.filter(x => x.sd.h.id === h.id))).join('') + (S.hat.length > (UI.opLimit || 6) ? `<button class="btn ikincil tam" data-a="opDaha">Tüm hatları göster (${S.hat.length})</button>` : '') : `<div class="kart kucuk">${S.seviye >= 2 ? 'Henüz hat yok. Ağ › Hatlar bölümünden iki şubeni bağla.' : 'Hatlar seviye 2\'de açılır.'}</div>`}
      <h3>Şehir içi dağıtım</h3>
      <div class="kart">${subeYuk.slice(0, 8).map(x => `<div style="margin:6px 0" data-a="ilAc" data-x="${x.il}"><div class="ksat"><b style="flex:1;font-size:13.5px">${esc(ilAd(x.il))}</b><span class="kucuk">${N(x.bek)} bekleyen · ${N(x.kap)}/gün</span></div>${cubuk(Math.min(1, x.oran), x.oran > 0.9 ? 'var(--bad)' : x.oran > 0.6 ? 'var(--warn)' : 'var(--ok)')}</div>`).join('')}<div class="kucuk" style="margin-top:6px">Çubuk: bekleyen paketin günlük dağıtım kapasitesine oranı.</div></div>
      <h3>Yol olayları</h3>
      ${olayAkisi(S.yolLog.slice(0, 15))}`;
  }
  function olayAkisi(liste) {
    if (!liste.length) return '<div class="kart kucuk">Henüz bir yol olayı yaşanmadı. Lastik patlaması, ceza ve kazalar burada görünür.</div>';
    return `<div class="kart" style="padding:6px 12px">${liste.map(o => `<div class="ksat" style="padding:8px 0;border-bottom:1px solid var(--line)"><span style="font-size:20px">${o.ikon}</span><div class="kb"><b style="font-size:13.5px">${esc(o.ad)}</b><div class="kucuk">${esc(o.plaka)}${o.sofor ? ' · ' + esc(o.sofor) : ''} · ${o.g}. gün ${String(o.sa).padStart(2, '0')}:00</div><div class="kucuk">${esc(o.metin)}${o.kasko ? ` <span class="ok">Kasko ${P(o.kasko)} karşıladı.</span>` : ''}${o.yukSig ? ` <span class="ok">Yük sigortası ${P(o.yukSig)} karşıladı.</span>` : ''}</div></div><b class="${o.tutar > 0 ? 'bad' : o.tutar < 0 ? 'ok' : 'kucuk'}" style="font-size:13px">${o.tutar > 0 ? '-' + P(o.tutar) : o.tutar < 0 ? '+' + P(-o.tutar) : o.tur === 'gecikme' ? 'gecikme' : ''}</b></div>`).join('')}</div>`;
  }
  function rotaKart(h, durumlar) {
    const W = 340, y1 = 30, y2 = 58, xa = 34, xb = W - 34;
    let araclar = '';
    const ikon = (x, y, a, ters) => `<g transform="translate(${(x - 20).toFixed(1)} ${y - 18})${ters ? ` scale(-1 1) translate(-40 0)` : ''}"><svg width="40" height="19" viewBox="0 0 120 56">${aracSVG(a.tip, kpRenk(a.kaplama)).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg></g>`;
    let yukA = 0, yukB = 0;
    for (const { a, sd } of durumlar) {
      if (sd.asama === 'yolda') { const ileri = sd.nereden === h.a; const x = ileri ? xa + (xb - xa) * sd.ilerleme : xb - (xb - xa) * sd.ilerleme; araclar += ikon(x, ileri ? y1 : y2 + 13, a, !ileri) + (sd.mola ? `<text x="${x}" y="${(ileri ? y1 : y2 + 13) - 15}" font-size="10" text-anchor="middle">⚠️</text>` : ''); }
      else if (sd.asama === 'yukleme') { const A = sd.yer === h.a; const k = A ? yukA++ : yukB++; araclar += ikon(A ? xa : xb, 92 + k * 0, a, !A) + (k ? '' : ''); }
    }
    const bi = G.hatBilgi(S, h); const q = G.hatBekleyen(h);
    const liste = durumlar.slice().sort((x, y) => (x.sd.kalanSa || 99) - (y.sd.kalanSa || 99)).slice(0, 4);
    return `<div class="kart tik" data-a="hatAc" data-x="${h.id}">
      <div class="ksat"><b style="flex:1">${esc(ilAd(h.a))} ⇄ ${esc(ilAd(h.b))}</b><span class="kucuk">${N(h.km)} km · doluluk ${yuzde(h.util || 0)}</span></div>
      <svg viewBox="0 0 ${W} 108" style="width:100%;height:auto;display:block;margin-top:4px">
        <line x1="${xa}" x2="${xb}" y1="${y1 + 2}" y2="${y1 + 2}" stroke="#3a4d73" stroke-width="3" stroke-dasharray="8 6"/>
        <line x1="${xa}" x2="${xb}" y1="${y2 + 15}" y2="${y2 + 15}" stroke="#3a4d73" stroke-width="3" stroke-dasharray="8 6"/>
        <text x="${W / 2}" y="${y1 - 16}" font-size="9" fill="#8b99b7" text-anchor="middle">→ ${esc(ilAd(h.b))} · sırada ${N(q.ab)}</text>
        <text x="${W / 2}" y="${y2 + 31}" font-size="9" fill="#8b99b7" text-anchor="middle">← ${esc(ilAd(h.a))} · sırada ${N(q.ba)}</text>
        <circle cx="${xa}" cy="${(y1 + y2 + 15) / 2 + 1}" r="16" fill="#7a3a0d" stroke="#ff7a1a" stroke-width="2"/><text x="${xa}" y="${(y1 + y2 + 15) / 2 + 5}" font-size="11" fill="#fff" text-anchor="middle" font-weight="700">${String(G.IL[h.a].plate).padStart(2, '0')}</text>
        <circle cx="${xb}" cy="${(y1 + y2 + 15) / 2 + 1}" r="16" fill="#7a3a0d" stroke="#ff7a1a" stroke-width="2"/><text x="${xb}" y="${(y1 + y2 + 15) / 2 + 5}" font-size="11" fill="#fff" text-anchor="middle" font-weight="700">${String(G.IL[h.b].plate).padStart(2, '0')}</text>
        ${araclar}
        ${yukA ? `<text x="${xa}" y="104" font-size="9" fill="#ffa45c" text-anchor="middle">${yukA} yükleniyor</text>` : ''}${yukB ? `<text x="${xb}" y="104" font-size="9" fill="#ffa45c" text-anchor="middle">${yukB} yükleniyor</text>` : ''}
      </svg>
      ${liste.length ? `<div class="liste">${liste.map(({ a, sd }) => `<div class="sat" style="font-size:12.5px;align-items:center"><span>${esc(a.plaka)} <span class="kucuk">${G.ARAC[a.tip].ad}</span></span><span class="kucuk" style="text-align:right">${sd.mola ? `<span class="warn">⚠ ${esc(sd.molaNeden || 'Mola')} · ${sd.mola} sa</span>` : sd.asama === 'arizali' ? `<span class="bad">${sd.metin}</span>` : sd.asama === 'bekliyor' ? `<span class="warn">${sd.metin}</span>` : `${esc(sd.metin)} · ${N(sd.yuk)} paket · ${sd.asama === 'yolda' ? 'varış ' : 'çıkış '}${saatYaz(sd.asama === 'yolda' ? sd.kalanSa : sd.kalanSa - h.km / (G.ARAC[a.tip].hiz || 70))}`}</span></div>`).join('')}</div>` : `<div class="kucuk warn">Bu hatta çalışan araç yok.</div>`}
      <div class="kucuk" style="margin-top:4px">Kapasite ${N(bi.gunlukKap)} paket/gün · ${bi.arac} araç · tek yön ${bi.sure} sa</div>
    </div>`;
  }

  // ================== Kredi ==================
  function krediSheet() {
    const lim = G.krediLimit(S); const not = G.krediNotu(S);
    UI.kr = UI.kr || { vade: 30 }; if (UI.kr.tutar == null || UI.kr.tutar > lim) UI.kr.tutar = Math.round(lim * 0.5 / 1000) * 1000;
    const notAd = not >= 850 ? ['Çok iyi', 'var(--ok)'] : not >= 700 ? ['İyi', '#86efac'] : not >= 550 ? ['Orta', 'var(--warn)'] : ['Zayıf', 'var(--bad)'];
    const ang = Math.PI * (1 - (not - 300) / 700);
    const gosterge = `<svg viewBox="0 0 160 92" style="width:170px"><path d="M14 80 A66 66 0 0 1 146 80" fill="none" stroke="#273857" stroke-width="12" stroke-linecap="round"/><path d="M14 80 A66 66 0 0 1 ${(80 + Math.cos(ang) * 66).toFixed(1)} ${(80 - Math.sin(ang) * 66).toFixed(1)}" fill="none" stroke="${notAd[1]}" stroke-width="12" stroke-linecap="round"/><text x="80" y="70" font-size="24" font-weight="800" fill="#e9eef8" text-anchor="middle">${not}</text><text x="80" y="86" font-size="10" fill="#8b99b7" text-anchor="middle">${notAd[0]}</text></svg>`;
    return {
      baslik: '🏦 Kredi başvurusu',
      html: `<div class="kart" style="text-align:center;background:linear-gradient(135deg,#1e2c4a,#14233f)">
          <div class="kucuk">Kredi notun</div>${gosterge}
          <div class="kucuk">İtibar, zamanında kapattığın krediler ve şirket yaşı notunu yükseltir; açık kredi sayısı ve eksi kasa düşürür. Not yükseldikçe faiz düşer.</div></div>
        <div class="izgara"><div class="ist"><span class="kucuk">Bankanın limiti</span><b>${P(lim)}</b></div><div class="ist"><span class="kucuk">Mevcut borç</span><b class="${S.kredi.length ? 'bad' : ''}">${P(S.kredi.reduce((t, k) => t + k.kalan, 0))}</b></div></div>
        ${lim < 1000 ? '<div class="kart warn" style="margin-top:10px">Şu an banka yeni kredi vermiyor. Varlıkların (araç ve şubeler) arttıkça limit açılır.</div>' : `
        <h3>Tutar</h3>
        <div class="kart"><div style="font-size:26px;font-weight:800;text-align:center" id="krTutar">${P(UI.kr.tutar)}</div>
          <input type="range" data-i="krediTutar" min="0" max="${lim}" step="${Math.max(1000, Math.round(lim / 200 / 1000) * 1000)}" value="${UI.kr.tutar}" style="padding:0;margin:10px 0;accent-color:#ff7a1a">
          <div class="cipler">${[0.1, 0.25, 0.5, 1].map(o => `<button class="cip" data-a="krOran" data-x="${o}">%${o * 100}</button>`).join('')}</div></div>
        <h3>Vade</h3>
        <div class="izgara" style="grid-template-columns:repeat(4,1fr);gap:6px">${G.KREDI_VADE.map(v => `<button class="kart tik" style="margin:0;padding:8px;text-align:center;${UI.kr.vade === v.gun ? 'border-color:var(--acc)' : ''}" data-a="krVade" data-x="${v.gun}"><b>${v.gun} gün</b><div class="kucuk">%${(G.krediFaiz(S, v.gun) * 100).toFixed(2)}/gün</div></button>`).join('')}</div>
        <div id="krOzet">${krediOzet()}</div>
        <button class="btn tam" style="margin-top:12px" data-a="krediOnay">Krediyi çek</button>`}`
    };
  }
  function krediOzet() {
    const faiz = G.krediFaiz(S, UI.kr.vade); const p = G.krediPlan(UI.kr.tutar || 0, UI.kr.vade, faiz);
    const dun = S.gecmis[S.gecmis.length - 1]; const net = dun ? dun.net : 0;
    const yuk = net > 0 && p.satir[0] ? p.satir[0].odeme / net : null;
    const W = 340, H = 120; const n = p.satir.length || 1; const mx = Math.max(1, ...p.satir.map(r => r.odeme)); const bw = (W - 20) / n;
    const bar = p.satir.map((r, i) => { const h1 = (r.odeme - r.faiz) / mx * (H - 26), h2 = r.faiz / mx * (H - 26); return `<rect x="${10 + i * bw}" y="${H - 14 - h1}" width="${Math.max(1, bw - 1)}" height="${h1}" fill="#ff7a1a"/><rect x="${10 + i * bw}" y="${H - 14 - h1 - h2}" width="${Math.max(1, bw - 1)}" height="${h2}" fill="#ef4444"/>`; }).join('');
    const kalanCiz = p.satir.map((r, i) => `${(10 + i * bw + bw / 2).toFixed(1)},${(H - 14 - r.kalan / (UI.kr.tutar || 1) * (H - 26)).toFixed(1)}`).join(' ');
    return `<div class="kart" style="margin-top:10px"><div class="liste">
        <div class="sat"><span>Günlük taksit (ilk gün)</span><b>${P(p.satir[0] ? p.satir[0].odeme : 0)}</b></div>
        <div class="sat"><span>Toplam faiz</span><b class="bad">${P(p.topFaiz)}</b></div>
        <div class="sat"><span>Toplam geri ödeme</span><b>${P(p.toplam)}</b></div>
        ${yuk != null ? `<div class="sat"><span>Dünkü kârına göre taksit yükü</span><b class="${yuk > 0.5 ? 'bad' : yuk > 0.25 ? 'warn' : 'ok'}">%${Math.round(yuk * 100)}</b></div>` : ''}
      </div>
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;margin-top:8px">${bar}<polyline points="${kalanCiz}" fill="none" stroke="#38bdf8" stroke-width="2"/><text x="10" y="${H - 2}" font-size="9" fill="#8b99b7">1. gün</text><text x="${W - 10}" y="${H - 2}" font-size="9" fill="#8b99b7" text-anchor="end">${UI.kr.vade}. gün</text></svg>
      <div class="kucuk"><span class="accc">■</span> Anapara <span class="bad">■</span> Faiz <span class="gemc">—</span> Kalan borç. Taksitler her gün sonunda kasadan otomatik çekilir; erken kapatırsan kalan faizi ödemezsin.</div></div>`;
  }

  // ================== Finans grafikleri ==================
  function finansGrafikleri() {
    const donem = UI.finDonem || 30;
    const g = S.gecmis.slice(-donem);
    if (!g.length) return '<div class="kart kucuk">İlk gün bitince burada kâr trendi, gelir kaynakları ve gider dağılımı grafikleri görünecek.</div>';
    const et = g.map(x => x.gun);
    const dun = g[g.length - 1].detay;
    const gelirAd = { teslim: 'Teslimat', partner: 'Taşeron payı', anlasma: 'Kurumsal', spot: 'Spot yük', tahsis: 'Araç kiralama', dis: 'Uluslararası', istirak: 'İştirakler', diger: 'Diğer' };
    const gelirP = Object.entries(dun.gelir).map(([k, v]) => ({ ad: gelirAd[k] || k, v }));
    const giderAd = { maas: ['Maaşlar', '#ef4444'], yakit: ['Yakıt', '#f97316'], kira: ['Kiralar', '#eab308'], bakim: ['Bakım ve onarım', '#84cc16'], sigorta: ['Sigorta', '#06b6d4'], faiz: ['Faiz', '#8b5cf6'], ceza: ['Cezalar', '#ec4899'], tazminat: ['Tazminat', '#f43f5e'], yonetim: ['Genel yönetim', '#64748b'], diger: ['Diğer', '#94a3b8'], yonetici: ['Yöneticiler', '#000'], gumruk: ['Gümrük', '#000'] };
    const giderP = Object.entries(dun.gider).filter(([k]) => k !== 'yatirim' && giderAd[k]).map(([k, v]) => ({ ad: giderAd[k][0], v, renk: giderAd[k][1] }));
    const topGelir = gelirP.reduce((t, p) => t + p.v, 0), topGider = giderP.reduce((t, p) => t + p.v, 0);
    const ort7 = g.slice(-7).reduce((t, x) => t + x.net, 0) / Math.min(7, g.length);
    const onceki7 = g.slice(-14, -7); const ortOnce = onceki7.length ? onceki7.reduce((t, x) => t + x.net, 0) / onceki7.length : null;
    const degisim = ortOnce ? (ort7 - ortOnce) / Math.abs(ortOnce || 1) : null;
    const subeler = Object.keys(S.sube).map(il => { const b = S.sube[il]; return { il, t: b.dunT, gec: b.dunT ? b.dunG / b.dunT : 0, kul: G.kabulOrani(S, il) }; }).sort((a, b) => b.t - a.t);
    const donemSec = `<div class="cipler" style="margin:-2px 0 10px">${[7, 14, 30].map(d => `<button class="cip ${donem === d ? 'on' : ''}" data-a="finDonem" data-x="${d}">Son ${d} gün</button>`).join('')}</div>`;
    return `${donemSec}<div class="kart"><div class="ksat"><div class="kb"><b>Günlük işletme kârı</b><div class="kucuk">Son ${g.length} gün · 7 günlük ortalama ${P(ort7)}${degisim != null ? ` · <span class="${degisim >= 0 ? 'ok' : 'bad'}">${degisim >= 0 ? '▲' : '▼'} %${Math.abs(Math.round(degisim * 100))}</span>` : ''}</div></div></div>
        ${cizgiGrafik([{ ad: 'Net kâr', renk: GR.turuncu, d: g.map(x => x.net), alan: true }], et)}</div>
      <div class="kart"><b>Gelir ve gider</b>${cizgiGrafik([{ ad: 'Gelir', renk: GR.mavi, d: g.map(x => x.gelir) }, { ad: 'Gider (yatırım hariç)', renk: GR.turuncu, d: g.map(x => x.gider) }], et, { h: 160 })}</div>
      <div class="kart"><div class="ksat"><b style="flex:1">Dün gelir nereden geldi?</b><b class="ok">${P(topGelir)}</b></div><div style="margin-top:6px">${dagilim(gelirP, GR.mavi)}</div></div>
      <div class="kart"><div class="ksat"><b style="flex:1">Dün para nereye gitti?</b><b class="bad">${P(topGider)}</b></div><div style="margin-top:6px">${dagilim(giderP, GR.turuncu)}</div></div>
      <div class="kart"><b>Teslimat ve itibar</b>${cizgiGrafik([{ ad: 'Teslim', renk: GR.su, d: g.map(x => x.teslim), alan: true }], et, { h: 130, birim: 'sayi' })}
        <div class="ksat" style="margin-top:6px"><span class="kucuk" style="flex:1">İtibar</span><b>${Math.round(S.itibar)}/100</b></div>${cubuk(S.itibar / 100, S.itibar >= 70 ? 'var(--ok)' : S.itibar >= 40 ? 'var(--warn)' : 'var(--bad)')}</div>
      <div class="kart"><b>Şube performansı (dün)</b>
        <div class="ksat kucuk" style="margin:8px 0 2px"><span style="flex:1">Şube</span><span style="width:62px;text-align:right">Teslim</span><span style="width:52px;text-align:right">Gecikme</span></div>
        ${subeler.slice(0, 12).map(x => `<div style="padding:5px 0;border-bottom:1px solid var(--line)" data-a="ilAc" data-x="${x.il}"><div class="ksat" style="font-size:13px"><span style="flex:1">${esc(ilAd(x.il))}</span><span style="width:62px;text-align:right">${N(x.t)}</span><span style="width:52px;text-align:right" class="${x.gec > 0.1 ? 'bad' : ''}">${yuzde(x.gec)}</span></div>${cubuk(x.kul, x.kul >= 0.95 ? 'var(--ok)' : x.kul >= 0.7 ? 'var(--warn)' : 'var(--bad)')}</div>`).join('')}
        <div class="kucuk" style="margin-top:6px">Çubuk: gelen siparişlerin ne kadarını kabul edebildiğin. Yeşil = hepsini karşılıyor; kırmızı = sipariş kaçıyor, araç ekle.</div></div>`;
  }

  // ================== Araç alım yardımcıları ==================
  function aracTahmin(tip, yer) {
    const t = G.ARAC[tip]; const p = G.ROL[t.rol]; const maas = (p.maasMin + p.maasMax) / 2; const sig = t.fiyat * (G.TRAFIK_SIGORTA + (S.ayar.kasko ? G.KASKO[S.ayar.kaskoPaket || 'standart'].prim : 0));
    if (!yer) return null;
    if (yer.t === 's') {
      if (!t.yerel) return null;
      const il = yer.il; const b = S.sube[il]; const kap = G.subeKapasite(S, il); const ihtiyac = Math.max(b.dunGelen || 0, b.gunGelen, G.gunlukTalep(S, il) * 0.55) + G.subeBekleyen(S, il) * 0.3;
      const bos = Math.max(0, ihtiyac - kap); const ek = t.kap * 0.92; const kullan = Math.min(ek, bos + ek * 0.15);
      const gelir = kullan * 165 * G.fiyatCarpan(S); const yakit = t.yakitGun * Math.max(0.3, kullan / ek);
      const kar = gelir - yakit - maas - sig;
      return { kap, ihtiyac, ek, kar, gelir, gider: yakit + maas + sig, geri: kar > 0 ? t.fiyat / kar : null, not: bos < ek * 0.2 ? 'Şubede kapasite zaten yeterli; bu araç çoğu zaman boş kalır.' : bos > ek * 1.5 ? 'Şubede kapasite ciddi eksik; birden fazla araç gerekebilir.' : 'Şubenin eksik kapasitesini büyük ölçüde kapatır.' };
    }
    const h = S.hat.find(x => x.id === yer.id); if (!h || !t.hat) return null;
    const bi = G.hatBilgi(S, h); const q = G.hatBekleyen(h);
    const sefer = 24 / (2 * (h.km / t.hiz + 2)); const ek = t.hatKap * sefer * 2 * 0.9;
    // ek araç ancak mevcut kapasitenin yetmediği kadar iş taşır
    const talep = bi.arac ? Math.max(0, (q.ab + q.ba) * 0.8 + bi.gunlukKap * (h.util || 0) - bi.gunlukKap * 0.85) : (G.gunlukTalep(S, h.a) + G.gunlukTalep(S, h.b)) * 0.6 * 0.12;
    const kullan = Math.max(ek * 0.03, Math.min(ek, talep));
    const fiyat = 220 + 0.1 * h.km; const gelir = kullan * fiyat * 0.7 * G.fiyatCarpan(S);
    const yakit = t.yakitKm * t.hiz * 24 * Math.max(0.15, kullan / ek) * 0.6;
    const kar = gelir - yakit - maas - sig;
    return { kap: bi.gunlukKap, ihtiyac: bi.gunlukKap + Math.max(0, q.ab + q.ba - bi.gunlukKap * 0.5), ek, kar, gelir, gider: yakit + maas + sig, geri: kar > 0 ? t.fiyat / kar : null, not: q.ab + q.ba < 50 && bi.arac ? 'Hatta sırada bekleyen paket az; mevcut araçlar yetiyor olabilir.' : 'Hatta bekleyen paketleri taşıyarak taşerona giden payı geri kazanırsın.' };
  }
  function ozellikCubuk(ad, oran, deger) { return `<div style="margin:6px 0"><div class="ksat kucuk"><span style="flex:1">${ad}</span><b style="color:var(--ink)">${deger}</b></div>${cubuk(oran)}</div>`; }

  // ================== Market ==================
  function fiyatYaz(k) { return G.Satin.fiyat(k) || (G.NATIVE ? '…' : '—'); }
  // Patron'a özel kozmetikler yalnızca abonelik aktifken kullanılır; bitince varsayılana döner.
  const kozmetikKullanilir = (tablo, k) => !!tablo[k] && (!tablo[k].patron || G.patronAktif(S));
  const baslangicGoster = () => !S.market.baslangic && (S.gun <= G.BASLANGIC_PAKET.gosterGun || S.seviye <= G.BASLANGIC_PAKET.gosterSeviye);
  function kozmetikIzgara(tur, tablo, durum) {
    return `<div class="izgara uc">${Object.keys(tablo).map(k => {
      const x = tablo[k]; const sahip = durum.sahip[k] || (x.patron && G.patronAktif(S)); const secili = durum.secili === k && kozmetikKullanilir(tablo, k);
      const gorsel = tur === 'logo' ? `<div class="kaplama ${secili ? 'on' : ''}" style="font-size:26px">${x.simge}</div>` : tur === 'bina' ? `<div class="kaplama ${secili ? 'on' : ''}" style="background:linear-gradient(180deg,${x.cati} 0 22%,${x.cephe} 22% 52%,${x.serit} 52% 66%,${x.cephe} 66%);${x.serit === '#22d3ee' ? 'box-shadow:0 0 12px #22d3ee88' : ''}"></div>` : `<div class="kaplama ${secili ? 'on' : ''}" style="background:${x.renk};color:#fff">🗺️</div>`;
      const alt = sahip ? (secili ? 'Kullanılıyor' : 'Sahipsin · seç') : x.fiyat > 0 ? '💎 ' + x.fiyat : esc(x.ozel || '');
      return `<button class="kart tik" style="margin:0;text-align:center" data-a="kozmetik" data-x="${tur}:${k}">${gorsel}<b style="font-size:13px">${esc(x.ad)}</b><div class="kucuk">${alt}</div></button>`;
    }).join('')}</div>`;
  }
  function marketHTML() {
    const r = reklamSay();
    const pa = G.patronAktif(S);
    const bp = G.BASLANGIC_PAKET; const gunlukAlindi = !gunlukHak(S.odul.patronTarih);
    const ek = elmasKullanim();
    const gemPaket = ['gem_s', 'gem_m', 'gem_l', 'gem_xl', 'gem_xxl'];
    return `<h2>Market <span class="kucuk">💎 ${N(S.gem)}</span></h2>
      <div class="kart">
        <div class="ksat"><div class="kik">📺</div><div class="kb"><b>Reklam izle, elmas kazan</b><div class="kucuk">Her reklam +3 💎 · bugün ${r.gem}/8</div></div><button class="btn reklam ${r.gem >= 8 ? 'kapali' : ''}" data-a="reklamOdul" data-x="gem">İzle</button></div>
        <div class="ksat" style="margin-top:10px"><div class="kik">⚡</div><div class="kb"><b>10 dakika 2 kat gelir</b><div class="kucuk">Reklam karşılığı · bugün ${r.boost}/3</div></div><button class="btn reklam ${r.boost >= 3 ? 'kapali' : ''}" data-a="reklamOdul" data-x="boost">İzle</button></div>
      </div>
      <div class="kart" style="border-color:#e5e7eb55;background:linear-gradient(135deg,#1e2c4a,#2b2414)">
        <div class="ksat"><div class="kik">🎩</div><div class="kb"><b>Patron Kartı</b> ${pa ? '<span class="etiket ok">Aktif</span>' : ''}<div class="kucuk">Aylık abonelik · konfor ve kozmetik, oyun gücü değil</div></div></div>
        <div class="liste" style="margin-top:8px">
          <div class="sat"><span>Çevrimdışı kazanç 8 yerine 12 saat</span><span>✓</span></div>
          <div class="sat"><span>Ayrıntılı finans ve operasyon raporu</span><span>✓</span></div>
          <div class="sat"><span>Her gün ${G.PATRON_GUNLUK_GEM} 💎</span><span>✓</span></div>
          <div class="sat"><span>Araya giren reklamlar yok</span><span>✓</span></div>
          <div class="sat"><span>Patron rozeti, logosu ve Altın Gece harita teması</span><span>✓</span></div>
          <div class="sat"><span>Patron Siyahı kaplaması (kalıcı olarak sende kalır)</span><span>✓</span></div>
        </div>
        ${pa ? `<div class="kucuk" style="margin-top:8px">Yenilenme / bitiş: ${new Date(S.market.patronBitis).toLocaleDateString('tr-TR')}</div>
          <button class="btn tam ${gunlukAlindi ? 'kapali' : ''}" style="margin-top:10px" data-a="patronGem">${gunlukAlindi ? `Bugünkü ${G.PATRON_GUNLUK_GEM} 💎 alındı` : `Bugünkü ${G.PATRON_GUNLUK_GEM} 💎'ı al`}</button>
          <button class="btn ikincil tam" style="margin-top:8px" data-a="patronRapor">📈 Ayrıntılı rapor</button>
          <button class="btn ikincil tam" style="margin-top:8px" data-a="abonelikYonet">Aboneliği yönet veya iptal et</button>`
        : `<button class="btn tam" style="margin-top:10px" data-a="satinAl" data-x="patron">Abone ol · ${fiyatYaz('patron')} / ay</button>`}
        <p class="sozlesme">Patron Kartı 1 aylık, otomatik yenilenen bir aboneliktir. Ödeme, satın alma onayıyla ${G.PLAT === 'android' ? 'Google Play hesabından' : 'Apple Hesabından'} alınır. Abonelik, dönem bitiminden en az 24 saat önce iptal edilmezse aynı fiyatla otomatik yenilenir ve yenileme ücreti dönem bitiminden önceki 24 saat içinde tahsil edilir. Aboneliği ${G.PLAT === 'android' ? 'Google Play → Ödemeler ve abonelikler' : 'App Store hesap ayarlarından'} bölümünden yönetebilir ve iptal edebilirsin. Abonelik bitince kazandığın elmaslar ve Patron Siyahı kaplaması sende kalır; diğer Patron ayrıcalıkları sona erer. <a href="#" data-a="link" data-x="kosullar">Kullanım Koşulları (EULA)</a> · <a href="#" data-a="link" data-x="gizlilik">Gizlilik Politikası</a></p>
      </div>
      ${baslangicGoster() ? `<div class="kart" style="border-color:var(--acc)"><div class="ksat"><div class="kik">🎁</div><div class="kb"><b>Başlangıç Paketi</b> <span class="etiket acc">Tek seferlik</span><div class="kucuk">${bp.gem} 💎 · ${P(bp.para)} sermaye desteği · Lacivert Gece kaplaması · Kurucu logosu</div></div></div><button class="btn tam" style="margin-top:10px" data-a="satinAl" data-x="baslangic">Satın al · ${fiyatYaz('baslangic')}</button><div class="kucuk" style="margin-top:6px">Yalnızca oyunun ilk döneminde sunulur.</div></div>` : ''}
      ${!S.market.reklamsiz ? `<div class="kart"><div class="ksat"><div class="kik">🚫</div><div class="kb"><b>Reklamsız</b><div class="kucuk">Gün sonlarında araya giren reklamları kalıcı olarak kaldırır. Ödül veren reklamlar isteğe bağlı olarak izlenebilmeye devam eder.</div></div><button class="btn" data-a="satinAl" data-x="reklamsiz">${fiyatYaz('reklamsiz')}</button></div></div>` : ''}
      <h3>Elmas paketleri</h3>
      ${!S.market.ilkBonus ? '<div class="kucuk" style="margin:-4px 0 8px">İlk elmas alımında elmaslar 2 kat (hesap başına bir kez).</div>' : ''}
      <div class="izgara">${gemPaket.map(k => { const u = G.URUN[k]; return `<button class="kart tik" style="margin:0;text-align:center" data-a="satinAl" data-x="${k}"><div style="font-size:26px">💎</div><b>${N(u.gem)}</b>${!S.market.ilkBonus ? `<div><span class="etiket gem">İlk alımda 2 kat</span></div>` : ''}${u.etiket ? `<div><span class="etiket acc">${u.etiket}</span></div>` : ''}<div class="kucuk">${esc(u.ad)}</div><div class="btn" style="margin-top:6px;min-height:34px;padding:6px">${fiyatYaz(k)}</div></button>`; }).join('')}</div>
      <h3>Elmasla al</h3>
      ${G.ELMAS_MARKET.map(x => { const kul = ek[x.id] || 0; const bitti = x.gunluk && kul >= x.gunluk; return `<div class="kart"><div class="ksat"><div class="kb"><b>${x.ad}</b><div class="kucuk">${x.aciklama}${x.gunluk ? ` · bugün ${kul}/${x.gunluk}` : ''}</div></div><button class="btn gemb ${S.gem < x.gem || bitti ? 'kapali' : ''}" data-a="gemHarca" data-x="${x.id}">💎 ${x.gem}</button></div></div>`; }).join('')}
      <div class="kart"><div class="ksat"><b style="flex:1">🎨 Koleksiyon</b><b>${G.koleksiyon(S).acik}/${G.koleksiyon(S).toplam}</b></div>${cubuk(G.koleksiyon(S).acik / G.koleksiyon(S).toplam)}<div class="kucuk" style="margin-top:6px">Kozmetikler yalnızca görünümü değiştirir. Bazıları satılmaz; haftalık etkinlik, sezon ve giriş serisi ödülü olarak gelir.</div></div>
      <h3>Kaplamalar</h3>
      ${g3dVar() ? `<div class="kart" style="padding:0;overflow:hidden">${g3dYer(UI.kpTip || 'tir', kpRenk3(UI.kpOnizle || S.kaplama.secili))}<div class="cipler" style="padding:8px 10px">${['panelvan', 'kamyon', 'tir', 'ucak'].map(k => `<button class="cip ${(UI.kpTip || 'tir') === k ? 'on' : ''}" data-a="kpTip" data-x="${k}">${G.ARAC[k].ikon} ${G.ARAC[k].ad}</button>`).join('')}</div><div class="kucuk" style="padding:0 12px 10px">Önizleme: <b>${G.KAPLAMA[UI.kpOnizle || S.kaplama.secili].ad}</b>. Bir kaplamaya dokununca üzerinde görürsün.</div></div>` : ''}
      <div class="izgara">${Object.keys(G.KAPLAMA).map(k => { const kp = G.KAPLAMA[k]; const var_ = S.kaplama.sahip[k]; return `<button class="kart tik" style="margin:0;text-align:center" data-a="kaplama" data-x="${k}"><div class="kaplama ${S.kaplama.secili === k ? 'on' : ''}" style="background:linear-gradient(135deg,${kp.renk} 0 58%,${kp.ikinci || kp.renk + 'aa'} 58% 72%,${kp.renk} 72%);box-shadow:inset 0 1px 0 #ffffff40"></div><b style="font-size:13px">${kp.ad}</b><div class="kucuk">${var_ ? (S.kaplama.secili === k ? 'Yeni araçlarda kullanılıyor' : 'Sahipsin · seç') : kp.fiyat > 0 ? '💎 ' + kp.fiyat : esc(kp.ozel || '')}</div></button>`; }).join('')}</div>
      <h3>Şirket logosu</h3>
      ${kozmetikIzgara('logo', G.LOGO, S.logo)}
      <h3>Şube binası</h3>
      ${kozmetikIzgara('bina', G.BINA, S.bina)}
      <h3>Harita teması</h3>
      ${kozmetikIzgara('tema', G.TEMA, S.tema)}
      <div class="btnler" style="margin-top:14px"><button class="btn ikincil" data-a="geriYukle">Satın alımları geri yükle</button><button class="btn ikincil" data-a="kodKullan">Hediye kodu</button></div>
      <p class="sozlesme">Tüm oyun içeriği oynayarak kazanılabilir; satın alma zorunlu değildir. Gerçek parayla oyun parası satılmaz. Elmas paketleri tüketilebilir ürünlerdir ve geri yüklemeyle yeniden verilmez; Reklamsız, Başlangıç Paketi kozmetikleri ve aktif Patron Kartı geri yüklenebilir. <a href="#" data-a="link" data-x="kosullar">Kullanım Koşulları</a> · <a href="#" data-a="link" data-x="gizlilik">Gizlilik Politikası</a></p>`;
  }
  // ================== Patron raporu (abonelik ayrıcalığı; yalnızca ek görünüm, oyun gücü vermez) ==================
  function patronRaporSheet() {
    const qT = q => (q || []).reduce((t, x) => t + x.n, 0);
    const son = S.gecmis.slice(-7); const n = son.length || 1;
    const ort = k => son.reduce((t, g) => t + (g[k] || 0), 0) / n;
    const zam = son.reduce((t, g) => t + g.teslim, 0) ? 1 - son.reduce((t, g) => t + g.gec, 0) / son.reduce((t, g) => t + g.teslim, 0) : 1;
    const enIyi = son.reduce((m, g) => (!m || g.net > m.net ? g : m), null);
    const dun = S.gecmis[S.gecmis.length - 1];
    const giderAd = { maas: 'Maaş', yakit: 'Yakıt', kira: 'Kira', bakim: 'Bakım', sigorta: 'Sigorta', faiz: 'Faiz', ceza: 'Ceza', tazminat: 'Tazminat', yonetim: 'Genel yönetim', yonetici: 'Yöneticiler', gumruk: 'Gümrük', diger: 'Diğer' };
    let giderHTML = '<div class="kucuk">Henüz tamamlanmış gün yok.</div>';
    if (dun && dun.detay) {
      const gd = dun.detay.gider; const top = Object.keys(giderAd).reduce((t, k) => t + (gd[k] || 0), 0) || 1;
      giderHTML = Object.keys(giderAd).filter(k => gd[k] > 0).sort((a, b) => gd[b] - gd[a]).map(k => `<div style="margin:6px 0"><div class="ksat kucuk"><span style="flex:1">${giderAd[k]}</span><b style="color:var(--ink)">${P(gd[k])} · ${yuzde(gd[k] / top)}</b></div>${cubuk(gd[k] / top)}</div>`).join('');
    }
    const subeler = Object.keys(S.sube).map(il => { const b = S.sube[il]; return { il, t: b.dunT || 0, gec: b.dunT ? (b.dunG || 0) / b.dunT : 0, bek: qT(b.dagQ), kap: G.subeKapasite(S, il), arac: G.subedekiAraclar(S, il).length }; }).sort((a, b) => b.t - a.t);
    const hatlar = S.hat.map(h => { const ab = qT(h.qAB), ba = qT(h.qBA); const top = ab + ba; return { h, ab, ba, denge: top ? Math.min(ab, ba) / Math.max(ab, ba) : 1, arac: G.hattakiAraclar(S, h.id).length }; }).sort((a, b) => a.denge - b.denge);
    return {
      baslik: '📈 Patron raporu',
      html: `${!son.length ? '<div class="kart"><b>Günlük ortalamalar</b><div class="kucuk">İlk oyun günü bitince burada son 7 günün ortalamaları görünecek.</div></div>' : `<div class="kart"><b>Son ${son.length} gün ortalaması</b>
          <div class="liste" style="margin-top:6px">
            <div class="sat"><span>Gelir / gün</span><b>${P(ort('gelir'))}</b></div>
            <div class="sat"><span>Gider / gün</span><b>${P(ort('gider'))}</b></div>
            <div class="sat"><span>Net / gün</span><b class="${ort('net') >= 0 ? 'ok' : 'bad'}">${P(ort('net'))}</b></div>
            <div class="sat"><span>Zamanında teslim</span><b>${yuzde(zam)}</b></div>
            <div class="sat"><span>Kaçan sipariş / gün</span><b>${N(Math.round(ort('kacan')))}</b></div>
            ${enIyi ? `<div class="sat"><span>En iyi gün</span><b>${enIyi.gun}. gün · ${P(enIyi.net)}</b></div>` : ''}
          </div></div>`}
        <div class="kart"><b>Dünkü gider dağılımı</b>${giderHTML}</div>
        <div class="kart"><b>Şube performansı (dün)</b><div class="kucuk">Bekleyen paket kapasiteyi aşan şubeler kırmızı.</div>
          <table class="rapor"><tr><th>Şube</th><th>Teslim</th><th>Gecikme</th><th>Bekleyen</th><th>Araç</th></tr>
          ${subeler.map(x => `<tr><td>${esc(ilAd(x.il))}</td><td>${N(x.t)}</td><td>${yuzde(x.gec)}</td><td class="${x.bek > x.kap ? 'kotu' : ''}">${N(Math.round(x.bek))}</td><td>${x.arac}</td></tr>`).join('')}</table></div>
        <div class="kart"><b>Hat dengesi</b><div class="kucuk">Bir yönü boş giden hatlar üstte. Denge düşükse araçlar dönüşte boş yol alıyor.</div>
          ${hatlar.length ? `<table class="rapor"><tr><th>Hat</th><th>Gidiş</th><th>Dönüş</th><th>Denge</th><th>Araç</th></tr>
          ${hatlar.map(x => `<tr><td>${esc(ilAd(x.h.a))}–${esc(ilAd(x.h.b))}</td><td>${N(Math.round(x.ab))}</td><td>${N(Math.round(x.ba))}</td><td class="${x.denge < 0.4 ? 'kotu' : ''}">${yuzde(x.denge)}</td><td>${x.arac}</td></tr>`).join('')}</table>` : '<div class="kucuk">Henüz hat yok.</div>'}</div>`
    };
  }
  function reklamSay() {
    const b = bugunTarih();
    if (S.reklam.tarih !== b) { S.reklam.tarih = b; S.reklam.gem = 0; S.reklam.boost = 0; S.reklam.bakim = 0; S.reklam.cevrim = 0; }
    S.reklam.gem = S.reklam.gem || 0; S.reklam.boost = S.reklam.boost || 0; S.reklam.bakim = S.reklam.bakim || 0;
    return S.reklam;
  }

  // ================== Görevler, çark, ödüller ==================
  // Haftalık etkinlik kartı (Görevler sayfası)
  const kalanYazi = ms => { const d = Math.max(0, ms); const g = Math.floor(d / 864e5), sa = Math.floor(d % 864e5 / 3600e3); return g ? `${g} gün ${sa} sa` : `${sa} sa ${Math.floor(d % 3600e3 / 60e3)} dk`; };
  function kademeYol(puan, kademeler, alinanMi, eylem) {
    const mx = kademeler[kademeler.length - 1].puan;
    return `<div style="position:relative;margin:14px 4px 6px">${cubuk(Math.min(1, puan / mx))}${kademeler.map((k, i) => `<span style="position:absolute;top:-9px;left:calc(${(k.puan / mx * 100).toFixed(1)}% - 13px);font-size:20px;filter:${puan >= k.puan ? 'none' : 'grayscale(1) opacity(.55)'}">${k.ikon}</span>`).join('')}</div>
      <div class="btnler" style="margin-top:10px">${kademeler.map((k, i) => { const al = alinanMi(k, i); const hazir = puan >= k.puan && !al; return `<button class="btn ${hazir ? '' : 'ikincil'} ${hazir ? '' : 'kapali'}" style="flex:1;min-width:0;padding:8px 4px;font-size:13px" data-a="${eylem}" data-x="${k.id != null ? k.id : i}">${al ? '✓ Alındı' : `${k.ikon} ${N(k.puan)}`}</button>`; }).join('')}</div>`;
  }
  function etkinlikKart() {
    const e = G.etkinlik(S); const t = e.tanim;
    return `<div class="kart" style="background:linear-gradient(135deg,#2a1c10,var(--card) 70%);border-color:#7a3a0d">
      <div class="ksat"><div class="kik" style="font-size:26px">${t.ikon}</div><div class="kb"><b>Haftalık etkinlik: ${esc(t.ad)}</b><div class="kucuk">${esc(t.aciklama)}</div></div></div>
      <div class="ksat kucuk" style="margin-top:8px"><span style="flex:1">Puan: <b>${N(e.puan)}</b> · bugün ${N(e.gunPuan)}/${G.ETKINLIK_GUN_TAVAN}</span><span>⏳ ${kalanYazi(e.bitis - G.simdi())}</span></div>
      ${kademeYol(e.puan, G.ETKINLIK_KADEME, k => !!e.alinan[k.id], 'etkinlikOdul')}
      <div class="kucuk" style="margin-top:6px">Her oyun günü teslimatına göre puan kazanırsın (normal bir gün ≈ 10). Haftanın görevi: ${esc(t.gorevAd)} +${t.gorevPuan} puan. Altın ödül ilk seferde satılmayan <b>Gece Yıldızı</b> kaplamasını verir.</div></div>`;
  }
  function sezonKart() {
    const z = G.sezon(S); const t = z.tanim; const ac = G.SEZON_KADEME.filter(k => z.puan >= k.puan).length;
    const hazir = G.SEZON_KADEME.map((k, i) => z.puan >= k.puan && !z.alinan[i] ? i : -1).filter(i => i >= 0);
    const kozAd = k => k.kozmetik === 'kaplama' ? G.KAPLAMA[t.kaplama].ad : G.BINA[t.bina].ad;
    return `<div class="kart" style="background:linear-gradient(135deg,#10233f,var(--card) 70%);border-color:#1d4e70">
      <div class="ksat"><div class="kik" style="font-size:26px">${t.ikon}</div><div class="kb"><b>${esc(t.ad)}</b><div class="kucuk">Kademe ${ac}/${G.SEZON_KADEME.length} · ${N(z.puan)} puan · ⏳ ${kalanYazi(z.bitis - G.simdi())}</div></div>${hazir.length ? `<button class="btn" style="min-height:36px;padding:6px 12px" data-a="sezonHepsi">Hepsini al (${hazir.length})</button>` : ''}</div>
      <div class="cipler" style="gap:6px;margin-top:10px">${G.SEZON_KADEME.map((k, i) => { const al = z.alinan[i], ok = z.puan >= k.puan; return `<button class="kart tik" style="margin:0;flex:0 0 74px;padding:8px 4px;text-align:center;${ok && !al ? 'border-color:var(--acc);background:#2a1c10' : ''}${!ok ? ';opacity:.55' : ''}" data-a="sezonOdul" data-x="${i}"><div class="kucuk">${i + 1}</div><div style="font-size:20px">${k.kozmetik ? (k.kozmetik === 'kaplama' ? '🎨' : '🏢') : '💎'}</div><div class="kucuk" style="white-space:normal;line-height:1.2">${k.kozmetik ? esc(kozAd(k)) : k.gem}</div><div class="kucuk">${al ? '✓' : ok ? 'Al' : '🔒 ' + N(k.puan)}</div></button>`; }).join('')}</div>
      <div class="kucuk" style="margin-top:4px">Ödül yolu ücretsiz. Etkinlik puanların ve her günlük giriş (+10) sezon puanına eklenir. 10. kademe ${esc(G.KAPLAMA[t.kaplama].ad)} kaplaması, 20. kademe ${esc(G.BINA[t.bina].ad)} binası: bu sezona özel, satılmaz.</div></div>`;
  }
  function gorevSheet() {
    const b = bugunTarih();
    const gd = G.girisDurum(S); const girisHazir = gd.hazir && G.saatGuvenilir(S);
    const sira = gd.sira;
    const saatlik = Math.max(25000, S.netSaatlik || 0);
    const carkHazir = gunlukHak(S.odul.carkTarih);
    const hazirB = G.BASARIM.filter(x => S.basarim[x.id] === 'hazir');
    return {
      baslik: 'Görevler ve ödüller',
      html: `<div class="seg" style="top:0"><button class="${UI.gorevSekme === 'gunluk' ? 'on' : ''}" data-a="gorevSek" data-x="gunluk">Günlük</button><button class="${UI.gorevSekme === 'basarim' ? 'on' : ''}" data-a="gorevSek" data-x="basarim">Başarımlar${hazirB.length ? `<span class="rozet">${hazirB.length}</span>` : ''}</button></div>
      ${UI.gorevSekme === 'gunluk' ? `
        <div class="kart"><div class="ksat"><b style="flex:1">Giriş ödülü</b><span class="etiket acc">🔥 ${gd.seri} gün seri</span>${gd.kalkan ? '<span class="etiket ok">🛡️ Kalkan</span>' : ''}</div>
          <div class="kucuk" style="margin:4px 0 8px">${gd.kalkanGerek ? '🛡️ Dün gelmedin ama kalkanın serini koruyacak.' : gd.bozuldu ? 'Bir günden fazla ara verdin; seri baştan başlıyor.' : 'Her gün uğra. 7. gün sandık açılır ve 1 seri kalkanı kazanırsın (bir günlük boşluğu affeder).'}</div>
          <div class="takvim">${G.GIRIS_ODUL.map((o, i) => `<div class="${i < sira || (!girisHazir && i === sira) ? 'alindi' : ''} ${girisHazir && i === sira ? 'bugun' : ''}"><b>${i + 1}</b><br>${i === 6 ? '🎁' : '💎' + o.gem}<br>${i === 6 ? 'Sandık' : P(Math.max(25000, saatlik * o.para)).replace(' ₺', '')}</div>`).join('')}</div>
          <div class="ksat kucuk" style="margin-top:8px"><span style="flex:1">${S.kaplama.sahip.sadakat ? '✓ Sadakat Mavisi kaplaması açıldı' : `${G.SADAKAT_GUN} günlük seri ödülü: Sadakat Mavisi kaplaması`}</span><b>${Math.min(gd.seri, G.SADAKAT_GUN)}/${G.SADAKAT_GUN}</b></div>${cubuk(Math.min(1, gd.seri / G.SADAKAT_GUN))}
          <button class="btn tam ${girisHazir ? '' : 'kapali'}" style="margin-top:10px" data-a="girisAl">${girisHazir ? 'Bugünkü ödülü al' : 'Yarın yine gel'}</button></div>
        ${etkinlikKart()}${sezonKart()}
        <div class="kart"><div class="ksat"><div class="kik">🎡</div><div class="kb"><b>Şans çarkı</b><div class="kucuk">${carkHazir ? 'Bugünkü ücretsiz çevirme hakkın hazır' : 'Ücretsiz hak yarın yenilenir'}</div></div><button class="btn" data-a="carkAc">Aç</button></div></div>
        <h3>Bugünün görevleri</h3>
        ${S.gorev ? S.gorev.liste.map(g => `<div class="kart"><div class="ksat"><div class="kb"><b>${esc(g.ad)}</b><div class="kucuk">Ödül: 💎 ${g.gem} + ${P(g.para)}</div><div class="bar"><i style="width:${Math.min(100, g.ilerleme / g.hedef * 100)}%;background:var(--acc)"></i></div></div>${g.alindi ? '<span class="etiket ok">Alındı</span>' : `<button class="btn ${g.ilerleme >= g.hedef ? '' : 'kapali'}" style="min-height:36px;padding:6px 12px" data-a="gorevAl" data-x="${g.id}">Al</button>`}</div></div>`).join('') : ''}
        <p class="kucuk">Görevler her oyun gününün başında yenilenir.</p>`
      : `${G.BASARIM.map(x => { const d = S.basarim[x.id]; return `<div class="kart"><div class="ksat"><div class="kik">${d ? '🏆' : '🔒'}</div><div class="kb"><b>${x.ad}</b><div class="kucuk">💎 ${x.gem}</div></div>${d === 'hazir' ? `<button class="btn" style="min-height:36px;padding:6px 12px" data-a="basarimAl" data-x="${x.id}">Al</button>` : d === 'alindi' ? '<span class="etiket ok">Alındı</span>' : ''}</div></div>`; }).join('')}`}`
    };
  }
  let carkDonuyor = false, carkAci = 0;
  function carkSheet() {
    const hazir = gunlukHak(S.odul.carkTarih); const reklamHak = gunlukHak(S.odul.carkReklamTarih);
    let a0 = 0; const dilim = G.CARK.map(c => { const a1 = a0 + c.olas / 100 * 360; const r = { c, a0, a1 }; a0 = a1; return r; });
    const nok = (a, r) => { const rad = (a - 90) * Math.PI / 180; return [150 + Math.cos(rad) * r, 150 + Math.sin(rad) * r]; };
    const svg = dilim.map(d => { const [x0, y0] = nok(d.a0, 140), [x1, y1] = nok(d.a1, 140); const buyuk = d.a1 - d.a0 > 180 ? 1 : 0; const [tx, ty] = nok((d.a0 + d.a1) / 2, 95); const kisa = { para1: '💰', gem5: '💎5', bakim: '🔧', para2: '💰💰', gem15: '💎15', boost: '⚡', gem50: '💎50', kaplama: '🎨' }[d.c.id]; return `<path d="M150 150 L${x0.toFixed(1)} ${y0.toFixed(1)} A140 140 0 ${buyuk} 1 ${x1.toFixed(1)} ${y1.toFixed(1)} Z" fill="${d.c.renk}" stroke="#0d1526" stroke-width="2"/>${d.a1 - d.a0 > 8 ? `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" font-size="${d.a1 - d.a0 > 30 ? 16 : 11}" text-anchor="middle" dominant-baseline="middle">${kisa}</text>` : ''}`; }).join('');
    return {
      baslik: 'Şans çarkı',
      html: `<div class="cark-kap"><div class="cark-ok"></div><svg id="carkSvg" viewBox="0 0 300 300" style="transform:rotate(${carkAci}deg)">${svg}<circle cx="150" cy="150" r="22" fill="#0d1526" stroke="#fff" stroke-width="3"/></svg></div>
        <div class="btnler">${hazir ? '<button class="btn tam" data-a="carkCevir" data-x="bedava">Ücretsiz çevir</button>' : reklamHak ? '<button class="btn reklam tam" data-a="reklamOdul" data-x="cark">📺 Reklam izle, bir kez daha çevir</button>' : '<button class="btn ikincil tam kapali">Yarın yeni hak</button>'}</div>
        <h3>Kazanma olasılıkları</h3>
        <div class="kart liste">${G.CARK.map(c => `<div class="sat"><span><span style="color:${c.renk}">●</span> ${c.ad}</span><b>%${c.olas}</b></div>`).join('')}</div>
        <p class="kucuk">Çark yalnızca ücretsiz ya da reklamla çevrilir; parayla çevirme yoktur. Dilimlerin büyüklüğü olasılıklarla orantılıdır.</p>`
    };
  }
  function carkCevir(tur) {
    if (carkDonuyor) return;
    const b = bugunTarih();
    if (tur === 'bedava') { if (!gunlukHak(S.odul.carkTarih)) return; S.odul.carkTarih = b; }
    let r = Math.random() * 100, sec = G.CARK[0], a0 = 0, aSec = 0;
    for (const c of G.CARK) { if (r < c.olas) { sec = c; aSec = a0 + c.olas / 100 * 360 * (0.2 + Math.random() * 0.6); break; } r -= c.olas; a0 += c.olas / 100 * 360; }
    carkAci = carkAci - (carkAci % 360) + 360 * 6 + (360 - aSec);
    carkDonuyor = true;
    const svg = $('#carkSvg'); if (svg) svg.style.transform = `rotate(${carkAci}deg)`;
    let tik = 0; const ti = setInterval(() => { G.Ses('cark'); if (++tik > 18) clearInterval(ti); }, 200);
    setTimeout(() => { carkDonuyor = false; carkOdul(sec); kaydet(); sheetYenile(); }, 4300);
  }
  function carkOdul(c) {
    const saatlik = Math.max(25000, S.netSaatlik || 0); let m = '';
    if (c.id === 'para1') { const x = Math.round(saatlik * 2 / 1000) * 1000; G.gelirEkle(S, 'diger', x); m = P(x); }
    else if (c.id === 'para2') { const x = Math.round(saatlik * 8 / 1000) * 1000; G.gelirEkle(S, 'diger', x); m = P(x); }
    else if (c.id === 'gem5') { G.gemEkle(S, 5); m = '5 💎'; } else if (c.id === 'gem15') { G.gemEkle(S, 15); m = '15 💎'; } else if (c.id === 'gem50') { G.gemEkle(S, 50); m = '50 💎'; }
    else if (c.id === 'bakim') { G.topluBakim(S, 100, true); m = 'Tüm filoya ücretsiz bakım'; }
    else if (c.id === 'boost') { S.boost.bitis = Math.max(S.boost.bitis, Date.now()) + 15 * 60e3; m = '15 dakika 2 kat gelir'; }
    else if (c.id === 'kaplama') { const k = ['altin', 'mor', 'kirmizi', 'yesil'].find(x => !S.kaplama.sahip[x]); if (k) { S.kaplama.sahip[k] = true; m = G.KAPLAMA[k].ad + ' kaplaması'; } else { G.gemEkle(S, 50); m = '50 💎'; } }
    G.Ses('seviye'); G.Titresim('basari');
    modal(`<div class="buyuk">🎉</div><h2>Tebrikler!</h2><p>${m} kazandın.</p><button class="btn tam" data-a="modalKapat">Harika</button>`);
  }

  // ================== Modaller ==================
  function hosgeldin(sayfa) {
    sayfa = sayfa || 0;
    const metin = [
      `Hoş geldin patron! Ben <b>Nuri Şef</b>, depo şefin. ${esc(ilAd(S.merkezIl))} şubemiz açıldı; bir panelvanımız, bir motokuryemiz ve iki kuryemiz var.`,
      `Müşteriler şubeye gönderi bırakıyor, kuryelerimiz şehir içinde dağıtıyor. <b>Bekleyen paketler kapasiteden fazla olursa</b> yeni siparişler kaçar ve itibarımız düşer.`,
      `Şehirler arası paketleri şimdilik <b>taşeron</b> taşıyor; bize fiyatın sadece %30'u kalıyor. Yeni şehirlerde şube açıp onları <b>hatlarla</b> bağlarsak kazancın tamamı bizim!`,
      `Üstteki düğmelerle zamanı <b>2x ve 5x</b> hızlandırabilirsin. Uygulama kapalıyken de ekip çalışır, döndüğünde kazancın kasada olur. Hadi başlayalım!`
    ];
    modal(`<div class="buyuk">👷</div><p style="text-align:left;font-size:15px">${metin[sayfa]}</p><div class="kucuk" style="margin:6px 0 12px">${sayfa + 1} / ${metin.length}</div><button class="btn tam" data-a="hosgeldin" data-x="${sayfa + 1}">${sayfa + 1 < metin.length ? 'Devam' : 'Başlayalım'}</button>`);
  }
  function seviyeModal(sv) {
    const acar = G.SEVIYE_ACAR[sv];
    modal(`<div class="buyuk">⭐</div><h2>Seviye ${sv}!</h2><p>+5 💎 · Şube sınırı artık ${G.maxSube(S)}.</p>${acar ? `<div class="kart" style="text-align:left"><b>Yeni açılanlar</b><div class="kucuk">${esc(acar)}</div></div>` : ''}<button class="btn tam" data-a="modalKapat">Süper</button>`);
  }
  // Çevrimdışı dönemin dökümü: son tam günün oranlarıyla ölçeklenir (büyük olaylar çevrimdışı tetiklenmez)
  function cevrimdisiRapor(kazanc) {
    const k = S.gecmis[S.gecmis.length - 1]; if (!k || !(k.net > 0)) return null;
    const r = kazanc / k.net;
    return { teslim: Math.round(k.teslim * r), zaman: k.teslim ? 1 - k.gec / k.teslim : 1, gelir: Math.round(k.gelir * r), gider: Math.round(k.gelir * r - kazanc) };
  }
  function cevrimdisiKontrol() {
    if (!S || !S.sonAktif || UI.modalAcik) return;
    const simdi = Date.now(); const z = G.saatKontrol(S, simdi);
    const gecen = (simdi - S.sonAktif) / 1000;
    S.sonAktif = simdi;
    // Cihaz saati geri alınmışsa: çevrimdışı kazanç verilmez, 2 kat gelir süresi kaymaz.
    if (!z.guvenilir || gecen < 0) {
      if (!S.zaman.kilit) { S.zaman.kilit = true; S.zaman.geriSayi = (S.zaman.geriSayi || 0) + 1; if (S.boost.bitis > simdi) S.boost.bitis = Math.max(simdi, S.boost.bitis - z.geri); }
      if (gecen < -600) toast('Cihaz saati geri alınmış görünüyor. Çevrimdışı kazanç ve günlük ödüller saat düzelene kadar bekletilir.', 'uyari');
      return;
    }
    if (gecen < 180 || !(S.netSaatlik > 0)) return;
    UI.cevrimdisiOlay = Object.keys(S.sube).filter(il => S.sube[il].kurulum && S.sube[il].kurulum <= simdi).map(il => `${ilAd(il)} şubesinin ruhsatı çıktı, şube açıldı.`);
    const gelenArac = S.arac.filter(a => a.teslim && a.teslim <= simdi).length; if (gelenArac) UI.cevrimdisiOlay.push(`${gelenArac} yeni araç teslim edildi.`);
    G.zamanlayiciKontrol(S);
    const tavan = (G.patronAktif(S) ? 12 : 8) * 3600;
    const sn = Math.min(gecen, tavan);
    const kazanc = Math.round(S.netSaatlik * sn / 240 / 100) * 100;
    if (kazanc < 1000) return;
    UI.cevrimdisi = kazanc;
    const r = cevrimdisiRapor(kazanc);
    modal(`<div class="buyuk">💰</div><h2>Sen yokken</h2><p>${sure(sn * 1000)} boyunca ekibin çalıştı.${gecen > tavan ? `<br><span class="kucuk">Çevrimdışı kazanç en fazla ${tavan / 3600} saat birikir.</span>` : ''}</p>
      ${r ? `<div class="kart liste" style="text-align:left"><div class="sat"><span>Teslim edilen paket</span><b>${N(r.teslim)}</b></div><div class="sat"><span>Zamanında teslim</span><b>${yuzde(r.zaman)}</b></div><div class="sat"><span>Gelir</span><b class="ok">${P(r.gelir)}</b></div><div class="sat"><span>Gider</span><b class="bad">-${P(r.gider)}</b></div><div class="sat"><span>Net kazanç</span><b class="ok">${P(kazanc)}</b></div></div>` : `<p>Net kazanç: <b class="ok">${P(kazanc)}</b></p>`}
      ${UI.cevrimdisiOlay && UI.cevrimdisiOlay.length ? `<div class="kart" style="text-align:left"><b>Önemli gelişmeler</b>${UI.cevrimdisiOlay.map(m => `<div class="kucuk" style="margin-top:4px">• ${esc(m)}</div>`).join('')}</div>` : ''}
      ${(S.spot || []).length || S.teklif.length ? `<p class="kucuk">${S.teklif.length ? `${S.teklif.length} kurumsal teklif` : ''}${S.teklif.length && (S.spot || []).length ? ' ve ' : ''}${(S.spot || []).length ? `${S.spot.length} spot yük teklifi` : ''} seni bekliyor.</p>` : ''}
      <div class="btnler"><button class="btn ikincil" data-a="cevrimdisiAl" data-x="1">Topla</button><button class="btn reklam" data-a="reklamOdul" data-x="cevrim">📺 2 katını al</button></div>`);
  }
  function olaySheet() {
    const o = S.bekleyenOlay; if (!o) { sheetKapat(); return { baslik: '', html: '' }; }
    return {
      baslik: '⚠ ' + esc(o.baslik),
      html: `<div class="nuri" style="border-color:var(--line)"><div class="yuz">👷</div><div><p>${esc(o.metin)}</p></div></div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px">${o.secenek.map((sc, i) => `<button class="btn ${i ? 'ikincil' : ''} ${sc.maliyet && S.para < sc.maliyet ? 'kapali' : ''}" data-a="olaySec" data-x="${i}">${esc(sc.ad)}${sc.maliyet ? ' · ' + P(sc.maliyet) : ''}</button>`).join('')}</div>`
    };
  }
  function gunRaporSheet() {
    const k = S.gecmis[S.gecmis.length - 1]; if (!k) return { baslik: 'Rapor', html: '<p>Henüz rapor yok.</p>' };
    return { baslik: `${k.gun}. gün raporu`, html: `<div class="kart liste"><div class="sat"><span>Gelir</span><b class="ok">${P(k.gelir)}</b></div><div class="sat"><span>Gider</span><b class="bad">${P(k.gider)}</b></div><div class="sat"><span>İşletme kârı</span><b>${P(k.net)}</b></div><div class="sat"><span>Teslim</span><b>${N(k.teslim)}</b></div><div class="sat"><span>Gecikme</span><b>${k.teslim ? yuzde(k.gec / k.teslim) : '-'}</b></div><div class="sat"><span>Kaçan</span><b>${N(k.kacan || 0)}</b></div><div class="sat"><span>İtibar</span><b>${k.itibar}</b></div></div>` };
  }
  function grafikAyarKart() {
    if (!window.H3D) return '';
    const v = H3D.tercih(); const var3 = H3D.destek(); const b = var3 && UI.h3dKuruldu ? H3D.kaliteBilgi() : null;
    const sec = [['oto', '3D · Otomatik'], ['yuksek', '3D · Yüksek'], ['orta', '3D · Orta'], ['dusuk', '3D · Düşük'], ['2d', '2D harita']];
    return `<div class="kart"><b>Harita görünümü</b><div class="kucuk">${var3 ? 'Otomatik, telefonun gücüne göre ayrıntıyı ayarlar; takılma olursa kaliteyi kendiliğinden düşürür.' : `${esc(H3D.neden() || 'Bu cihaz 3D grafiği desteklemiyor.')} 2D harita kullanılıyor.`}</div>
      <div class="cipler" style="margin-top:8px">${sec.map(([k, a]) => `<button class="cip ${v === k ? 'on' : ''} ${!var3 && k !== '2d' ? 'kapali' : ''}" data-a="grafik" data-x="${k}">${a}</button>`).join('')}</div>
      ${b && v !== '2d' ? `<div class="kucuk" style="margin-top:6px">Şu an: ${H3D.KALITE[b.etkin].ad} kalite · ${b.fps} kare/sn</div>` : ''}</div>`;
  }
  function ayarSheet() {
    const tog = (k, a) => `<div class="anahtar"><b>${a}</b><button class="tog ${S.ayar[k] ? 'on' : ''}" data-a="ayar" data-x="${k}"></button></div>`;
    return {
      baslik: 'Ayarlar',
      html: `<div class="kart">
          <div class="anahtar"><div><b>Şirket adı</b></div><input data-i="sirketAd" maxlength="24" value="${esc(S.sirket)}" style="max-width:170px"></div>
          ${tog('ses', 'Ses efektleri')}${tog('titresim', 'Titreşim')}${tog('bildirim', 'Bildirimler (kasa doldu, çark hazır)')}
        </div>
        ${grafikAyarKart()}
        <div class="kart">
          <div class="anahtar" data-a="geriYukle"><b>Satın alımları geri yükle</b><span>›</span></div>
          <div class="anahtar" data-a="abonelikYonet"><b>Aboneliği yönet</b><span>›</span></div>
          <div class="anahtar" data-a="kodKullan"><b>Hediye kodu kullan</b><span>›</span></div>
          <div class="anahtar" data-a="gizlilikFormu"><b>Reklam gizlilik seçenekleri</b><span>›</span></div>
        </div>
        <div class="kart">
          <div class="anahtar" data-a="link" data-x="gizlilik"><b>Gizlilik Politikası</b><span>›</span></div>
          <div class="anahtar" data-a="link" data-x="kosullar"><b>Kullanım Koşulları</b><span>›</span></div>
          <div class="anahtar" data-a="link" data-x="destek"><b>Destek ve iletişim</b><span>›</span></div>
          <div class="anahtar" data-a="link" data-x="lisans"><b>Lisanslar</b><span>›</span></div>
        </div>
        <div class="kart"><div class="anahtar" data-a="sifirla"><b class="bad">Oyunu sıfırla</b><span>›</span></div></div>
        <p class="kucuk" style="text-align:center">Kargo Hattı ${SURUM} · ${esc(S.sirket)} · ${S.gun}. gün</p>`
    };
  }

  // ================== Nuri Şef ipuçları ==================
  const IPUCLARI = [
    { id: 'hiz', k: s => s.gun <= 1 && s.saat >= 9, m: () => 'Sağ üstteki <b>2x / 5x</b> ile zamanı hızlandırabilirsin. ⏸ ile durdurursun.' },
    { id: 'kapasite', k: s => Object.keys(s.sube).some(il => G.kabulOrani(s, il) < 0.9) && s.para >= 620000, m: s => { const il = Object.keys(s.sube).find(x => G.kabulOrani(s, x) < 0.9); return `${esc(ilAd(il))} şubesinde paketler birikiyor ve siparişler kaçıyor. Bir panelvan alalım!`; }, b: s => ['Araç al', 'aracAlAc', 's:' + Object.keys(s.sube).find(x => G.kabulOrani(s, x) < 0.9)] },
    { id: 'sofsuz', k: s => s.arac.some(a => !a.sofor), m: () => 'Şoförü olmayan araçlarımız var; şoförsüz araç çalışmaz.', b: () => ['İşe al', 'topluIseAl'] },
    { id: 'ikinci', k: s => G.subeSayisi(s) === 1 && s.para > 1100000 && s.gun >= 2, m: () => 'Kasa iyi doldu! Yeni bir şehirde şube açma zamanı. Yakın ve kalabalık şehirler iyi seçimdir.', b: () => ['Şube aç', 'yeniSube'] },
    { id: 'hat', k: s => s.seviye >= 2 && s.hat.length === 0 && G.subeSayisi(s) >= 2, m: () => 'Hatlar açıldı! İki şubeni bir hatla bağla ve bir kamyonet koy; aradaki paketlerin tüm kazancı bizim olsun.', b: () => ['Hat kur', 'hatKurAc'] },
    { id: 'hatsube', k: s => s.seviye >= 2 && G.subeSayisi(s) === 1, m: () => 'Hat kurmak için önce ikinci bir şube açmalıyız.', b: () => ['Şube aç', 'yeniSube'] },
    { id: 'hatbos', k: s => s.hat.some(h => !G.hattakiAraclar(s, h.id).length), m: () => 'Araçsız bir hattımız var; paketler orada taşınmıyor.', b: s => ['Araç koy', 'hatAc', String(s.hat.find(h => !G.hattakiAraclar(s, h.id).length).id)] },
    { id: 'hatkuyruk', k: s => s.hat.some(h => { const q = G.hatBekleyen(h); return Math.max(q.ab, q.ba) > Math.max(100, G.hatBilgi(s, h).gunlukKap * 0.6); }), m: () => 'Bir hatta paketler sırada bekliyor. O hatta taşıma kapasitesini artır.', b: s => ['Hatta git', 'hatAc', String(s.hat.find(h => { const q = G.hatBekleyen(h); return Math.max(q.ab, q.ba) > Math.max(100, G.hatBilgi(s, h).gunlukKap * 0.6); }).id)] },
    { id: 'bakim', k: s => s.arac.some(a => a.durum < 40 || a.ariza > 0), m: () => 'Bazı araçlar yıprandı; yıpranan araç yavaşlar ve arıza yapar.', b: () => ['Toplu bakım', 'topluBakim'] },
    { id: 'olay', k: s => !!s.bekleyenOlay, m: s => `Kararını bekleyen bir durum var: <b>${esc(s.bekleyenOlay.baslik)}</b>`, b: () => ['Bak', 'olayAc'] },
    { id: 'teklif', k: s => s.teklif.length > 0, m: () => 'Kurumsal bir firmadan teklif geldi!', b: () => ['Teklife bak', 'git', 'ag:anlasma'] },
    { id: 'mutsuz', k: s => s.per.some(p => p.mem < 30), m: () => 'Bazı çalışanlarımız çok mutsuz, istifa edebilirler. Zam yapmayı düşün.', b: () => ['Personel', 'git', 'filo:per'] },
    { id: 'eksi', k: s => s.para < 0, m: () => 'Kasa eksiye düştü! Gereksiz araçları satabilir ya da kredi çekebilirsin.', b: () => ['Finans', 'git', 'finans'] },
    { id: 'operasyon', k: s => s.hat.length >= 1 && s.gun >= 3, m: () => 'Haritanın üstündeki <b>📡 Operasyon</b> düğmesiyle hangi kamyonun nerede olduğunu, yükünü ve bekleyen işleri canlı takip edebilirsin.', b: () => ['Operasyona bak', 'haritaMod', 'op'] },
    { id: 'kasko', k: s => !s.arac.some(a => a.kasko) && s.yolLog.some(o => o.id === 'kaza' && s.gun - o.g <= 1), m: () => 'Araçlarımızdan biri kaza yaptı. <b>Kasko</b> yaptırırsak kaza ve arıza masraflarının büyük kısmını sigorta öder. Pahalı araçlardan başlayabiliriz.', b: () => ['Sigorta', 'sigortaAc', ''] },
    { id: 'merkez', k: s => s.seviye >= 5 && !Object.values(s.sube).some(b => b.merkez), m: () => 'Aktarma merkezi kurabiliyoruz: o şubeye bağlı hatların kapasitesi %35 artar, bölgedeki talep %10 yükselir.' },
    { id: 'taseron', k: s => s.seviye >= 3 && s.hat.length > 0 && G.taseronPayi(s) > 0.75, m: () => 'Şehirler arası gönderilerin çoğu hâlâ taşeronda. Ağını genişlettikçe kâr artar.', b: () => ['Şube aç', 'yeniSube'] },
    { id: 'gorev', k: s => gorevRozet() > 0 && s.gun >= 2, m: () => 'Toplanmayı bekleyen ödüllerin var! 🎯', b: () => ['Ödüller', 'gorevler'] }
  ];
  function ipucuSec() {
    if (!S || S.tut.adim < 1) return null;
    for (const ip of IPUCLARI) {
      const son = S.tut.ipucu[ip.id];
      const bekle = (ip.id === 'olay' || ip.id === 'gorev' || ip.id === 'sofsuz' || ip.id === 'eksi') ? 12 : 48;
      if (son != null && S.mutlak - son < bekle) continue;
      try { if (ip.k(S)) return { id: ip.id, metin: ip.m(S), b: ip.b ? ip.b(S) : null }; } catch (e) { /* yoksay */ }
    }
    return null;
  }

  // ================== Olay işleyiciler ==================
  function yerCoz(v) { if (!v) return null; const [t, x] = v.split(':'); return t === 'g' ? { t: 'g' } : t === 's' ? { t: 's', il: x } : { t: 'h', id: +x }; }
  async function tikla(e) {
    const el = e.target.closest('[data-a]'); if (!el) return;
    if (el.tagName === 'A') e.preventDefault();
    if (el.classList.contains('kapali')) return;
    if (el.closest('#modal') && performance.now() - (UI.modalAcilis || 0) < 350) return; // hayalet tıklama
    UI.dokunma = performance.now();
    const a = el.dataset.a, x = el.dataset.x;
    G.Titresim('hafif');
    await eylem(a, x, el);
  }
  async function eylem(a, x) {
    switch (a) {
      // Başlangıç
      case 'basIl': UI.basIl = x; UI.basAd = ($('#sirketAd') || {}).value || UI.basAd; baslangicEkrani(); break;
      case 'oyunBaslat': {
        const ad = (($('#sirketAd') || {}).value || 'Kargo Hattı').trim().slice(0, 24) || 'Kargo Hattı';
        S = G.yeniOyun(UI.basIl, ad); G.S = S; S.ayar.hiz = 1; S.sonAktif = Date.now(); kaydet(); anaKur(); break;
      }
      case 'hosgeldin': if (+x >= 4) { modalKapat(); S.tut.adim = 1; kaydet(); servisleriBaslat(); } else hosgeldin(+x); break;
      // Genel
      case 'git': { const [s1, s2] = String(x).split(':'); sheetKapat(); git(s1, s2); break; }
      case 'hiz': S.ayar.hiz = +x; if (S.tut.adim === 1 && +x > 1) S.tut.adim = 2; ustGuncelle(); break;
      case 'sheetKapat': sheetKapat(); break;
      case 'modalKapat': modalKapat(); break;
      case 'onay': modalKapat(); if (onayCoz) { onayCoz(x === '1'); onayCoz = null; } break;
      case 'link': {
        const u = { gizlilik: SITE + '/gizlilik.html', kosullar: SITE + '/kosullar.html', destek: SITE + '/destek.html', lisans: SITE + '/lisanslar.html' }[x];
        if (x === 'destek' && !u) G.ac(DESTEK); else G.ac(u); break;
      }
      case 'ipucuKapat': S.tut.ipucu[x] = S.mutlak; haritaAltGuncelle(); break;
      case 'seviyeBilgi': toast(`Seviye ${S.seviye} · ${N(S.xp)} / ${N(G.xpGerek(S.seviye))} XP. Her teslim edilen paket 1 XP.`); break;
      // Harita
      case 'zoom': if (harita3d() && UI.h3dKuruldu) { if (x === 'merkez') H3D.merkezle(S.merkezIl, 620); else H3D.zoom(+x); break; } if (x === 'merkez') { const il = G.IL[S.merkezIl]; UI.vb.w = 520; UI.vb.x = il.cx - 260; UI.vb.y = il.cy - UI.vb.h / 2; } else { const cx = UI.vb.x + UI.vb.w / 2, cy = UI.vb.y + UI.vb.h / 2; UI.vb.w *= +x; UI.vb.h *= +x; UI.vb.x = cx - UI.vb.w / 2; UI.vb.y = cy - UI.vb.h / 2; } vbUygula(); break;
      case 'ilAc': ilAc(x); break;
      case 'haritaMod': UI.haritaMod = x; git('harita'); break;
      case 'opDaha': UI.opLimit = 999; ekranYenile(true); break;
      case 'garajGit': UI.filtre = 'garaj'; sheetKapat(); git('filo', 'arac'); break;
      case 'krediAc': UI.kr = null; sheetAc(krediSheet); break;
      case 'krOran': UI.kr.tutar = Math.round(G.krediLimit(S) * +x / 1000) * 1000; sheetYenile(); break;
      case 'krVade': UI.kr.vade = +x; sheetYenile(); break;
      case 'krediOnay': { if (!UI.kr || !UI.kr.tutar) { hata('Bir tutar seç.'); break; } if (!hata(G.krediCek(S, UI.kr.tutar, UI.kr.vade))) { G.Ses('para'); toast(`${P(UI.kr.tutar)} kredi kasaya yattı.`, 'basari'); sheetKapat(); kaydet(); } break; }
      case 'krediKismi': { const k = S.kredi.find(z => z.id === +x); if (k && !hata(G.krediKapat(S, +x, Math.round(k.kalan * 0.25)))) { toast('Ödeme yapıldı.', 'basari'); ekranYenile(true); } break; }
      case 'subeAc': { if (hata(G.subeAc(S, x))) break; G.Ses('para'); G.Titresim('basari'); toast(`${ilAd(x)} için ruhsat başvurusu yapıldı. ${sure(G.kalanSure(S, 'sube', x))} sonra şube açılır; bu sürede araç alabilirsin.`, 'basari'); UI.haritaImza = ''; sheetAc(() => ilSheet(x), { canli: true }); kaydet(); break; }
      case 'subeYukselt': if (!hata(G.subeYukselt(S, x))) { G.Ses('para'); toast('Şube yükseltildi: daha fazla park yeri ve talep.', 'basari'); UI.haritaImza = ''; sheetYenile(); kaydet(); } break;
      case 'merkezKur': if (!hata(G.merkezKur(S, x))) { G.Ses('seviye'); toast('Aktarma merkezi kuruldu!', 'basari'); UI.haritaImza = ''; sheetYenile(); kaydet(); } break;
      case 'reklamVer': if (!hata(G.reklamVer(S, x))) { toast('Reklam kampanyası 7 gün sürecek.', 'basari'); sheetYenile(); } break;
      case 'yeniSube': sheetAc(yeniSubeSheet); break;
      // Filo
      case 'filoSek': UI.filo = x; UI.limit = 50; ekranYenile(true); break;
      case 'filtre': UI.filtre = x; UI.limit = 50; ekranYenile(true); break;
      case 'dahaFazla': UI.limit += 50; ekranYenile(true); break;
      case 'aracAc': sheetAc(() => aracSheet(+x), { canli: true }); break;
      case 'aracAlAc': { UI.alim = UI.alim || { tip: 'panelvan', adet: 1, soforlu: true }; if (x && x.startsWith('h:')) { const t = G.ARAC_SIRA.slice().reverse().find(k => G.ARAC[k].hat && G.ARAC[k].seviye <= S.seviye && !G.ARAC[k].merkez); UI.alim.tip = t || 'kamyonet'; } else if (x && !G.ARAC[UI.alim.tip].yerel) UI.alim.tip = 'panelvan'; sheetAc(() => aracAlSheet(x || null)); UI.sheet.fn = () => aracAlSheet(); break; }
      case 'alimTip': UI.alim.tip = x; sheetYenile(); break;
      case 'alimAdet': UI.alim.adet = +x; sheetYenile(); break;
      case 'alimSofor': UI.alim.soforlu = !UI.alim.soforlu; sheetYenile(); break;
      case 'aracAl': { const r = G.aracAl(S, UI.alim.tip, yerCoz(UI.alim.yer), UI.alim.adet, UI.alim.soforlu); if (typeof r === 'string') { hata(r); break; } G.Ses('para'); G.Titresim('basari'); toast(`${r.adet} × ${G.ARAC[UI.alim.tip].ad} sipariş edildi. Teslimat ${G.TESLIM_DK[UI.alim.tip]} dk sürer.`, 'basari'); UI.haritaImza = ''; sheetKapat(); kaydet(); break; }
      case 'bakim': if (!hata(G.bakimYap(S, +x))) { toast('Bakım yapıldı.', 'basari'); sheetYenile(); } break;
      case 'topluBakim': { const r = G.topluBakim(S, 60); if (r.n) toast(`${r.n} araca bakım yapıldı · ${P(r.toplam)}`, 'basari'); else hata('Bakım için kasada para yok.'); ekranYenile(true); if (UI.sheet) sheetYenile(); break; }
      case 'kaplamaAta': { const [id, k] = x.split(':'); const ar = S.arac.find(z => z.id === +id); if (ar) ar.kaplama = k; sheetYenile(); break; }
      case 'yenile': if (await onay('Bu araç satılıp yerine aynı tipte sıfır araç alınacak. Onaylıyor musun?', 'Değiştir')) { if (!hata(G.yenile(S, +x))) { toast('Araç yenilendi.', 'basari'); sheetYenile(); } } break;
      case 'aracSat': { const ar = S.arac.find(z => z.id === +x); if (ar && ar.yer.t === 'a') { hata('Bu araç kiralamada. Önce anlaşmayı bitir.'); break; } if (ar && await onay(`${ar.plaka} ${P(G.aracDeger(ar))} karşılığında satılsın mı?`, 'Sat', true)) { G.aracSat(S, +x); toast('Araç satıldı.'); sheetKapat(); UI.haritaImza = ''; } break; }
      case 'topluIseAl': { const n = G.topluIseAl(S); toast(n ? `${n} kişi işe alındı ve araçlara atandı.` : 'Boştaki çalışanlar araçlara atandı.', 'basari'); if (UI.sheet) sheetYenile(); ekranYenile(true); break; }
      case 'ustalar': G.ustalariYerlestir(S); toast('En hızlı kuryeler en yoğun şubelere yerleştirildi.', 'basari'); ekranYenile(true); break;
      case 'zamHerkes': if (await onay(`Herkesin maaşına %5 zam yapılsın mı? Günlük maaş gideri ${P(S.per.reduce((t, p) => t + p.maas, 0) * 0.05)} artar.`, 'Zam yap')) { G.zamYap(S, null, 0.05); toast('Herkese %5 zam yapıldı.', 'basari'); ekranYenile(true); } break;
      case 'zam': G.zamYap(S, +x, 0.1); toast('%10 zam yapıldı.', 'basari'); sheetYenile(); break;
      case 'kov': { const p = S.per.find(z => z.id === +x); if (p && await onay(`${p.ad} işten çıkarılsın mı? ${P(p.maas * 7)} tazminat ödenecek.`, 'Çıkar', true)) { G.kov(S, +x); sheetKapat(); } break; }
      case 'perAc': sheetAc(() => perSheet(+x), { canli: true }); break;
      case 'adaylar': sheetAc(adaySheet); break;
      case 'iseAl': { const p = G.iseAl(S, +x); if (typeof p === 'string') hata(p); else toast(`${p.ad} işe alındı${p.arac ? ' ve bir araca atandı' : ''}.`, 'basari'); sheetYenile(); break; }
      case 'ilanAl': sheetAc(() => ilanAlSheet(+x)); break;
      case 'ilanAlOnay': { const r = G.ikinciElAl(S, +x, yerCoz(UI.ilanYer)); if (typeof r === 'string') { hata(r); break; } G.Ses('para'); toast(r.kusur && !r.biliniyor ? `Araç alındı ama gizli kusuru çıktı: ${G.KUSUR[r.kusur]}. Ekspertiz yaptırsaydın görürdün. 😬` : 'İkinci el araç filoya katıldı.', r.kusur && !r.biliniyor ? 'uyari' : 'basari'); sheetKapat(); break; }
      // Ağ
      case 'agSek': UI.ag = x; ekranYenile(true); break;
      case 'hatKurAc': sheetAc(() => hatKurSheet(x || null)); UI.sheet.fn = () => hatKurSheet(); break;
      case 'hatKur': { const h = G.hatKur(S, UI.hatA, x); if (typeof h === 'string') { hata(h); break; } G.Ses('para'); toast('Hat kuruldu! Şimdi hatta bir kamyonet koy.', 'basari'); UI.haritaImza = ''; sheetAc(() => hatSheet(h.id), { canli: true }); kaydet(); break; }
      case 'hatAc': sheetAc(() => hatSheet(+x), { canli: true }); break;
      case 'hatKapat': if (await onay('Hat kapatılsın mı? Hattaki araçlar garaja çekilir (oradan başka bir hatta taşıyabilirsin), sıradaki paketler taşerona devredilir.', 'Kapat', true)) { G.hatKapat(S, +x); sheetKapat(); UI.haritaImza = ''; } break;
      case 'ihaleAdim': { const [i, a] = x.split('|'); UI.ihaleAdim = UI.ihaleAdim || {}; UI.ihaleAdim[+i] = +a; ekranYenile(true); break; }
      case 'ihaleTeklif': { const [i, f] = x.split('|'); if (!hata(G.ihaleTeklif(S, +i, +f))) { toast('Teklif verildi. Sonuç son başvuru günü açıklanır.', 'basari'); ekranYenile(true); } break; }
      case 'tahsisKabul': if (!hata(G.tahsisKabul(S, +x))) { toast('Kiralama başladı! Araçlar firmaya teslim edildi. 🚚', 'basari'); ekranYenile(true); } break;
      case 'tahsisRed': G.tahsisReddet(S, +x); ekranYenile(true); break;
      case 'tahsisIptal': if (await onay('Anlaşmayı erken bitirirsen cayma bedeli ödersin ve itibarın düşer. Emin misin?', 'Bitir', true)) { if (!hata(G.tahsisIptal(S, +x))) ekranYenile(true); } break;
      case 'teklifKabul': if (!hata(G.teklifKabul(S, +x))) { toast('Anlaşma imzalandı! 🤝', 'basari'); ekranYenile(true); } break;
      case 'teklifRed': G.teklifReddet(S, +x); ekranYenile(true); break;
      // Finans
      case 'krediCek': if (await onay(`${P(+x)} kredi çekilsin mi? 30 gün boyunca günlük ${P(Math.ceil(+x / 30))} taksit ve faiz ödenir.`, 'Kredi çek')) { if (!hata(G.krediCek(S, +x, 30))) { toast('Kredi kasaya yattı.', 'basari'); ekranYenile(true); } } break;
      case 'krediKapat': if (!hata(G.krediKapat(S, +x))) { toast('Kredi ödendi.', 'basari'); ekranYenile(true); } break;
      case 'grafik': { const once3 = harita3d(); if (x === '2d') H3D.tercihYaz('2d'); else H3D.kaliteAyarla(x); if (once3 !== harita3d() && UI.sekme === 'harita' && !haritaDisi()) git('harita'); sheetYenile(); break; }
      case 'ayar': {
        if (x === 'otoBakim' && S.seviye < 3) break;
        S.ayar[x] = !S.ayar[x];
        if (x === 'bildirim' && S.ayar.bildirim) { const ok = await G.Bildirim.izinIste(); if (!ok && G.NATIVE) { S.ayar.bildirim = false; hata('Bildirim izni verilmedi. iPhone Ayarlar › Kargo Hattı › Bildirimler bölümünden açabilirsin.'); } }
        if (UI.sheet) sheetYenile(); ekranYenile(true); break;
      }
      case 'fiyat': if (S.seviye >= 3) { S.ayar.fiyat = x; ekranYenile(true); } break;
      // Market
      case 'satinAl': {
        el_kilitle(true);
        const r = await G.Satin.al(x); el_kilitle(false);
        if (r.hata) hata(r.hata);
        ekranYenile(true); kaydet(); break;
      }
      case 'geriYukle': { const m = await G.Satin.geriYukle(); if (!hata(m)) toast('Satın alımların kontrol edildi ve geri yüklendi.', 'basari'); ekranYenile(true); break; }
      case 'abonelikYonet': G.Satin.abonelikYonet(); break;
      case 'kodKullan': G.Satin.kodKullan(); break;
      case 'gizlilikFormu': hata(await G.Reklam.gizlilikFormu()); break;
      case 'patronGem': if (G.patronAktif(S) && gunlukHak(S.odul.patronTarih)) { S.odul.patronTarih = bugunTarih(); G.gemEkle(S, G.PATRON_GUNLUK_GEM); G.Ses('para'); toast(`${G.PATRON_GUNLUK_GEM} 💎 eklendi.`, 'basari'); kaydet(); ekranYenile(true); } break;
      case 'gemHarca': gemHarca(x); break;
      case 'finDonem': UI.finDonem = +x; ekranYenile(true); break;
      case 'kpTip': UI.kpTip = x; ekranYenile(true); break;
      case 'kaplama': {
        const kp = G.KAPLAMA[x];
        if (g3dVar() && UI.kpOnizle !== x && !S.kaplama.sahip[x]) { UI.kpOnizle = x; ekranYenile(true); break; } // önce 3D önizle, ikinci dokunuşta satın al
        UI.kpOnizle = x;
        if (S.kaplama.sahip[x]) { S.kaplama.secili = x; if (await onay(`${kp.ad} yeni araçlarda kullanılacak. Mevcut tüm araçlarına da uygulansın mı?`, 'Hepsine uygula')) S.arac.forEach(ar => { ar.kaplama = x; }); ekranYenile(true); }
        else if (kp.fiyat > 0) { if (S.gem < kp.fiyat) { hata('Yeterli elmas yok.'); break; } if (await onay(`${kp.ad} kaplaması ${kp.fiyat} 💎 karşılığında alınsın mı?`, 'Al')) { if (!G.gemHarca(S, kp.fiyat)) { hata('Yeterli elmas yok.'); break; } S.kaplama.sahip[x] = true; S.kaplama.secili = x; G.Ses('para'); ekranYenile(true); } }
        else toast(kp.ozel || 'Bu kaplama satılık değil.');
        break;
      }
      case 'kozmetik': {
        const [tur, k] = x.split(':'); const tablo = tur === 'logo' ? G.LOGO : tur === 'bina' ? G.BINA : G.TEMA; const d = tur === 'logo' ? S.logo : tur === 'bina' ? S.bina : S.tema; const it = tablo[k];
        if (!it) break;
        if (d.sahip[k] || (it.patron && G.patronAktif(S))) { d.secili = k; uygulaGorunum(); kaydet(); ekranYenile(true); break; }
        if (it.fiyat > 0) {
          if (S.gem < it.fiyat) { hata('Yeterli elmas yok.'); break; }
          if (await onay(`${it.ad} ${tur === 'logo' ? 'logosu' : tur === 'bina' ? 'şube binası stili' : 'harita teması'} ${it.fiyat} 💎 karşılığında alınsın mı?`, 'Al')) {
            if (!G.gemHarca(S, it.fiyat)) { hata('Yeterli elmas yok.'); break; }
            d.sahip[k] = true; d.secili = k; G.Ses('para'); uygulaGorunum(); kaydet(); ekranYenile(true);
          }
        } else toast(it.ozel || 'Bu öğe satılık değil.');
        break;
      }
      case 'patronRapor': if (G.patronAktif(S)) sheetAc(patronRaporSheet, { canli: true }); else git('market'); break;
      case 'hizlandir': {
        const [tur, id] = x.split(':'); const kid = tur === 'arac' ? +id : id; const kal = G.kalanSure(S, tur, kid); if (!kal) break;
        const h = hizHak(); if (h.gem >= G.HIZLANDIR.gunlukGem) { hata('Bugünkü elmasla hızlandırma hakkın doldu.'); break; }
        const g = hizGem(kal);
        if (g > 5 && !(await onay(`${g} 💎 harcanıp hemen tamamlansın mı?`, 'Tamamla'))) break;
        if (!G.gemHarca(S, g)) { hata('Yeterli elmas yok.'); break; }
        h.gem++; G.sureKisalt(S, tur, kid); G.Ses('para'); kaydet(); UI.haritaImza = ''; sheetYenile(); ekranYenile(true); break;
      }
      case 'rotaSec': { const [hid, k] = x.split(':'); const h = S.hat.find(z => z.id === +hid); if (h && G.ROTA[k]) { h.rota = k; kaydet(); sheetYenile(); } break; }
      case 'rotaToplu': if (G.ROTA[x]) { S.hat.forEach(h => { h.rota = x; }); toast(`Tüm hatlar ${G.ROTA[x].ad} rotaya alındı.`, 'basari'); kaydet(); sheetYenile(); } break;
      case 'kaskoArac': { const a = S.arac.find(z => z.id === +x); if (a) { a.kasko = !a.kasko; kaydet(); sheetYenile(); } break; }
      case 'kaskoToplu': { S.arac.forEach(a => { a.kasko = x === '1'; }); toast(x === '1' ? 'Bütün araçlar kaskolandı.' : 'Bütün araçların kaskosu kaldırıldı.', 'basari'); kaydet(); sheetYenile(); break; }
      case 'kaskoPaket': if (G.KASKO[x]) { S.ayar.kaskoPaket = x; kaydet(); sheetYenile(); } break;
      case 'yukSigorta': if (G.YUK_SIGORTA[x]) { S.ayar.yukSigorta = x; kaydet(); sheetYenile(); } break;
      case 'sigortaAc': sheetAc(sigortaSheet, { canli: true }); break;
      case 'donanimTak': { const [aid, k] = x.split(':'); if (!hata(G.donanimTak(S, +aid, k))) { G.Ses('para'); toast(`${G.DONANIM[k].ad} takıldı.`, 'basari'); kaydet(); sheetYenile(); } break; }
      case 'donanimToplu': { const r = G.topluDonanim(S, x); if (r.n) { G.Ses('para'); toast(`${r.n} araca ${G.DONANIM[x].ad} takıldı · ${P(r.top)}`, 'basari'); kaydet(); } else hata('Kasada yeterli para yok.'); sheetYenile(); break; }
      case 'ekspertiz': { const r = G.ekspertizYap(S, +x); if (typeof r === 'string') { hata(r); break; } toast(r.kusur ? `Ekspertiz: ${G.KUSUR[r.kusur]}. Satıcı indirim yaptı.` : 'Ekspertiz temiz: gizli kusur yok.', r.kusur ? 'uyari' : 'basari'); kaydet(); sheetYenile(); break; }
      case 'depoYukselt': if (!hata(G.depoYukselt(S, x))) { G.Ses('para'); toast('Depo büyütüldü.', 'basari'); kaydet(); sheetYenile(); } break;
      case 'ayirimKur': if (!hata(G.ayirimKur(S, x))) { G.Ses('para'); toast('Ayırım bandı kuruldu: depo kapasitesi %40 arttı.', 'basari'); kaydet(); sheetYenile(); } break;
      case 'spotKabul': if (!hata(G.spotKabul(S, +x))) { G.Ses('para'); toast('Spot yük kabul edildi; hat kuyruğuna eklendi.', 'basari'); kaydet(); ekranYenile(true); } break;
      case 'spotRed': G.spotRed(S, +x); ekranYenile(true); break;
      case 'prestijAc': sheetAc(prestijSheet, { canli: true }); break;
      case 'yatirimAc': sheetAc(yatirimSheet, { canli: true }); break;
      case 'yoneticiAc': sheetAc(yoneticiSheet, { canli: true }); break;
      case 'disAc': sheetAc(disSheet, { canli: true }); break;
      case 'holdingAc': sheetAc(holdingSheet, { canli: true }); break;
      case 'kapiAc': { const k = G.KAPI[x]; if (!(await onay(`${k.ad} için ${P(k.acilis)} ödenip gümrük ofisi açılsın mı?`, 'Aç'))) break; if (!hata(G.kapiAc(S, x))) { G.Ses('para'); kaydet(); toast('Gümrük ofisi açıldı. Şimdi tır gönder. 🌍', 'basari'); sheetYenile(); } break; }
      case 'kapiTirVer': { const a = S.arac.filter(z => z.tip === 'tir' && !z.teslim && (z.yer.t === 'g' || z.yer.t === 'h')).sort((p, q) => (p.yer.t === 'g' ? 0 : 1) - (q.yer.t === 'g' ? 0 : 1))[0]; if (!a) { hata('Uygun tır yok. Garajda ya da hatta bir tır olmalı.'); break; } if (!hata(G.kapiAracVer(S, x, a.id))) { kaydet(); toast(`${a.plaka} yurt dışı seferine çıktı.`, 'basari'); sheetYenile(); } break; }
      case 'kapiTirCek': { const a = G.kapiAraclari(S, x)[0]; if (a && !hata(G.kapiAracCek(S, a.id))) { kaydet(); toast(`${a.plaka} garaja döndü.`, 'basari'); sheetYenile(); } break; }
      case 'holdingKur': { if (!(await onay(`${P(G.HOLDING.kurulus)} ödenip ${esc(S.sirket)} Holding kurulsun mu?`, 'Kur'))) break; if (!hata(G.holdingKur(S))) { G.Ses('para'); G.Titresim('basari'); kaydet(); sheetYenile(); ekranYenile(true); } break; }
      case 'istirakAl': { const t2 = G.ISTIRAK[x]; if (!(await onay(`${t2.ad} ${P(t2.fiyat)} karşılığında holdinge katılsın mı?`, 'Satın al'))) break; if (!hata(G.istirakAl(S, x))) { G.Ses('para'); kaydet(); sheetYenile(); } break; }

      case 'rakipAl': { const r = (S.rakip || []).find(z => z.id === x); if (!r) break; const d = G.rakipDeger(S, r);
        if (!(await onay(`${r.ad} ${P(d)} karşılığında satın alınsın mı? Bu işlem geri alınamaz.`, 'Satın al'))) break;
        const sn = G.rakipSatinAl(S, x); if (sn.hata) { hata(sn.hata); break; }
        G.Ses('para'); G.Titresim('basari'); kaydet(); UI.haritaImza = ''; modal(`<div class="buyuk">🤝</div><h2>${esc(r.ad)} artık senin!</h2><p>${sn.alinan.length} şube ağına katıldı${sn.kapanan.length ? `, ${sn.kapanan.length} şube kapatıldı` : ''}. Rakip pazardan çekildi.</p><button class="btn tam" data-a="modalKapat">Harika</button>`); sheetYenile(); ekranYenile(true); break; }
      case 'yonAl': { const [rol, id] = x.split('|'); const k = ((S.yonAday || {})[rol] || []).find(z => z.id === +id); if (!k) break;
        if (!(await onay(`${k.ad} (${yildiz(k.yildiz)}) ${G.YONETICI[rol].ad.toLowerCase()} olarak işe alınsın mı? İşe alım bedeli ${P(G.yonIseAlimBedel(k))}, maaşı ${P(k.maas)}/gün.`, 'İşe al'))) break;
        if (!hata(G.yonIseAl(S, rol, +id))) { G.Ses('para'); kaydet(); toast(`${k.ad} göreve başladı. 👔`, 'basari'); sheetYenile(); ekranYenile(true); } break; }
      case 'yonKov': { const y = G.yonetici(S, x); if (!y) break;
        if (!(await onay(`${y.ad} işten çıkarılsın mı? ${P(G.yonTazminat(y))} tazminat ödenir.`, 'Çıkar', true))) break;
        if (!hata(G.yonKov(S, x))) { kaydet(); sheetYenile(); ekranYenile(true); } break; }
      case 'politika': { const [k, v] = x.split('|'); if (!hata(G.politikaAyarla(S, k, v))) { kaydet(); sheetYenile(); } break; }
      case 'profilKaydet': if (!hata(G.profilKaydet(S, +x, `Profil ${+x + 1} · ${new Date().toLocaleDateString('tr-TR')}`))) { kaydet(); toast('Profil kaydedildi.', 'basari'); sheetYenile(); } break;
      case 'profilUygula': if (!hata(G.profilUygula(S, +x))) { kaydet(); toast('Profil uygulandı.', 'basari'); sheetYenile(); } break;
      case 'yatirimYap': { const y = G.YATIRIM[x]; const n = G.yatirimSonraki(S, x); if (!y || !n) break;
        if (!(await onay(`${y.ad} ${n.kademe}. kademe için ${P(n.fiyat)} ödenecek. İnşaat ${n.saat} saat sürer.`, 'Başlat'))) break;
        if (!hata(G.yatirimBaslat(S, x))) { G.Ses('para'); kaydet(); toast('İnşaat başladı. 🏗️', 'basari'); sheetYenile(); ekranYenile(true); } break; }
      case 'kampanya': if (!hata(G.kampanyaBaslat(S))) { G.Ses('para'); kaydet(); toast('Reklam kampanyası başladı! 📺', 'basari'); sheetYenile(); ekranYenile(true); } break;
      case 'rakipAc': sheetAc(rakipSheet, { canli: true }); break;
      case 'reklamOdul': await reklamOdul(x); break;
      // Görevler
      case 'gorevler': sheetAc(gorevSheet, { canli: true }); break;
      case 'gorevSek': UI.gorevSekme = x; sheetYenile(); break;
      case 'gorevAl': { const g = G.gorevAl(S, +x); if (g) { G.Ses('para'); G.Titresim('basari'); toast(`Görev ödülü: ${g.gem} 💎 + ${P(g.para)}`, 'basari'); } sheetYenile(); break; }
      case 'basarimAl': { const b = G.basarimAl(S, x); if (b) { G.Ses('para'); toast(`🏆 ${b.ad}: +${b.gem} 💎`, 'basari'); } sheetYenile(); break; }
      case 'sezonOdul': { const r = G.sezonOdulAl(S, +x); if (!r) break; G.Ses('para'); kaydet(); toast(`Sezon ödülü: ${r.kozmetik ? (r.tur === 'kaplama' ? G.KAPLAMA[r.kozmetik].ad + ' kaplaması' : G.BINA[r.kozmetik].ad + ' binası') : ''}${r.kozmetik && r.gem ? ' + ' : ''}${r.gem ? r.gem + ' 💎' : ''}`, 'basari'); sheetYenile(); ustGuncelle(); break; }
      case 'sezonHepsi': { let gem = 0, koz = 0; G.SEZON_KADEME.forEach((k, i) => { const r = G.sezonOdulAl(S, i); if (r) { gem += r.gem; if (r.kozmetik) koz++; } }); if (gem || koz) { G.Ses('para'); kaydet(); toast(`Sezon ödülleri: ${gem} 💎${koz ? ` + ${koz} kozmetik` : ''}`, 'basari'); } sheetYenile(); ustGuncelle(); break; }
      case 'etkinlikOdul': { const r = G.etkinlikOdulAl(S, x); if (!r) break; G.Ses('para'); G.Titresim('basari'); kaydet();
        toast(`Etkinlik ödülü: ${r.gem} 💎${r.kozmetik ? ` + ${G.KAPLAMA[r.kozmetik].ad} kaplaması` : ''}`, 'basari'); sheetYenile(); ustGuncelle(); break; }
      case 'girisAl': {
        const r = G.girisAl(S); if (!r) break;
        G.Ses('para'); G.Titresim('basari'); kaydet();
        if (r.sandik || r.sadakat) modal(`<div class="buyuk">🎁</div><h2>${r.sadakat ? 'Sadakat ödülü!' : '7. gün sandığı'}</h2><p>${r.gem} 💎 + ${P(r.para)}${r.sandik ? (r.sandik.gem ? ` + ${r.sandik.gem} 💎` : `<br>Yeni kozmetik: <b>${esc(r.sandik.ad)}</b>`) : ''}${r.sadakat ? '<br><b>Sadakat Mavisi</b> kaplaması artık senin.' : ''}${r.kalkanKazanildi ? '<br>🛡️ 1 seri kalkanı kazandın.' : ''}</p><button class="btn tam" data-a="modalKapat">Harika</button>`);
        else toast(`Giriş ödülü: ${r.gem} 💎 + ${P(r.para)} · 🔥 ${r.seri} gün${r.kalkanKullanildi ? ' · 🛡️ kalkan serini korudu' : ''}`, 'basari');
        sheetYenile(); break;
      }
      case 'carkAc': sheetAc(carkSheet); break;
      case 'carkCevir': carkCevir(x); break;
      case 'olayAc': sheetAc(olaySheet); break;
      case 'olaySec': { const r = G.olaySec(S, +x); if (r && r.hata) { hata(r.hata); break; } sheetKapat(); if (r) modal(`<div class="buyuk">👷</div><p>${esc(r.sonuc)}</p><button class="btn tam" data-a="modalKapat">Tamam</button>`); break; }
      case 'gunRapor': sheetAc(gunRaporSheet); break;
      case 'cevrimdisiAl': { const k = (UI.cevrimdisi || 0) * (+x || 1); G.gelirEkle(S, 'diger', k); UI.cevrimdisi = 0; modalKapat(); G.Ses('para'); toast(`${P(k)} kasaya eklendi.`, 'basari'); kaydet(); break; }
      case 'ayarlar': sheetAc(ayarSheet); break;
      case 'sifirla': if (await onay('Tüm ilerlemen silinecek ve oyun baştan başlayacak. Reklamsız, aktif Patron Kartı ve Başlangıç Paketinin kozmetikleri "Satın alımları geri yükle" ile geri gelir; elmaslar ve paketteki sermaye geri gelmez. Emin misin?', 'Sıfırla', true)) { await G.Depo.sil(); S = null; G.S = null; sheetKapat(); UI.vb = null; UI.basIl = null; baslangicEkrani(); } break;
    }
  }
  function el_kilitle(k) { document.body.style.pointerEvents = k ? 'none' : ''; }

  async function reklamOdul(tur) {
    const r = reklamSay();
    if (tur === 'gem' && r.gem >= 8) return;
    if (tur.startsWith('hiz:') && hizHak().reklam >= G.HIZLANDIR.gunlukReklam) { hata('Bugünkü reklamla hızlandırma hakkın doldu.'); return; }
    if (tur === 'boost' && r.boost >= 3) return;
    const sonuc = await G.Reklam.odullu();
    if (sonuc.hata) { hata(sonuc.hata); return; }
    G.Ses('para'); G.Titresim('basari');
    if (tur === 'gem') { r.gem++; G.gemEkle(S, 3); toast('+3 💎', 'basari'); }
    else if (tur === 'boost') { r.boost++; S.boost.bitis = Math.max(S.boost.bitis, Date.now()) + 10 * 60e3; toast('10 dakika boyunca gelirler 2 kat!', 'basari'); }
    else if (tur === 'cevrim') { const k = (UI.cevrimdisi || 0) * 2; G.gelirEkle(S, 'diger', k); UI.cevrimdisi = 0; modalKapat(); toast(`${P(k)} kasaya eklendi!`, 'basari'); }
    else if (tur === 'cark') { if (!gunlukHak(S.odul.carkReklamTarih)) return; S.odul.carkReklamTarih = bugunTarih(); sheetYenile(); setTimeout(() => carkCevir('reklam'), 300); }
    else if (tur === 'aday') { G.adayYenile(S); toast('Yeni adaylar geldi.', 'basari'); }
    else if (tur === 'ilan') { G.ikinciElYenile(S); toast('Yeni ilanlar geldi.', 'basari'); }
    else if (tur.startsWith('hiz:')) { const [, ht, hid] = tur.split(':'); hizHak().reklam++; G.sureKisalt(S, ht, ht === 'arac' ? +hid : hid, G.HIZLANDIR.reklamDk * 60e3); UI.haritaImza = ''; toast(`${G.HIZLANDIR.reklamDk} dakika kısaldı.`, 'basari'); }
    else if (tur.startsWith('bakim:')) { G.bakimYap(S, +tur.split(':')[1], true); toast('Ücretsiz bakım yapıldı.', 'basari'); }
    kaydet(); if (UI.sheet) sheetYenile(); ekranYenile(true);
  }
  function gemHarca(id) {
    const it = G.ELMAS_MARKET.find(x => x.id === id); if (!it) return;
    const k = elmasKullanim(); const kul = k[id] || 0;
    if (it.gunluk && kul >= it.gunluk) { hata('Bugünkü hakkın doldu. Yarın yenilenir.'); return; }
    if (id === 'tamir' && !S.arac.some(a => a.ariza > 0 || a.mola > 0)) { hata('Şu an tamirde ya da molada araç yok.'); return; }
    if (!G.gemHarca(S, it.gem)) { hata('Yeterli elmas yok.'); return; }
    k[id] = kul + 1;
    if (id === 'aday') G.adayYenile(S);
    else if (id === 'ilan') G.ikinciElYenile(S);
    else if (id === 'bakim') G.topluBakim(S, 100, true);
    else if (id === 'tamir') S.arac.forEach(a => { if (a.ariza > 0 || a.mola > 0) { a.ariza = 0; a.mola = 0; a.molaNeden = null; } });
    G.Ses('para'); toast('Tamamlandı! 💎 -' + it.gem, 'basari'); kaydet();
    if (UI.sheet) sheetYenile(); ekranYenile(true);
  }
  function elmasKullanim() {
    const b = bugunTarih(); const e = S.odul.elmas || {};
    if (e.tarih !== b) { S.odul.elmas = { tarih: b }; }
    return S.odul.elmas;
  }
  function degisti(e) {
    const el = e.target; const c = el.dataset && el.dataset.c; if (!c) return;
    const v = el.value; const x = el.dataset.x;
    if (c === 'alimYer') { UI.alim.yer = v; sheetYenile(); }
    else if (c === 'ilanYer') { UI.ilanYer = v; }
    else if (c === 'aracYer') { if (!hata(G.aracTasi(S, +x, yerCoz(v)))) { toast('Araç taşındı.', 'basari'); UI.haritaImza = ''; } sheetYenile(); }
    else if (c === 'soforAta') { const p = S.per.find(z => z.id === +v), a = S.arac.find(z => z.id === +x); if (p && a) { G.ata(S, p, a); toast('Şoför atandı.', 'basari'); } sheetYenile(); }
    else if (c === 'perAta') { const p = S.per.find(z => z.id === +x), a = S.arac.find(z => z.id === +v); if (p && a) { G.ata(S, p, a); toast('Araca atandı.', 'basari'); } sheetYenile(); }
    else if (c === 'hatA') { UI.hatA = v; sheetYenile(); }
    else if (c === 'hattaTasi') { if (v && !hata(G.aracTasi(S, +v, { t: 'h', id: +x }))) { toast('Araç hatta taşındı.', 'basari'); UI.haritaImza = ''; } sheetYenile(); }
  }
  function yazildi(e) {
    const el = e.target;
    if (el.id === 'ilAraBas') { UI.ilAra = el.value; const l = $('#ilListeBas'); if (l) l.innerHTML = ilListeHTML(G.ILLER.slice().sort((a, b) => a.name.localeCompare(b.name, 'tr'))); }
    else if (el.id === 'sirketAd') UI.basAd = el.value;
    else if (el.dataset.i === 'subeAra') { UI.subeAra = el.value; const ic = $('#sheet .ic'); const r = yeniSubeSheet(); const pos = el.selectionStart; ic.innerHTML = r.html; const yeni = ic.querySelector('[data-i="subeAra"]'); if (yeni) { yeni.focus(); yeni.setSelectionRange(pos, pos); } }
    else if (el.dataset.i === 'krediTutar' && UI.kr) { UI.kr.tutar = +el.value; const t = $('#krTutar'); if (t) t.textContent = P(UI.kr.tutar); const o = $('#krOzet'); if (o) o.innerHTML = krediOzet(); }
    else if (el.dataset.i === 'sirketAd' && S) { S.sirket = el.value.trim().slice(0, 24) || 'Kargo Hattı'; }
  }

  G.addEventListener('DOMContentLoaded', basla);
})(window);
