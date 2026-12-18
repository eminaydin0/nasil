# İsim Şehir kelime doğrulama

## Akış

Tur bitince masayı kuran telefon, cevapları tek istekle `validate-words` Edge Function'ına gönderir.
Fonksiyon her cevabı şu sırayla kontrol eder:

1. **Boş mu, harfe uyuyor mu?** Bu adım hoşgörülüdür: `IZMIR` İ turunda, `Cesme` Ç turunda geçer.
2. **Sözlükte var mı?** (`word_dictionary`) I/İ ve C/Ç gibi farkları sözlükteki `starting_letter` çözer. Örneğin İ turunda yazılan `Isparta` geçmez.
3. **Anlamsız mı?** `Epldlljs` gibi yazılar AI'a gönderilmeden elenir.
4. **Daha önce karar verilmiş mi?** `word_suggestions` hem AI cache'i hem de yönetici kuyruğu olarak çalışır.
5. **Gemini.** Bilinmeyen kelimeler tek istekte toplu sorulur. Oyuncu en fazla 4,5 sn bekler. AI daha uzun sürerse cevap `checking` olur; iş arka planda biter ve telefon birkaç saniye sonra yeniden sorar.

Sonuç dört durumdan biridir:

- `valid`: puan alır.
- `invalid`: 0 puan.
- `review`: AI emin değil ya da AI kapalı. Varsayılan puan 0'dır; hakem kabul edebilir.
- `checking`: kontrol sürüyor.

Masayı kuran kişi hakemdir: bir cevaba dokunarak kararı tersine çevirebilir.

Karşılaştırma `foldWord` ile yapılır, bu yüzden "Emin", "emın", "EMİN" ve "EMIN" aynı cevap sayılır. Orijinal yazılış ekranda olduğu gibi kalır.

Fonksiyona ulaşılamazsa oyun durmaz; eski kural geçerli olur: harfe uyan cevap sayılır, hakem düzeltir.

Puanlar masayı kuran telefonda `roundScores` ile hesaplanır. Misafirler yalnızca cevap gönderir; kelime kararlarını ise sunucu verir.

## Dosyalar

| Dosya | Ne yapar |
| --- | --- |
| `supabase/functions/_shared/wordRules.js` | Normalizasyon, kategori anahtarı, harf ve anlamsızlık kuralları. Tarayıcı, Edge Function ve testler bu dosyayı ortak kullanır. |
| `supabase/functions/_shared/wordEngine.js` | Doğrulama sırası, Gemini istemi ve yanıtının okunması (saf mantık, testli) |
| `supabase/functions/_shared/wordDeps.ts` | Supabase sorguları ve Gemini REST çağrısı |
| `supabase/functions/validate-words` | Oyun sırasında doğrulama |
| `supabase/functions/word-admin` | Admin paneli arka ucu (sunucuda şifre doğrulamalı token) |
| `supabase/create-word-validation.sql` | Tablolar, indexler, RLS, sunucu fonksiyonları |
| `supabase/seed/words/*.txt` / `*.csv` → `npm run build:words` → `supabase/seed/sql/word-dictionary-NN.sql` | Başlangıç sözlüğü (10 bin satırlık parçalar) |
| `npm run import:geonames` | GeoNames şehirlerini bir kez indirip `sehir.geonames.csv` yazar (oyun API'ye hiç gitmez) |
| `src/lib/ishGame.js`, `src/lib/ishWords.js`, `isim-sehir-hayvan/useWordChecks.js` | Oyun tarafı |
| `src/components/admin/WordManager.jsx` | Admin → Kelime Yönetimi |

## Kurulum

```bash
# 1. SQL Editor'de sırayla çalıştır:
#    supabase/create-word-validation.sql
#    supabase/seed/sql/word-dictionary-01.sql … word-dictionary-05.sql

# 2. Secret'lar
supabase secrets set GEMINI_API_KEY=... WORD_GEMINI_MODEL=gemini-flash-lite-latest

# 3. Fonksiyonlar
supabase functions deploy validate-words
supabase functions deploy word-admin
```

Model adını ve günlük sınırı [AI Studio rate limit](https://aistudio.google.com/rate-limit) sayfasındaki güncel ücretsiz kotaya göre ayarlayın. Ücretsiz kota model başınadır. `WORD_GEMINI_FALLBACK_MODELS` içindeki modeller, ilki dolunca sırayla denenir.

## Sözlüğe kelime eklemek

- **Tek tek ya da toplu:** Admin → Kelime Yönetimi → Kelime ekle.
- **Dosyadan:** `supabase/seed/words/<kategori>.txt` dosyasına her satıra bir kelime yazın, `npm run build:words` çalıştırın, ardından seed SQL parçalarını tekrar çalıştırın. Var olan kelimeler atlanır.
- **Dış kaynak:** `<kategori>.<kaynak>.csv` biçiminde eklenir; yalnız ilk sütun okunur. Önce elle hazırlanmış `.txt` dosyaları okunur; CSV yalnız eksikleri tamamlar. Türk alfabesi dışı harf içeren, anlamsız görünen ya da var olan bir kelimenin Türkçe karaktersiz çeşidi olan satırlar alınmaz.
  - `sehir.geonames.csv`: [GeoNames](https://www.geonames.org) `cities15000` (nüfus ≥ 15 bin ya da başkent) + Türkçe adlar (Londra, Münih). Lisans CC BY 4.0; atıf İsim Şehir ayarlarında. `npm run import:geonames` ile yenilenir; indirilen dosyalar `.cache/geonames/` altında durur (~210 MB, git'e girmez). Sıradan kelimeyle aynı adı taşıyan küçük yerler (Kalem, Elma…), ülke adı taşıyan başkent dışı kasabalar ve GeoNames bakım kayıtları alınmaz. Türkiye'deki yerler her zaman alınır.
  - `isim.turkce_isimler.csv`: [niyazikemer/turkce_isimler](https://github.com/niyazikemer/turkce_isimler). Repoda lisans dosyası yok. Güncellemek için dosyanın yerine yenisini koyup `npm run build:words` çalıştırmak yeterli.

## Testler

`npm run test:party` komutu `tests/ishWords.test.js` dosyasını da çalıştırır. Bu dosyada normalizasyon, sözlük, cache, kota, zaman aşımı, eş zamanlı claim ve puanlama senaryoları var.
