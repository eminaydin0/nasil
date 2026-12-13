-- Türkçe karakterli oyun slug'larını ASCII'ye çevirir (pişti → pisti, düz-okey → duz-okey ...).
-- Supabase SQL Editor'de bir kez çalıştırın; tekrar çalıştırmak zararsızdır.
--
-- ÖNCE kodun (slug yönlendirmesi) canlıda olduğundan emin olun. O kod eski adresi
-- yeni slug'a 301 ile gönderir, bu yüzden SQL'den sonra hiçbir sayfa 404 vermez.
-- Yorumlar, oylar, favoriler ve görüntülenmeler game_id'ye bağlı; slug değişince kaybolmaz.
-- SQL'den sonra bir deploy gerekir: sitemap ve statik sayfalar yeni slug'larla yeniden üretilir.

BEGIN;

WITH mapping(old_slug, new_slug) AS (
  VALUES
    ('çanak',          'canak'),
    ('dost-kazığı',    'dost-kazigi'),
    ('satranç',        'satranc'),
    ('papaz-kaçtı',    'papaz-kacti'),
    ('gömmeli-batak',  'gommeli-batak'),
    ('eşli-batak',     'esli-batak'),
    ('pişti',          'pisti'),
    ('perişan-okey',   'perisan-okey'),
    ('düz-okey',       'duz-okey'),
    ('uzun-eşek',      'uzun-esek'),
    ('beş-taş',        'bes-tas'),
    ('körebe',         'korebe'),
    ('saklambaç',      'saklambac')
)
UPDATE games g
SET slug = m.new_slug
FROM mapping m
WHERE g.slug = m.old_slug
  -- Hedef slug başka bir kayıtta kullanılıyorsa o satırı atla (UNIQUE ihlali olmasın)
  AND NOT EXISTS (SELECT 1 FROM games x WHERE x.slug = m.new_slug);

-- Kontrol: boş dönmeli. Satır dönerse o slug'lar çakışma yüzünden değişmedi.
SELECT slug, name FROM games WHERE slug ~ '[^a-z0-9-]';

COMMIT;
