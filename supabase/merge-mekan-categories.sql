-- =====================================================
-- KATEGORİ — "Dış Mekan / İç Mekan" ve "İç Mekan / Dış Mekan" kopyalarını birleştir
-- Supabase SQL Editor'da bir kez çalıştırın, ardından deploy edin
--
-- İki ad da categories tablosunda yok; yalnız 3 oyunun category alanında duruyor
-- (körebe, bes-tas, birdirbir) ve her biri 1-2 oyunluk ayrı kategori sayfası üretiyor.
-- Benzer sokak oyunları (saklambaç, sek sek, istop…) "Geleneksel Oyunlar"da.
-- Eski adresler vercel.json'da /kategori/geleneksel-oyunlar'a 301 ile gidiyor.
-- =====================================================

UPDATE public.games
SET category = 'Geleneksel Oyunlar'
WHERE category IN ('Dış Mekan / İç Mekan', 'İç Mekan / Dış Mekan');

-- Geri almak için:
-- UPDATE public.games SET category = 'Dış Mekan / İç Mekan' WHERE slug = 'korebe';
-- UPDATE public.games SET category = 'İç Mekan / Dış Mekan' WHERE slug IN ('bes-tas', 'birdirbir');
