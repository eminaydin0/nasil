-- =====================================================
-- HABERLER — updated_at yalnız içerik değişince değişsin
-- Supabase SQL Editor'da bir kez çalıştırın
--
-- Sorun: increment_news_view her görüntülenmede satırı günceller, genel
-- update_updated_at_column tetikleyicisi de updated_at'i "şimdi" yapar. Bu yüzden
-- haber sayfasındaki "Güncellendi" tarihi ve şemadaki dateModified son görüntülenme
-- zamanını gösterir.
-- =====================================================

-- 1) Yalnız view_count değiştiyse updated_at'e dokunma
CREATE OR REPLACE FUNCTION public.news_touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF (to_jsonb(NEW) - 'view_count' - 'updated_at') IS DISTINCT FROM (to_jsonb(OLD) - 'view_count' - 'updated_at') THEN
    NEW.updated_at = timezone('utc'::text, now());
  ELSE
    NEW.updated_at = OLD.updated_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_news_posts_updated_at ON public.news_posts;

-- 2) Mevcut değerler görüntülenme zamanı; gerçek düzenleme tarihi bilinmediği için
--    yayın tarihine çekilir (tetikleyici yokken, yoksa "şimdi" yazılırdı)
UPDATE public.news_posts
SET updated_at = COALESCE(published_at, created_at)
WHERE updated_at IS DISTINCT FROM COALESCE(published_at, created_at);

-- 3) Yeni tetikleyici
CREATE TRIGGER update_news_posts_updated_at
  BEFORE UPDATE ON public.news_posts
  FOR EACH ROW EXECUTE FUNCTION public.news_touch_updated_at();
