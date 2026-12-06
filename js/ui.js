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
  const ilAd = il => G.IL[il] ? G.IL[il].name : il;
  const yerAd = (s, y) => y.t === 'g' ? 'Garajda (boşta)' : y.t === 's' ? ilAd(y.il) + ' şubesi' : (() => { const h = s.hat.find(x => x.id === y.id); return h ? ilAd(h.a) + ' ⇄ ' + ilAd(h.b) + ' hattı' : 'Hat'; })();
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
      setTimeout(() => cevrimdisiKontrol(), 400);
      if (S.tut.adim >= 1) servisleriBaslat();
    } else baslangicEkrani();
    G.UygulamaOlaylari(duraklat, devam);
    document.addEventListener('click', tikla);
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
    if (sekme === 'harita') { m.innerHTML = haritaHTML(); haritaKur(); }
    else { m.innerHTML = `<div class="ekran" id="ekran"></div>`; ekranYenile(true); }
  }

  function ekranYenile(zorla) {
    if (!S) return;
    if (UI.sekme === 'harita') { haritaGuncelle(); haritaAltGuncelle(); return; }
    const e = $('#ekran'); if (!e) return;
    if (!zorla && performance.now() - UI.dokunma < 1200) return;
    const st = e.scrollTop;
    const f = { filo: filoHTML, ag: agHTML, finans: finansHTML, market: marketHTML }[UI.sekme];
    e.innerHTML = f();
    e.scrollTop = st;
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
      if (t - UI.sonUst > 400) { UI.sonUst = t; ustGuncelle(); }
      if (t - UI.sonYenile > 2000) { UI.sonYenile = t; ekranYenile(false); if (UI.sheet && UI.sheet.canli) sheetYenile(); }
      if (t - UI.sonKayit > 10000) { UI.sonKayit = t; kaydet(); }
      if (UI.sekme === 'harita') haritaAnimasyon(t);
    }
    requestAnimationFrame(dongu);
  }
  function kaydet() { if (!S) return; S.sonAktif = Date.now(); G.Depo.kaydet(S); }
  G.kaydetHemen = kaydet;
  function duraklat() { if (!S) return; kaydet(); G.Bildirim.planla(S); }
  function devam() { if (!S) return; onceki = performance.now(); G.Bildirim.iptal(); cevrimdisiKontrol(); }

  function ustGuncelle() {
    if (!S) return;
    const set = (k, v) => document.querySelectorAll(`[data-v="${k}"]`).forEach(e => { if (e.textContent !== v) e.textContent = v; });
    set('para', P(S.para)); set('gem', N(S.gem)); set('seviye', String(S.seviye));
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
    if (S.odul.girisTarih !== bugunTarih()) n++;
    if (S.odul.carkTarih !== bugunTarih()) n++;
    return n;
  }
  function marketRozet() { return (G.patronAktif(S) && S.odul.patronTarih !== bugunTarih()) ? 1 : 0; }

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
  function sheetYenile() {
    if (!UI.sheet) return;
    const r = UI.sheet.fn(); const ic = $('#sheet .ic'); const st = ic.scrollTop;
    $('#sheet .bas').innerHTML = `<h2>${r.baslik}</h2><button class="ikonbtn" data-a="sheetKapat">✕</button>`;
    ic.innerHTML = r.html; ic.scrollTop = st;
  }
  function sheetKapat() { UI.sheet = null; $('#perde').classList.remove('on'); $('#sheet').classList.remove('on'); ekranYenile(true); }
  function modal(html) { UI.modalAcilis = performance.now(); UI.modalAcik = true; $('#modal .kutu').innerHTML = html; $('#modal').classList.add('on'); }
  function modalKapat() { UI.modalAcik = false; $('#modal').classList.remove('on'); }
  let onayCoz = null;
  function onay(metin, evet, tehlike) {
    return new Promise(r => { onayCoz = r; modal(`<p style="font-size:16px;margin:8px 0 16px">${metin}</p><div class="btnler"><button class="btn ikincil" data-a="onay" data-x="0">Vazgeç</button><button class="btn ${tehlike ? 'tehlike' : ''}" data-a="onay" data-x="1">${evet || 'Evet'}</button></div>`); });
  }
  G.UI_testReklam = metin => new Promise(r => { const d = document.createElement('div'); d.className = 'testreklam'; d.innerHTML = `<div>📺<br>${esc(metin)}<br><small>(tarayıcı test modu)</small></div>`; document.body.appendChild(d); setTimeout(() => { d.remove(); r(); }, 1500); });

  function hata(m) { if (m) { toast(m, 'hata'); G.Ses('hata'); G.Titresim('uyari'); return true; } return false; }

  // ================== Harita ==================
  function haritaHTML() {
    return `<div id="harita"></div>
      <div class="zoom"><button class="ikonbtn" data-a="zoom" data-x="0.7">＋</button><button class="ikonbtn" data-a="zoom" data-x="1.4">－</button><button class="ikonbtn" data-a="zoom" data-x="merkez">◎</button></div>
      <div class="harita-alt" id="haritaAlt"></div>`;
  }
  function haritaKur() {
    const h = $('#harita'); if (!h) return;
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
    if (!$('#hsvg')) return;
    const subeler = Object.keys(S.sube);
    const imza = subeler.map(i => i + S.sube[i].seviye + (S.sube[i].merkez ? 'm' : '')).join(',') + '|' + S.hat.map(h => h.id + ':' + G.hattakiAraclar(S, h.id).length).join(',') + '|' + UI.secIl + '|' + G.maxSube(S);
    if (imza === UI.haritaImza) return;
    UI.haritaImza = imza;
    const acilabilir = G.subeSayisi(S) < G.maxSube(S);
    for (const i of G.ILLER) {
      const el = document.getElementById('il-' + i.id); if (!el) continue;
      const b = S.sube[i.id];
      el.setAttribute('class', 'il' + (b ? ' sube' + (b.merkez ? ' merkez' : '') : acilabilir ? ' acik' : ' kilit') + (UI.secIl === i.id ? ' sec' : ''));
    }
    $('#hHat').innerHTML = S.hat.map(h => { const y = hatYol(h); const bos = !G.hattakiAraclar(S, h.id).length; return `<path class="hatcizgi${bos ? ' bos' : ''}" d="M${y.a.cx} ${y.a.cy} Q${y.cx} ${y.cy} ${y.b.cx} ${y.b.cy}"/>`; }).join('');
    $('#hSube').innerHTML = subeler.map(il => { const i = G.IL[il]; const b = S.sube[il]; const r = 3 + b.seviye * 0.9; return `<g class="subeimg">${b.merkez ? `<circle cx="${i.cx}" cy="${i.cy}" r="${r + 3}" fill="none" stroke="#ffd2a8" stroke-width="1.2"/>` : ''}<circle cx="${i.cx}" cy="${i.cy}" r="${r}" fill="#ff7a1a" stroke="#fff" stroke-width="1"/></g>`; }).join('');
    $('#hEtiket').innerHTML = G.ILLER.map(i => S.sube[i.id] ? `<text class="ilad" x="${i.cx}" y="${i.cy - 6 - S.sube[i.id].seviye}">${esc(i.name)}</text>` : `<text class="ilad" x="${i.cx}" y="${i.cy + 3}" style="opacity:.55;font-weight:500">${esc(i.name)}</text>`).join('');
    etiketBoyut();
  }
  function haritaAnimasyon(t) {
    const g = $('#hArac'); if (!g) return;
    let html = '';
    const renk = k => (G.KAPLAMA[k] || G.KAPLAMA.standart).renk;
    if (!UI.anim || t - UI.anim.t > 1000) { // araç grupları saniyede bir hesaplanır
      const hg = {}, sg = {};
      for (const a of S.arac) { if (!a.sofor || a.ariza > 0) continue; if (a.yer.t === 'h') (hg[a.yer.id] = hg[a.yer.id] || []).push(a); else if (a.yer.t === 's') (sg[a.yer.il] = sg[a.yer.il] || []).push(a); }
      UI.anim = { t, hg, sg };
    }
    for (const h of S.hat) {
      const araclar = UI.anim.hg[h.id] || []; if (!araclar.length) continue;
      const y = hatYol(h); const per = 5000 + h.km * 12; const n = Math.min(4, araclar.length);
      for (let i = 0; i < n; i++) {
        let u = ((t / per) + i / n) % 1; const geri = u > 0.5; u = geri ? 2 - u * 2 : u * 2;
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
  function ilSheet(il) {
    const i = G.IL[il]; const b = S.sube[il];
    if (!b) {
      const m = G.subeAcmaMaliyet(S, il);
      const doluluk = G.subeSayisi(S) >= G.maxSube(S);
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
        <p class="kucuk">Şube açınca bu şehirdeki gönderileri sen toplarsın ve diğer şehirlerden gelen paketleri sen dağıtırsın. Hatla bağlarsan taşerona giden payı da kendin kazanırsın.</p>
        ${doluluk ? `<div class="kart"><b>Şube sınırı dolu</b><div class="kucuk">Seviye ${S.seviye}'de en fazla ${G.maxSube(S)} şube. Seviye atladıkça sınır 2 artar.</div></div>` : ''}
        <button class="btn tam ${doluluk || S.para < m ? 'kapali' : ''}" data-a="subeAc" data-x="${il}">Şube aç · ${P(m)}</button>`
      };
    }
    const kap = G.subeKapasite(S, il), bek = G.subeBekleyen(S, il), talep = G.gunlukTalep(S, il);
    const ar = G.subedekiAraclar(S, il); const sinir = G.subeAracSiniri(b);
    const ym = G.subeYukseltMaliyet(S, il);
    const hatlar = S.hat.filter(h => h.a === il || h.b === il);
    const ihtiyac = Math.max(b.dunGelen || 0, b.gunGelen);
    return {
      baslik: `${esc(i.name)} şubesi <span class="etiket acc">Sv ${b.seviye}</span>${b.merkez ? '<span class="etiket ok">Aktarma merkezi</span>' : ''}`,
      html: `<div class="izgara">
        <div class="ist"><span class="kucuk">Dağıtım kapasitesi</span><b>${N(kap)}/gün</b></div>
        <div class="ist"><span class="kucuk">Dağıtılacak (dün)</span><b class="${ihtiyac > kap ? 'warn' : ''}">${N(ihtiyac)}</b></div>
        <div class="ist"><span class="kucuk">Bekleyen paket</span><b class="${bek > kap * 0.6 ? 'warn' : ''}">${N(bek)}</b></div>
        <div class="ist"><span class="kucuk">Gönderi talebi</span><b>${N(talep)}/gün</b></div>
        <div class="ist"><span class="kucuk">Dün teslim</span><b>${N(b.dunT)}</b></div>
        <div class="ist"><span class="kucuk">Dün gecikme</span><b class="${b.dunT && b.dunG / b.dunT > 0.1 ? 'bad' : ''}">${b.dunT ? yuzde(b.dunG / b.dunT) : '-'}</b></div>
        <div class="ist"><span class="kucuk">Araç / park</span><b>${ar.length} / ${sinir}</b></div>
        <div class="ist"><span class="kucuk">Kira</span><b>${P(G.subeKira(S, il))}/gün</b></div>
      </div>
      ${G.kabulOrani(S, il) < 0.95 ? `<div class="kart" style="border-color:#7a4a0d"><b class="warn">Kapasite yetmiyor</b><div class="kucuk">Yeni siparişlerin ${yuzde(1 - G.kabulOrani(S, il))}'i kaçıyor. Araç ekle ya da şubeyi yükselt.</div></div>` : ''}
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
    const bakimTop = bakimGerek.reduce((t, a) => t + G.bakimMaliyet(a) + (a.ariza > 0 ? Math.round(G.ARAC[a.tip].fiyat * 0.02) : 0), 0);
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
        <div class="kucuk">${esc(yerAd(S, a.yer))} · ${p ? esc(p.ad) : '<span class="warn">Şoför yok</span>'}</div>
        <div class="bar"><i style="width:${a.durum}%;background:${renk}"></i></div></div>
      <div class="sag">${a.ariza > 0 ? `<span class="etiket bad">Arızalı ${Math.ceil(a.ariza)} sa</span>` : `<span class="kucuk">%${Math.round(a.durum)}</span>`}</div>
    </div></div>`;
  }
  function aracSheet(id) {
    const a = S.arac.find(x => x.id === id); if (!a) { sheetKapat(); return { baslik: '', html: '' }; }
    const t = G.ARAC[a.tip]; const p = a.sofor && S.per.find(x => x.id === a.sofor);
    const bm = G.bakimMaliyet(a) + (a.ariza > 0 ? Math.round(t.fiyat * 0.02) : 0);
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
      html: `<div class="izgara">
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
      <h3>Alım-satım</h3>
      <div class="btnler">
        <button class="btn ikincil" data-a="yenile" data-x="${a.id}">♻️ Sıfırıyla değiştir · ${P(Math.max(0, t.fiyat - deger))}</button>
        <button class="btn tehlike" data-a="aracSat" data-x="${a.id}">Sat · ${P(deger)}</button>
      </div>`
    };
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
    const tipKart = k => { const x = G.ARAC[k]; const kl = x.seviye > S.seviye; return `<button class="kart tik" style="text-align:left;margin:0;${al.tip === k ? 'border-color:var(--acc)' : ''}${kl ? ';opacity:.5' : ''}" data-a="alimTip" data-x="${k}"><div style="font-size:24px">${x.ikon}</div><b style="font-size:14px">${x.ad}</b><div class="kucuk">${kl ? '🔒 Seviye ' + x.seviye : P(x.fiyat)}</div><div class="kucuk">${x.yerel ? N(x.kap) + ' paket/gün' : ''}${x.yerel && x.hat ? ' · ' : ''}${x.hat ? N(x.hatKap) + '/sefer' : ''}</div></button>`; };
    return {
      baslik: 'Araç al',
      html: `<div class="izgara">${G.ARAC_SIRA.map(tipKart).join('')}</div>
        <h3>Nereye?</h3>
        ${yerler.length ? `<select data-c="alimYer">${yerler.map(y => `<option value="${y.v}" ${y.v === al.yer ? 'selected' : ''}>${esc(y.ad)}</option>`).join('')}</select>` : `<p class="kucuk warn">${t.hat && !t.yerel ? 'Bu araç bir hatta çalışır. Önce Ağ › Hatlar bölümünden hat kur.' : 'Uygun yer yok.'}</p>`}
        ${t.merkez ? '<p class="kucuk">Kargo uçağı yalnızca iki ucunda aktarma merkezi olan hatlarda uçar.</p>' : ''}
        <h3>Adet</h3>
        <div class="cipler">${[1, 2, 5, 10, 20].map(n => `<button class="cip ${al.adet === n ? 'on' : ''}" data-a="alimAdet" data-x="${n}">${n}</button>`).join('')}</div>
        <div class="anahtar"><div><b>Şoförleriyle birlikte al</b><div class="kucuk">Her araca hemen bir ${G.ROL[t.rol].ad.toLowerCase()} işe alınır (${P(G.ROL[t.rol].maasMin * 1.1)}+/gün).</div></div><button class="tog ${al.soforlu ? 'on' : ''}" data-a="alimSofor"></button></div>
        <button class="btn tam ${kilit || !al.yer || S.para < t.fiyat ? 'kapali' : ''}" style="margin-top:10px" data-a="aracAl">${kilit ? 'Seviye ' + t.seviye + ' gerekir' : `${al.adet} × ${t.ad} al · ${P(top)}`}</button>
        ${S.para < top && S.para >= t.fiyat ? `<p class="kucuk">Kasa ${Math.floor(S.para / t.fiyat)} adede yetiyor; o kadar alınır.</p>` : ''}`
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
      ${S.ikinciEl.map(x => { const t = G.ARAC[x.tip]; return `<div class="kart"><div class="ksat"><div class="kik">${t.ikon}</div><div class="kb"><b>${t.ad}</b><div class="kucuk">${esc(x.sehir)} · ${Math.round(x.yas / 365 * 10) / 10} yaş · ${N(x.km)} km · durum %${x.durum}</div><div class="kucuk">Sıfırı ${P(t.fiyat)} · <span class="ok">%${Math.round((1 - x.fiyat / t.fiyat) * 100)} ucuz</span></div></div><div class="sag"><b>${P(x.fiyat)}</b><br><button class="btn" style="min-height:34px;padding:6px 12px;margin-top:4px" data-a="ilanAl" data-x="${x.id}">Al</button></div></div></div>`; }).join('') || '<p class="kucuk">İlan yok.</p>'}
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
      html: `<p>${P(x.fiyat)} · durum %${x.durum} · ${N(x.km)} km</p>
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
    </div>` + (UI.ag === 'sube' ? subeListe() : UI.ag === 'hat' ? hatListe() : anlasmaListe());
  }
  function subeListe() {
    const ts = G.taseronPayi(S);
    const sub = Object.keys(S.sube).sort((a, b) => (G.subeBekleyen(S, b) / Math.max(1, G.subeKapasite(S, b))) - (G.subeBekleyen(S, a) / Math.max(1, G.subeKapasite(S, a))));
    return `<div class="kart"><div class="izgara">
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
      <div class="btnler" style="margin-top:10px"><button class="btn" data-a="aracAlAc" data-x="h:${h.id}">＋ Bu hatta araç al</button></div>
      ${tasinabilir.length ? `<select data-c="hattaTasi" data-x="${h.id}" style="margin-top:8px"><option value="">Mevcut bir aracı bu hatta taşı…</option>${tasinabilir.map(a => `<option value="${a.id}">${esc(a.plaka)} · ${G.ARAC[a.tip].ad} · ${esc(yerAd(S, a.yer))}</option>`).join('')}</select>` : ''}
      <h3>Hattaki araçlar (${ar.length})</h3>
      ${ar.map(aracKart).join('') || '<p class="kucuk warn">Bu hatta araç yok; paketler taşınamıyor ve taşerona gidiyor.</p>'}
      <button class="btn tehlike tam" style="margin-top:12px" data-a="hatKapat" data-x="${h.id}">Hattı kapat</button>`
    };
  }
  function anlasmaListe() {
    if (S.seviye < 3) return `<div class="kart"><b>🔒 Kurumsal anlaşmalar seviye 3'te açılır</b><p class="kucuk">E-ticaret firmaları sana her gün garanti gönderi verir. Zamanında teslim hedefini tutturursan prim alırsın.</p></div>`;
    return `<p class="kucuk">Aynı anda en fazla ${G.maxAnlasma(S)} anlaşma yürütebilirsin. Hedefin altında kalırsan günlük ceza kesilir.</p>
      <h3>Aktif (${S.anlasma.length})</h3>
      ${S.anlasma.map(a => { const oran = a.topT ? 1 - a.topG / a.topT : 1; return `<div class="kart"><div class="ksat"><div class="kik">🤝</div><div class="kb"><b>${esc(a.firma)}</b><div class="kucuk">${esc(ilAd(a.il))} · ${N(a.paket)} paket/gün · ${P(a.fiyat)}/paket</div><div class="kucuk">Zamanında: <span class="${oran >= a.sla ? 'ok' : 'bad'}">${yuzde(oran)}</span> (hedef ${yuzde(a.sla)}) · ${a.kalan} gün kaldı</div></div></div></div>`; }).join('') || '<p class="kucuk">Aktif anlaşma yok.</p>'}
      <h3>Teklifler (${S.teklif.length})</h3>
      ${S.teklif.map(t => `<div class="kart"><b>${esc(t.firma)}</b> <span class="etiket">${esc(ilAd(t.il))}</span>
        <div class="liste" style="margin-top:6px"><div class="sat"><span>Günlük gönderi</span><b>${N(t.paket)}</b></div><div class="sat"><span>Paket başı</span><b>${P(t.fiyat)}</b></div><div class="sat"><span>Süre</span><b>${t.sure} gün</b></div><div class="sat"><span>Zamanında teslim hedefi</span><b>${yuzde(t.sla)}</b></div><div class="sat"><span>Hedef tutmazsa günlük ceza</span><b class="bad">${P(t.ceza)}</b></div><div class="sat"><span>Bitişte prim</span><b class="ok">${P(t.bonus)}</b></div></div>
        <div class="btnler" style="margin-top:8px"><button class="btn ikincil" data-a="teklifRed" data-x="${t.id}">Reddet</button><button class="btn" data-a="teklifKabul" data-x="${t.id}">Kabul et</button></div>
        <div class="kucuk" style="margin-top:4px">Teklif ${t.son - S.gun + 1} gün geçerli.</div></div>`).join('') || '<p class="kucuk">Şu an teklif yok. Yeni teklifler gün sonlarında gelir.</p>'}`;
  }

  // ================== Finans ==================
  function finansHTML() {
    const g = S.gunluk; const gelir = Object.values(g.gelir).reduce((a, b) => a + b, 0);
    const gider = Object.entries(g.gider).reduce((a, [k, v]) => a + (k === 'yatirim' ? 0 : v), 0);
    const dun = S.gecmis[S.gecmis.length - 1];
    const ad = { teslim: 'Teslimat', partner: 'Taşeron payı', anlasma: 'Kurumsal', diger: 'Diğer', maas: 'Maaşlar', yakit: 'Yakıt', kira: 'Şube kiraları', bakim: 'Bakım', sigorta: 'Sigorta ve vergi', faiz: 'Kredi faizi', ceza: 'Cezalar', tazminat: 'Hasar tazminatı', yatirim: 'Yatırım', diger2: 'Diğer' };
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
      <h3>Son günler</h3>
      <div class="kart">${grafikHTML()}</div>
      ${dun ? `<div class="kart liste"><div class="sat"><span>Dün teslim</span><b>${N(dun.teslim)}</b></div><div class="sat"><span>Dün gecikme</span><b>${dun.teslim ? yuzde(dun.gec / dun.teslim) : '-'}</b></div><div class="sat"><span>Taşerona giden</span><b>${N(dun.partner)}</b></div><div class="sat"><span>Kapasite yetmediği için kaçan</span><b class="${dun.kacan ? 'warn' : ''}">${N(dun.kacan || 0)}</b></div></div>` : ''}
      <h3>Kredi</h3>
      <div class="kart">
        <div class="liste"><div class="sat"><span>Bankanın vereceği en fazla</span><b>${P(lim)}</b></div></div>
        ${S.kredi.map(k => `<div class="ksat" style="margin-top:8px"><div class="kb"><b>${P(k.kalan)} kaldı</b><div class="kucuk">Günlük taksit ${P(k.taksit)} · faiz günlük %${(k.faizGun * 100).toFixed(2)}</div></div><button class="btn ikincil" style="min-height:36px;padding:6px 10px" data-a="krediKapat" data-x="${k.id}">Kapat</button></div>`).join('')}
        <div class="btnler" style="margin-top:10px">${[0.25, 0.5, 1].map(o => { const t = Math.round(lim * o / 1000) * 1000; return `<button class="btn ikincil ${t < 1000 ? 'kapali' : ''}" data-a="krediCek" data-x="${t}">${P(t)}</button>`; }).join('')}</div>
        <p class="kucuk">30 gün vadeli, günlük %0,25 faiz. İstediğin zaman erken kapatabilirsin.</p>
      </div>
      <h3>İşletme ayarları</h3>
      <div class="kart">
        <div class="anahtar"><div><b>Kapasite yetmezse taşerona ver</b><div class="kucuk">Hat kuyruğu dolunca paketler kaybolmaz, taşeron taşır (sana %30 kalır).</div></div><button class="tog ${S.ayar.taseron ? 'on' : ''}" data-a="ayar" data-x="taseron"></button></div>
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

  // ================== Market ==================
  function fiyatYaz(k) { return G.Satin.fiyat(k) || (G.NATIVE ? '…' : '—'); }
  function marketHTML() {
    const bug = bugunTarih(); const r = reklamSay();
    const pa = G.patronAktif(S);
    const ilk = k => !S.market.ilkAlim[k];
    const gemPaket = ['gem_s', 'gem_m', 'gem_l', 'gem_xl', 'gem_xxl'];
    return `<h2>Market <span class="kucuk">💎 ${N(S.gem)}</span></h2>
      <div class="kart">
        <div class="ksat"><div class="kik">📺</div><div class="kb"><b>Reklam izle, elmas kazan</b><div class="kucuk">Her reklam +3 💎 · bugün ${r.gem}/8</div></div><button class="btn reklam ${r.gem >= 8 ? 'kapali' : ''}" data-a="reklamOdul" data-x="gem">İzle</button></div>
        <div class="ksat" style="margin-top:10px"><div class="kik">⚡</div><div class="kb"><b>10 dakika 2 kat gelir</b><div class="kucuk">Reklam karşılığı · bugün ${r.boost}/3</div></div><button class="btn reklam ${r.boost >= 3 ? 'kapali' : ''}" data-a="reklamOdul" data-x="boost">İzle</button></div>
      </div>
      <div class="kart" style="border-color:#e5e7eb55;background:linear-gradient(135deg,#1e2c4a,#2b2414)">
        <div class="ksat"><div class="kik">🎩</div><div class="kb"><b>Patron Kartı</b> ${pa ? '<span class="etiket ok">Aktif</span>' : ''}<div class="kucuk">Aylık abonelik</div></div></div>
        <div class="liste" style="margin-top:8px">
          <div class="sat"><span>Her gün 30 💎</span><span>✓</span></div>
          <div class="sat"><span>Tüm gelirlere +%10</span><span>✓</span></div>
          <div class="sat"><span>Çevrimdışı kazanç 8 yerine 12 saat</span><span>✓</span></div>
          <div class="sat"><span>Araya giren reklamlar yok</span><span>✓</span></div>
          <div class="sat"><span>Patron Siyahı kaplaması</span><span>✓</span></div>
        </div>
        ${pa ? `<button class="btn tam ${S.odul.patronTarih === bug ? 'kapali' : ''}" style="margin-top:10px" data-a="patronGem">${S.odul.patronTarih === bug ? 'Bugünkü 30 💎 alındı' : 'Bugünkü 30 💎\'ı al'}</button><button class="btn ikincil tam" style="margin-top:8px" data-a="abonelikYonet">Aboneliği yönet</button>`
        : `<button class="btn tam" style="margin-top:10px" data-a="satinAl" data-x="patron">Abone ol · ${fiyatYaz('patron')} / ay</button>`}
        <p class="sozlesme">Patron Kartı 1 aylık, otomatik yenilenen bir aboneliktir. Ödeme, satın alma onayıyla Apple Kimliği hesabından alınır. Abonelik, dönem bitiminden en az 24 saat önce iptal edilmezse aynı fiyatla otomatik yenilenir ve yenileme ücreti dönem bitiminden önceki 24 saat içinde tahsil edilir. Aboneliği App Store hesap ayarlarından yönetebilir ve iptal edebilirsin. <a href="#" data-a="link" data-x="kosullar">Kullanım Koşulları (EULA)</a> · <a href="#" data-a="link" data-x="gizlilik">Gizlilik Politikası</a></p>
      </div>
      ${!S.market.baslangic ? `<div class="kart" style="border-color:var(--acc)"><div class="ksat"><div class="kik">🎁</div><div class="kb"><b>Başlangıç Paketi</b> <span class="etiket acc">Tek seferlik</span><div class="kucuk">300 💎 · 2 Mn ₺ · 1 kamyonet · Lacivert Gece kaplaması</div></div></div><button class="btn tam" style="margin-top:10px" data-a="satinAl" data-x="baslangic">Satın al · ${fiyatYaz('baslangic')}</button></div>` : ''}
      ${!S.market.reklamsiz ? `<div class="kart"><div class="ksat"><div class="kik">🚫</div><div class="kb"><b>Reklamsız</b><div class="kucuk">Gün sonlarında araya giren reklamları kalıcı olarak kaldırır. Ödüllü reklamlar isteğe bağlı kalır.</div></div><button class="btn" data-a="satinAl" data-x="reklamsiz">${fiyatYaz('reklamsiz')}</button></div></div>` : ''}
      <h3>Elmas paketleri</h3>
      <div class="izgara">${gemPaket.map(k => { const u = G.URUN[k]; return `<button class="kart tik" style="margin:0;text-align:center" data-a="satinAl" data-x="${k}"><div style="font-size:26px">💎</div><b>${N(u.gem)}</b>${ilk(k) ? `<div><span class="etiket gem">İlk alımda 2 kat</span></div>` : ''}${u.etiket ? `<div><span class="etiket acc">${u.etiket}</span></div>` : ''}<div class="kucuk">${esc(u.ad)}</div><div class="btn" style="margin-top:6px;min-height:34px;padding:6px">${fiyatYaz(k)}</div></button>`; }).join('')}</div>
      <h3>Elmasla al</h3>
      ${G.ELMAS_MARKET.map(x => `<div class="kart"><div class="ksat"><div class="kb"><b>${x.ad}</b><div class="kucuk">${x.aciklama}</div></div><button class="btn gemb ${S.gem < x.gem ? 'kapali' : ''}" data-a="gemHarca" data-x="${x.id}">💎 ${x.gem}</button></div></div>`).join('')}
      <h3>Kaplamalar</h3>
      <div class="izgara">${Object.keys(G.KAPLAMA).map(k => { const kp = G.KAPLAMA[k]; const var_ = S.kaplama.sahip[k]; return `<button class="kart tik" style="margin:0;text-align:center" data-a="kaplama" data-x="${k}"><div class="kaplama ${S.kaplama.secili === k ? 'on' : ''}" style="background:${kp.renk}22;color:${kp.renk}">🚐</div><b style="font-size:13px">${kp.ad}</b><div class="kucuk">${var_ ? (S.kaplama.secili === k ? 'Yeni araçlarda kullanılıyor' : 'Sahipsin · seç') : kp.fiyat > 0 ? '💎 ' + kp.fiyat : esc(kp.ozel || '')}</div></button>`; }).join('')}</div>
      <div class="btnler" style="margin-top:14px"><button class="btn ikincil" data-a="geriYukle">Satın alımları geri yükle</button><button class="btn ikincil" data-a="kodKullan">Hediye kodu</button></div>
      <p class="sozlesme">Tüm içerik oynayarak kazanılabilir; satın alma zorunlu değildir. Elmas paketleri tüketilebilir ürünlerdir. <a href="#" data-a="link" data-x="kosullar">Kullanım Koşulları</a> · <a href="#" data-a="link" data-x="gizlilik">Gizlilik Politikası</a></p>`;
  }
  function reklamSay() {
    const b = bugunTarih();
    if (S.reklam.tarih !== b) { S.reklam.tarih = b; S.reklam.gem = 0; S.reklam.boost = 0; S.reklam.bakim = 0; S.reklam.cevrim = 0; }
    S.reklam.gem = S.reklam.gem || 0; S.reklam.boost = S.reklam.boost || 0; S.reklam.bakim = S.reklam.bakim || 0;
    return S.reklam;
  }

  // ================== Görevler, çark, ödüller ==================
  function gorevSheet() {
    const b = bugunTarih();
    const girisHazir = S.odul.girisTarih !== b;
    const sira = girisHazir ? (S.odul.girisSira % 7) : ((S.odul.girisSira - 1 + 7) % 7);
    const saatlik = Math.max(25000, S.netSaatlik || 0);
    const carkHazir = S.odul.carkTarih !== b;
    const hazirB = G.BASARIM.filter(x => S.basarim[x.id] === 'hazir');
    return {
      baslik: 'Görevler ve ödüller',
      html: `<div class="seg" style="top:0"><button class="${UI.gorevSekme === 'gunluk' ? 'on' : ''}" data-a="gorevSek" data-x="gunluk">Günlük</button><button class="${UI.gorevSekme === 'basarim' ? 'on' : ''}" data-a="gorevSek" data-x="basarim">Başarımlar${hazirB.length ? `<span class="rozet">${hazirB.length}</span>` : ''}</button></div>
      ${UI.gorevSekme === 'gunluk' ? `
        <div class="kart"><b>Giriş ödülü</b><div class="kucuk" style="margin-bottom:8px">Her gün uğra, 7. gün büyük ödül!</div>
          <div class="takvim">${G.GIRIS_ODUL.map((o, i) => `<div class="${i < sira || (!girisHazir && i === sira) ? 'alindi' : ''} ${girisHazir && i === sira ? 'bugun' : ''}"><b>${i + 1}</b><br>💎${o.gem}<br>${P(Math.max(25000, saatlik * o.para)).replace(' ₺', '')}</div>`).join('')}</div>
          <button class="btn tam ${girisHazir ? '' : 'kapali'}" style="margin-top:10px" data-a="girisAl">${girisHazir ? 'Bugünkü ödülü al' : 'Yarın yine gel'}</button></div>
        <div class="kart"><div class="ksat"><div class="kik">🎡</div><div class="kb"><b>Şans çarkı</b><div class="kucuk">${carkHazir ? 'Bugünkü ücretsiz çevirme hakkın hazır' : 'Ücretsiz hak yarın yenilenir'}</div></div><button class="btn" data-a="carkAc">Aç</button></div></div>
        <h3>Bugünün görevleri</h3>
        ${S.gorev ? S.gorev.liste.map(g => `<div class="kart"><div class="ksat"><div class="kb"><b>${esc(g.ad)}</b><div class="kucuk">Ödül: 💎 ${g.gem} + ${P(g.para)}</div><div class="bar"><i style="width:${Math.min(100, g.ilerleme / g.hedef * 100)}%;background:var(--acc)"></i></div></div>${g.alindi ? '<span class="etiket ok">Alındı</span>' : `<button class="btn ${g.ilerleme >= g.hedef ? '' : 'kapali'}" style="min-height:36px;padding:6px 12px" data-a="gorevAl" data-x="${g.id}">Al</button>`}</div></div>`).join('') : ''}
        <p class="kucuk">Görevler her oyun gününün başında yenilenir.</p>`
      : `${G.BASARIM.map(x => { const d = S.basarim[x.id]; return `<div class="kart"><div class="ksat"><div class="kik">${d ? '🏆' : '🔒'}</div><div class="kb"><b>${x.ad}</b><div class="kucuk">💎 ${x.gem}</div></div>${d === 'hazir' ? `<button class="btn" style="min-height:36px;padding:6px 12px" data-a="basarimAl" data-x="${x.id}">Al</button>` : d === 'alindi' ? '<span class="etiket ok">Alındı</span>' : ''}</div></div>`; }).join('')}`}`
    };
  }
  let carkDonuyor = false, carkAci = 0;
  function carkSheet() {
    const b = bugunTarih(); const hazir = S.odul.carkTarih !== b; const reklamHak = S.odul.carkReklamTarih !== b;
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
    if (tur === 'bedava') { if (S.odul.carkTarih === b) return; S.odul.carkTarih = b; }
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
    else if (c.id === 'gem5') { S.gem += 5; m = '5 💎'; } else if (c.id === 'gem15') { S.gem += 15; m = '15 💎'; } else if (c.id === 'gem50') { S.gem += 50; m = '50 💎'; }
    else if (c.id === 'bakim') { G.topluBakim(S, 100, true); m = 'Tüm filoya ücretsiz bakım'; }
    else if (c.id === 'boost') { S.boost.bitis = Math.max(S.boost.bitis, Date.now()) + 15 * 60e3; m = '15 dakika 2 kat gelir'; }
    else if (c.id === 'kaplama') { const k = ['altin', 'mor', 'kirmizi', 'yesil'].find(x => !S.kaplama.sahip[x]); if (k) { S.kaplama.sahip[k] = true; m = G.KAPLAMA[k].ad + ' kaplaması'; } else { S.gem += 50; m = '50 💎'; } }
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
  function cevrimdisiKontrol() {
    if (!S || !S.sonAktif || UI.modalAcik) return;
    const gecen = (Date.now() - S.sonAktif) / 1000;
    S.sonAktif = Date.now();
    if (gecen < 180 || !(S.netSaatlik > 0)) return;
    const tavan = (G.patronAktif(S) ? 12 : 8) * 3600;
    const sn = Math.min(gecen, tavan);
    const kazanc = Math.round(S.netSaatlik * sn / 240 / 100) * 100;
    if (kazanc < 1000) return;
    UI.cevrimdisi = kazanc;
    modal(`<div class="buyuk">💰</div><h2>Sen yokken</h2><p>${sure(sn * 1000)} boyunca ekibin çalıştı ve <b class="ok">${P(kazanc)}</b> kazandı.${gecen > tavan ? `<br><span class="kucuk">Çevrimdışı kazanç en fazla ${tavan / 3600} saat birikir.</span>` : ''}</p>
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
  function ayarSheet() {
    const tog = (k, a) => `<div class="anahtar"><b>${a}</b><button class="tog ${S.ayar[k] ? 'on' : ''}" data-a="ayar" data-x="${k}"></button></div>`;
    return {
      baslik: 'Ayarlar',
      html: `<div class="kart">
          <div class="anahtar"><div><b>Şirket adı</b></div><input data-i="sirketAd" maxlength="24" value="${esc(S.sirket)}" style="max-width:170px"></div>
          ${tog('ses', 'Ses efektleri')}${tog('titresim', 'Titreşim')}${tog('bildirim', 'Bildirimler (kasa doldu, çark hazır)')}
        </div>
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
      case 'zoom': if (x === 'merkez') { const il = G.IL[S.merkezIl]; UI.vb.w = 520; UI.vb.x = il.cx - 260; UI.vb.y = il.cy - UI.vb.h / 2; } else { const cx = UI.vb.x + UI.vb.w / 2, cy = UI.vb.y + UI.vb.h / 2; UI.vb.w *= +x; UI.vb.h *= +x; UI.vb.x = cx - UI.vb.w / 2; UI.vb.y = cy - UI.vb.h / 2; } vbUygula(); break;
      case 'ilAc': ilAc(x); break;
      case 'subeAc': { if (hata(G.subeAc(S, x))) break; G.Ses('para'); G.Titresim('basari'); toast(`${ilAd(x)} şubesi açıldı! Şimdi bir araç al.`, 'basari'); UI.haritaImza = ''; sheetAc(() => ilSheet(x), { canli: true }); kaydet(); break; }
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
      case 'aracAl': { const r = G.aracAl(S, UI.alim.tip, yerCoz(UI.alim.yer), UI.alim.adet, UI.alim.soforlu); if (typeof r === 'string') { hata(r); break; } G.Ses('para'); G.Titresim('basari'); toast(`${r.adet} × ${G.ARAC[UI.alim.tip].ad} filoya katıldı!`, 'basari'); UI.haritaImza = ''; sheetKapat(); kaydet(); break; }
      case 'bakim': if (!hata(G.bakimYap(S, +x))) { toast('Bakım yapıldı.', 'basari'); sheetYenile(); } break;
      case 'topluBakim': { const r = G.topluBakim(S, 60); if (r.n) toast(`${r.n} araca bakım yapıldı · ${P(r.toplam)}`, 'basari'); else hata('Bakım için kasada para yok.'); ekranYenile(true); if (UI.sheet) sheetYenile(); break; }
      case 'kaplamaAta': { const [id, k] = x.split(':'); const ar = S.arac.find(z => z.id === +id); if (ar) ar.kaplama = k; sheetYenile(); break; }
      case 'yenile': if (await onay('Bu araç satılıp yerine aynı tipte sıfır araç alınacak. Onaylıyor musun?', 'Değiştir')) { if (!hata(G.yenile(S, +x))) { toast('Araç yenilendi.', 'basari'); sheetYenile(); } } break;
      case 'aracSat': { const ar = S.arac.find(z => z.id === +x); if (ar && await onay(`${ar.plaka} ${P(G.aracDeger(ar))} karşılığında satılsın mı?`, 'Sat', true)) { G.aracSat(S, +x); toast('Araç satıldı.'); sheetKapat(); UI.haritaImza = ''; } break; }
      case 'topluIseAl': { const n = G.topluIseAl(S); toast(n ? `${n} kişi işe alındı ve araçlara atandı.` : 'Boştaki çalışanlar araçlara atandı.', 'basari'); if (UI.sheet) sheetYenile(); ekranYenile(true); break; }
      case 'ustalar': G.ustalariYerlestir(S); toast('En hızlı kuryeler en yoğun şubelere yerleştirildi.', 'basari'); ekranYenile(true); break;
      case 'zamHerkes': if (await onay(`Herkesin maaşına %5 zam yapılsın mı? Günlük maaş gideri ${P(S.per.reduce((t, p) => t + p.maas, 0) * 0.05)} artar.`, 'Zam yap')) { G.zamYap(S, null, 0.05); toast('Herkese %5 zam yapıldı.', 'basari'); ekranYenile(true); } break;
      case 'zam': G.zamYap(S, +x, 0.1); toast('%10 zam yapıldı.', 'basari'); sheetYenile(); break;
      case 'kov': { const p = S.per.find(z => z.id === +x); if (p && await onay(`${p.ad} işten çıkarılsın mı? ${P(p.maas * 7)} tazminat ödenecek.`, 'Çıkar', true)) { G.kov(S, +x); sheetKapat(); } break; }
      case 'perAc': sheetAc(() => perSheet(+x), { canli: true }); break;
      case 'adaylar': sheetAc(adaySheet); break;
      case 'iseAl': { const p = G.iseAl(S, +x); if (typeof p === 'string') hata(p); else toast(`${p.ad} işe alındı${p.arac ? ' ve bir araca atandı' : ''}.`, 'basari'); sheetYenile(); break; }
      case 'ilanAl': sheetAc(() => ilanAlSheet(+x)); break;
      case 'ilanAlOnay': { const r = G.ikinciElAl(S, +x, yerCoz(UI.ilanYer)); if (typeof r === 'string') { hata(r); break; } G.Ses('para'); toast(r.kusur ? 'Araç alındı ama gizli bir kusuru çıktı, durumu düştü! 😬' : 'İkinci el araç filoya katıldı.', r.kusur ? 'uyari' : 'basari'); sheetKapat(); break; }
      // Ağ
      case 'agSek': UI.ag = x; ekranYenile(true); break;
      case 'hatKurAc': sheetAc(() => hatKurSheet(x || null)); UI.sheet.fn = () => hatKurSheet(); break;
      case 'hatKur': { const h = G.hatKur(S, UI.hatA, x); if (typeof h === 'string') { hata(h); break; } G.Ses('para'); toast('Hat kuruldu! Şimdi hatta bir kamyonet koy.', 'basari'); UI.haritaImza = ''; sheetAc(() => hatSheet(h.id), { canli: true }); kaydet(); break; }
      case 'hatAc': sheetAc(() => hatSheet(+x), { canli: true }); break;
      case 'hatKapat': if (await onay('Hat kapatılsın mı? Hattaki araçlar garaja çekilir (oradan başka bir hatta taşıyabilirsin), sıradaki paketler taşerona devredilir.', 'Kapat', true)) { G.hatKapat(S, +x); sheetKapat(); UI.haritaImza = ''; } break;
      case 'teklifKabul': if (!hata(G.teklifKabul(S, +x))) { toast('Anlaşma imzalandı! 🤝', 'basari'); ekranYenile(true); } break;
      case 'teklifRed': G.teklifReddet(S, +x); ekranYenile(true); break;
      // Finans
      case 'krediCek': if (await onay(`${P(+x)} kredi çekilsin mi? 30 gün boyunca günlük ${P(Math.ceil(+x / 30))} taksit ve faiz ödenir.`, 'Kredi çek')) { if (!hata(G.krediCek(S, +x, 30))) { toast('Kredi kasaya yattı.', 'basari'); ekranYenile(true); } } break;
      case 'krediKapat': if (!hata(G.krediKapat(S, +x))) { toast('Kredi ödendi.', 'basari'); ekranYenile(true); } break;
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
      case 'patronGem': if (G.patronAktif(S) && S.odul.patronTarih !== bugunTarih()) { S.odul.patronTarih = bugunTarih(); S.gem += 30; G.Ses('para'); toast('30 💎 eklendi.', 'basari'); ekranYenile(true); } break;
      case 'gemHarca': gemHarca(x); break;
      case 'kaplama': {
        const kp = G.KAPLAMA[x];
        if (S.kaplama.sahip[x]) { S.kaplama.secili = x; if (await onay(`${kp.ad} yeni araçlarda kullanılacak. Mevcut tüm araçlarına da uygulansın mı?`, 'Hepsine uygula')) S.arac.forEach(ar => { ar.kaplama = x; }); ekranYenile(true); }
        else if (kp.fiyat > 0) { if (S.gem < kp.fiyat) { hata('Yeterli elmas yok.'); break; } if (await onay(`${kp.ad} kaplaması ${kp.fiyat} 💎 karşılığında alınsın mı?`, 'Al')) { S.gem -= kp.fiyat; S.kaplama.sahip[x] = true; S.kaplama.secili = x; G.Ses('para'); ekranYenile(true); } }
        else toast(kp.ozel || 'Bu kaplama satılık değil.');
        break;
      }
      case 'reklamOdul': await reklamOdul(x); break;
      // Görevler
      case 'gorevler': sheetAc(gorevSheet, { canli: true }); break;
      case 'gorevSek': UI.gorevSekme = x; sheetYenile(); break;
      case 'gorevAl': { const g = G.gorevAl(S, +x); if (g) { G.Ses('para'); G.Titresim('basari'); toast(`Görev ödülü: ${g.gem} 💎 + ${P(g.para)}`, 'basari'); } sheetYenile(); break; }
      case 'basarimAl': { const b = G.basarimAl(S, x); if (b) { G.Ses('para'); toast(`🏆 ${b.ad}: +${b.gem} 💎`, 'basari'); } sheetYenile(); break; }
      case 'girisAl': {
        const b = bugunTarih(); if (S.odul.girisTarih === b) break;
        const dun = new Date(Date.now() - 864e5); const dunT = dun.getFullYear() + '-' + String(dun.getMonth() + 1).padStart(2, '0') + '-' + String(dun.getDate()).padStart(2, '0');
        if (S.odul.girisTarih !== dunT) S.odul.girisSira = 0;
        const o = G.GIRIS_ODUL[S.odul.girisSira % 7]; const para = Math.round(Math.max(25000, (S.netSaatlik || 0) * o.para) / 1000) * 1000;
        S.gem += o.gem; G.gelirEkle(S, 'diger', para); S.odul.girisTarih = b; S.odul.girisSira++;
        G.Ses('para'); toast(`Giriş ödülü: ${o.gem} 💎 + ${P(para)}`, 'basari'); sheetYenile(); kaydet(); break;
      }
      case 'carkAc': sheetAc(carkSheet); break;
      case 'carkCevir': carkCevir(x); break;
      case 'olayAc': sheetAc(olaySheet); break;
      case 'olaySec': { const r = G.olaySec(S, +x); if (r && r.hata) { hata(r.hata); break; } sheetKapat(); if (r) modal(`<div class="buyuk">👷</div><p>${esc(r.sonuc)}</p><button class="btn tam" data-a="modalKapat">Tamam</button>`); break; }
      case 'gunRapor': sheetAc(gunRaporSheet); break;
      case 'cevrimdisiAl': { const k = (UI.cevrimdisi || 0) * (+x || 1); G.gelirEkle(S, 'diger', k); UI.cevrimdisi = 0; modalKapat(); G.Ses('para'); toast(`${P(k)} kasaya eklendi.`, 'basari'); kaydet(); break; }
      case 'ayarlar': sheetAc(ayarSheet); break;
      case 'sifirla': if (await onay('Tüm ilerlemen silinecek ve oyun baştan başlayacak. Satın aldığın Reklamsız, Başlangıç Paketi ve Patron Kartı "Satın alımları geri yükle" ile geri gelir; harcanan elmaslar geri gelmez. Emin misin?', 'Sıfırla', true)) { await G.Depo.sil(); S = null; G.S = null; sheetKapat(); UI.vb = null; UI.basIl = null; baslangicEkrani(); } break;
    }
  }
  function el_kilitle(k) { document.body.style.pointerEvents = k ? 'none' : ''; }

  async function reklamOdul(tur) {
    const r = reklamSay();
    if (tur === 'gem' && r.gem >= 8) return;
    if (tur === 'boost' && r.boost >= 3) return;
    const sonuc = await G.Reklam.odullu();
    if (sonuc.hata) { hata(sonuc.hata); return; }
    G.Ses('para'); G.Titresim('basari');
    if (tur === 'gem') { r.gem++; S.gem += 3; toast('+3 💎', 'basari'); }
    else if (tur === 'boost') { r.boost++; S.boost.bitis = Math.max(S.boost.bitis, Date.now()) + 10 * 60e3; toast('10 dakika boyunca gelirler 2 kat!', 'basari'); }
    else if (tur === 'cevrim') { const k = (UI.cevrimdisi || 0) * 2; G.gelirEkle(S, 'diger', k); UI.cevrimdisi = 0; modalKapat(); toast(`${P(k)} kasaya eklendi!`, 'basari'); }
    else if (tur === 'cark') { S.odul.carkReklamTarih = bugunTarih(); sheetYenile(); setTimeout(() => carkCevir('reklam'), 300); }
    else if (tur === 'aday') { G.adayYenile(S); toast('Yeni adaylar geldi.', 'basari'); }
    else if (tur === 'ilan') { G.ikinciElYenile(S); toast('Yeni ilanlar geldi.', 'basari'); }
    else if (tur.startsWith('bakim:')) { G.bakimYap(S, +tur.split(':')[1], true); toast('Ücretsiz bakım yapıldı.', 'basari'); }
    kaydet(); if (UI.sheet) sheetYenile(); ekranYenile(true);
  }
  function gemHarca(id) {
    const fiyat = { aday: 3, ilan: 3 }[id] || (G.ELMAS_MARKET.find(x => x.id === id) || {}).gem;
    if (!fiyat || S.gem < fiyat) { hata('Yeterli elmas yok.'); return; }
    const saatlik = Math.max(25000, S.netSaatlik || 0);
    S.gem -= fiyat;
    if (id === 'aday') G.adayYenile(S);
    else if (id === 'ilan') G.ikinciElYenile(S);
    else if (id === 'boost60') S.boost.bitis = Math.max(S.boost.bitis, Date.now()) + 60 * 60e3;
    else if (id === 'boost240') S.boost.bitis = Math.max(S.boost.bitis, Date.now()) + 240 * 60e3;
    else if (id === 'para') G.gelirEkle(S, 'diger', Math.round(saatlik * 3 / 1000) * 1000);
    else if (id === 'bakim') G.topluBakim(S, 100, true);
    G.Ses('para'); toast('Tamamlandı! 💎 -' + fiyat, 'basari'); kaydet();
    if (UI.sheet) sheetYenile(); ekranYenile(true);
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
    else if (el.dataset.i === 'sirketAd' && S) { S.sirket = el.value.trim().slice(0, 24) || 'Kargo Hattı'; }
  }

  G.addEventListener('DOMContentLoaded', basla);
})(window);
