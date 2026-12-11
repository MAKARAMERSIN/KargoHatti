// Kod kontrolü: oyunda genel nesne window'un kendisidir (G = window). 'window.G' diye bir nesne yoktur.
// Arayüz testleri window.G'yi test için tanımladığından bu hata orada görünmez; burada yakalanır.
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'js'); let hata = 0;
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.js')) continue;
  const satirlar = fs.readFileSync(path.join(dir, f), 'utf8').split('\n');
  satirlar.forEach((s, i) => { if (/window\.G\b/.test(s)) { hata++; console.log(`✗ ${f}:${i + 1}: window.G kullanılmış (oyunda G = window)`); } });
}
console.log(hata ? `Kod kontrolü: ${hata} sorun` : 'Kod kontrolü: sorun yok');
process.exit(hata ? 1 : 0);
