/* Tarayıcıdaki eski sürüm: App Store'da 2.0 ya da üstü yayına girince oyun durur ve güncelleme sayfası açılır. Kayıt silinmez. Telefon uygulamasında çalışmaz. */
(function (G) {
  'use strict';
  if (G.Capacitor && G.Capacitor.isNativePlatform && G.Capacitor.isNativePlatform()) return;
  var A = 'kargohatti_web_kapandi', EN_AZ = 2, git = function () { G.location.replace('guncelle.html'); };
  try { if (G.localStorage.getItem(A) === '1') return git(); } catch (e) { /* depolama kapalı */ }
  function bak() {
    if (!G.fetch) return;
    G.fetch('https://itunes.apple.com/tr/lookup?id=6844179594', { credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (v) {
      var x = v && v.results && v.results[0]; if (!x || x.bundleId !== 'com.makaramersin.kargohatti' || !(parseInt(x.version, 10) >= EN_AZ)) return;
      try { G.localStorage.setItem(A, '1'); } catch (e) { /* bir sonraki açılışta yeniden bakılır */ } git();
    }).catch(function () { /* mağaza okunamadı: oyun sürer */ });
  }
  bak(); setInterval(bak, 30 * 60e3);
})(window);
