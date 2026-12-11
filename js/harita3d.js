/* Kargo Hattı · 3D Türkiye haritası (Three.js).
   81 il kabartma olarak çizilir; şubeler 3D bina, hatlar kavisli yol, araçlar küçük 3D modellerdir.
   Kalite telefonun gücüne göre otomatik ayarlanır; WebGL yoksa oyun 2D haritayı kullanır.
   Dışarıya açılan arayüz: window.H3D */
(function () {
  'use strict';
  const T = window.THREE;
  const KALITE_ANAHTAR = 'kargohatti_grafik_v1';
  // Kalite seviyeleri: piksel oranı, gölge, araç sayısı sınırı, kare hızı
  const KALITE = {
    yuksek: { ad: 'Yüksek', pr: 2, golge: true, hatArac: 6, sehirArac: 6, fps: 60, aa: true },
    orta:   { ad: 'Orta',   pr: 1.5, golge: false, hatArac: 4, sehirArac: 4, fps: 60, aa: true },
    dusuk:  { ad: 'Düşük',  pr: 1, golge: false, hatArac: 2, sehirArac: 2, fps: 30, aa: false }
  };
  // Harita temaları (2D temalarla aynı renkler)
  const TEMA = {
    gece:   { kara: '#1d2b48', deniz: '#0e1a31', sis: '#101d36', kenar: '#3b5584' },
    gunduz: { kara: '#3b5b7a', deniz: '#2a4763', sis: '#36597a', kenar: '#8fb3d6' },
    bozkir: { kara: '#5a4a30', deniz: '#1c1912', sis: '#221e16', kenar: '#a88d5e' },
    orman:  { kara: '#1f4a35', deniz: '#0a1a13', sis: '#0e2219', kenar: '#4f9a73' },
    patron: { kara: '#3a3220', deniz: '#14100a', sis: '#1a150c', kenar: '#c9a24a' }
  };
  const SUBE_RENK = '#9c4416', MERKEZ_RENK = '#b5541b', KURULUM_RENK = '#6e5426';
  const TABAN = 1.4;            // sahipsiz il yüksekliği
  const MX = 500, MZ = 360;     // SVG koordinatlarını sahnenin ortasına taşır

  let destekVar = null, neden = '';
  function destek() {
    if (destekVar !== null) return destekVar;
    try {
      if (!T || !T.WebGLRenderer) { neden = 'Grafik kütüphanesi yüklenemedi.'; destekVar = false; }
      else { const c = document.createElement('canvas'); destekVar = !!(c.getContext('webgl2') || c.getContext('webgl')); if (!destekVar) neden = 'Bu tarayıcı ya da pencere 3D grafiğe (WebGL) izin vermiyor.'; }
    } catch (e) { destekVar = false; neden = 'Bu tarayıcı ya da pencere 3D grafiğe (WebGL) izin vermiyor.'; }
    return destekVar;
  }
  // 3D kurulamazsa bir daha denenmez; oyun 2D haritayla sürer
  function iptal(e) { destekVar = false; neden = '3D başlatılamadı: ' + String((e && e.message) || e).slice(0, 120); D.calisiyor = false; try { if (D.renderer) D.renderer.domElement.remove(); } catch (er) { /* yoksay */ } }
  function tercih() { try { return localStorage.getItem(KALITE_ANAHTAR) || 'oto'; } catch (e) { return 'oto'; } }
  function tercihYaz(v) { try { localStorage.setItem(KALITE_ANAHTAR, v); } catch (e) { /* özel tarama vb. */ } }
  // Otomatik kalite: çekirdek sayısı ve ekran yoğunluğuna göre başlar, kare hızı düşerse bir kademe iner
  function otoKalite() {
    const c = navigator.hardwareConcurrency || 4;
    const mobil = /iPhone|iPad|Android/i.test(navigator.userAgent);
    if (c >= 6) return 'yuksek';
    if (c >= 4 || !mobil) return 'orta';
    return 'dusuk';
  }

  // ---------- Durum ----------
  const D = {
    hazir: false, renderer: null, sahne: null, kamera: null, isik: null, kap: null, etiketKap: null,
    il: {}, ilMesh: [], subeGrup: null, hatGrup: null, aracGrup: null, deniz: null,
    kam: { tx: 0, tz: 0, mesafe: 420, hx: 0, hz: 0, hm: 420, vx: 0, vz: 0 },
    kalite: 'orta', kaliteAd: 'oto', calisiyor: false, sonKare: 0, fpsOrt: 60, fpsSay: 0, fpsZaman: 0,
    imza: '', cb: null, sec: null, tema: 'gece', modeller: null, anim: null, etiketler: {}
  };

  const v3 = (x, y, z) => new T.Vector3(x, y, z);
  const dunya = (cx, cy) => ({ x: cx - MX, z: cy - MZ });

  // ---------- Kurulum ----------
  function kur(kap, cb) {
    if (!destek()) return false;
    D.cb = cb; D.kap = kap;
    try {
      if (!D.hazir) ilkKurulum();
      if (!D.renderer.getContext() || D.renderer.getContext().isContextLost()) throw new Error('WebGL bağlamı alınamadı');
    } catch (e) { iptal(e); return false; }
    kap.appendChild(D.renderer.domElement);
    if (!D.etiketKap) { D.etiketKap = document.createElement('div'); D.etiketKap.className = 'h3d-etiketler'; }
    kap.appendChild(D.etiketKap);
    etkilesim(kap);
    boyutla();
    D.imza = '';
    if (!D.calisiyor) { D.calisiyor = true; requestAnimationFrame(dongu); }
    return true;
  }

  function rendererKur() {
    const k = KALITE[D.kalite];
    if (D.renderer) { D.renderer.dispose(); if (D.renderer.domElement.parentNode) D.renderer.domElement.remove(); }
    const r = new T.WebGLRenderer({ antialias: k.aa, alpha: false, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, k.pr));
    r.outputColorSpace = T.SRGBColorSpace;
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = k.golge; r.shadowMap.type = T.PCFSoftShadowMap;
    r.domElement.className = 'h3d-tuval';
    D.renderer = r;
    if (D.isik) D.isik.castShadow = k.golge;
  }

  function ilkKurulum() {
    const t = tercih(); D.kaliteAd = t; D.kalite = t === 'oto' ? otoKalite() : (KALITE[t] ? t : 'orta');
    rendererKur();
    const s = new T.Scene(); D.sahne = s;
    D.kamera = new T.PerspectiveCamera(38, 1, 2, 4000);
    // Işıklar: gökyüzü/zemin yumuşak ışığı + güneş
    s.add(new T.HemisphereLight('#cfe0ff', '#1a2235', 1.15));
    const g = new T.DirectionalLight('#fff1dc', 2.1); g.position.set(-180, 320, 220);
    g.castShadow = KALITE[D.kalite].golge; g.shadow.mapSize.set(2048, 2048);
    const sc = g.shadow.camera; sc.left = -260; sc.right = 260; sc.top = 260; sc.bottom = -260; sc.near = 10; sc.far = 900; g.shadow.bias = -0.0008;
    s.add(g); s.add(g.target); D.isik = g;
    // Deniz
    D.deniz = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.MeshStandardMaterial({ color: TEMA.gece.deniz, roughness: 0.9, metalness: 0.05 }));
    D.deniz.rotation.x = -Math.PI / 2; D.deniz.position.y = -0.05; D.deniz.receiveShadow = true; s.add(D.deniz);
    s.fog = new T.Fog(TEMA.gece.sis, 500, 1600);
    s.background = new T.Color(TEMA.gece.sis);
    illeriKur();
    D.subeGrup = new T.Group(); D.hatGrup = new T.Group(); D.aracGrup = new T.Group();
    s.add(D.subeGrup, D.hatGrup, D.aracGrup);
    D.modeller = modelleriKur();
    for (const tip in D.modeller) D.aracGrup.add(D.modeller[tip].govde, D.modeller[tip].kabin);
    D.hazir = true;
  }

  // Her il: SVG yolundan kabartma (yükseklik scale ile ayarlanır) + üst kenar çizgisi
  function illeriKur() {
    const yukleyici = new T.SVGLoader();
    for (const i of window.ILLER) {
      const veri = yukleyici.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${i.path}"/></svg>`);
      const sekiller = []; for (const p of veri.paths) sekiller.push(...T.SVGLoader.createShapes(p));
      const geo = new T.ExtrudeGeometry(sekiller, { depth: 1, bevelEnabled: false, curveSegments: 3 });
      geo.translate(-MX, -MZ, 0);
      const mat = new T.MeshStandardMaterial({ color: TEMA.gece.kara, roughness: 0.82, metalness: 0.05, emissive: '#000000' });
      const mesh = new T.Mesh(geo, mat);
      mesh.rotation.x = Math.PI / 2; // SVG y aşağı → dünya z; derinlik aşağı doğru
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.il = i.id;
      const grup = new T.Group(); grup.add(mesh);
      // kenar çizgisi: şekil noktaları (üst yüzde)
      const nk = [];
      for (const sh of sekiller) { const pts = sh.getPoints(3); for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; nk.push(a.x - MX, 0.06, a.y - MZ, b.x - MX, 0.06, b.y - MZ); } }
      const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(nk, 3));
      const cizgi = new T.LineSegments(lg, new T.LineBasicMaterial({ color: TEMA.gece.kenar, transparent: true, opacity: 0.55 }));
      grup.add(cizgi);
      D.sahne.add(grup);
      D.il[i.id] = { grup, mesh, cizgi, h: TABAN, hedefH: TABAN, renk: new T.Color(TEMA.gece.kara), hedefRenk: new T.Color(TEMA.gece.kara), parla: 0, cx: i.cx, cy: i.cy };
      D.ilMesh.push(mesh);
    }
  }

  // ---------- Araç modelleri (alçak poligon, birleşik geometri, örnekli çizim) ----------
  function kutu(w, h, d, x, y, z) { const g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }
  function teker(x, z, r, w) { const g = new T.CylinderGeometry(r, r, w, 10); g.rotateZ(Math.PI / 2); g.translate(x, r, z); return g; }
  function modelleriKur() {
    const M = T.mergeGeometries;
    const tanim = {
      // Model ön tarafı +Z yönüne bakar
      van: {
        govde: M([kutu(1.7, 1.5, 2.6, 0, 1.15, -0.4)]),
        kabin: M([kutu(1.68, 1.05, 1.2, 0, 0.95, 1.45), kutu(1.5, 0.45, 0.06, 0, 1.25, 2.06), teker(-0.8, 1.2, 0.38, 0.3), teker(0.8, 1.2, 0.38, 0.3), teker(-0.8, -1.1, 0.38, 0.3), teker(0.8, -1.1, 0.38, 0.3)])
      },
      kamyon: {
        govde: M([kutu(2.3, 2.3, 4.8, 0, 1.75, -0.9)]),
        kabin: M([kutu(2.2, 1.7, 1.6, 0, 1.35, 2.4), kutu(1.9, 0.6, 0.06, 0, 1.75, 3.21), kutu(2.1, 0.35, 6.8, 0, 0.55, 0.2), teker(-1.05, 2.3, 0.5, 0.4), teker(1.05, 2.3, 0.5, 0.4), teker(-1.05, -2.2, 0.5, 0.4), teker(1.05, -2.2, 0.5, 0.4)])
      },
      tir: {
        govde: M([kutu(2.4, 2.6, 8.4, 0, 1.95, -2.2)]),
        kabin: M([kutu(2.3, 2.0, 1.9, 0, 1.5, 3.4), kutu(2.0, 0.7, 0.06, 0, 1.95, 4.36), kutu(2.2, 0.35, 10.6, 0, 0.55, -0.9), teker(-1.1, 3.4, 0.52, 0.42), teker(1.1, 3.4, 0.52, 0.42), teker(-1.1, -4.6, 0.52, 0.42), teker(1.1, -4.6, 0.52, 0.42), teker(-1.1, -5.8, 0.52, 0.42), teker(1.1, -5.8, 0.52, 0.42)])
      },
      ucak: (() => {
        const govde = new T.CylinderGeometry(1.2, 1.0, 16, 12); govde.rotateX(Math.PI / 2);
        const burun = new T.ConeGeometry(1.2, 3, 12); burun.rotateX(Math.PI / 2); burun.translate(0, 0, 9.5);
        return {
          govde: M([govde, burun]),
          kabin: M([kutu(20, 0.35, 3.2, 0, 0, 0.5), kutu(7, 0.3, 1.8, 0, 0.4, -7), kutu(0.3, 3.2, 2.2, 0, 1.8, -7.2), (() => { const g = new T.CylinderGeometry(0.6, 0.6, 2.6, 10); g.rotateX(Math.PI / 2); g.translate(-4.5, -0.8, 1.2); return g; })(), (() => { const g = new T.CylinderGeometry(0.6, 0.6, 2.6, 10); g.rotateX(Math.PI / 2); g.translate(4.5, -0.8, 1.2); return g; })()])
        };
      })()
    };
    const out = {};
    const kap = 1600;
    for (const tip in tanim) {
      const govde = new T.InstancedMesh(tanim[tip].govde, new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, metalness: 0.1 }), kap);
      const kabin = new T.InstancedMesh(tanim[tip].kabin, new T.MeshStandardMaterial({ color: tip === 'ucak' ? '#e8edf5' : '#2a3242', roughness: 0.6, metalness: 0.2 }), kap);
      govde.instanceMatrix.setUsage(T.DynamicDrawUsage); kabin.instanceMatrix.setUsage(T.DynamicDrawUsage);
      govde.count = 0; kabin.count = 0; govde.castShadow = kabin.castShadow = true; govde.frustumCulled = kabin.frustumCulled = false;
      out[tip] = { govde, kabin, n: 0 };
    }
    return out;
  }
  const tipModel = tip => tip === 'tir' ? 'tir' : tip === 'kamyon' ? 'kamyon' : tip === 'ucak' ? 'ucak' : 'van';

  // ---------- Şube binası ----------
  const ortakMat = {};
  function mat(renk, o) { const k = renk + JSON.stringify(o || {}); return ortakMat[k] || (ortakMat[k] = new T.MeshStandardMaterial(Object.assign({ color: renk, roughness: 0.7, metalness: 0.08 }, o || {}))); }
  function bina(b, stil) {
    const logoRenk = stil.serit;
    const g = new T.Group(); const sv = b.seviye || 1;
    const w = 4.5 + sv * 0.9, d = 3.4 + sv * 0.5, h = 1.6 + sv * 0.45;
    const depo = new T.Mesh(new T.BoxGeometry(w, h, d), mat(stil.cephe)); depo.position.y = h / 2; g.add(depo);
    const cati = new T.Mesh(new T.BoxGeometry(w + 0.3, 0.3, d + 0.3), mat(stil.cati)); cati.position.y = h + 0.15; g.add(cati);
    const serit = new T.Mesh(new T.BoxGeometry(w + 0.02, 0.5, d + 0.02), mat(logoRenk, { emissive: logoRenk, emissiveIntensity: stil.parla ? 0.9 : 0.25 })); serit.position.y = h * 0.72; g.add(serit);
    // yükleme kapıları
    const kapiN = Math.min(5, 1 + Math.floor(sv / 1.5));
    for (let k = 0; k < kapiN; k++) { const kp = new T.Mesh(new T.BoxGeometry(0.9, 1.1, 0.08), mat('#3b4456')); kp.position.set(-w / 2 + (k + 0.75) * (w / (kapiN + 0.5)), 0.6, d / 2 + 0.04); g.add(kp); }
    if (b.merkez) {
      const hangar = new T.Mesh(new T.CylinderGeometry(3.2, 3.2, 7.5, 16, 1, false, 0, Math.PI), mat('#c9d1de', { side: T.DoubleSide }));
      hangar.rotation.z = Math.PI / 2; hangar.rotation.y = Math.PI / 2; hangar.position.set(w / 2 + 4.2, 0, 0); g.add(hangar);
      const kule = new T.Mesh(new T.CylinderGeometry(0.5, 0.7, 7, 8), mat('#e6ebf3')); kule.position.set(-w / 2 - 1.2, 3.5, -d / 2); g.add(kule);
      const kabin = new T.Mesh(new T.CylinderGeometry(1.1, 0.9, 1.1, 8), mat('#7fc4ff', { emissive: '#3a8be0', emissiveIntensity: 0.5 })); kabin.position.set(-w / 2 - 1.2, 7.4, -d / 2); g.add(kabin);
    }
    if (b.kurulum) {
      // inşaat: vinç ve yarım bina
      depo.scale.y = 0.45; depo.position.y = h * 0.225; cati.visible = false; serit.visible = false;
      const direk = new T.Mesh(new T.BoxGeometry(0.35, 8, 0.35), mat('#f5b301')); direk.position.set(w / 2 + 0.8, 4, 0); g.add(direk);
      const kol = new T.Mesh(new T.BoxGeometry(7, 0.3, 0.3), mat('#f5b301')); kol.position.set(w / 2 - 1.5, 7.9, 0); g.add(kol);
      g.userData.vinc = kol;
    }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  // ---------- Hatlar ----------
  function hatEgri(h, S) {
    const a = window.IL[h.a], b = window.IL[h.b]; const A = dunya(a.cx, a.cy), B = dunya(b.cx, b.cy);
    const ha = D.il[h.a] ? D.il[h.a].hedefH : TABAN, hb = D.il[h.b] ? D.il[h.b].hedefH : TABAN;
    const mesafe = Math.hypot(B.x - A.x, B.z - A.z);
    const ucak = window.hattakiAraclar(S, h.id).some(x => x.tip === 'ucak');
    const tepe = Math.max(ha, hb) + (ucak ? 18 + mesafe * 0.22 : 2 + mesafe * 0.07);
    const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2; const dx = B.x - A.x, dz = B.z - A.z; const k = 0.12;
    return { egri: new T.QuadraticBezierCurve3(v3(A.x, ha + 0.4, A.z), v3(mx - dz * k, tepe, mz + dx * k), v3(B.x, hb + 0.4, B.z)), ucak };
  }

  // ---------- Yapı güncelleme (şube/hat değişince) ----------
  function guncelle(S, secIl) {
    if (!D.hazir || !destekVar) return;
    try { guncelleIc(S, secIl); } catch (e) { iptal(e); if (D.cb && D.cb.dustu) D.cb.dustu(); }
  }
  function guncelleIc(S, secIl) {
    const G = window;
    const tema = TEMA[G.etkinTema ? G.etkinTema(S) : 'gece'] || TEMA.gece;
    const temaAd = G.etkinTema ? G.etkinTema(S) : 'gece';
    const subeler = Object.keys(S.sube);
    const imza = temaAd + '|' + (G.etkinBina ? G.etkinBina(S) : '') + '|' + subeler.map(i => i + S.sube[i].seviye + (S.sube[i].merkez ? 'm' : '') + (S.sube[i].kurulum ? 'k' : '')).join(',') + '|' + S.hat.map(h => h.id + ':' + G.hattakiAraclar(S, h.id).map(a => a.tip[0]).join('')).join(',') + '|' + secIl + '|' + G.maxSube(S);
    if (imza === D.imza) return;
    D.imza = imza; D.sec = secIl;
    if (D.tema !== temaAd) {
      D.tema = temaAd;
      D.deniz.material.color.set(tema.deniz); D.sahne.fog.color.set(tema.sis); D.sahne.background.set(tema.sis);
      for (const id in D.il) D.il[id].cizgi.material.color.set(tema.kenar);
    }
    const acilabilir = G.subeSayisi(S) < G.maxSube(S);
    const kara = new T.Color(tema.kara);
    for (const id in D.il) {
      const o = D.il[id]; const b = S.sube[id];
      let renk, h;
      if (b) { renk = new T.Color(b.kurulum ? KURULUM_RENK : b.merkez ? MERKEZ_RENK : SUBE_RENK); h = TABAN + 1.6 + (b.seviye || 1) * 0.55 + (b.merkez ? 1 : 0); }
      else { renk = kara.clone(); if (acilabilir) renk.offsetHSL(0, 0.02, 0.04); else renk.offsetHSL(0, -0.04, -0.03); h = TABAN; }
      if (id === secIl) { renk.offsetHSL(0, 0, 0.12); h += 1.2; }
      o.hedefRenk.copy(renk); o.hedefH = h;
      o.cizgi.material.opacity = b ? 0.95 : 0.5; o.cizgi.material.color.set(b ? '#ffb27a' : tema.kenar);
    }
    // binalar
    D.subeGrup.clear();
    const binaStil = (G.BINA && G.BINA[G.etkinBina ? G.etkinBina(S) : 'standart']) || { cephe: '#d7dde8', cati: '#59637a', serit: '#ff7a1a' };
    for (const il of subeler) {
      const i = G.IL[il]; const p = dunya(i.cx, i.cy); const bg = bina(S.sube[il], binaStil);
      bg.position.set(p.x, D.il[il].hedefH, p.z); bg.rotation.y = (i.plate * 0.7) % (Math.PI / 2) - Math.PI / 4;
      bg.userData.il = il; D.subeGrup.add(bg);
    }
    // hatlar
    D.hatGrup.clear(); D.egriler = {};
    for (const h of S.hat) {
      const { egri, ucak } = hatEgri(h, S); D.egriler[h.id] = egri;
      const bos = !G.hattakiAraclar(S, h.id).length;
      const tup = new T.Mesh(new T.TubeGeometry(egri, 48, ucak ? 0.5 : 0.8, 6, false), mat(bos ? '#56647e' : ucak ? '#7fc4ff' : '#ff9a4a', { emissive: bos ? '#000000' : ucak ? '#2a6fd0' : '#c2561a', emissiveIntensity: bos ? 0 : 0.55, transparent: bos, opacity: bos ? 0.5 : 1 }));
      D.hatGrup.add(tup);
    }
    etiketleriKur(S);
  }

  // ---------- Etiketler (HTML katmanı) ----------
  function etiketleriKur(S) {
    const k = D.etiketKap; if (!k) return;
    k.innerHTML = ''; D.etiketler = {};
    for (const i of window.ILLER) {
      const e = document.createElement('div'); const b = S.sube[i.id];
      e.className = 'h3d-etiket' + (b ? ' sube' : '');
      e.textContent = i.name; k.appendChild(e); D.etiketler[i.id] = { e, sube: !!b };
    }
  }
  const _p = new T.Vector3();
  function etiketleriYerlestir(W, H) {
    const yakin = D.kam.mesafe < 260;
    for (const id in D.etiketler) {
      const o = D.etiketler[id]; const il = D.il[id];
      if (!o.sube && !yakin) { if (o.gor !== false) { o.e.style.display = 'none'; o.gor = false; } continue; }
      const p = dunya(il.cx, il.cy); _p.set(p.x, il.h + (o.sube ? 9 : 1.5), p.z).project(D.kamera);
      if (_p.z > 1 || _p.x < -1.1 || _p.x > 1.1 || _p.y < -1.1 || _p.y > 1.1) { if (o.gor !== false) { o.e.style.display = 'none'; o.gor = false; } continue; }
      if (o.gor !== true) { o.e.style.display = ''; o.gor = true; }
      o.e.style.transform = `translate(${((_p.x + 1) / 2 * W).toFixed(1)}px,${((1 - _p.y) / 2 * H).toFixed(1)}px) translate(-50%,-100%)`;
    }
  }

  // ---------- Kamera ve dokunma ----------
  function kameraUygula() {
    const c = D.kam;
    // Yaklaştıkça kamera daha yatay bakar (sinematik), uzaklaştıkça yukarıdan
    const egim = T.MathUtils.lerp(0.95, 1.18, T.MathUtils.clamp((c.hm - 120) / 900, 0, 1));
    const yuk = Math.sin(egim) * c.hm, ger = Math.cos(egim) * c.hm;
    D.kamera.position.set(c.hx, yuk, c.hz + ger);
    D.kamera.lookAt(c.hx, 0, c.hz);
    if (D.isik) { D.isik.position.set(c.hx - 180, 320, c.hz + 220); D.isik.target.position.set(c.hx, 0, c.hz); }
  }
  function sinirla() { const c = D.kam; c.mesafe = T.MathUtils.clamp(c.mesafe, 70, 1100); c.tx = T.MathUtils.clamp(c.tx, -560, 560); c.tz = T.MathUtils.clamp(c.tz, -320, 320); }
  const _ray = new T.Raycaster(), _v2 = new T.Vector2();
  function yerNokta(cx, cy) { // ekrandaki noktanın deniz düzlemindeki karşılığı
    const r = D.renderer.domElement.getBoundingClientRect();
    _v2.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    _ray.setFromCamera(_v2, D.kamera);
    const t = -_ray.ray.origin.y / _ray.ray.direction.y; return { x: _ray.ray.origin.x + _ray.ray.direction.x * t, z: _ray.ray.origin.z + _ray.ray.direction.z * t };
  }
  function ilBul(cx, cy) {
    const r = D.renderer.domElement.getBoundingClientRect();
    _v2.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    _ray.setFromCamera(_v2, D.kamera);
    const hit = _ray.intersectObjects(D.ilMesh, false)[0];
    if (hit) return hit.object.userData.il;
    const hb = _ray.intersectObjects(D.subeGrup.children, true)[0];
    if (hb) { let o = hb.object; while (o && !o.userData.il) o = o.parent; if (o) return o.userData.il; }
    return null;
  }
  let bagliKap = null;
  function etkilesim(kap) {
    if (bagliKap === kap) return; bagliKap = kap;
    const ptr = new Map(); let bas = null, hareket = false, pinch = null, son = null;
    kap.addEventListener('pointerdown', e => {
      try { kap.setPointerCapture(e.pointerId); } catch (er) { /* yoksay */ }
      ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); D.kam.vx = D.kam.vz = 0;
      if (D.cb && D.cb.dokunma) D.cb.dokunma();
      if (ptr.size === 1) { bas = { x: e.clientX, y: e.clientY, t: performance.now() }; hareket = false; son = { x: e.clientX, y: e.clientY, t: performance.now() }; }
      if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), m: D.kam.mesafe }; }
    });
    kap.addEventListener('pointermove', e => {
      if (!ptr.has(e.pointerId)) return; const once = ptr.get(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptr.size === 2 && pinch) { const [a, b] = [...ptr.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); D.kam.mesafe = pinch.m * pinch.d / Math.max(10, d); hareket = true; sinirla(); return; }
      if (ptr.size === 1 && bas) {
        if (Math.hypot(e.clientX - bas.x, e.clientY - bas.y) > 6) hareket = true;
        if (!hareket) return;
        const p1 = yerNokta(once.x, once.y), p2 = yerNokta(e.clientX, e.clientY);
        const dx = p1.x - p2.x, dz = p1.z - p2.z; D.kam.tx += dx; D.kam.tz += dz; D.kam.hx += dx; D.kam.hz += dz; sinirla();
        const sim = performance.now(); const dt = Math.max(1, sim - son.t); D.kam.vx = dx / dt * 16; D.kam.vz = dz / dt * 16; son = { x: e.clientX, y: e.clientY, t: sim };
      }
    });
    const bitir = e => {
      ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null;
      if (ptr.size === 0 && bas) {
        if (!hareket && performance.now() - bas.t < 500) { const il = ilBul(e.clientX, e.clientY); if (il && D.cb && D.cb.ilTik) D.cb.ilTik(il); D.kam.vx = D.kam.vz = 0; }
        if (performance.now() - son.t > 80) { D.kam.vx = D.kam.vz = 0; }
        bas = null;
      }
    };
    kap.addEventListener('pointerup', bitir); kap.addEventListener('pointercancel', bitir);
    kap.addEventListener('wheel', e => { e.preventDefault(); D.kam.mesafe *= e.deltaY > 0 ? 1.15 : 0.87; sinirla(); }, { passive: false });
  }
  function zoom(k) { D.kam.mesafe *= k; sinirla(); }
  function merkezle(il, mesafe) { const i = window.IL[il]; if (!i) return; const p = dunya(i.cx, i.cy); D.kam.tx = p.x; D.kam.tz = p.z; if (mesafe) D.kam.mesafe = mesafe; D.kam.vx = D.kam.vz = 0; sinirla(); }
  function anindaMerkezle(il, mesafe) { merkezle(il, mesafe); const c = D.kam; c.hx = c.tx; c.hz = c.tz; c.hm = c.mesafe; }

  function boyutla() {
    if (!D.kap || !D.renderer) return;
    const W = D.kap.clientWidth || 390, H = D.kap.clientHeight || 600;
    if (D._w === W && D._h === H) return; D._w = W; D._h = H;
    D.renderer.setSize(W, H, false); D.renderer.domElement.style.width = W + 'px'; D.renderer.domElement.style.height = H + 'px';
    D.kamera.aspect = W / H; D.kamera.updateProjectionMatrix();
  }

  // ---------- Araç animasyonu ----------
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _s = new T.Vector3(1, 1, 1), _pos = new T.Vector3(), _ileri = new T.Vector3(), _yukari = new T.Vector3(0, 1, 0), _renk = new T.Color(), _hedef = new T.Vector3();
  function aracYerlestir(tip, pos, yon, renk, olcek) {
    const md = D.modeller[tip]; if (md.n >= md.govde.instanceMatrix.count) return;
    _hedef.copy(pos).add(yon); _m.lookAt(_hedef, pos, _yukari); _q.setFromRotationMatrix(_m);
    _s.setScalar(olcek); _m.compose(pos, _q, _s);
    md.govde.setMatrixAt(md.n, _m); md.kabin.setMatrixAt(md.n, _m); md.govde.setColorAt(md.n, _renk.set(renk)); md.n++;
  }
  function araclar(S, t) {
    const G = window; const k = KALITE[D.kalite];
    for (const tip in D.modeller) D.modeller[tip].n = 0;
    if (!D.anim || t - D.anim.t > 1000) {
      const hg = {}, sg = {};
      for (const a of S.arac) { if (!a.sofor || a.ariza > 0 || a.teslim) continue; if (a.yer.t === 'h') (hg[a.yer.id] = hg[a.yer.id] || []).push(a); else if (a.yer.t === 's') (sg[a.yer.il] = sg[a.yer.il] || []).push(a); }
      D.anim = { t, hg, sg };
    }
    const renkAl = kp => (G.KAPLAMA[kp] || G.KAPLAMA.standart).renk;
    // ölçek: uzaktan bakınca araçlar biraz büyütülür ki görünsün
    const olc = T.MathUtils.clamp(D.kam.hm / 150, 1, 5);
    for (const h of S.hat) {
      const egri = D.egriler && D.egriler[h.id]; if (!egri) continue;
      const ar = D.anim.hg[h.id] || []; const n = Math.min(k.hatArac, ar.length);
      for (let i = 0; i < n; i++) {
        const sd = G.seferDurum(S, ar[i]); if (!sd) continue;
        const ileri = sd.asama === 'yolda' ? sd.nereden === h.a : sd.yer !== h.a;
        let u = sd.asama === 'yolda' ? (ileri ? sd.ilerleme : 1 - sd.ilerleme) : (sd.yer === h.a ? 0.02 : 0.98);
        u = T.MathUtils.clamp(u, 0.01, 0.99);
        egri.getPointAt(u, _pos); egri.getTangentAt(u, _ileri); if (!ileri) _ileri.negate();
        const tip = tipModel(ar[i].tip);
        if (tip !== 'ucak') { _pos.y += 0.3; _ileri.y *= 0.4; _ileri.normalize(); }
        // gidiş ve dönüş yolları yan yana: şeridi sağa kaydır
        const yan = new T.Vector3(_ileri.z, 0, -_ileri.x).normalize().multiplyScalar(tip === 'ucak' ? 0 : -0.7 * olc);
        _pos.add(yan);
        aracYerlestir(tip, _pos, _ileri, renkAl(ar[i].kaplama), (tip === 'ucak' ? 0.7 : tip === 'van' ? 0.6 : 0.45) * olc);
      }
    }
    // şehir içi araçlar şubenin etrafında tur atar
    for (const il in S.sube) {
      const i = G.IL[il]; const p = dunya(i.cx, i.cy); const ar = (D.anim.sg[il] || []).slice(0, k.sehirArac); const hh = D.il[il].h;
      ar.forEach((a, j) => {
        const r = (7 + (j % 3) * 2.5) * Math.min(3.2, olc * 0.75); const hiz = 1 / (5200 + j * 600); const ang = t * hiz * Math.PI * 2 + j * 1.7;
        _pos.set(p.x + Math.cos(ang) * r, hh + 0.05, p.z + Math.sin(ang) * r * 0.75);
        _ileri.set(-Math.sin(ang), 0, Math.cos(ang) * 0.75).normalize();
        aracYerlestir('van', _pos, _ileri, renkAl(a.kaplama), 0.5 * Math.min(3.5, olc));
      });
    }
    for (const tip in D.modeller) { const md = D.modeller[tip]; md.govde.count = md.kabin.count = md.n; md.govde.instanceMatrix.needsUpdate = md.kabin.instanceMatrix.needsUpdate = true; if (md.govde.instanceColor) md.govde.instanceColor.needsUpdate = true; }
  }

  // ---------- Ana döngü ----------
  function dongu(t) {
    if (!D.calisiyor) return;
    requestAnimationFrame(dongu);
    const k = KALITE[D.kalite];
    if (!D.renderer.domElement.isConnected || document.visibilityState === 'hidden') { D.sonKare = t; return; }
    const aralik = 1000 / k.fps; if (t - D.sonKare < aralik - 2) return;
    const dt = Math.min(100, t - D.sonKare || 16); D.sonKare = t;
    // kare hızı ölçümü: otomatik kalitede 3 sn boyunca 40'ın altı → bir kademe in
    D.fpsOrt = D.fpsOrt * 0.95 + (1000 / dt) * 0.05;
    if (D.kaliteAd === 'oto' && D.kalite !== 'dusuk' && t - D.fpsZaman > 3000) { D.fpsZaman = t; if (D.fpsOrt < (k.fps === 60 ? 40 : 22)) kaliteDegistir(D.kalite === 'yuksek' ? 'orta' : 'dusuk', true); }
    boyutla();
    const S = D.cb && D.cb.durum ? D.cb.durum() : null; if (!S) return;
    // kamera: hedefe yumuşak yaklaşma + kaydırma ataleti
    const c = D.kam; if (Math.abs(c.vx) + Math.abs(c.vz) > 0.01) { c.tx += c.vx; c.tz += c.vz; c.vx *= 0.9; c.vz *= 0.9; sinirla(); }
    const a = 1 - Math.pow(0.0015, dt / 1000);
    c.hx += (c.tx - c.hx) * a; c.hz += (c.tz - c.hz) * a; c.hm += (c.mesafe - c.hm) * a;
    kameraUygula();
    // il yükseklik/renk geçişleri
    const b = 1 - Math.pow(0.02, dt / 1000);
    for (const id in D.il) {
      const o = D.il[id];
      if (Math.abs(o.h - o.hedefH) > 0.01) { o.h += (o.hedefH - o.h) * b; o.mesh.scale.z = o.h; o.grup.position.y = o.h; }
      else if (o.mesh.scale.z !== o.hedefH) { o.h = o.hedefH; o.mesh.scale.z = o.h; o.grup.position.y = o.h; }
      o.mesh.material.color.lerp(o.hedefRenk, b);
      const sube = S.sube[id]; o.mesh.material.emissive.set(sube ? (sube.kurulum ? '#5a3a00' : '#4a1a00') : '#000000');
      o.mesh.material.emissiveIntensity = sube && sube.kurulum ? 0.25 + 0.25 * Math.sin(t / 400) : sube ? 0.18 : 0;
    }
    const bo = T.MathUtils.clamp(c.hm / 220, 1, 3.2);
    for (const bg of D.subeGrup.children) { bg.position.y = D.il[bg.userData.il].h; bg.scale.setScalar(bo); if (bg.userData.vinc) bg.userData.vinc.rotation.y = Math.sin(t / 1500) * 0.6; }
    try { araclar(S, t); D.renderer.render(D.sahne, D.kamera); } catch (e) { iptal(e); if (D.cb && D.cb.dustu) D.cb.dustu(); return; }
    if (!D._etkSay || ++D._etkSay % 2) etiketleriYerlestir(D._w, D._h); D._etkSay = D._etkSay || 1;
  }

  function kaliteDegistir(yeni, oto) {
    if (!KALITE[yeni]) return;
    D.kalite = yeni; if (!oto) { D.kaliteAd = yeni; tercihYaz(yeni); }
    const kap = D.renderer && D.renderer.domElement.parentNode;
    rendererKur(); D._w = D._h = 0;
    if (kap) { kap.insertBefore(D.renderer.domElement, kap.firstChild); boyutla(); }
    D.sahne.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  }
  function kaliteAyarla(v) { // 'oto' | 'yuksek' | 'orta' | 'dusuk'
    tercihYaz(v); D.kaliteAd = v;
    if (D.hazir) kaliteDegistir(v === 'oto' ? otoKalite() : v, v === 'oto');
  }

  window.H3D = {
    destek, neden: () => neden, kur, guncelle, zoom, merkezle, anindaMerkezle, kaliteAyarla,
    tercih, tercihYaz, KALITE,
    kaliteBilgi: () => ({ ayar: D.kaliteAd, etkin: D.kalite, fps: Math.round(D.fpsOrt) }),
    kamera: () => D.kam, _D: D
  };
})();
