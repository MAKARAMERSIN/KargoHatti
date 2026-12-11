/* Kargo Hattı · 3D araç galerisi.
   Sayfalarda <div class="g3d" data-g3d="tip|kaplamaRengi|donanım,donanım"></div> yer tutucusu bulunur.
   Tek bir kalıcı WebGL tuvali o yer tutucuya taşınır; sayfa yeniden çizilse de araç dönmeye devam eder.
   Parmakla sağa sola çevrilir, kendiliğinden yavaşça döner. Dışarıya açılan arayüz: window.G3D */
(function () {
  'use strict';
  const T = window.THREE;
  const D = { r: null, sahne: null, kamera: null, arac: null, anahtar: '', aci: 0.6, hiz: 0, surukle: null, calisiyor: false, kap: null, golge: null, kaide: null, son: 0, boy: 6 };

  const destek = () => !!(window.H3D && window.H3D.destek() && window.H3D.tercih() !== '2d');

  // ---------- Malzemeler ----------
  const MC = {};
  function m(renk, o) { const k = renk + JSON.stringify(o || {}); return MC[k] || (MC[k] = new T.MeshStandardMaterial(Object.assign({ color: renk, roughness: 0.5, metalness: 0.15 }, o || {}))); }
  const CAM = () => m('#0d1626', { roughness: 0.08, metalness: 0.9 });
  const LASTIK = () => m('#14161b', { roughness: 0.85, metalness: 0 });
  const JANT = () => m('#c7ccd6', { roughness: 0.25, metalness: 0.85 });
  const KROM = () => m('#d9dee7', { roughness: 0.2, metalness: 0.9 });
  const FAR = () => m('#fff6d8', { emissive: '#fff0c0', emissiveIntensity: 1.2 });
  const STOP = () => m('#ff3b30', { emissive: '#ff2010', emissiveIntensity: 0.9 });
  const KOYU = () => m('#232a36', { roughness: 0.7 });

  function kutu(g, w, h, d, x, y, z, mat, r) { const me = new T.Mesh(new T.BoxGeometry(w, h, d), mat); me.position.set(x, y, z); if (r) me.rotation.set(r[0] || 0, r[1] || 0, r[2] || 0); g.add(me); return me; }
  function teker(g, x, y, z, r, w) {
    const l = new T.Mesh(new T.CylinderGeometry(r, r, w, 20), LASTIK()); l.rotation.z = Math.PI / 2; l.position.set(x, y, z); g.add(l);
    const j = new T.Mesh(new T.CylinderGeometry(r * 0.58, r * 0.58, w + 0.02, 14), JANT()); j.rotation.z = Math.PI / 2; j.position.set(x, y, z); g.add(j);
    const gb = new T.Mesh(new T.CylinderGeometry(r * 0.18, r * 0.18, w + 0.05, 8), KOYU()); gb.rotation.z = Math.PI / 2; gb.position.set(x, y, z); g.add(gb);
  }
  // Kaplama şeridi ve logo kutusu (kargo kasasının yanlarında)
  function serit(g, w, h, d, x, y, z, renk) {
    kutu(g, w + 0.02, h * 0.24, d * 0.94, x, y - h * 0.2, z, m(renk, { roughness: 0.35, metalness: 0.3 }));
    const logo = m('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.15 });
    kutu(g, w + 0.03, h * 0.22, d * 0.22, x, y + h * 0.12, z + d * 0.18, logo);
  }

  // ---------- Modeller (ön taraf +Z) ----------
  function kabin(g, w, h, d, z, y0, renk) {
    kutu(g, w, h, d, 0, y0 + h / 2, z, m(renk, { roughness: 0.32, metalness: 0.35 }));
    kutu(g, w * 0.92, h * 0.42, 0.05, 0, y0 + h * 0.68, z + d / 2 + 0.02, CAM());                    // ön cam
    kutu(g, 0.05, h * 0.36, d * 0.55, w / 2 + 0.02, y0 + h * 0.68, z + d * 0.08, CAM());             // yan camlar
    kutu(g, 0.05, h * 0.36, d * 0.55, -w / 2 - 0.02, y0 + h * 0.68, z + d * 0.08, CAM());
    kutu(g, w * 0.98, h * 0.14, 0.08, 0, y0 + h * 0.16, z + d / 2 + 0.03, KOYU());                    // tampon
    kutu(g, w * 0.55, h * 0.18, 0.06, 0, y0 + h * 0.34, z + d / 2 + 0.04, KROM());                    // ızgara
    kutu(g, w * 0.16, h * 0.1, 0.06, w * 0.36, y0 + h * 0.34, z + d / 2 + 0.05, FAR());
    kutu(g, w * 0.16, h * 0.1, 0.06, -w * 0.36, y0 + h * 0.34, z + d / 2 + 0.05, FAR());
    kutu(g, w + 0.04, h * 0.06, d * 0.98, 0, y0 + h * 0.5, z, m(IKINCI || '#ffffff', { roughness: 0.35 })); // kabin şeridi
    kutu(g, 0.08, 0.35, 0.05, w / 2 + 0.18, y0 + h * 0.72, z + d / 2 - 0.1, KOYU());                 // aynalar
    kutu(g, 0.08, 0.35, 0.05, -w / 2 - 0.18, y0 + h * 0.72, z + d / 2 - 0.1, KOYU());
  }
  function kasa(g, w, h, d, z, y0, renk, don) {
    kutu(g, w, h, d, 0, y0 + h / 2, z, m('#f4f6fa', { roughness: 0.45, metalness: 0.1 }));
    serit(g, w, h, d, 0, y0 + h / 2, z, IKINCI || renk);
    kutu(g, w * 0.96, h * 0.9, 0.04, 0, y0 + h / 2, z - d / 2 - 0.02, m('#dfe3ea'));                 // arka kapı
    kutu(g, 0.04, h * 0.85, 0.04, 0, y0 + h / 2, z - d / 2 - 0.05, KROM());
    kutu(g, w * 0.14, h * 0.07, 0.04, w * 0.4, y0 + 0.35, z - d / 2 - 0.05, STOP());
    kutu(g, w * 0.14, h * 0.07, 0.04, -w * 0.4, y0 + 0.35, z - d / 2 - 0.05, STOP());
    if (don.sogutucu) { kutu(g, w * 0.7, h * 0.32, 0.5, 0, y0 + h * 0.72, z + d / 2 + 0.25, m('#cfd6e2')); kutu(g, w * 0.5, h * 0.18, 0.05, 0, y0 + h * 0.72, z + d / 2 + 0.51, m('#3a6fd0', { emissive: '#1d4fb0', emissiveIntensity: 0.4 })); }
    if (don.raf) kutu(g, w * 0.9, 0.06, d * 0.9, 0, y0 + h + 0.05, z, KROM());
  }
  function ekDonanim(g, w, y, z, don) {
    if (don.kam) kutu(g, 0.22, 0.14, 0.12, 0, y, z, m('#101318', { emissive: '#ff3b30', emissiveIntensity: 0.2 }));
    if (don.nav) { const a = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.6, 6), KOYU()); a.position.set(w * 0.3, y + 0.55, z - 0.4); g.add(a); }
  }

  function moto(renk, don) {
    const g = new T.Group();
    teker(g, 0, 0.32, 0.75, 0.32, 0.18); teker(g, 0, 0.32, -0.7, 0.32, 0.18);
    kutu(g, 0.4, 0.3, 1.5, 0, 0.62, 0, m(renk, { roughness: 0.35, metalness: 0.3 }));
    kutu(g, 0.38, 0.6, 0.35, 0, 0.95, 0.55, m(renk, { roughness: 0.35, metalness: 0.3 }), [-0.3, 0, 0]);
    kutu(g, 0.6, 0.05, 0.05, 0, 1.32, 0.7, KROM());
    kutu(g, 0.15, 0.1, 0.05, 0, 1.12, 0.78, FAR());
    kutu(g, 0.42, 0.12, 0.6, 0, 0.84, -0.25, KOYU());
    kutu(g, 0.7, 0.6, 0.62, 0, 1.18, -0.6, m(renk, { roughness: 0.32, metalness: 0.35 })); serit(g, 0.7, 0.6, 0.62, 0, 1.18, -0.6, IKINCI || '#ffffff');
    return g;
  }
  function van(renk, don, elektrik) {
    const g = new T.Group(); const w = 1.9, y0 = 0.38;
    [[1.35], [-1.15]].forEach(([z]) => { teker(g, w / 2 - 0.12, 0.38, z, 0.38, 0.28); teker(g, -w / 2 + 0.12, 0.38, z, 0.38, 0.28); });
    kutu(g, w, 0.3, 3.8, 0, y0 + 0.1, 0.1, KOYU());
    // tek parça gövde: önde eğik kaput
    const gv = m(renk, { roughness: 0.32, metalness: 0.35 });
    kutu(g, w, 1.75, 2.6, 0, y0 + 1.05, -0.45, gv); serit(g, w, 1.75, 2.6, 0, y0 + 1.05, -0.45, IKINCI || '#ffffff');
    kutu(g, w, 1.25, 1.1, 0, y0 + 0.82, 1.35, gv);
    kutu(g, w * 0.92, 0.6, 0.05, 0, y0 + 1.25, 1.92, CAM(), [-0.35, 0, 0]);
    kutu(g, 0.05, 0.45, 0.8, w / 2 + 0.02, y0 + 1.15, 1.3, CAM()); kutu(g, 0.05, 0.45, 0.8, -w / 2 - 0.02, y0 + 1.15, 1.3, CAM());
    kutu(g, w * 0.98, 0.22, 0.08, 0, y0 + 0.25, 1.92, KOYU());
    kutu(g, 0.3, 0.12, 0.05, 0.62, y0 + 0.62, 1.92, FAR()); kutu(g, 0.3, 0.12, 0.05, -0.62, y0 + 0.62, 1.92, FAR());
    kutu(g, w + 0.03, 0.1, 1.08, 0, y0 + 0.7, 1.35, m(IKINCI || '#ffffff', { roughness: 0.35 }));
    kutu(g, 0.25, 0.12, 0.05, 0.75, y0 + 0.5, -1.77, STOP()); kutu(g, 0.25, 0.12, 0.05, -0.75, y0 + 0.5, -1.77, STOP());
    if (elektrik) { kutu(g, w + 0.04, 0.08, 2.4, 0, y0 + 0.55, -0.45, m('#22d3ee', { emissive: '#0ea5b7', emissiveIntensity: 0.6 })); kutu(g, 0.06, 0.25, 0.25, w / 2 + 0.03, y0 + 0.85, 0.6, m('#22d3ee', { emissive: '#22d3ee', emissiveIntensity: 0.8 })); }
    if (don.sogutucu) kutu(g, 1.2, 0.35, 0.8, 0, y0 + 2.05, -0.4, m('#cfd6e2'));
    if (don.raf) kutu(g, w * 0.9, 0.06, 2.2, 0, y0 + 1.97, -0.45, KROM());
    ekDonanim(g, w, y0 + 1.45, 1.85, don);
    return g;
  }
  function kamyonet(renk, don) {
    const g = new T.Group(); const w = 2.0, y0 = 0.42;
    [1.7, -1.5].forEach(z => { teker(g, w / 2 - 0.1, 0.42, z, 0.42, 0.3); teker(g, -w / 2 + 0.1, 0.42, z, 0.42, 0.3); });
    kutu(g, w * 0.9, 0.3, 4.6, 0, y0 + 0.12, 0.1, KOYU());
    kabin(g, w, 1.55, 1.5, 1.6, y0 + 0.1, renk);
    kasa(g, w + 0.1, 1.9, 3.0, -0.85, y0 + 0.3, renk, don);
    ekDonanim(g, w, y0 + 1.45, 2.3, don);
    return g;
  }
  function kamyon(renk, don) {
    const g = new T.Group(); const w = 2.4, y0 = 0.55;
    [2.6, -1.4, -2.5].forEach(z => { teker(g, w / 2 - 0.12, 0.55, z, 0.55, 0.42); teker(g, -w / 2 + 0.12, 0.55, z, 0.55, 0.42); });
    kutu(g, w * 0.8, 0.35, 6.8, 0, y0 + 0.1, 0, KOYU());
    kabin(g, w, 2.1, 1.9, 2.55, y0 + 0.15, renk);
    kasa(g, w + 0.15, 2.6, 4.9, -1.0, y0 + 0.4, renk, don);
    ekDonanim(g, w, y0 + 1.9, 3.5, don);
    return g;
  }
  function tir(renk, don) {
    const g = new T.Group(); const w = 2.5, y0 = 0.55;
    [4.2, 2.4].forEach(z => { teker(g, w / 2 - 0.12, 0.55, z, 0.55, 0.42); teker(g, -w / 2 + 0.12, 0.55, z, 0.55, 0.42); });
    [-4.2, -5.3, -6.4].forEach(z => { teker(g, w / 2 - 0.12, 0.55, z, 0.55, 0.42); teker(g, -w / 2 + 0.12, 0.55, z, 0.55, 0.42); });
    kutu(g, w * 0.8, 0.35, 3.8, 0, y0 + 0.1, 3.3, KOYU());
    kabin(g, w, 2.4, 2.1, 4.1, y0 + 0.15, renk);
    kutu(g, w * 0.95, 0.55, 1.4, 0, y0 + 2.8, 3.8, m(renk, { roughness: 0.32, metalness: 0.35 }), [0.25, 0, 0]);                        // spoyler
    kutu(g, 0.12, 1.6, 0.12, w / 2 - 0.15, y0 + 2.2, 2.95, KROM()); kutu(g, 0.12, 1.6, 0.12, -w / 2 + 0.15, y0 + 2.2, 2.95, KROM()); // egzoz
    kasa(g, w + 0.1, 2.9, 9.6, -2.4, y0 + 0.55, renk, don);
    ekDonanim(g, w, y0 + 2.0, 5.2, don);
    return g;
  }
  function ucak(renk) {
    const g = new T.Group();
    const govde = new T.Mesh(new T.CylinderGeometry(1.25, 1.1, 15, 24), m('#f1f4f9', { roughness: 0.35, metalness: 0.25 })); govde.rotation.x = Math.PI / 2; govde.position.y = 2.6; g.add(govde);
    const burun = new T.Mesh(new T.SphereGeometry(1.25, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), m('#f1f4f9', { roughness: 0.35, metalness: 0.25 })); burun.rotation.x = Math.PI / 2; burun.scale.set(1, 1.8, 1); burun.position.set(0, 2.6, 7.5); g.add(burun);
    const kuyruk = new T.Mesh(new T.ConeGeometry(1.1, 3.5, 24), m('#f1f4f9')); kuyruk.rotation.x = -Math.PI / 2; kuyruk.position.set(0, 2.9, -9.2); g.add(kuyruk);
    kutu(g, 1.3, 0.35, 0.6, 0, 3.2, 8.3, CAM(), [0.5, 0, 0]);
    kutu(g, 2.6, 0.32, 0.05, 0, 2.7, 0, m(IKINCI || renk, { roughness: 0.3, metalness: 0.3 }));
    const ser = new T.Mesh(new T.CylinderGeometry(1.27, 1.12, 13, 24, 1, true, Math.PI * 0.42, Math.PI * 0.16), m(renk, { roughness: 0.3, metalness: 0.3, side: T.DoubleSide })); ser.rotation.x = Math.PI / 2; ser.position.y = 2.6; g.add(ser);
    kutu(g, 17, 0.28, 2.6, 0, 2.1, 0.5, m('#e6eaf1'), [0, 0, 0]);
    kutu(g, 6.5, 0.22, 1.5, 0, 3.0, -9.6, m('#e6eaf1'));
    kutu(g, 0.25, 3.0, 2.2, 0, 4.4, -9.8, m(renk, { roughness: 0.3, metalness: 0.3 }));
    [-4.2, 4.2].forEach(x => { const mo = new T.Mesh(new T.CylinderGeometry(0.55, 0.6, 2.4, 16), m('#b9c1ce', { metalness: 0.7, roughness: 0.3 })); mo.rotation.x = Math.PI / 2; mo.position.set(x, 1.4, 1.6); g.add(mo); });
    [[0, 0.35, 6.2], [1.1, 0.4, -0.3], [-1.1, 0.4, -0.3]].forEach(([x, r, z]) => teker(g, x, r, z, r, 0.3));
    for (let k = 0; k < 10; k++) { kutu(g, 0.05, 0.22, 0.3, 1.24, 3.1, 5.5 - k * 1.2, CAM()); kutu(g, 0.05, 0.22, 0.3, -1.24, 3.1, 5.5 - k * 1.2, CAM()); }
    return g;
  }
  let IKINCI = null; // kaplamanın ikinci rengi (şeritler); yoksa beyaz ya da ana renk
  function modelKur(tip, renk, don) {
    const [ana, ik] = String(renk).split('/'); renk = ana; IKINCI = ik || null;
    const f = { moto, panelvan: (r, d) => van(r, d, false), epanel: (r, d) => van(r, d, true), kamyonet, kamyon, tir, ucak }[tip] || ((r, d) => van(r, d, false));
    const g = f(renk, don || {});
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const b = new T.Box3().setFromObject(g); const c = b.getCenter(new T.Vector3());
    g.position.x -= c.x; g.position.z -= c.z; // dönme ekseni ortada
    g.userData.boy = Math.max(b.max.x - b.min.x, b.max.z - b.min.z, (b.max.y - b.min.y) * 1.6);
    g.userData.yuk = b.max.y - b.min.y;
    return g;
  }
  // ---------- 3D şube sahnesi ----------
  // p: seviye, merkez, ayirim, depo, kurulum; araclar: [{tip, renk, yerel}] (şubedeki araçlar, en fazla 10)
  function subeSahne(p, araclar) {
    const g = new T.Group(); const sv = p.seviye || 1;
    const W = 12 + sv * 2.6, Dp = 9 + sv * 0.9, H = 4.2 + sv * 0.7;
    // zemin: asfalt alan, park çizgileri, çevre yolu, çimen
    const cim = new T.Mesh(new T.CylinderGeometry(W * 1.55, W * 1.6, 0.3, 48), m('#2d4a2f', { roughness: 0.95 })); cim.position.y = -0.2; cim.receiveShadow = true; g.add(cim);
    const asfalt = new T.Mesh(new T.BoxGeometry(W + 22, 0.1, Dp + 26), m('#3a3f4a', { roughness: 0.92 })); asfalt.position.set(0, -0.02, 3); asfalt.receiveShadow = true; g.add(asfalt);
    const yol = new T.Mesh(new T.TorusGeometry(W * 1.2, 1.6, 4, 64), m('#2e323b', { roughness: 0.9 })); yol.rotation.x = Math.PI / 2; yol.scale.z = 0.05; yol.position.y = 0.02; yol.receiveShadow = true; g.add(yol);
    for (let k = 0; k < 8; k++) kutu(g, 0.12, 0.02, 4, -W / 2 - 6 + k * 0, 0.04, 0, m('#e8e8e8'));
    // bina
    const yapi = new T.Group(); g.add(yapi);
    const st = p.stil || { cephe: '#dde2ea', cati: '#59637a', serit: '#ff7a1a' };
    const ana = kutu(yapi, W, H, Dp, 0, H / 2, -2, m(st.cephe, { roughness: 0.55 }));
    kutu(yapi, W + 0.4, 0.45, Dp + 0.4, 0, H + 0.22, -2, m(st.cati));
    kutu(yapi, W + 0.05, 0.9, Dp + 0.05, 0, H * 0.78, -2, m(st.serit, { emissive: st.serit, emissiveIntensity: st.parla ? 0.9 : 0.25, roughness: 0.4 }));
    // logo kutusu (ön cephe)
    kutu(yapi, Math.min(7, W * 0.4), 1.4, 0.15, 0, H * 0.78 + 1.25, -2 + Dp / 2 + 0.1, m('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.25 }));
    kutu(yapi, 1.1, 1.1, 0.18, -Math.min(7, W * 0.4) / 2 + 0.9, H * 0.78 + 1.25, -2 + Dp / 2 + 0.14, m(st.serit, { emissive: st.serit, emissiveIntensity: 0.5 }));
    // çatı üniteleri ve ışıklık
    for (let k = 0; k < Math.min(6, 1 + sv); k++) kutu(yapi, 1.2, 0.7, 1.2, -W / 2 + 2 + k * (W - 4) / Math.max(1, Math.min(6, 1 + sv) - 1 || 1), H + 0.8, -2 - Dp / 4, m('#aeb6c4', { metalness: 0.6 }));
    kutu(yapi, W * 0.6, 0.1, 1.4, 0, H + 0.5, -2 + Dp / 6, m('#9fd0ff', { emissive: '#4a90e2', emissiveIntensity: 0.35, roughness: 0.1, metalness: 0.5 }));
    // yükleme kapıları ve rampalar (seviyeye göre)
    const kapiN = Math.min(8, 2 + sv); const kapiAra = W / (kapiN + 0.4); const kapilar = [];
    for (let k = 0; k < kapiN; k++) {
      const x = -W / 2 + kapiAra * (k + 0.7);
      kutu(yapi, kapiAra * 0.62, 2.6, 0.12, x, 1.9, -2 + Dp / 2 + 0.06, m('#4a5366', { roughness: 0.6 }));
      for (let s = 0; s < 5; s++) kutu(yapi, kapiAra * 0.62, 0.04, 0.14, x, 0.8 + s * 0.5, -2 + Dp / 2 + 0.08, m('#5f6a80'));
      kutu(yapi, kapiAra * 0.7, 0.8, 1.2, x, 0.4, -2 + Dp / 2 + 0.6, m('#6b7487'));
      kutu(yapi, 0.18, 0.18, 0.06, x, 3.45, -2 + Dp / 2 + 0.1, m(k % 2 ? '#22c55e' : '#f59e0b', { emissive: k % 2 ? '#22c55e' : '#f59e0b', emissiveIntensity: 1 }));
      kapilar.push(x);
    }
    // depo genişlemesi: yan tarafta raf/silo modülleri
    const dp = p.depo || 1;
    for (let k = 1; k < dp; k++) { const ek = kutu(yapi, 4.5, H * 0.85, Dp * 0.7, W / 2 + 2.4 + (k - 1) * 4.8, H * 0.425, -3, m(st.cephe)); kutu(yapi, 4.6, 0.3, Dp * 0.72, W / 2 + 2.4 + (k - 1) * 4.8, H * 0.85 + 0.15, -3, m(st.cati)); ek.userData.ek = true; }
    // ayırım bandı: yandan dışarı uzanan konveyör ve akan paketler
    const paketler = [];
    if (p.ayirim) {
      const bx = -W / 2 - 1.6; kutu(yapi, 1.6, 0.25, Dp + 4, bx, 1.6, 0, m('#2b3240', { metalness: 0.4 }));
      for (let k = -1; k <= 1; k += 2) kutu(yapi, 0.1, 1.6, 0.1, bx + k * 0.6, 0.8, Dp / 2, m('#8a93a6'));
      kutu(yapi, 0.1, 1.6, 0.1, bx, 0.8, -Dp / 2, m('#8a93a6'));
      for (let k = 0; k < 9; k++) { const pk = kutu(yapi, 0.7, 0.55, 0.7, bx, 1.98, 0, m(k % 3 === 0 ? '#c8a26a' : '#d8b57e', { roughness: 0.9 })); pk.userData.u = k / 9; paketler.push({ pk, bx }); }
    }
    // aktarma merkezi: hangar, kule, uçak park yeri
    let radar = null;
    if (p.merkez) {
      const hx = -W / 2 - 12;
      const hangar = new T.Mesh(new T.CylinderGeometry(6, 6, 14, 24, 1, false, 0, Math.PI), m('#c9d1de', { side: T.DoubleSide, metalness: 0.5, roughness: 0.4 }));
      hangar.rotation.z = Math.PI / 2; hangar.rotation.y = Math.PI / 2; hangar.position.set(hx, 0, -4); g.add(hangar);
      kutu(g, 0.2, 5.8, 12, hx, 2.9, -4 + 7, m('#4a5366'));
      kutu(g, 4, 0.03, 30, hx, 0.05, 14, m('#2a2e36'));
      for (let k = 0; k < 6; k++) kutu(g, 0.3, 0.04, 2, hx, 0.08, 4 + k * 4, m('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.3 }));
      const kx = W / 2 + 4 + (dp - 1) * 4.8; kutu(g, 1.2, 12, 1.2, kx, 6, -Dp / 2 - 4, m('#e6ebf3'));
      kutu(g, 3, 1.6, 3, kx, 12.6, -Dp / 2 - 4, m('#7fc4ff', { emissive: '#3a8be0', emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.6 }));
      radar = kutu(g, 2.4, 0.15, 0.4, kx, 14, -Dp / 2 - 4, m('#dfe5ee'));
    }
    // kurulum: yarım bina, iskele ve vinç
    let vinc = null;
    if (p.kurulum) {
      yapi.scale.y = 0.45;
      for (let k = 0; k < 6; k++) kutu(g, 0.15, H * 0.9, 0.15, -W / 2 + k * W / 5, H * 0.45, -2 + Dp / 2 + 1, m('#f5b301'));
      kutu(g, 0.6, 18, 0.6, W / 2 + 3, 9, 2, m('#f5b301'));
      vinc = new T.Group(); vinc.position.set(W / 2 + 3, 18, 2); g.add(vinc);
      kutu(vinc, 16, 0.5, 0.5, -5, 0, 0, m('#f5b301')); kutu(vinc, 0.05, 6, 0.05, -10, -3, 0, KOYU()); kutu(vinc, 1.2, 1, 1.2, -10, -6.2, 0, m('#7a5a2a'));
    }
    // ağaçlar ve çit
    const R = W * 1.45;
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2 + 0.2; const x = Math.cos(a) * R, z = Math.sin(a) * R; const gv = new T.Mesh(new T.CylinderGeometry(0.2, 0.25, 1.6, 6), m('#5b4632')); gv.position.set(x, 0.8, z); g.add(gv); const ys = new T.Mesh(new T.ConeGeometry(1.3, 3, 8), m(k % 2 ? '#2f6b3a' : '#3c7d45', { roughness: 0.9 })); ys.position.set(x, 2.9, z); g.add(ys); }
    // araçlar: büyük olanlar rampaya yanaşır, küçükler yan parka, bir kısmı çevre yolunda dolaşır
    const buyuk = araclar.filter(a => a.tip === 'tir' || a.tip === 'kamyon' || a.tip === 'kamyonet');
    const kucuk = araclar.filter(a => !buyuk.includes(a) && a.tip !== 'ucak');
    const dolasan = [];
    buyuk.slice(0, kapiN).forEach((a, k) => { const md = modelKur(a.tip, a.renk, {}); md.scale.setScalar(a.tip === 'tir' ? 0.75 : 0.85); md.rotation.y = Math.PI; md.position.set(kapilar[k], 0, -2 + Dp / 2 + 1.2 + md.userData.boy * 0.42 * md.scale.x); g.add(md); });
    kucuk.forEach((a, k) => {
      const md = modelKur(a.tip, a.renk, {}); md.scale.setScalar(0.9);
      if (k % 2 === 0) { const s = Math.floor(k / 2); md.rotation.y = Math.PI / 2; md.position.set(W / 2 + 4 + (dp - 1) * 4.8 + 2, 0, Dp / 2 + 4 + s * 3.2); g.add(md); }
      else { const kap = new T.Group(); kap.add(md); md.position.set(0, 0, 0); g.add(kap); dolasan.push({ kap, faz: k * 1.3, hiz: 0.00012 + k * 0.00001 }); }
    });
    if (p.merkez && araclar.some(a => a.tip === 'ucak')) { const u = modelKur('ucak', araclar.find(a => a.tip === 'ucak').renk, {}); u.scale.setScalar(0.9); u.position.set(-W / 2 - 12, 0, 14); g.add(u); }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    cim.castShadow = false; asfalt.castShadow = false; yol.castShadow = false;
    g.userData.anim = t => {
      for (const d of dolasan) { const a = t * d.hiz + d.faz; const r = W * 1.2; d.kap.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); d.kap.rotation.y = -a; }
      for (const { pk } of paketler) { pk.userData.u = (pk.userData.u + 0.0016) % 1; pk.position.z = -Dp / 2 - 2 + pk.userData.u * (Dp + 4); }
      if (radar) radar.rotation.y = t * 0.002;
      if (vinc) vinc.rotation.y = Math.sin(t / 2200) * 0.8;
    };
    g.userData.boy = W * 1.55; g.userData.yuk = H * 1.2; g.userData.sahne = true;
    return g;
  }

  window.G3D_modelKur = modelKur; // şube sahnesi de aynı modelleri kullanır

  // ---------- Sahne ----------
  function golgeDoku() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); return t;
  }
  function kur() {
    const k = (window.H3D && window.H3D.KALITE) ? window.H3D.kaliteBilgi().etkin : 'orta';
    const r = new T.WebGLRenderer({ antialias: k !== 'dusuk', alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, k === 'yuksek' ? 2 : k === 'orta' ? 1.5 : 1));
    r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.1;
    r.shadowMap.enabled = k !== 'dusuk'; r.shadowMap.type = T.PCFSoftShadowMap;
    r.setClearColor(0x000000, 0);
    r.domElement.className = 'g3d-tuval';
    D.r = r;
    const s = new T.Scene(); D.sahne = s;
    D.kamera = new T.PerspectiveCamera(30, 2, 0.5, 500);
    s.add(new T.HemisphereLight('#dbe7ff', '#20283a', 1.3));
    const g = new T.DirectionalLight('#fff4e0', 2.4); g.position.set(6, 12, 8); g.castShadow = true; g.shadow.mapSize.set(1536, 1536); D.isik = g;
    const sc = g.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 60; g.shadow.bias = -0.0005; s.add(g);
    const arka = new T.DirectionalLight('#7fb2ff', 0.9); arka.position.set(-8, 5, -10); s.add(arka);
    // kaide: koyu disk + turuncu ince halka + yumuşak gölge
    D.kaide = new T.Group();
    const disk = new T.Mesh(new T.CylinderGeometry(1, 1.04, 0.12, 64), m('#1b2740', { roughness: 0.6, metalness: 0.3 })); disk.position.y = -0.06; disk.receiveShadow = true; D.kaide.add(disk);
    const halka = new T.Mesh(new T.TorusGeometry(1.03, 0.012, 8, 96), m('#ff7a1a', { emissive: '#ff7a1a', emissiveIntensity: 0.9 })); halka.rotation.x = Math.PI / 2; halka.position.y = 0.005; D.kaide.add(halka);
    D.golge = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: golgeDoku(), transparent: true, depthWrite: false })); D.golge.rotation.x = -Math.PI / 2; D.golge.position.y = 0.01; D.kaide.add(D.golge);
    s.add(D.kaide);
    etkilesim(r.domElement);
  }
  function etkilesim(el) {
    el.style.touchAction = 'pan-y'; // dikey kaydırma sayfayı kaydırır, yatay sürükleme aracı çevirir
    el.addEventListener('pointerdown', e => { D.surukle = { x: e.clientX, aci: D.aci, t: performance.now(), son: e.clientX }; D.hiz = 0; });
    el.addEventListener('pointermove', e => { if (!D.surukle) return; const dx = e.clientX - D.surukle.x; D.aci = D.surukle.aci + dx * 0.012; const n = performance.now(); D.hiz = (e.clientX - D.surukle.son) * 0.012 / Math.max(1, n - D.surukle.t) * 16; D.surukle.son = e.clientX; D.surukle.t = n; });
    const bit = () => { D.surukle = null; }; el.addEventListener('pointerup', bit); el.addEventListener('pointercancel', bit); el.addEventListener('pointerleave', bit);
  }
  function modelDegistir(tip, renk, don, ham) {
    const anahtar = ham || (tip + '|' + renk + '|' + Object.keys(don).sort().join(','));
    if (anahtar === D.anahtar) return; D.anahtar = anahtar;
    if (D.arac) D.sahne.remove(D.arac);
    if (tip === 'sube') { // renk: "seviye,merkez,ayirim,depo,kurulum", don: araç listesi "tip:renk;..."
      const pr = renk.split(','); const [sv, mz, ay, dp, kr] = pr.slice(0, 5).map(Number); const stil = window.BINA && window.BINA[pr[5]];
      const ar = String(don).split(';').filter(Boolean).map(x => { const [tp, rk] = x.split(':'); return { tip: tp, renk: rk }; });
      D.arac = subeSahne({ seviye: sv, merkez: !!mz, ayirim: !!ay, depo: dp, kurulum: !!kr, stil }, ar);
      D.kaide.visible = false;
      // sahnede gölge alanı büyür
      const sc = D.isik.shadow.camera; const r = D.arac.userData.boy * 0.6; sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.far = 200; sc.updateProjectionMatrix(); D.isik.position.set(r * 0.5, r * 1.1, r * 0.7);
    } else {
      D.arac = modelKur(tip, renk, don); D.kaide.visible = true;
      const sc = D.isik.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.far = 60; sc.updateProjectionMatrix(); D.isik.position.set(6, 12, 8);
    }
    D.sahne.add(D.arac);
    const boy = D.arac.userData.boy; D.boy = boy;
    const kr = boy * 0.62; D.kaide.scale.set(kr, 1, kr); D.golge.scale.set(1.7, 1.7, 1);
  }
  function cerceve() {
    const W = D.kap.clientWidth || 300, H = D.kap.clientHeight || 180;
    if (D._w !== W || D._h !== H) { D._w = W; D._h = H; D.r.setSize(W, H, false); D.r.domElement.style.width = W + 'px'; D.r.domElement.style.height = H + 'px'; D.kamera.aspect = W / H; D.kamera.updateProjectionMatrix(); }
    // aracı çerçeveye sığdır
    const boy = D.boy; const yuk = (D.arac && D.arac.userData.yuk) || 2;
    const yar = boy * 0.72; const vf = T.MathUtils.degToRad(D.kamera.fov) / 2; const hf = Math.atan(Math.tan(vf) * D.kamera.aspect);
    const mesafe = Math.max(yar / Math.sin(Math.min(vf * 1.25, hf)), 6);
    const sah = D.arac && D.arac.userData.sahne;
    D.kamera.position.set(0, yuk * 0.5 + mesafe * (sah ? 0.62 : 0.3), mesafe * (sah ? 0.82 : 1));
    D.kamera.lookAt(0, yuk * 0.38, 0);
  }
  function dongu(t) {
    if (!D.calisiyor) return;
    if (!D.r.domElement.isConnected) { D.calisiyor = false; return; }
    requestAnimationFrame(dongu);
    if (document.visibilityState === 'hidden') return;
    const dt = Math.min(64, t - (D.son || t)); D.son = t;
    if (!D.surukle) { if (Math.abs(D.hiz) > 0.0005) { D.aci += D.hiz; D.hiz *= 0.94; } else D.aci += dt * (D.arac && D.arac.userData.sahne ? 0.00012 : 0.00035); }
    if (D.arac) { D.arac.rotation.y = D.aci; if (D.arac.userData.anim) D.arac.userData.anim(t); }
    try { cerceve(); D.r.render(D.sahne, D.kamera); } catch (e) { D.calisiyor = false; }
  }
  // Sayfa çizildikten sonra çağrılır: yer tutucu varsa tuvali oraya taşır
  function bagla(kok) {
    if (!destek()) return;
    const el = (kok || document).querySelector('.g3d[data-g3d]'); if (!el) return;
    if (!D.r) { try { kur(); } catch (e) { return; } }
    const [tip, renk, donS] = el.dataset.g3d.split('|');
    if (tip === 'sube') modelDegistir('sube', renk, donS || '', el.dataset.g3d);
    else { const don = {}; (donS || '').split(',').filter(Boolean).forEach(k => { don[k] = true; }); modelDegistir(tip, renk || '#ff7a1a', don); }
    el.classList.toggle('g3d-sahne', tip === 'sube');
    if (D.r.domElement.parentNode !== el) el.insertBefore(D.r.domElement, el.firstChild);
    el.classList.add('g3d-hazir');
    D.kap = el;
    if (!D.calisiyor) { D.calisiyor = true; D.son = 0; requestAnimationFrame(dongu); }
  }
  window.G3D = { destek, bagla, modelKur };
})();
