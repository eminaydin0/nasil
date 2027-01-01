-- =====================================================
-- OYUNLAR VE İLETİŞİM MESAJLARI GÜVENLİĞİ (bir kez çalıştır; tekrar çalıştırılabilir)
--
-- games:            herkes okur, yalnız giriş yapmış admin ekler / değiştirir / siler
-- contact_messages: herkes mesaj gönderir, yalnız giriş yapmış admin okur / işaretler / siler
--
-- Analitikte kurulan admin oturumunu (is_admin_request) kullanır. Site kodunda değişiklik gerekmez.
-- Çalıştırdıktan sonra panel boş görünürse çıkış yapıp yeniden giriş yap.
-- =====================================================
BEGIN;

DO $$
BEGIN
  IF to_regprocedure('public.is_admin_request()') IS NULL THEN
    RAISE EXCEPTION 'Önce secure-analytics-1-admin-login.sql çalıştırılmalı';
  END IF;
END $$;

-- İki tablodaki eski politikaların hepsi (adı ne olursa olsun) kalkar
DO $$
DECLARE p RECORD;
BEGIN
  FOR p IN
    SELECT tablename, policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename IN ('games', 'contact_messages')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
END $$;

ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Herkes okur" ON public.games
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Yalnız admin ekler" ON public.games
  FOR INSERT TO anon, authenticated WITH CHECK ((SELECT public.is_admin_request()));
CREATE POLICY "Yalnız admin değiştirir" ON public.games
  FOR UPDATE TO anon, authenticated USING ((SELECT public.is_admin_request())) WITH CHECK ((SELECT public.is_admin_request()));
CREATE POLICY "Yalnız admin siler" ON public.games
  FOR DELETE TO anon, authenticated USING ((SELECT public.is_admin_request()));

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Herkes mesaj gönderir" ON public.contact_messages
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Yalnız admin okur" ON public.contact_messages
  FOR SELECT TO anon, authenticated USING ((SELECT public.is_admin_request()));
CREATE POLICY "Yalnız admin işaretler" ON public.contact_messages
  FOR UPDATE TO anon, authenticated USING ((SELECT public.is_admin_request())) WITH CHECK ((SELECT public.is_admin_request()));
CREATE POLICY "Yalnız admin siler" ON public.contact_messages
  FOR DELETE TO anon, authenticated USING ((SELECT public.is_admin_request()));

COMMIT;

-- Kontrol: games için 4, contact_messages için 4 satır görünmeli
SELECT tablename, policyname, cmd FROM pg_policies
WHERE schemaname = 'public' AND tablename IN ('games', 'contact_messages')
ORDER BY tablename, cmd;
