-- =====================================================
-- ANALİTİK GÜVENLİĞİ — 2. ADIM (yeni site yayında ve panele giriş yapabiliyorken çalıştır)
-- Ziyaret kayıtlarını ve admin hesaplarını dışarıya kapatır. Tekrar çalıştırılabilir.
--
-- Site kayıt yazmaya devam eder; okumayı yalnız giriş yapmış admin yapar.
-- admin_users da kapanmak zorunda: açık kalırsa biri şifre özetini değiştirip admin olarak girebilir.
-- =====================================================
BEGIN;

DO $$
BEGIN
  IF to_regprocedure('public.is_admin_request()') IS NULL THEN
    RAISE EXCEPTION 'Önce secure-analytics-1-admin-login.sql çalıştırılmalı';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.admin_sessions WHERE expires_at > now()) THEN
    RAISE EXCEPTION 'Henüz yeni sistemle giriş yapılmamış. Siteyi yayınla, panele giriş yap, sonra tekrar çalıştır.';
  END IF;
END $$;

-- Üç tablodaki eski politikaların hepsi (adı ne olursa olsun) kalkar
DO $$
DECLARE p RECORD;
BEGIN
  FOR p IN
    SELECT tablename, policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename IN ('analytics_events', 'admin_users', 'admin_login_attempts')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
END $$;

-- 1) Ziyaret kayıtları: herkes yazar, yalnız admin okur
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Herkes kayıt yazar" ON public.analytics_events
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Yalnız admin okur" ON public.analytics_events
  FOR SELECT TO anon, authenticated USING ((SELECT public.is_admin_request()));

-- 2) Bu tablodan beslenen görünümler kuralı atlamasın
DO $$
DECLARE v RECORD;
BEGIN
  FOR v IN
    SELECT DISTINCT c.oid::regclass AS name
    FROM pg_depend d
    JOIN pg_rewrite r ON r.oid = d.objid
    JOIN pg_class c ON c.oid = r.ev_class AND c.relkind = 'v'
    JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
    WHERE d.classid = 'pg_rewrite'::regclass
      AND d.refobjid = 'public.analytics_events'::regclass
  LOOP
    EXECUTE format('ALTER VIEW %s SET (security_invoker = true)', v.name);
  END LOOP;
END $$;

-- 3) Admin hesapları ve giriş denemeleri: dışarıdan hiç erişilmez (giriş admin_login ile yapılır)
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_login_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_users, public.admin_login_attempts FROM PUBLIC, anon, authenticated;

COMMIT;

-- Kontrol: analytics_events için 2 satır (INSERT, SELECT) görünmeli, admin_users için hiç
SELECT tablename, policyname, cmd FROM pg_policies
WHERE schemaname = 'public' AND tablename IN ('analytics_events', 'admin_users', 'admin_login_attempts');

-- =====================================================
-- 3. ADIM — ŞİFREYİ DEĞİŞTİR
-- Şifre özeti bugüne kadar herkese açıktı. Aşağıdaki iki satırı ayrıca, kendi bilgilerinle çalıştır:
--
-- UPDATE public.admin_users SET password_hash = encode(sha256(convert_to('YENİ-UZUN-ŞİFRE', 'UTF8')), 'hex') WHERE username = 'KULLANICI-ADIN';
-- DELETE FROM public.admin_sessions; -- açık bütün oturumları kapatır
-- =====================================================
