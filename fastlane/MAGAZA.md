# App Store sayfası (Türkçe)

- `metadata/tr/` : ad, alt başlık, açıklama, anahtar kelimeler, tanıtım metni, destek ve gizlilik adresleri
- `screenshots/tr/` : 6.7" iPhone (1290×2796) tanıtım kareleri. Yeniden üretmek için: `python3 -I tools/magaza_ekran.py /tmp/magaza` ve kareleri buraya kopyala.
- Yüklemek için GitHub → Actions → **App Store sayfası** → Run workflow. Uygulama yüklemez, incelemeye göndermez.
- İlk sürümde "Bu sürümdeki yenilikler" alanı olmadığı için `release_notes.txt` yoktur; 1.1 ile eklenecek.
